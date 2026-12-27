"""BEA 세부표 Table 2.4.4U(품목별 PCE 물가지수, 월간·계절조정, FRED에 없음)를 data/bea_monthly.db 에 쌓는다.

- 원자료: BEA 공개 엑셀 하나 (주소 고정, 키 불필요, 12MB). 매달 개인소득·지출 발표 때 같은 파일이 갱신됨. 1959.01~
- 누적: 새 달은 행을 추가하고 이미 있는 달은 수정치로 덮어쓴다. 파일에서 사라진 달·품목이 있어도 DB 값은 지우지 않는다.
- 파일의 Last-Modified 가 지난번과 같으면 내려받지 않는다 (--force 면 무시). 그래서 매일 돌려도 실제 갱신은 발표 때만.
- 칼럼명 = BEA 시리즈 코드 (예: DHLCRG 의료). items 표에 줄 번호·위계·영문 이름을 같이 둔다.
- 대시보드 표의 한글 이름과 순서는 js/pce-items.js.

사용: python scripts/bea/build_bea_pce_db.py [--force]
"""
import datetime as dt
import io
import os
import re
import sqlite3
import sys

import openpyxl
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB = os.path.join(ROOT, 'data', 'bea_monthly.db')
URL = 'https://apps.bea.gov/national/Release/XLS/Underlying/Section2All_xls.xlsx'
SHEET = 'U20404-M'
TITLE = 'Table 2.4.4U. Price Indexes for Personal Consumption Expenditures by Type of Product'
HEADERS = {'User-Agent': 'Mozilla/5.0'}
MIN_SERIES = 350  # 이보다 적으면 엑셀 형식이 바뀐 것으로 보고 멈춤


def read_sheet(content):
    """(발표일 문구, [(줄, 코드, 단계, 영문명)], {코드: {'YYYY-MM-01': 값}})"""
    wb = openpyxl.load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    if SHEET not in wb.sheetnames:
        raise SystemExit(f'{SHEET} 시트가 없습니다. 엑셀 형식이 바뀌었는지 확인하세요.')
    rows = list(wb[SHEET].iter_rows(values_only=True))
    wb.close()
    if rows[0][0] != TITLE:
        raise SystemExit(f'표 제목이 다릅니다: {rows[0][0]}')
    published = next((r[0] for r in rows[:8] if r[0] and str(r[0]).startswith('Data published')), '')
    h = next(i for i, r in enumerate(rows) if r[0] == 'Line')
    months = {j: f'{m[1]}-{m[2]}-01' for j, x in enumerate(rows[h]) if (m := re.fullmatch(r'(\d{4})M(\d{2})', str(x or '')))}
    items, data = [], {}
    for r in rows[h + 1:]:
        if not str(r[0] or '').isdigit() or not r[2]:
            continue
        name = str(r[1])
        code = None if r[2] == 'ZZZZZZ' else r[2]  # ZZZZZZ = 지수가 없는 묶음 제목
        # 첫 줄(전체)만 가운데 정렬용 공백이 있어 0단계로 맞춤
        level = 0 if int(r[0]) == 1 else (len(name) - len(name.lstrip())) // 2
        items.append((int(r[0]), code, level, name.strip()))
        if code:
            data[code] = {d: float(r[j]) for j, d in months.items() if j < len(r) and isinstance(r[j], (int, float))}
    if len(data) < MIN_SERIES or not data.get('DPCERG'):
        raise SystemExit(f'품목이 {len(data)}개뿐입니다. 엑셀 형식이 바뀌었는지 확인하세요.')
    return published, items, data


def main(force=False):
    con = sqlite3.connect(DB)
    con.execute('CREATE TABLE IF NOT EXISTS market (date TEXT PRIMARY KEY)')
    con.execute('CREATE TABLE IF NOT EXISTS items (line INTEGER PRIMARY KEY, code TEXT, level INTEGER, name TEXT)')
    con.execute('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)')
    meta = dict(con.execute('SELECT key, value FROM meta'))
    try:
        head = requests.head(URL, headers=HEADERS, timeout=60, allow_redirects=True)
        head.raise_for_status()
        stamp = head.headers.get('Last-Modified')
        if stamp and stamp == meta.get('source_last_modified') and not force:
            print(f'BEA 파일이 그대로라 건너뜀 (Last-Modified {stamp})')
            return
        r = requests.get(URL, headers=HEADERS, timeout=180)
        r.raise_for_status()
        published, items, data = read_sheet(r.content)
        last = max(data['DPCERG'])
        old = con.execute('SELECT max(date) FROM market').fetchone()[0]
        if old and last < old:
            raise SystemExit(f'받은 파일의 최신 월({last})이 DB({old})보다 옛것입니다.')
        have = {x[1] for x in con.execute('PRAGMA table_info(market)')}
        for code in data:
            if code not in have:
                con.execute(f'ALTER TABLE market ADD COLUMN "{code}" REAL')
        months = sorted({d for v in data.values() for d in v})
        con.executemany('INSERT OR IGNORE INTO market(date) VALUES (?)', [(d,) for d in months])
        codes = list(data)
        sets = ', '.join(f'"{c}"=COALESCE(?, "{c}")' for c in codes)  # 값이 없는 칸은 기존 값 유지
        con.executemany(f'UPDATE market SET {sets} WHERE date=?', [[data[c].get(d) for c in codes] + [d] for d in months])
        con.execute('DELETE FROM items')
        con.executemany('INSERT INTO items VALUES (?,?,?,?)', items)
        con.executemany('INSERT OR REPLACE INTO meta VALUES (?,?)', [
            ('source_last_modified', stamp), ('published', published), ('source', URL),
            ('updated_at', dt.datetime.now().isoformat(timespec='seconds'))])
        con.commit()
        con.execute('VACUUM')
        print(f'bea_monthly.db: {len(codes)}개 품목, {months[0][:7]} ~ {last[:7]} ({len(months)}개월), 새 달 {sum(1 for d in months if not old or d > old)}개. {published}')
    finally:
        con.close()


if __name__ == '__main__':
    main('--force' in sys.argv)
