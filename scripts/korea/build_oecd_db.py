"""OECD 자영업자 비중·명목 GDP DB(data/oecd_annual.db)를 만든다. 로그인·키 불필요.

- OECD_SE_<국가>: 취업자 대비 자영업자 비중(%). 자영업자 = 고용주 + 자영자 + 무급가족종사자 (OECD 정의).
  출처 = Annual labour force survey, summary tables (DSD_ALFS@DF_SUMTAB).
  여기에 아직 없는 해는 Employment by professional status (DF_ALFS_EMP_ICSE93) 인원으로 계산해 채우고 fill 테이블에 적는다.
- OECD_GDP_<국가>: 명목 GDP (조 달러, 시장환율). 출처 = DSD_NAMAIN10@DF_TABLE1_EXPENDITURE.
- 보기용 엑셀: 옆에 ecos 리포가 있으면 output/data/OECD_자영업자비중_GDP.xlsx 로도 저장한다.

사용: python scripts/korea/build_oecd_db.py
"""
import csv
import datetime as dt
import io
import os
import sqlite3
from concurrent.futures import ThreadPoolExecutor

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DB = os.path.join(ROOT, 'data', 'oecd_annual.db')
XLSX_DIR = os.path.join(os.path.dirname(ROOT), 'ecos', 'output', 'data')
START = 2000
# 요약표에 자영업 비중이 있는 OECD 회원국 33개 (에스토니아·아이슬란드·노르웨이·슬로바키아·영국은 요약표에 없음)
COUNTRIES = {'AUS': '호주', 'AUT': '오스트리아', 'BEL': '벨기에', 'CAN': '캐나다', 'CHE': '스위스', 'CHL': '칠레', 'COL': '콜롬비아', 'CRI': '코스타리카',
             'CZE': '체코', 'DEU': '독일', 'DNK': '덴마크', 'ESP': '스페인', 'FIN': '핀란드', 'FRA': '프랑스', 'GRC': '그리스', 'HUN': '헝가리',
             'IRL': '아일랜드', 'ISR': '이스라엘', 'ITA': '이탈리아', 'JPN': '일본', 'KOR': '한국', 'LTU': '리투아니아', 'LUX': '룩셈부르크', 'LVA': '라트비아',
             'MEX': '멕시코', 'NLD': '네덜란드', 'NZL': '뉴질랜드', 'POL': '폴란드', 'PRT': '포르투갈', 'SVN': '슬로베니아', 'SWE': '스웨덴', 'TUR': '튀르키예', 'USA': '미국'}
API = 'https://sdmx.oecd.org/public/rest/data/'


def fetch(path):
    r = requests.get(f'{API}{path}?startPeriod={START}&dimensionAtObservation=AllDimensions&format=csvfile', timeout=100)
    r.raise_for_status()
    return [x for x in csv.DictReader(io.StringIO(r.text)) if x['REF_AREA'] in COUNTRIES and x['OBS_VALUE']]


