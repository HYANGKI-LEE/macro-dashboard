"""소상공인시장 경기동향조사(BSI, 소상공인시장진흥공단·중소벤처기업부, 월간)를 data/krsbiz_monthly.db 에 쌓는다.

1) e-나라지표(idxCd=1199) 표: 소상공인·전통시장 체감/전망 BSI, 2002.01~ (2007~2010년은 격월·분기 조사, 보통 한두 달 늦게 올라옴)
2) 중소벤처기업부 누리집의 월별 결과보고서 PDF: 최신월 값과 업종별·부문별 BSI (한 호에 최근 13개월). 새 호만 받는다.
같은 달 값이 둘 다 있으면 보고서 값을 쓴다. 칼럼명 = BSI_<SB|MK>[_<업종·부문>]_<NOW|NEXT>. NEXT = 그 달에 대한 전망(전월에 조사).

사용: python scripts/korea/build_sbiz_db.py
"""
import datetime as dt
import html
import re

from _common import connect, finish, get_meta, key, pdf_pages, prev_month, request, save, set_meta

DB = 'krsbiz_monthly.db'
NARA = 'https://www.index.go.kr/unity/potal/eNara/sub/showStblGams3.do'
MSS = 'https://www.mss.go.kr/site/smba/foffice/ex/statDB/'
WHO = {'소상공인': 'SB', '전통시장': 'MK'}
KIND = {'체감': 'NOW', '전망': 'NEXT'}
# 보고서 통계표의 줄 이름(공백 없앤 것) → 칼럼 이름
PARTS = {'BSI': '', '제조업': '_MFG', '소매업': '_RETAIL', '음식점업': '_FOOD', '부동산업': '_REALTY', '전문/과학/기술서비스업': '_PROF',
         '교육서비스업': '_EDU', '스포츠및오락관련서비스업': '_SPORTS', '수리업': '_REPAIR', '개인서비스업': '_PERSONAL',
         '판매실적(매출)': '_SALES', '자금사정': '_CASH', '비용상황': '_COST', '구매고객수': '_VISITORS'}
SRC = '소상공인시장 경기동향조사'


def text(cell):
    return re.sub(r'\s+', ' ', html.unescape(re.sub('<[^>]+>', ' ', cell))).strip()


def nara():
    end = dt.date.today().strftime('%Y%m')
    s = request('GET', NARA, 'e-나라지표', tries=1, params={'stts_cd': '119901', 'idx_cd': '1199', 'freq': 'M', 'period': f'200201:{end}'}).text
    rows = [[text(c) for c in re.findall(r'<t[hd][^>]*>([\s\S]*?)</t[hd]>', r)] for r in re.findall(r'<tr[\s\S]*?</tr>', s)]
    months = [re.fullmatch(r'(\d{4}) (\d\d)월', c) for c in rows[0][1:]]
    if not months or not all(months):
        raise SystemExit('e-나라지표 표의 머리글이 바뀌었습니다')
    dates = [f'{m[1]}-{m[2]}-01' for m in months]
    out, who = {}, None
    for r in rows[1:]:
        if r and r[0] in WHO:
            who, r = WHO[r[0]], r[1:]
        if r and r[0] in ('체감BSI', '전망BSI') and who:
            if len(r) - 1 != len(dates):
                raise SystemExit('e-나라지표 표의 칸 수가 맞지 않습니다')
            out[f'BSI_{who}_{KIND[r[0][:2]]}'] = {d: float(v.replace(',', '')) for d, v in zip(dates, r[1:]) if re.fullmatch(r'-?[\d.,]+', v)}
    if len(out) != 4 or min(map(len, out.values())) < 100:
        raise SystemExit('e-나라지표 표를 읽지 못했습니다')
    return out


def reports():
    """[(년, 월, 보고서 번호)] 최신순"""
    s = request('POST', MSS + 'stReportRoList.do', '중기부 보고서 목록',
                data={'gb': 1, 'searchKeyword': 'search1', 'searchKey': '소상공인시장 경기동향', 'pageIndex': 1}).text
    found = re.findall(r"doStReportDetailView\('(\d+)'\);\">\s*(\d{4})년 ?(\d+)월 소상공인시장 경기동향", s)
    if not found:
        raise SystemExit('중기부 보고서 목록을 읽지 못했습니다')
    return [((int(y), int(m)), seq) for seq, y, m in found]


