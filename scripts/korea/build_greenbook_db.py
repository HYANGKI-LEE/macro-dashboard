"""재정경제부 '최근 경제동향'(그린북, 매월 중순) PDF 의 속보 지표를 data/krgreenbook_monthly.db 에 쌓는다.

- 원문: KDI 경제교육·정보센터(eiec.kdi.re.kr)에 올라오는 PDF. '민간소비'와 '서비스업 생산' 장의 별표(*) 목록을 읽는다.
- 한 호에 최근 8~24개월이 실린다. 오래된 호부터 차례로 덮어써서 나중에 고쳐진 값이 남는다. 이미 읽은 호는 다시 받지 않는다.
- 백화점·할인점은 2024년 2월호(2023년 6월 값)부터 '매출액'에서 '카드승인액'으로 기준이 바뀌어 칼럼을 따로 둔다(_SALES / _CARD).
  할인점은 2024년 3월호~2025년 초에 이름만 '매출액'으로 돌아갔지만 값은 카드승인액 기준 그대로다.

사용: python scripts/korea/build_greenbook_db.py [--cache 받아 둔 PDF 폴더(YYYY-MM.pdf)]
"""
import argparse
import os
import re

from _common import connect, finish, get_meta, key, pdf_lines, pdf_pages, prev_month, request, save, set_meta

DB = 'krgreenbook_monthly.db'
EIEC = 'https://eiec.kdi.re.kr/policy/'
FIRST = (2020, 1)
# PDF 항목 이름(공백 없앤 것) → (칼럼, 이름, 단위)
YOY = '전년동월비 %'
ITEMS = {
    '카드국내승인액': ('GB_CARD', '카드 국내승인액', YOY),
    '국산승용차내수판매량': ('GB_AUTO', '국산 승용차 내수판매량', YOY),
    '백화점매출액': ('GB_DEPT_SALES', '백화점 매출액', YOY),
    '백화점카드승인액': ('GB_DEPT_CARD', '백화점 카드승인액', YOY),
    '할인점매출액': ('GB_MART_SALES', '할인점 매출액', YOY),
    '할인점카드승인액': ('GB_MART_CARD', '할인점 카드승인액', YOY),
    '온라인매출액': ('GB_ONLINE', '온라인 매출액', YOY),
    '방한중국인관광객수': ('GB_CHINA', '방한 중국인 관광객 수', YOY),
    '고속도로통행량': ('GB_HIGHWAY', '고속도로 통행량', YOY),
    '차량연료판매량': ('GB_FUEL', '차량연료 판매량', YOY),
    '일평균주식거래대금': ('GB_STOCK', '일평균 주식거래대금', '조 원'),
    '이동전화번호이동자수': ('GB_MNP', '이동전화 번호이동자 수', '만 명'),
}
SKIP = {'소비자심리지수', '소상공인체감경기지수'}  # 원자료를 따로 받는다
NUM = r'△?-?\d[\d,]*(?:\.\d+)?'


def issues():
    out = {}
    for pg in (1, 2):
        s = request('GET', EIEC + 'materialList.do', 'KDI 목록',
                    params={'search_txt': '최근 경제동향', 'pp': 100, 'pg': pg, 'type': 'A', 'device': 'pc'}).text
        for num, t in re.findall(r'materialView\.do\?num=(\d+)[^"]*"[^>]*>([\s\S]{0,300}?)</a>', s):
            m = re.search(r'(\d{4})년 ?(\d+)월 최근 ?경제동향', re.sub(r'\s+', ' ', re.sub('<[^>]+>', ' ', t)))
            if m:
                out[(int(m[1]), int(m[2]))] = num
    if not out:
        raise SystemExit('KDI 목록에서 최근 경제동향을 찾지 못했습니다')
    return out


def parse(pages, issue):
    """한 호 → {칼럼: {날짜: 값}}. 달 표시 (‘26.1)·(2) 는 개수와 순서만 확인하고 날짜는 발간월에서 거꾸로 센다
    (원문에 '21.1' 을 '20.1' 로 적는 식의 연도 오타가 가끔 있음). 표시가 없는 항목은 앞 항목의 달을 따른다."""
    out, bad = {}, []
    last = prev_month(issue)
    for t in pages:
        months = None
        if '자료>' not in t or not re.search(r'\*\s*\S*\s*(카드|백화점|온라인|소상공인|국산)', t):
            continue
        for name, body in re.findall(r'\*\s*([^:*\n]{3,20}?)\s*:([\s\S]*?)(?=\n\s*\*|<주>|\Z)', t):
            name = re.sub(r'\s|증가율', '', name)
            if name == '할인점매출액' and issue >= (2024, 2):
                name = '할인점카드승인액'
            if name not in ITEMS and name not in SKIP:
                continue
            body = re.sub(r'\(만대\)\s*:[\s\S]*', '', body)  # 승용차 대수 줄은 쓰지 않음
            toks = re.findall(rf"\([^\d()]{{0,2}}(?:\d\d\.?)?(1[0-2]|[1-9])\)|({NUM}|(?<=\s)-(?=\s))", body + ' ')
            own = [int(m) for m, _ in toks if m]
            vals = [None if v == '-' else float(v.replace('△', '-').replace(',', '')) for _, v in toks if v]
            if own:
                months = [prev_month(last, len(own) - 1 - i) for i in range(len(own))]
                if [m for _, m in months] != own:
                    months = None
            if not months or len(vals) != len(months):
                bad.append(f'{name}(값 {len(vals)}·달 {len(months or [])})')
                continue
            if name in ITEMS:
                out.setdefault(ITEMS[name][0], {key(m): v for m, v in zip(months, vals) if v is not None})
    return out, bad


def main(cache=None):
    con = connect(DB)
    done = set(filter(None, get_meta(con, 'issues').split(',')))
    info = {c: (n, u, '재정경제부 최근 경제동향') for c, n, u in ITEMS.values()}
    listed = issues()
    empty = []
    for ym in sorted(listed):
        tag = f'{ym[0]}-{ym[1]:02d}'
        if ym < FIRST or tag in done:
            continue
        path = cache and os.path.join(cache, tag + '.pdf')
        if path and os.path.exists(path):
            pdf = open(path, 'rb').read()
        else:
            pdf = request('GET', EIEC + 'callDownload.do', '그린북 PDF', params={'num': listed[ym], 'filenum': 1}).content
        if pdf[:4] != b'%PDF':
            empty.append(tag + ' PDF 아님')
            continue
        vals, bad = parse(pdf_pages(pdf), ym)
        if 'GB_CARD' not in vals:  # 글자 순서가 깨진 PDF
            vals, bad = parse(pdf_lines(pdf), ym)
        if bad:
            print(f'  {tag}: 건너뛴 항목 {", ".join(bad)}')
        if 'GB_CARD' not in vals:
            empty.append(tag)
            continue
        save(con, vals, info)
        done.add(tag)
    set_meta(con, 'issues', ','.join(sorted(done)))
    finish(con, DB)
    if empty:
        print('  읽지 못한 호:', ', '.join(empty))
        if max(listed) == max((int(t[:4]), int(t[5:7])) for t in empty):
            raise SystemExit('최신 호를 읽지 못했습니다. PDF 양식이 바뀌었는지 확인하세요.')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache')
    main(ap.parse_args().cache)