def main():
    with ThreadPoolExecutor(3) as ex:
        summary, status, gdp = ex.map(fetch, ('OECD.SDD.TPS,DSD_ALFS@DF_SUMTAB,/all', 'OECD.SDD.TPS,DSD_ALFS@DF_ALFS_EMP_ICSE93,/all',
                                              'OECD.SDD.NAD,DSD_NAMAIN10@DF_TABLE1_EXPENDITURE,/A....B1GQ.......'))
    se, usd, people, fill = {}, {}, {}, []

    def put(d, k, v):  # 같은 칸에 값이 둘이면 조건이 틀린 것
        assert k not in d or abs(d[k] - v) < 1e-9, f'중복 {k}: {d[k]} / {v}'
        d[k] = v
    for x in summary:
        if x['WORKER_STATUS'] == 'ICSE93_2T5' and x['UNIT_MEASURE'] == 'PT_EMP' and x['SEX'] == '_T':
            put(se, (x['REF_AREA'], x['TIME_PERIOD']), float(x['OBS_VALUE']))
    for x in status:
        if x['UNIT_MEASURE'] == 'PS' and x['SEX'] == '_T':
            put(people, (x['REF_AREA'], x['TIME_PERIOD'], x['WORKER_STATUS']), float(x['OBS_VALUE']))
    for x in gdp:
        if x['UNIT_MEASURE'] == 'USD_EXC' and x['PRICE_BASE'] == 'V':
            put(usd, (x['REF_AREA'], x['TIME_PERIOD']), float(x['OBS_VALUE']) * 10 ** int(x['UNIT_MULT']) / 1e12)
    for (c, y, s), own in people.items():
        total, family = people.get((c, y, '_T')), people.get((c, y, 'ICSE93_5'))
        if s == 'ICSE93_2T3' and (c, y) not in se and total and family is not None:
            se[c, y] = (own + family) / total * 100
            fill.append((c, y, se[c, y]))
    years = sorted({y for _, y in se})
    missing = [c for c in COUNTRIES if not any(k[0] == c for k in se) or not any(k[0] == c for k in usd)]
    assert not missing, f'값이 없는 나라: {missing}'

    names = {**{f'OECD_SE_{c}': f'{n} 자영업자 비중 (취업자 대비 %, 무급가족종사자 포함)' for c, n in COUNTRIES.items()},
             **{f'OECD_GDP_{c}': f'{n} 명목 GDP (조 달러)' for c, n in COUNTRIES.items()}}
    tmp = DB + '.tmp'
    if os.path.exists(tmp):
        os.remove(tmp)
    out = sqlite3.connect(tmp)
    out.execute(f"CREATE TABLE market(date TEXT PRIMARY KEY, {', '.join(f'{c} REAL' for c in names)})")
    out.executemany(f"INSERT INTO market VALUES(?{',?' * len(names)})",
                    [(f'{y}-01-01', *(se.get((c, y)) for c in COUNTRIES), *(usd.get((c, y)) for c in COUNTRIES)) for y in years])
    out.execute('CREATE TABLE series(col TEXT PRIMARY KEY, name TEXT)')
    out.executemany('INSERT INTO series VALUES(?,?)', names.items())
    out.execute('CREATE TABLE fill(country TEXT, year TEXT, share REAL)')
    out.executemany('INSERT INTO fill VALUES(?,?,?)', sorted(fill))
    out.execute('CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT)')
    out.execute("INSERT INTO meta VALUES('updated_at', ?)", (dt.datetime.now().isoformat(timespec='seconds'),))
    out.commit()
    out.close()
    os.replace(tmp, DB)
    print(f'{years[0]}~{years[-1]} → {DB}\n다른 표로 채운 칸(2020~): {[(c, y, round(v, 1)) for c, y, v in sorted(fill) if y >= "2020"]}')
    if os.path.isdir(XLSX_DIR):
        excel(years, se, usd, {(c, y) for c, y, _ in fill})


def excel(years, se, usd, filled):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    wb = Workbook()
    wb.remove(wb.active)
    last = years[-1]
    order = sorted(COUNTRIES, key=lambda c: -(se.get((c, last)) or se.get((c, years[-2])) or 0))
    for title, d, fmt, note in (('자영업자 비중(%)', se, '0.0', '취업자 대비 %, 무급가족종사자 포함(OECD 정의). 노란 칸은 OECD의 다른 고용 표 인원으로 계산한 값, 빈칸은 미발표'),
                                ('명목GDP(조 달러)', usd, '0.000', '시장환율 기준')):
        ws = wb.create_sheet(title)
        ws.append([note + ' · 자료: OECD'])
        ws.append(['나라'] + [int(y) for y in years])
        for c in order:
            ws.append([COUNTRIES[c]] + [d.get((c, y)) for y in years])
            for i, y in enumerate(years, 2):
                ws.cell(ws.max_row, i).number_format = fmt
                if d is se and (c, y) in filled:
                    ws.cell(ws.max_row, i).fill = PatternFill('solid', fgColor='FFF2CC')
            if c == 'KOR':
                for x in ws[ws.max_row]:
                    x.font = Font(bold=True, color='C00000')
        for x in ws[2]:
            x.font = Font(bold=True)
        ws.column_dimensions['A'].width = 14
        ws.freeze_panes = 'B3'
    path = os.path.join(XLSX_DIR, 'OECD_자영업자비중_GDP.xlsx')
    wb.save(path)
    print('엑셀 →', path)


if __name__ == '__main__':
    main()
