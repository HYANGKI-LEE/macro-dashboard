"""한국은행 ECOS 신용카드 통계(601Y003, 월간, 2003.01~)를 data/krcard_monthly.db 에 쌓는다.

- 전체·개인(일반구매/할부/현금서비스)·법인의 이용건수(천 건)·이용금액(백만 원)·발급장수(천 장), 원계열.
- 칼럼명 = CARD_<ECOS 항목코드>(합계), 은행계·비은행계는 뒤에 _BANK / _NONBANK. 예: CARD_201000 = 개인 이용금액
- 누적: 새 달은 추가, 이미 있는 달은 수정치로 덮어쓴다. 받은 자료에서 빠진 달이 있어도 DB 값은 지우지 않는다.
- 인증키: 환경변수 ECOS_API_KEY, 없으면 이 리포 .env, 그다음 옆 폴더 ecos/.env. 키는 주소에 들어가므로 에러에 주소를 찍지 않는다.

사용: python scripts/korea/build_card_db.py
"""
import datetime as dt
import os
import sqlite3
import time

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB = os.path.join(ROOT, 'data', 'krcard_monthly.db')
STAT = '601Y003'
START = '200301'
ORG = {'00': '', '10': '_BANK', '20': '_NONBANK'}
PAGE = 5000


def api_key():
    if os.environ.get('ECOS_API_KEY'):
        return os.environ['ECOS_API_KEY']
    for path in (os.path.join(ROOT, '.env'), os.path.join(os.path.dirname(ROOT), 'ecos', '.env')):
        if os.path.exists(path):
            for line in open(path, encoding='utf-8'):
                k, _, v = line.strip().partition('=')
                if k.strip() == 'ECOS_API_KEY' and v.strip():
                    return v.strip().strip('"\'')
    return None


def fetch(key):
    rows, start, total = [], 1, None
    end_month = dt.date.today().strftime('%Y%m')
    while total is None or start <= total:
        url = f'https://ecos.bok.or.kr/api/StatisticSearch/{key}/json/kr/{start}/{start + PAGE - 1}/{STAT}/M/{START}/{end_month}'
        why = ''
        for attempt in range(4):
            try:
                data = requests.get(url, timeout=60).json()
                if 'StatisticSearch' in data:
                    break
                why = data.get('RESULT', {}).get('CODE', '알 수 없는 응답')
            except (requests.RequestException, ValueError) as e:
                why = type(e).__name__
            time.sleep(5 * (attempt + 1))
        else:
            raise SystemExit(f'ECOS 요청 실패 ({why})')
        rows += data['StatisticSearch']['row']
        total = data['StatisticSearch']['list_total_count']
        start += PAGE
    return rows


def main():
    key = api_key()
    if not key:
        raise SystemExit('ECOS_API_KEY 가 없습니다')
    cols, info = {}, {}
    for r in fetch(key):
        if r['ITEM_CODE2'] not in ORG or r['DATA_VALUE'] in (None, ''):
            continue
        c = f"CARD_{r['ITEM_CODE1']}{ORG[r['ITEM_CODE2']]}"
        cols.setdefault(c, {})[f"{r['TIME'][:4]}-{r['TIME'][4:]}-01"] = float(r['DATA_VALUE'])
        info[c] = (f"{r['ITEM_NAME1']} ({r['ITEM_NAME2']})", r['UNIT_NAME'].strip())
    if not cols.get('CARD_200000') or not cols.get('CARD_201000'):
        raise SystemExit('이용금액 항목이 없습니다. ECOS 통계표가 바뀌었는지 확인하세요.')
    con = sqlite3.connect(DB)
    try:
        con.execute('CREATE TABLE IF NOT EXISTS market (date TEXT PRIMARY KEY)')
        con.execute('CREATE TABLE IF NOT EXISTS series (column_name TEXT PRIMARY KEY, title, units, source)')
        con.execute('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)')
        have = {x[1] for x in con.execute('PRAGMA table_info(market)')}
        for c in sorted(cols):
            if c not in have:
                con.execute(f'ALTER TABLE market ADD COLUMN "{c}" REAL')
            con.executemany('INSERT OR IGNORE INTO market(date) VALUES (?)', [(d,) for d in cols[c]])
            con.executemany(f'UPDATE market SET "{c}"=? WHERE date=?', [(v, d) for d, v in cols[c].items()])
            con.execute('INSERT OR REPLACE INTO series VALUES (?,?,?,?)', (c, *info[c], f'한국은행 ECOS {STAT}'))
        con.execute("INSERT OR REPLACE INTO meta VALUES ('updated_at', ?)", (dt.datetime.now().isoformat(timespec='seconds'),))
        con.commit()
        con.execute('VACUUM')
    finally:
        con.close()
    t = cols['CARD_200000']
    print(f'krcard_monthly.db: {len(cols)}개 시리즈, {min(t)[:7]} ~ {max(t)[:7]} ({len(t)}개월)')


if __name__ == '__main__':
    main()
