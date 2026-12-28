"""국가데이터처 나우캐스트 '신용카드 이용금액'(주간, 신한카드 기반 실험적 통계)을 data/krnowcast_weekly.db 에 쌓는다.

- 원본 값 = 2020년 1월 대비 증감률. 여기서는 지수(2020년 1월 = 100)로 바꿔 저장한다. 날짜 = 그 주의 금요일.
- 전체, 성별, 연령대, 업종(지출 목적). 칼럼명 = NC_CARD_ALL / NC_CARD_SEX_1 / NC_CARD_AGE_20 / NC_CARD_IND_01 ...
- 매번 전체 기간을 받아 새 주는 추가, 있는 주는 수정치로 덮어쓴다. 인증키 필요 없음.

사용: python scripts/korea/build_nowcast_db.py   (화면: https://data.kostat.go.kr/nowcast/main.do?initId=1)
"""
import datetime as dt

from _common import connect, finish, request, save

DB = 'krnowcast_weekly.db'
URL = 'https://data.kostat.go.kr/nowcast/listIndcrDataAjax.do'
KST = dt.timezone(dt.timedelta(hours=9))
SRC = '국가데이터처 나우캐스트 (신한카드)'
# (칼럼, 분류코드, 값, 이름)
ITEMS = [('ALL', '', '', '전체'), ('SEX_1', 'A00006', '1', '남성'), ('SEX_2', 'A00006', '2', '여성')] + [
    (f'AGE_{a}', 'A00007', a, n) for a, n in (('20', '20대 이하'), ('30', '30대'), ('40', '40대'), ('50', '50대'), ('60', '60대'), ('70', '70대 이상'))] + [
    (f'IND_{c}', 'A00029', c, n) for c, n in (('01', '식료품 및 음료(주류·담배 포함)'), ('03', '의류 및 신발'), ('06', '보건'), ('09', '오락 스포츠 및 문화'),
                                             ('10', '교육서비스'), ('111', '음식 및 음료서비스'), ('112', '숙박 서비스'))]


def main():
    cols, info = {}, {}
    for c, cd, val, name in ITEMS:
        r = request('POST', URL, '나우캐스트', data={'indcr_id': '1', 'val1': '', 'cd2': cd, 'val2': val, 'wklId': '0', 'mode': '', 'initId': '1'})
        rows = r.json().get('data') or []
        if len(rows) < 300:
            raise SystemExit(f'나우캐스트 {name}: {len(rows)}주만 왔습니다. 사이트가 바뀌었는지 확인하세요.')
        cols[f'NC_CARD_{c}'] = {dt.datetime.fromtimestamp(x['BASE_DT'] / 1000, KST).strftime('%Y-%m-%d'): round(100 * (1 + x['INDCR_VL']), 4)
                                for x in rows if x['INDCR_VL'] is not None}
        info[f'NC_CARD_{c}'] = (f'신용카드 이용금액 - {name}', '2020년 1월=100', SRC)
    con = connect(DB)
    save(con, cols, info)
    finish(con, DB)


if __name__ == '__main__':
    main()
