"""업종별 상용·비임금근로자 DB(data/korind_annual.db)를 만든다. 매년 상반기(4월) 값, 만 명.

자료: 국가데이터처 지역별고용조사 (KOSIS DT_1ES3B27J). ecos 리포의 output/data/산업별_근로자.db (ecos/kosis_industry_emp.py) 에서 읽는다.
korea_annual.db 는 1년 평균이 다 나온 해까지만 있어서, 올해 상반기 값이 있는 이 자료는 DB를 따로 둔다.

사용: python scripts/korea/build_industry_db.py
"""
import datetime as dt
import os
import sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB = os.path.join(ROOT, 'data', 'korind_annual.db')
SRC = os.path.join(os.path.dirname(ROOT), 'ecos', 'output', 'data', '산업별_근로자.db')
GROUPS = {'상용근로자': 'EMP', '비임금근로자': 'NW'}
IND = {'제조업': 'MFG', '보건·사회복지': 'HEALTH', '도소매업': 'TRADE', '교육': 'EDU', '전문·과학·기술': 'PROF', '공공행정': 'PUBLIC', '정보통신업': 'ICT',
       '건설업': 'CONST', '사업지원·임대': 'SUPPORT', '운수·창고업': 'TRANS', '숙박·음식점업': 'FOOD', '금융·보험업': 'FIN', '협회·수리·개인서비스': 'PERSONAL', '농림어업': 'AGRI'}

if __name__ == '__main__':
    if not os.path.exists(SRC):
        raise SystemExit(f'집계 DB가 없습니다: {SRC}')
    con = sqlite3.connect(SRC)
    rows = {}
    for g, i, p, v in con.execute('SELECT "구분","산업","반기","천명" FROM emp WHERE "반기" LIKE \'%.1/2\''):
        rows.setdefault(p[:4], {})[f'IND_{GROUPS[g]}_{"TOTAL" if i == "계" else IND.get(i, i)}'] = v / 10
    con.close()
    for r in rows.values():  # 누적 막대용: 앞의 7개 업종을 뺀 나머지
        r['IND_EMP_REST'] = r['IND_EMP_TOTAL'] - sum(r[f'IND_EMP_{k}'] for k in list(IND.values())[:7])
    names = {f'IND_{c}_{k}': f'{g} {i} (만 명, 상반기)' for g, c in GROUPS.items() for i, k in [('전체', 'TOTAL'), *IND.items()]} | {'IND_EMP_REST': '상용근로자 상위 7개 업종 외 (만 명, 상반기)'}
    tmp = DB + '.tmp'
    if os.path.exists(tmp):
        os.remove(tmp)
    out = sqlite3.connect(tmp)
    out.execute(f"CREATE TABLE market(date TEXT PRIMARY KEY, {', '.join(f'{c} REAL' for c in names)})")
    out.executemany(f"INSERT INTO market VALUES(?{',?' * len(names)})", [(f'{y}-01-01', *(rows[y][c] for c in names)) for y in sorted(rows)])
    out.execute('CREATE TABLE series(col TEXT PRIMARY KEY, name TEXT)')
    out.executemany('INSERT INTO series VALUES(?,?)', names.items())
    out.execute('CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT)')
    out.execute("INSERT INTO meta VALUES('updated_at', ?)", (dt.datetime.now().isoformat(timespec='seconds'),))
    out.commit()
    out.close()
    os.replace(tmp, DB)
    print(f'{min(rows)}~{max(rows)} {len(rows)}개년 → {DB}')
