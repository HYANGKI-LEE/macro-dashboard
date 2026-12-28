"""한국 소비 지표 스크립트(나우캐스트·CCSI·소상공인·그린북)가 같이 쓰는 것: HTTP 요청, PDF 글자, DB 누적."""
import datetime as dt
import os
import re
import sqlite3
import time

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UA = {'User-Agent': 'Mozilla/5.0 (macro-dashboard data updater)'}


def request(method, url, what, tries=3, **kw):
    """실패하면 잠깐 쉬고 다시. 주소(키가 들어갈 수 있음)는 에러에 적지 않는다."""
    why = ''
    for i in range(tries):
        if i:
            time.sleep(4 * i)
        try:
            r = requests.request(method, url, headers=UA, timeout=(15, 60), **kw)
            if r.ok:
                return r
            why = f'HTTP {r.status_code}'
        except requests.RequestException as e:
            why = type(e).__name__
    raise SystemExit(f'{what} 요청 실패 ({why})')


def pdf_pages(data):
    import pymupdf  # pip install pymupdf
    pymupdf.TOOLS.mupdf_display_errors(False)
    with pymupdf.open(stream=data, filetype='pdf') as d:
        return [p.get_text() for p in d]


def pdf_lines(data):
    """글자 순서가 뒤섞인 PDF 용: 낱말 좌표로 줄을 다시 맞춘 글자. 떨어진 △ 는 뒤 숫자에 붙인다."""
    import pymupdf
    pymupdf.TOOLS.mupdf_display_errors(False)
    out = []
    with pymupdf.open(stream=data, filetype='pdf') as d:
        for p in d:
            lines = []
            for w in sorted(p.get_text('words'), key=lambda w: (w[1] + w[3]) / 2):
                y = (w[1] + w[3]) / 2
                if lines and abs(lines[-1][0] - y) < 4:
                    lines[-1][1].append(w)
                else:
                    lines.append((y, [w]))
            text = '\n'.join(' '.join(w[4] for w in sorted(ws)) for _, ws in lines)
            out.append(re.sub(r'△ (?=\d)', '△', text).replace('< 주 >', '<주>').replace('< 자료 >', '<자료>'))
    return out


def prev_month(ym, n=1):
    y, m = ym
    k = y * 12 + m - 1 - n
    return k // 12, k % 12 + 1


def key(ym):
    return f'{ym[0]}-{ym[1]:02d}-01'


def connect(name):
    con = sqlite3.connect(os.path.join(ROOT, 'data', name))
    con.execute('CREATE TABLE IF NOT EXISTS market (date TEXT PRIMARY KEY)')
    con.execute('CREATE TABLE IF NOT EXISTS series (column_name TEXT PRIMARY KEY, title, units, source)')
    con.execute('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)')
    return con


def save(con, cols, info, only_new=False):
    """cols {칼럼: {날짜: 값}}, info {칼럼: (이름, 단위, 출처)}. 새 값은 추가, 있는 값은 수정치로 덮어씀, 빠진 값은 그대로 둔다.
    only_new=True 면 비어 있는 칸만 채운다."""
    have = {x[1] for x in con.execute('PRAGMA table_info(market)')}
    for c, vals in cols.items():
        if not vals:
            continue
        if c not in have:
            con.execute(f'ALTER TABLE market ADD COLUMN "{c}" REAL')
        con.executemany('INSERT OR IGNORE INTO market(date) VALUES (?)', [(d,) for d in vals])
        extra = f' AND "{c}" IS NULL' if only_new else ''
        con.executemany(f'UPDATE market SET "{c}"=? WHERE date=?{extra}', [(v, d) for d, v in vals.items()])
        con.execute('INSERT OR REPLACE INTO series VALUES (?,?,?,?)', (c, *info[c]))
    con.commit()


def get_meta(con, k):
    r = con.execute('SELECT value FROM meta WHERE key=?', (k,)).fetchone()
    return r[0] if r else ''


def set_meta(con, k, v):
    con.execute('INSERT OR REPLACE INTO meta VALUES (?,?)', (k, v))
    con.commit()


def finish(con, name):
    set_meta(con, 'updated_at', dt.datetime.now().isoformat(timespec='seconds'))
    n, a, b = con.execute('SELECT COUNT(*), MIN(date), MAX(date) FROM market').fetchone()
    k = len(con.execute('PRAGMA table_info(market)').fetchall()) - 1
    con.execute('VACUUM')
    con.close()
    print(f'{name}: {k}개 시리즈, {a} ~ {b} ({n}개 시점)')