def parse_table(body, last):
    """'구분 … 11월12월 1월 … BSI 체감 75.0 … 전망 …' 꼴의 표 → {줄 이름: {'NOW'|'NEXT': [값]}}, last = 마지막 칸의 달"""
    head, rest = re.split(r'\n\s*BSI\s*\n', body, maxsplit=1)
    n = len(re.findall(r'\d+월', head))
    if int(re.findall(r'(\d+)월', head)[-1]) != last[1]:
        raise ValueError('표의 마지막 달이 예상과 다름')
    months = [prev_month(last, n - 1 - i) for i in range(n)]
    out, name, kind, vals, pending = {}, 'BSI', None, [], ''

    def close():
        if kind:
            if kind == '체감' and len(vals) == n - 1:  # 마지막 달(전망만 있음) 칸을 '-' 대신 비워 둔 호
                vals.append('-')
            if len(vals) != n:
                raise ValueError(f'{name} {kind}: 값 {len(vals)}개, 달 {n}개')
            out.setdefault(name, {})[KIND[kind]] = {key(m): float(v) for m, v in zip(months, vals) if v != '-'}
    for tok in rest.split():
        if tok in KIND:
            close()
            if pending:
                name = pending
            kind, vals, pending = tok, [], ''
        elif re.fullmatch(r'-|\d+\.\d', tok) and not pending:
            vals.append(tok)
        else:
            pending += tok
    close()
    return out


def report_values(ym, seq):
    page = request('GET', MSS + 'StReportContentDetailView.do', '중기부 보고서', params={'gb': 1, 'reSeq': seq}).text
    rf = re.search(r"doStReportDown\('(\d+)'\)", page)
    if not rf:
        raise ValueError('첨부파일 번호 없음')
    pdf = request('GET', MSS + 'StReport_fileDownload.do', '중기부 보고서 PDF', params={'downType': 'down', 'gb': 1, 'rfSeq': rf[1]}).content
    if pdf[:4] != b'%PDF':
        raise ValueError('PDF 가 아님')
    last = prev_month(ym, -1)  # 표의 마지막 칸은 다음 달 전망
    out, seen = {}, set()
    for t in pdf_pages(pdf):
        for title, body in re.findall(r'(업종별|부문별) BSI 추이\s*\n\s*구분([\s\S]*?)\[표', t):
            who = 'SB' if (title, 'SB') not in seen else 'MK'  # 소상공인 장이 먼저, 전통시장 장이 나중
            seen.add((title, who))
            for name, kinds in parse_table(body, last).items():
                if who == 'MK' and name != 'BSI':
                    continue
                if name not in PARTS:
                    print(f'  모르는 항목: {name} ({ym[0]}-{ym[1]:02d} 보고서)')
                    continue
                for kind, vals in kinds.items():
                    out[f'BSI_{who}{PARTS[name]}_{kind}'] = vals
    if not {'BSI_SB_NOW', 'BSI_MK_NOW', 'BSI_SB_RETAIL_NOW', 'BSI_SB_SALES_NOW'} <= set(out):
        raise ValueError('통계표를 찾지 못함')
    return out


def label(c):
    names = {v: k for k, v in PARTS.items() if v}
    who, rest = ('소상공인', c[6:]) if c.startswith('BSI_SB') else ('전통시장', c[6:])
    kind = '체감' if c.endswith('_NOW') else '전망'
    part = names.get(rest.rsplit('_', 1)[0], '')
    return (f'{who} {part} {kind} BSI'.replace('  ', ' '), '지수(100=보합)', SRC)


def main():
    con = connect(DB)
    try:
        cols = nara()
    except SystemExit as e:  # GitHub 서버에서는 접속이 안 될 때가 있음. 최신 값은 아래 보고서에서 나오므로 이미 쌓인 DB 가 있으면 계속한다
        if not get_meta(con, 'reports'):
            raise
        print(f'  e-나라지표 건너뜀: {e}')
        cols = {}
    done = set(filter(None, get_meta(con, 'reports').split(',')))
    # 보고서 값이 이미 있는 칸은 그대로 두고 빈칸만 채운다
    save(con, cols, {c: label(c) for c in cols}, only_new=True)
    failed = []
    for ym, seq in sorted(reports()):
        if ym < (2026, 1) or seq in done:  # 이전 호는 양식이 다름
            continue
        try:
            vals = report_values(ym, seq)
        except ValueError as e:
            failed.append(f'{ym[0]}-{ym[1]:02d}: {e}')
            continue
        save(con, vals, {c: label(c) for c in vals})
        done.add(seq)
    set_meta(con, 'reports', ','.join(sorted(done, key=int)))
    finish(con, DB)
    if failed:
        raise SystemExit('보고서를 읽지 못함 - ' + '; '.join(failed))


if __name__ == '__main__':
    main()
