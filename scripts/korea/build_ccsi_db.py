"""한국은행 소비자동향조사(ECOS 511Y002, 월간, 2008.07~)를 data/krccsi_monthly.db 에 쌓는다.

- 전체 가구의 소비자심리지수(CCSI)와 세부 CSI. 칼럼명 = CSI_<ECOS 항목코드>. 예: CSI_FME = 소비자심리지수
- 인증키는 build_card_db 와 같은 방식(환경변수 ECOS_API_KEY → .env).

사용: python scripts/korea/build_ccsi_db.py
"""
import datetime as dt

from _common import connect, finish, request, save
from build_card_db import api_key

DB = 'krccsi_monthly.db'
STAT = '511Y002'
ALL = '99988'  # 전체 가구
ITEMS = ['FME', 'FMAA', 'FMAB', 'FMBA', 'FMBB', 'FMCA', 'FMCB', 'FMCCA', 'FMCCB', 'FMCCC', 'FMCCD', 'FMCCE', 'FMCCF', 'FMCCG', 'FMCCH', 'FMCCI',
         'FMBE', 'FMBG', 'FMFA', 'FMFB', 'FMFC']


def main():
    k = api_key()
    if not k:
        raise SystemExit('ECOS_API_KEY 가 없습니다')
    end = dt.date.today().strftime('%Y%m')
    cols, info = {}, {}
    for it in ITEMS:
        r = request('GET', f'https://ecos.bok.or.kr/api/StatisticSearch/{k}/json/kr/1/2000/{STAT}/M/200807/{end}/{it}/{ALL}', f'ECOS {STAT}')
        data = r.json()
        if 'StatisticSearch' not in data:
            raise SystemExit(f"ECOS {STAT} {it}: {data.get('RESULT', {}).get('CODE', '알 수 없는 응답')}")
        rows = [x for x in data['StatisticSearch']['row'] if x['DATA_VALUE'] not in (None, '')]
        cols[f'CSI_{it}'] = {f"{x['TIME'][:4]}-{x['TIME'][4:]}-01": float(x['DATA_VALUE']) for x in rows}
        info[f'CSI_{it}'] = (rows[0]['ITEM_NAME1'].strip(), '지수', f'한국은행 ECOS {STAT}')
    con = connect(DB)
    save(con, cols, info)
    finish(con, DB)


if __name__ == '__main__':
    main()
