"""한국 연간 지표 DB(data/korea_annual.db)를 만든다.

- 연령별 자영업자: ecos 리포의 output/data/연령별_자영업자.db (MDIS 경제활동인구조사 원자료를 월별로 집계한 값.
  만드는 스크립트 = ecos/mdis_self_employed.py) → 연평균(만 명). 12개월이 다 있는 해만 넣는다.
- 연령별 15세 이상 인구: 같은 DB의 population_annual (KOSIS DT_1DA7012S, 연간) → 만 명.
- KR_SE_SHARE_TREND: 취업자 대비 자영업자 비중(%)이 2000~14년 연평균 감소폭대로 2014년 이후에도 줄었다고 가정한 추세선.
- 가구 소득·원리금 상환액: ecos 리포의 output/data/가계금융복지조사.db (ECOS 903Y209 + 국가데이터처 부록 통계표.
  만드는 스크립트 = ecos/hfs_excel.py). 소득·상환액은 조사 전년도 1년치라 소득 연도(조사연도-1)에 넣는다. 가구주 직업별 전 가구 평균, 만 원.
  처분가능소득 중앙값은 같은 DB의 KOSIS 표(DT_1HDAAA09, ecos/kosis_hfs_build.py)에서 읽는다.
- 개인별 원자료는 이용 조건상 올리지 않는다. 여기에는 연평균 집계값만 들어간다.

사용: python scripts/korea/build_korea_db.py [연령별_자영업자.db 경로]
"""
import datetime as dt
import os
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB = os.path.join(ROOT, 'data', 'korea_annual.db')
SRC = os.path.join(os.path.dirname(ROOT), 'ecos', 'output', 'data', '연령별_자영업자.db')
HFS = os.path.join(os.path.dirname(SRC), '가계금융복지조사.db')
HH = {('상용근로자', '처분가능소득'): 'KR_HH_INC_EMP', ('자영업자', '처분가능소득'): 'KR_HH_INC_SE',
      ('상용근로자', '원리금상환액'): 'KR_HH_REPAY_EMP', ('자영업자', '원리금상환액'): 'KR_HH_REPAY_SE'}
MED = {'상용근로자': 'KR_HH_INC_MED_EMP', '자영업자': 'KR_HH_INC_MED_SE'}
AGES = {'15~29세': 'KR_SE_15_29', '30~39세': 'KR_SE_30_39', '40~49세': 'KR_SE_40_49', '50~59세': 'KR_SE_50_59', '60세 이상': 'KR_SE_60_OVER'}
POP = {a: c.replace('KR_SE_', 'KR_POP_') for a, c in AGES.items()} | {'전체': 'KR_POP_TOTAL'}
EMP = {a: c.replace('KR_SE_', 'KR_EMP_') for a, c in AGES.items()}
NAMES = {'KR_EMPLOYED': '취업자 (만 명, 연평균)', 'KR_SE_TOTAL': '자영업자 (만 명, 연평균)',
         **{c: f'자영업자 {a} (만 명, 연평균)' for a, c in AGES.items()},
         **{c: f'취업자 {a} (만 명, 연평균)' for a, c in EMP.items()},
         **{c: f'15세 이상 인구 {a} (만 명, 연평균)' for a, c in POP.items()},
         'KR_SE_SHARE_TREND': '취업자 대비 자영업자 비중 추세 (%, 2000~14년 감소폭 연장)',
         **{c: f'{j} 가구 {i} (만 원, 가구 평균, 연간)' for (j, i), c in HH.items()},
         **{c: f'{j} 가구 처분가능소득 (만 원, 중앙값, 연간)' for j, c in MED.items()}}


def main(src):
    for f in (src, HFS):
        if not os.path.exists(f):
            raise SystemExit(f'집계 DB가 없습니다: {f}')
    con = sqlite3.connect(src)
    months = dict(con.execute('SELECT substr(ym,1,4), COUNT(DISTINCT ym) FROM employed_monthly GROUP BY 1'))
    rows = {y: {} for y, n in months.items() if n == 12}
    for y, age, self_emp, total in con.execute(
            "SELECT substr(ym,1,4), age_group, SUM(CASE WHEN status LIKE '%자영업자' THEN thousand ELSE 0 END), SUM(thousand) FROM employed_monthly GROUP BY 1,2"):
        if y in rows:
            r = rows[y]
            r[EMP[age]] = total / 120
            r[AGES[age]] = self_emp / 120  # 천 명 12개월 합 → 만 명 연평균
            r['KR_SE_TOTAL'] = r.get('KR_SE_TOTAL', 0) + self_emp / 120
            r['KR_EMPLOYED'] = r.get('KR_EMPLOYED', 0) + total / 120
    for y, age, v in con.execute('SELECT CAST(year AS TEXT), age_group, thousand FROM population_annual'):
        if y in rows:
            rows[y][POP[age]] = v / 10
    con.close()
    con = sqlite3.connect(HFS)
    for (job, item), c in HH.items():
        for y, v in con.execute('''SELECT CAST("조사연도" - 1 AS TEXT), "값" FROM hfs WHERE "기준"='직업별' AND "통계"='전가구 평균(만원)'
                AND "부채 보유"='전체' AND "구분"=? AND "항목"=?''', (job, f'{item}(전년도)(만원)')):
            rows[y][c] = v
    for job, c in MED.items():
        for y, v in con.execute('''SELECT CAST("연도" - 1 AS TEXT), "값" FROM kosis WHERE "표번호"='DT_1HDAAA09' AND "분류1"='전체'
                AND "분류2"=? AND "분류3"='처분가능소득(전년도)' AND "항목"='보유가구 중앙값[만원]' ''', (job,)):
            rows[y][c] = v
    con.close()
    share = {y: r['KR_SE_TOTAL'] / r['KR_EMPLOYED'] * 100 for y, r in rows.items()}
    step = (share['2014'] - share['2000']) / 14
    for y, r in rows.items():
        r['KR_SE_SHARE_TREND'] = share['2014'] + step * (int(y) - 2014) if y >= '2014' else None

    tmp = DB + '.tmp'
    if os.path.exists(tmp):
        os.remove(tmp)
    out = sqlite3.connect(tmp)
    cols = list(NAMES)
    out.execute(f"CREATE TABLE market(date TEXT PRIMARY KEY, {', '.join(f'{c} REAL' for c in cols)})")
    out.executemany(f"INSERT INTO market VALUES(?{',?' * len(cols)})", [(f'{y}-01-01', *(rows[y].get(c) for c in cols)) for y in sorted(rows)])
    out.execute('CREATE TABLE series(col TEXT PRIMARY KEY, name TEXT)')
    out.executemany('INSERT INTO series VALUES(?,?)', NAMES.items())
    out.execute('CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT)')
    out.execute("INSERT INTO meta VALUES('updated_at', ?)", (dt.datetime.now().isoformat(timespec='seconds'),))
    out.commit()
    out.close()
    os.replace(tmp, DB)
    print(f'{min(rows)}~{max(rows)} {len(rows)}개년 → {DB}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else SRC)
