// 파일을 바꿀 때마다 올려서 브라우저 캐시 대신 새 파일을 받게 한다 (index.html의 ?v= 와 같이 맞출 것)
const VERSION = '20261228e';

// ===== 데이터(DB) =====
// data/<이름>.db 를 페이지에 필요한 것만 받아 온다. 이름의 '_' 뒤가 주기(daily/weekly/monthly/quarterly).
//   fred_*    : FRED (scripts/fred/build_fred_db.py) — 칼럼 = FRED 티커
const FRED_D = 'fred_daily';
const FRED_W = 'fred_weekly';
const FRED_M = 'fred_monthly';
const FRED_Q = 'fred_quarterly';
//   bea_*     : BEA 품목별 PCE 물가 (scripts/bea/build_bea_pce_db.py) — 칼럼 = BEA 시리즈 코드. 줄 구성은 js/pce-items.js
const BEA_M = 'bea_monthly';
//   korea_*   : 한국 지표 (scripts/korea/build_korea_db.py) — 연령별 자영업자 등 연평균
const KOREA_A = 'korea_annual';
// OECD 33개국 자영업자 비중·명목 GDP (scripts/korea/build_oecd_db.py)
const OECD_A = 'oecd_annual';
// 업종별 상용·비임금근로자, 매년 상반기 값 (scripts/korea/build_industry_db.py)
const KORIND_A = 'korind_annual';
// 신용카드 이용 (한국은행 ECOS 601Y003, scripts/korea/build_card_db.py) — 칼럼 = CARD_<ECOS 항목코드>
const KRCARD_M = 'krcard_monthly';
// 한국 소비 지표 (scripts/korea/build_{nowcast,ccsi,sbiz,greenbook}_db.py)
const NOWCAST_W = 'krnowcast_weekly'; // 국가데이터처 나우캐스트 신용카드 이용금액, 2020년 1월=100
const CCSI_M = 'krccsi_monthly'; // 한국은행 소비자동향조사 (ECOS 511Y002)
const SBIZ_M = 'krsbiz_monthly'; // 소상공인시장 경기동향조사 BSI
const GREEN_M = 'krgreenbook_monthly'; // 재정경제부 최근 경제동향(그린북) 속보 지표
//   mfg_*     : FRED 항목별 DB (HYANGKI-LEE/fred 의 build_db.py → output/db/*.db). 복사하지 않고 public 리포에서 바로 읽음
//               세로형(series_id, date, value)이라 LONG_DB 로 주소·테이블을 지정. 칼럼 = FRED 티커
//               DB는 fred 리포의 data 브랜치에 있음 (평일 07:00 KST GitHub Actions가 갱신, 이력 없이 덮어씀)
//               raw.githubusercontent.com 은 5분 캐시라 갱신 후 몇 분 뒤 반영
//               빠르게 받으려고 압축본(.db.gz, build_db.py가 자동 생성)을 받아 워커에서 풀고,
//               페이지 설정(차트·패널)에 쓰인 티커만 꺼내 변환한다 (seriesFor)
const FRED_REPO_DB = 'https://raw.githubusercontent.com/HYANGKI-LEE/fred/data/output/db/';
//   fin_*     : 같은 방식. Financial Indicators DB (S&P500 등. SP500 1990~2016은 인포맥스로 채운 값)
//   nyfed_*   : 같은 방식. NY Fed 가계신용 보고서(HHDC) DB — fred 리포 nyfed_hhdc.py, 티커 = P<쪽>_<항목> (FRED 아님)
const MFG_M = 'mfg_monthly';
const FIN_D = 'fin_daily';
const HHDC_Q = 'nyfed_quarterly';
const LONG_DB = {
  mfg_monthly: { url: `${FRED_REPO_DB}us_macro_PBA_manufacturing.db.gz`, obs: 'obs_monthly' },
  fin_daily: { url: `${FRED_REPO_DB}us_macro_MBF_financial_indicator.db.gz`, obs: 'obs_daily' },
  nyfed_quarterly: { url: `${FRED_REPO_DB}nyfed_household_credit.db.gz`, obs: 'obs_quarterly' },
  // NIPA(BEA 국민계정) 하위 카테고리별 DB. 이름의 '_' 뒤가 주기여야 해서 <약어>_quarterly
  gdp_quarterly: { url: `${FRED_REPO_DB}us_macro_NIPA_GDP_GNP.db.gz`, obs: 'obs_quarterly' },
  pio_quarterly: { url: `${FRED_REPO_DB}us_macro_NIPA_Personal_Income_Outlays.db.gz`, obs: 'obs_quarterly' },
  dca_quarterly: { url: `${FRED_REPO_DB}us_macro_NIPA_Domestic_Capital_Account.db.gz`, obs: 'obs_quarterly' },
  exp_quarterly: { url: `${FRED_REPO_DB}us_macro_NIPA_Foreign_Transactions_Exports.db.gz`, obs: 'obs_quarterly' },
  imp_quarterly: { url: `${FRED_REPO_DB}us_macro_NIPA_Foreign_Transactions_Imports.db.gz`, obs: 'obs_quarterly' },
  gov_quarterly: { url: `${FRED_REPO_DB}us_macro_NIPA_Govt_Receipts_Expenditures.db.gz`, obs: 'obs_quarterly' },
  gdi_quarterly: { url: `${FRED_REPO_DB}us_macro_NIPA_GDI.db.gz`, obs: 'obs_quarterly' },
  z1hh_quarterly: { url: `${FRED_REPO_DB}us_macro_Z1_Households_BS.db.gz`, obs: 'obs_quarterly' },
  z1nfc_quarterly: { url: `${FRED_REPO_DB}us_macro_Z1_Nonfin_Corp_BS.db.gz`, obs: 'obs_quarterly' },
  // H.8 은행 DB 하나를 주기별 표로 나눠 읽음 (워커가 같은 주소는 한 번만 받음)
  h8_weekly: { url: `${FRED_REPO_DB}us_macro_banks.db.gz`, obs: 'obs_weekly' },
  h8_monthly: { url: `${FRED_REPO_DB}us_macro_banks.db.gz`, obs: 'obs_monthly' },
  h8_quarterly: { url: `${FRED_REPO_DB}us_macro_banks.db.gz`, obs: 'obs_quarterly' },
  h8_annual: { url: `${FRED_REPO_DB}us_macro_banks.db.gz`, obs: 'obs_annual' },
};
const freqOf = (table) => table.split('_')[1];

// ===== 시리즈 정의 =====
// 열 찾기: exact(칼럼명 완전 일치) 또는 prefix(칼럼명 시작 일치). splice: 여러 칼럼을 이어 붙임(뒤가 우선).
// table: 이 시리즈만 다른 DB에서 가져올 때 (기본은 차트의 table).
// 색: key → css의 --s-<key>(국가 색), color → css 토큰 직접 지정, other → 회색 선(dash로 구분).
// hidden: 기본으로 숨김(범례 클릭으로 표시), step: 계단식 선, since: 이 연도부터만 사용, bar: 이 시리즈만 막대,
// monthly: 일별 값을 월별(그 달 마지막 값)로 바꿈, transform: 'diff' → 전기 대비 증감, 'yoy' → 전년동기비(%), 'mom' → 전기비(%),
// 'yoy52' → 52주 전 대비(%, 주간 자료용). ma: N → 먼저 최근 N개 평균으로 바꾼 뒤 가공(빈칸이 있으면 비움).
// div: 같은 DB의 다른 칼럼으로 나눔(비율), scale: 값에 곱함(예: 0.001 → 백만 달러를 십억 달러로).
// calc: 여러 칼럼을 분기 단위로 맞춰 계산 { inputs: [Q(칼럼, DB, 'last'|'mean')], fn: (a, b, ...) => 값 },
// shiftYears: 날짜를 N년 뒤로 옮김(선행 지표), right: 오른쪽 축(차트의 unit2),
// indexTo: 'YYYY-MM-DD' 그 날짜 값을 100으로 한 지수.
// zscore: 'YYYY-MM-DD' 그 날짜 이후 평균·표준편차로 표준화(z-score). zavg: [칼럼...] 각 칼럼 z-score의 평균(모두 있는 달만).
// minus: 같은 DB의 다른 칼럼을 같은 가공(transform 등)을 거쳐 뺌 (예: 수주 YoY − 재고 YoY 갭, %p).
// 차트 compare: { base: 'YYYY-MM-DD' } → 시리즈(defs)를 항목으로, 기준 분기와 최근 분기 값을 막대로 비교.
const BASE = { color: '--base-rate', step: true };
// 미국 기준금리: 08.12.16 이전은 단일 목표치(DFEDTAR), 이후는 목표 범위 상단(DFEDTARU)
const FED_UPPER = { ...BASE, label: '기준금리(상단)', table: FRED_D, splice: ['DFEDTAR', 'DFEDTARU'] };
// 분기 차트용 기준금리: 실효 연방기금금리 분기 평균 (엑셀 Main(분기)와 같은 BOGZ1FL072052006Q), 오른쪽 축
const FFR_Q = { color: '--base-rate', label: '기준금리(우)', table: FRED_Q, exact: 'BOGZ1FL072052006Q', right: true };
// calc 입력 칼럼 (기본: FRED 분기, 분기 마지막 값)
const Q = (col, table = FRED_Q, agg = 'last') => ({ col, table, agg });

// Census M3 Table 2 (Value of Manufacturers' New Orders for Industry Groups) 행 순서. [티커(SA), 이름, 원문, 들여쓰기, 따로 묶음]
// 맨 위 근원 자본재 수주는 Table 2에 없는 행 (용도별 분류, 시장이 가장 주목하는 설비투자 선행지표). 'top' 행 아래에 구분선
const TABLE2 = [
  ['NEWORDER', '근원 자본재 수주', 'Nondefense capital goods excluding aircraft (core capital goods) - Table 2 외', 0, 'top'],
  ['AMTMNO', '제조업 전체', 'All manufacturing industries', 0],
  ['AMXTNO', '운송장비 제외', 'Excluding transportation', 1],
  ['AMXDNO', '국방 제외', 'Excluding defense', 1],
  ['AMTUNO', '수주잔고 보유 업종', 'With unfilled orders', 1],
  ['DGORDER', '내구재', 'Durable goods industries', 0],
  ['A31SNO', '1차 금속', 'Primary metals', 1],
  ['A31ANO', '철강', 'Iron and steel mills', 2],
  ['AANMNO', '알루미늄·비철금속', 'Aluminum and nonferrous metals', 2],
  ['A31CNO', '주철 주조', 'Ferrous metal foundries', 2],
  ['A32SNO', '금속가공', 'Fabricated metal products', 1],
  ['A33SNO', '기계', 'Machinery', 1],
  ['A33CNO', '건설기계', 'Construction machinery', 2],
  ['A33DNO', '광업·유전·가스전 기계', 'Mining, oil field, and gas field machinery', 2],
  ['A33ENO', '산업기계', 'Industrial machinery', 2],
  ['A33GNO', '사진장비', 'Photographic equipment', 2],
  ['A33HNO', '공조·냉동장비', 'Ventilation, heating, air-conditioning, and refrigeration equipment', 2],
  ['A33INO', '금속가공기계', 'Metalworking machinery', 2],
  ['ATGPNO', '터빈·발전기·동력전달장비', 'Turbines, generators, and other power transmission equipment', 2],
  ['A33MNO', '운반·하역장비', 'Material handling equipment', 2],
  ['A34SNO', '컴퓨터·전자', 'Computers and electronic products', 1],
  ['A34ANO', '컴퓨터', 'Computers', 2],
  ['A34DNO', '통신장비(비국방)', 'Nondefense communications equipment', 2],
  ['A34ENO', '통신장비(국방)', 'Defense communications equipment', 2],
  ['A34HNO', '전자부품', 'Electronic components', 2],
  ['A34INO', '탐색·항법장비(비국방)', 'Nondefense search and navigation equipment', 2],
  ['A34JNO', '탐색·항법장비(국방)', 'Defense search and navigation equipment', 2],
  ['A34KNO', '전자의료·계측·제어기기', 'Electromedical, measuring, and control instruments', 2],
  ['A35SNO', '전기장비·가전·부품', 'Electrical equipment, appliances, and components', 1],
  ['A35ANO', '조명장비', 'Electric lighting equipment', 2],
  ['A35BNO', '가전', 'Household appliances', 2],
  ['A35CNO', '전기장비', 'Electrical equipment', 2],
  ['A36SNO', '운송장비', 'Transportation equipment', 1],
  ['ABTPNO', '자동차 차체·부품·트레일러', 'Motor vehicle bodies, parts, and trailers', 2],
  ['ANAPNO', '항공기·부품(비국방)', 'Nondefense aircraft and parts', 2],
  ['ADAPNO', '항공기·부품(국방)', 'Defense aircraft and parts', 2],
  ['A36ZNO', '선박', 'Ships and boats', 2],
  ['A37SNO', '가구', 'Furniture and related products', 1],
  ['AMNMNO', '비내구재', 'Nondurable goods industries', 0],
];
const SLOTS = 7; // css --slot-1 ~ --slot-7

// BEA 국민계정(NIPA) 발표표, 확장판(Table 1.5.x) 62줄. FRED release 53 표 구조 그대로.
// NIPA_LINES: [항목명, 단계(0~6), 영문 이름, 새 줄(1.1.x 기본표에 없는 세부 → 처음엔 접힘)]
// 세 표가 같은 62줄 구조라 항목명·단계·영문 이름은 공유하고, 표마다 'DB 약어:티커' 만 다르다 (null = BEA가 값을 내지 않는 줄).
const NIPA_LINES = [
  ['국내총생산 (GDP)', 0, 'Gross domestic product'],
  ['개인소비지출', 1, 'Personal consumption expenditures'],
  ['상품', 2, 'Goods'],
  ['내구재', 3, 'Durable goods'],
  ['자동차·부품', 4, 'Motor vehicles and parts', 1],
  ['가구·가전', 4, 'Furnishings and durable household equipment', 1],
  ['레저용품·차량', 4, 'Recreational goods and vehicles', 1],
  ['기타 내구재', 4, 'Other durable goods', 1],
  ['비내구재', 3, 'Nondurable goods'],
  ['식료품 (가정용)', 4, 'Food and beverages purchased for off-premises consumption', 1],
  ['의류·신발', 4, 'Clothing and footwear', 1],
  ['휘발유·에너지', 4, 'Gasoline and other energy goods', 1],
  ['기타 비내구재', 4, 'Other nondurable goods', 1],
  ['서비스', 2, 'Services'],
  ['가계 서비스 지출', 3, 'Household consumption expenditures (for services)', 1],
  ['주거·공공요금', 4, 'Housing and utilities', 1],
  ['의료', 4, 'Health care', 1],
  ['운송 서비스', 4, 'Transportation services', 1],
  ['여가 서비스', 4, 'Recreation services', 1],
  ['외식·숙박', 4, 'Food services and accommodations', 1],
  ['금융·보험', 4, 'Financial services and insurance', 1],
  ['기타 서비스', 4, 'Other services', 1],
  ['비영리단체 최종소비', 3, 'Final consumption expenditures of nonprofit institutions serving households (NPISHs)', 1],
  ['비영리단체 총산출', 4, 'Gross output of nonprofit institutions', 1],
  ['(차감) 비영리단체 판매수입', 4, 'Less: Receipts from sales of goods and services by nonprofit institutions', 1],
  ['민간총투자', 1, 'Gross private domestic investment'],
  ['고정투자', 2, 'Fixed investment'],
  ['비주거', 3, 'Nonresidential'],
  ['구조물', 4, 'Structures'],
  ['장비', 4, 'Equipment'],
  ['정보처리장비', 5, 'Information processing equipment', 1],
  ['컴퓨터·주변기기', 6, 'Computers and peripheral equipment', 1],
  ['기타', 6, 'Other', 1],
  ['산업장비', 5, 'Industrial equipment', 1],
  ['운송장비', 5, 'Transportation equipment', 1],
  ['기타 장비', 5, 'Other equipment', 1],
  ['지식재산', 4, 'Intellectual property products'],
  ['소프트웨어', 5, 'Software', 1],
  ['연구개발 (R&D)', 5, 'Research and development', 1],
  ['엔터테인먼트·예술 원본', 5, 'Entertainment, literary, and artistic originals', 1],
  ['주거', 3, 'Residential'],
  ['재고 변동', 2, 'Change in private inventories'],
  ['농업', 3, 'Farm', 1],
  ['비농업', 3, 'Nonfarm', 1],
  ['순수출', 1, 'Net exports of goods and services'],
  ['수출', 2, 'Exports'],
  ['상품', 3, 'Goods'],
  ['서비스', 3, 'Services'],
  ['수입', 2, 'Imports'],
  ['상품', 3, 'Goods'],
  ['서비스', 3, 'Services'],
  ['정부 소비·투자', 1, 'Government consumption expenditures and gross investment'],
  ['연방', 2, 'Federal'],
  ['국방', 3, 'National defense'],
  ['소비지출', 4, 'Consumption expenditures', 1],
  ['투자', 4, 'Gross investment', 1],
  ['비국방', 3, 'Nondefense'],
  ['소비지출', 4, 'Consumption expenditures', 1],
  ['투자', 4, 'Gross investment', 1],
  ['주·지방', 2, 'State and local'],
  ['소비지출', 3, 'Consumption expenditures', 1],
  ['투자', 3, 'Gross investment', 1],
];
// 행: [줄 번호, 티커, DB, 항목명, 단계, 영문 이름, 새 줄]
const nipaRows = (cells) => cells.map((c, i) => {
  const [name, level, en, isNew] = NIPA_LINES[i];
  const [db, t] = c ? c.split(':') : [null, null];
  return [i + 1, t, db && `${db}_quarterly`, name, level, en, !!isNew];
});
// 1.5.1 실질 변동률 (재고 변동·순수출은 BEA가 변동률을 내지 않음)
const NIPA_151 = nipaRows([
  'gdp:A191RL1Q225SBEA', 'pio:DPCERL1Q225SBEA', 'pio:DGDSRL1Q225SBEA', 'pio:DDURRL1Q225SBEA', 'pio:DMOTRL1Q225SBEA', 'pio:DFDHRL1Q225SBEA',
  'pio:DREQRL1Q225SBEA', 'pio:DODGRL1Q225SBEA', 'pio:DNDGRL1Q225SBEA', 'pio:DFXARL1Q225SBEA', 'pio:DCLORL1Q225SBEA', 'pio:DGOERL1Q225SBEA',
  'pio:DONGRL1Q225SBEA', 'pio:DSERRL1Q225SBEA', 'pio:DHCERL1Q225SBEA', 'pio:DHUTRL1Q225SBEA', 'pio:DHLCRL1Q225SBEA', 'pio:DTRSRL1Q225SBEA',
  'pio:DRCARL1Q225SBEA', 'pio:DFSARL1Q225SBEA', 'pio:DIFSRL1Q225SBEA', 'pio:DOTSRL1Q225SBEA', 'pio:DNPIRL1Q225SBEA', 'pio:DNPERL1Q225SBEA',
  'pio:DNPSRL1Q225SBEA', 'dca:A006RL1Q225SBEA', 'dca:A007RL1Q225SBEA', 'dca:A008RL1Q225SBEA', 'dca:A009RL1Q225SBEA', 'dca:Y033RL1Q225SBEA',
  'dca:Y034RL1Q225SBEA', 'dca:B935RL1Q225SBEA', 'dca:A937RL1Q225SBEA', 'dca:A680RL1Q225SBEA', 'dca:A681RL1Q225SBEA', 'dca:A862RL1Q225SBEA',
  'dca:Y001RL1Q225SBEA', 'dca:B985RL1Q225SBEA', 'dca:Y006RL1Q225SBEA', 'dca:Y020RL1Q225SBEA', 'dca:A011RL1Q225SBEA', null,
  null, null, null, 'exp:A020RL1Q158SBEA', 'exp:A253RL1Q225SBEA', 'exp:A646RL1Q225SBEA',
  'imp:A021RL1Q158SBEA', 'imp:A255RL1Q225SBEA', 'imp:A656RL1Q225SBEA', 'gov:A822RL1Q225SBEA', 'gov:A823RL1Q225SBEA', 'gov:A824RL1Q225SBEA',
  'gov:A997RL1Q225SBEA', 'gov:A788RL1Q225SBEA', 'gov:A825RL1Q225SBEA', 'gov:A542RL1Q225SBEA', 'gov:A798RL1Q225SBEA', 'gov:A829RL1Q225SBEA',
  'gov:A991RL1Q225SBEA', 'gov:A799RL1Q225SBEA',
]);
// 1.5.2 실질 성장률 기여도
const NIPA_152 = nipaRows([
  'gdp:A191RL1Q225SBEA', 'pio:DPCERY2Q224SBEA', 'pio:DGDSRY2Q224SBEA', 'pio:DDURRY2Q224SBEA', 'pio:DMOTRY2Q224SBEA', 'pio:DFDHRY2Q224SBEA',
  'pio:DREQRY2Q224SBEA', 'pio:DODGRY2Q224SBEA', 'pio:DNDGRY2Q224SBEA', 'pio:DFXARY2Q224SBEA', 'pio:DCLORY2Q224SBEA', 'pio:DGOERY2Q224SBEA',
  'pio:DONGRY2Q224SBEA', 'pio:DSERRY2Q224SBEA', 'pio:DHCERY2Q224SBEA', 'pio:DHUTRY2Q224SBEA', 'pio:DHLCRY2Q224SBEA', 'pio:DTRSRY2Q224SBEA',
  'pio:DRCARY2Q224SBEA', 'pio:DFSARY2Q224SBEA', 'pio:DIFSRY2Q224SBEA', 'pio:DOTSRY2Q224SBEA', 'pio:DNPIRY2Q224SBEA', 'pio:DNPERY2Q224SBEA',
  'pio:DNPSRY2Q224SBEA', 'dca:A006RY2Q224SBEA', 'dca:A007RY2Q224SBEA', 'dca:A008RY2Q224SBEA', 'dca:A009RY2Q224SBEA', 'gdp:Y033RY2Q224SBEA',
  'gdp:Y034RY2Q224SBEA', 'dca:B935RY2Q224SBEA', 'dca:A937RY2Q224SBEA', 'dca:A680RY2Q224SBEA', 'dca:A681RY2Q224SBEA', 'dca:A862RY2Q224SBEA',
  'gdp:Y001RY2Q224SBEA', 'dca:B985RY2Q224SBEA', 'gdp:Y006RY2Q224SBEA', 'gdp:Y020RY2Q224SBEA', 'dca:A011RY2Q224SBEA', 'dca:A014RY2Q224SBEA',
  'dca:B018RY2Q224SBEA', 'dca:A015RY2Q224SBEA', 'exp:A019RY2Q224SBEA', 'exp:A020RY2Q224SBEA', 'exp:A253RY2Q224SBEA', 'exp:A646RY2Q224SBEA',
  'imp:A021RY2Q224SBEA', 'imp:A255RY2Q224SBEA', 'imp:A656RY2Q224SBEA', 'gov:A822RY2Q224SBEA', 'gov:A823RY2Q224SBEA', 'gov:A824RY2Q224SBEA',
  'gov:A997RY2Q224SBEA', 'gov:A788RY2Q224SBEA', 'gov:A825RY2Q224SBEA', 'gov:A542RY2Q224SBEA', 'gov:A798RY2Q224SBEA', 'gov:A829RY2Q224SBEA',
  'gov:A991RY2Q224SBEA', 'gov:A799RY2Q224SBEA',
]);
// 1.5.5 명목 GDP
const NIPA_155 = nipaRows([
  'gdp:GDP', 'pio:PCEC', 'pio:DGDSRC1Q027SBEA', 'pio:PCDG', 'pio:DMOTRC1Q027SBEA', 'pio:DFDHRC1Q027SBEA',
  'pio:DREQRC1Q027SBEA', 'pio:DODGRC1Q027SBEA', 'pio:PCND', 'pio:DFXARC1Q027SBEA', 'pio:DCLORC1Q027SBEA', 'pio:DGOERC1Q027SBEA',
  'pio:DONGRC1Q027SBEA', 'pio:PCESV', 'pio:DHCERC1Q027SBEA', 'pio:DHUTRC1Q027SBEA', 'pio:DHLCRC1Q027SBEA', 'pio:DTRSRC1Q027SBEA',
  'pio:DRCARC1Q027SBEA', 'pio:DFSARC1Q027SBEA', 'pio:DIFSRC1Q027SBEA', 'pio:DOTSRC1Q027SBEA', 'pio:DNPIRC1Q027SBEA', 'pio:DNPERC1Q027SBEA',
  'pio:DNPSRC1Q027SBEA', 'dca:GPDI', 'dca:FPI', 'dca:PNFI', 'dca:B009RC1Q027SBEA', 'dca:Y033RC1Q027SBEA',
  'dca:Y034RC1Q027SBEA', 'dca:B935RC1Q027SBEA', 'dca:A937RC1Q027SBEA', 'dca:A680RC1Q027SBEA', 'dca:A681RC1Q027SBEA', 'dca:A862RC1Q027SBEA',
  'dca:Y001RC1Q027SBEA', 'dca:B985RC1Q027SBEA', 'dca:Y006RC1Q027SBEA', 'dca:Y020RC1Q027SBEA', 'dca:PRFI', 'gdp:CBI',
  'dca:B018RC1Q027SBEA', 'dca:A015RC1Q027SBEA', 'exp:NETEXP', 'exp:EXPGS', 'exp:A253RC1Q027SBEA', 'exp:A646RC1Q027SBEA',
  'imp:IMPGS', 'imp:A255RC1Q027SBEA', 'imp:B656RC1Q027SBEA', 'gov:GCE', 'gov:FGCE', 'gov:FDEFX',
  'gov:A997RC1Q027SBEA', 'gov:DGI', 'gov:FNDEFX', 'gov:A542RC1Q027SBEA', 'gov:NDGI', 'gov:SLCE',
  'gov:A991RC1Q027SBEA', 'gov:SLINV',
]);
// 1.5.5 에서 수준이 음수가 될 수 있어 증가율(%)이 의미 없는 줄 (재고 변동·농업·비농업, 순수출)
const NIPA_NO_PCT = new Set([42, 43, 44, 45]);
// 1.4.1 실질 GDP·국내총구매·최종판매 변동률. 8줄(민간 국내구매자 최종판매)이 흔히 말하는 Core GDP
const NIPA_141 = [
  [1, 'A191RL1Q225SBEA', 'gdp_quarterly', '국내총생산 (GDP)', 1, 'Gross domestic product'],
  [2, 'A020RL1Q158SBEA', 'exp_quarterly', '(차감) 수출', 1, 'Less: Exports of goods and services'],
  [3, 'A021RL1Q158SBEA', 'imp_quarterly', '(가산) 수입', 1, 'Plus: Imports of goods and services'],
  [4, 'A712RL1Q225SBEA', 'gdp_quarterly', '= 국내총구매', 1, 'Equals: Gross domestic purchases'],
  [5, null, null, '(차감) 재고 변동', 1, 'Less: Change in private inventories'],
  [6, 'A713RL1Q225SBEA', 'gdp_quarterly', '= 국내구매자 최종판매', 1, 'Equals: Final sales to domestic purchasers'],
  [7, 'A190RL1Q225SBEA', 'gdp_quarterly', '국내생산물 최종판매', 1, 'Final sales of domestic product'],
  [8, 'PB0000031Q225SBEA', 'gdp_quarterly', '민간 국내구매자 최종판매 (Core GDP)', 1, 'Final sales to private domestic purchasers'],
  [9, 'A712RP1Q027SBEA', 'gdp_quarterly', '국내총구매 (명목)', 1, 'Gross domestic purchases, current dollars'],
  [10, 'A713RP1Q027SBEA', 'gdp_quarterly', '국내구매자 최종판매 (명목)', 1, 'Final sales to domestic purchasers, current dollars'],
  [11, 'PA0000031Q225SBEA', 'gdp_quarterly', '민간 국내구매자 최종판매 (명목)', 1, 'Final sales to private domestic purchasers, current dollars'],
];
// 1.10 소득 측 GDP (GDI). 단계는 BEA 원표 위계
const NIPA_110 = [
  ['GDI', '국내총소득 (GDI)', 0, 'Gross domestic income'],
  ['GDICOMP', '피용자보수', 1, 'Compensation of employees, paid'],
  ['A4102C1Q027SBEA', '임금·급여', 2, 'Wages and salaries'],
  ['W270RC1Q027SBEA', '국내 거주자', 3, 'To persons'],
  ['B4189C1Q027SBEA', '해외 거주자', 3, 'To the rest of the world'],
  ['A038RC1Q027SBEA', '임금 외 보수 (사회보험 등)', 2, 'Supplements to wages and salaries'],
  ['GDITAXES', '생산·수입세', 1, 'Taxes on production and imports'],
  ['GDISUBS', '(차감) 보조금', 1, 'Less: Subsidies'],
  ['GDINOS', '순영업잉여', 1, 'Net operating surplus'],
  ['W260RC1Q027SBEA', '민간 기업', 2, 'Private enterprises'],
  ['W272RC1Q027SBEA', '순이자 등', 3, 'Net interest and miscellaneous payments, domestic industries'],
  ['B029RC1Q027SBEA', '기업 경상이전 (순)', 3, 'Business current transfer payments (net)'],
  ['PROPINC', '자영업자 소득', 3, "Proprietors' income with inventory valuation and capital consumption adjustments"],
  ['RENTIN', '개인 임대소득', 3, 'Rental income of persons with capital consumption adjustment'],
  ['A445RC1Q027SBEA', '국내 기업이익', 3, 'Corporate profits with inventory valuation and capital consumption adjustments, domestic industries'],
  ['A054RC1Q027SBEA', '법인세', 4, 'Taxes on corporate income'],
  ['W273RC1Q027SBEA', '세후 이익', 4, 'Profits after tax with inventory valuation and capital consumption adjustments'],
  ['A449RC1Q027SBEA', '순배당', 5, 'Net dividends'],
  ['W274RC1Q027SBEA', '사내유보 이익', 5, 'Undistributed corporate profits with inventory valuation and capital consumption adjustments'],
  ['A108RC1Q027SBEA', '정부기업 경상잉여', 2, 'Current surplus of government enterprises'],
  ['COFC', '고정자본소모', 1, 'Consumption of fixed capital'],
  ['A024RC1Q027SBEA', '민간', 2, 'Private'],
  ['A264RC1Q027SBEA', '정부', 2, 'Government'],
  ['A030RC1Q027SBEA', '통계적 불일치', 1, 'Statistical discrepancy'],
].map(([t, name, level, en], i) => [i + 1, t, 'gdi_quarterly', name, level, en]);
// Z.1 S1M.b 가계·비영리단체 대차대조표 (연준 Financial Accounts). 43줄부터 참고 항목. [티커, 항목명, 단계, 영문, 처음에 접힘]
const Z1_S1MB = [
  ['TABSHNO', '자산', 0, 'Households and nonprofit organizations; total assets'],
  ['BOGZ1LM152010005Q', '비금융자산', 1, 'Households and nonprofit organizations; nonfinancial assets'],
  ['HNOREMV', '부동산', 2, 'Households and nonprofit organizations; real estate at market value'],
  ['HOOREVLMHMV', '가계 (자가 주택 등)', 3, 'Households; owner-occupied real estate including vacant land and mobile homes at market value', 1],
  ['NOREMV', '비영리단체', 3, 'Nonprofit organizations; real estate at market value', 1],
  ['BOGZ1LM165015205Q', '장비 (비영리)', 2, 'Nonprofit organizations; equipment, current cost basis'],
  ['BOGZ1LM165013765Q', '지식재산 (비영리)', 2, 'Nonprofit organizations; nonresidential intellectual property products, current cost basis'],
  ['BOGZ1LM155111005Q', '내구소비재', 2, 'Households and nonprofit organizations; consumer durable goods, current cost basis'],
  ['TFAABSHNO', '금융자산', 1, 'Households and nonprofit organizations; total financial assets'],
  ['CDCABSHNO', '요구불예금·현금', 2, 'Households and nonprofit organizations; checkable deposits and currency; asset'],
  ['TSDABSHNO', '정기·저축성 예금', 2, 'Households and nonprofit organizations; total time and savings deposits; asset'],
  ['BOGZ1LM153030505Q', '기타 예금', 2, 'Households and nonprofit organizations; other deposits; asset'],
  ['BOGZ1LM154022005Q', '채권', 2, 'Households and nonprofit organizations; debt securities; asset'],
  ['BOGZ1LM153061105Q', '국채', 3, 'Households and nonprofit organizations; Treasury securities; asset', 1],
  ['BOGZ1LM153061705Q', '정부기관·GSE 채권', 3, 'Households and nonprofit organizations; agency- and GSE-backed securities; asset', 1],
  ['BOGZ1LM153062005Q', '지방채', 3, 'Households and nonprofit organizations; municipal securities; asset', 1],
  ['BOGZ1LM153063005Q', '회사채·외국채', 3, 'Households and nonprofit organizations; corporate and foreign bonds; asset', 1],
  ['HNOLA', '대출채권', 2, 'Households and nonprofit organizations; loans; asset'],
  ['NOCCSLA', '학자금 대출 (비영리)', 3, 'Nonprofit organizations; consumer credit, student loans; asset', 1],
  ['MABSHNO', '모기지', 3, 'Households and nonprofit organizations; total mortgages; asset', 1],
  ['BOGZ1FL153069005Q', '기타 대출', 3, 'Households and nonprofit organizations; other loans and advances; asset', 1],
  ['HNOCEA', '주식', 2, 'Households and nonprofit organizations; corporate equities; asset'],
  ['BOGZ1LM153081115Q', '기타 지분 (비상장 사업체 등)', 2, 'Households and nonprofit organizations; other equity; asset (IMA)'],
  ['MMFSABSHNO', 'MMF', 2, 'Households and nonprofit organizations; money market fund shares; asset'],
  ['HNOMFSA', '뮤추얼펀드', 2, 'Households and nonprofit organizations; mutual fund shares; asset'],
  ['BOGZ1LM153064705Q', '헤지펀드', 2, 'Households and nonprofit organizations; hedge fund shares; asset'],
  ['BOGZ1LM153064505Q', '사모대출펀드', 2, 'Households and nonprofit organizations; private debt fund shares; asset'],
  ['LIRABSHNO', '생명보험 준비금', 2, 'Households and nonprofit organizations; life insurance reserves; asset'],
  ['HNOPFAQ027S', '연금 수급권', 2, 'Households and nonprofit organizations; pension entitlements; asset'],
  ['BOGZ1FL163070005Q', '매출채권 (비영리)', 2, 'Nonprofit organizations; grants and trade receivables; asset'],
  ['MAABSHNO', '기타 자산', 2, 'Households and nonprofit organizations; total miscellaneous assets'],
  ['TLBSHNO', '부채', 0, 'Households and nonprofit organizations; total liabilities'],
  ['MSLBSHNO', '지방채 (비영리)', 1, 'Nonprofit organizations; municipal securities; liability'],
  ['HNOLL', '대출', 1, 'Households and nonprofit organizations; loans; liability'],
  ['BLNECLBSHNO', '예금기관 기타 대출', 2, 'Households and nonprofit organizations; depository institution loans n.e.c.; liability'],
  ['CCLBSHNO', '소비자신용', 2, 'Households and nonprofit organizations; consumer credit; liability'],
  ['HMLBSHNO', '주택담보대출 (1~4가구)', 2, 'Households and nonprofit organizations; one-to-four-family residential mortgages; liability'],
  ['CMLBSHNO', '상업용 모기지 (비영리)', 2, 'Nonprofit organizations; commercial mortgages; liability'],
  ['OLALBSHNO', '기타 대출', 2, 'Households and nonprofit organizations; other loans and advances; liability'],
  ['BOGZ1FL163170005Q', '매입채무 (비영리)', 1, 'Nonprofit organizations; trade payables; liability'],
  ['DULIPLBSHNO', '미납 생명보험료', 1, 'Life insurance companies, general accounts; deferred and unpaid life insurance premiums; asset'],
  ['TNWBSHNO', '순자산', 0, 'Households and nonprofit organizations; net worth'],
  ['ASIRAL', 'IRA 잔액', 0, 'All sectors; IRAs; liability'],
  ['HNOA529P', '529 플랜 자산', 0, 'Households and nonprofit organizations; assets in 529 plans'],
  ['HNOA529SP', '저축형', 1, 'Households and nonprofit organizations; assets in 529 savings plans', 1],
  ['HNOA529PPP', '선납형', 1, 'Households and nonprofit organizations; assets in 529 pre-paid plans', 1],
  ['BOGZ1LM155012605Q', '주거용 구조물 (현재원가)', 0, 'Households and nonprofit organizations; residential structures, current cost basis'],
  ['BOGZ1LM155012665Q', '가계', 1, 'Households; residential structures, current cost basis', 1],
  ['BOGZ1LM165012665Q', '비영리단체', 1, 'Nonprofit organizations; residential structures, current cost basis', 1],
  ['BOGZ1LM165013665Q', '비주거용 구조물 (비영리)', 0, 'Nonprofit organizations; nonresidential structures, current cost basis'],
  ['HNODPI', '가처분소득', 0, 'Households and nonprofit organizations; disposable personal income'],
  ['HNONWPDPI', '가처분소득 대비 순자산 (%)', 0, 'Households and nonprofit organizations; net worth as a percentage of disposable personal income'],
  ['OEHRENWBSHNO', '주택 순자산 (자가 보유분)', 0, 'Households; owners\' equity in real estate'],
  ['HOEREPHRE', '주택가치 대비 순자산 (%)', 0, 'Households; owners\' equity in real estate as a percentage of household real estate'],
].map(([t, name, level, en, isNew], i) => [i + 1, t, 'z1hh_quarterly', name, level, en, !!isNew]);
// Z.1 S11.1.b 비금융기업 대차대조표 (예전 표 번호 B.103). 47줄부터 참고 항목. [티커, 항목명, 단계, 영문, 처음에 접힘]
const Z1_S111B = [
  ['TABSNNCB', '자산', 0, 'Nonfinancial corporate business; total assets'],
  ['BOGZ1LM102010005Q', '비금융자산', 1, 'Nonfinancial corporate business; nonfinancial assets'],
  ['NCBREMV', '부동산 (시가)', 2, 'Nonfinancial corporate business; real estate at market value'],
  ['BOGZ1LM105015205Q', '장비 (대체원가)', 2, 'Nonfinancial corporate business; equipment, current cost basis'],
  ['BOGZ1LM105013765Q', '지식재산 (대체원가)', 2, 'Nonfinancial corporate business; nonresidential intellectual property products, current cost basis'],
  ['BOGZ1LM105020015Q', '재고 (대체원가)', 2, 'Nonfinancial corporate business; inventories excluding IVA, current cost basis'],
  ['TFAABSNNCB', '금융자산', 1, 'Nonfinancial corporate business; total financial assets'],
  ['BOGZ1FL103020005Q', '요구불예금·현금', 2, 'Nonfinancial corporate business; checkable deposits and currency; asset'],
  ['TSDABSNNCB', '정기·저축성 예금', 2, 'Nonfinancial corporate business; total time and savings deposits; asset'],
  ['FDABSNNCB', '기타 예금 (해외 예금)', 2, 'Nonfinancial corporate business; private foreign deposits; asset'],
  ['BOGZ1LM104022005Q', '채권', 2, 'Nonfinancial corporate business; debt securities; asset'],
  ['CPABSNNCB', '기업어음(CP)', 3, 'Nonfinancial corporate business; commercial paper; asset', 1],
  ['BOGZ1LM103061103Q', '국채', 3, 'Nonfinancial corporate business; Treasury securities; asset', 1],
  ['BOGZ1LM103061703Q', '정부기관·GSE 채권', 3, 'Nonfinancial corporate business; agency- and GSE-backed securities; asset', 1],
  ['BOGZ1LM103062003Q', '지방채', 3, 'Nonfinancial corporate business; municipal securities; asset', 1],
  ['BOGZ1LM123063003Q', '회사채 (리츠 보유분)', 3, 'Equity real estate investment trusts; corporate and foreign bonds; asset', 1],
  ['NCBTLSQ027S', '대출채권', 2, 'Nonfinancial corporate business; total loans; asset'],
  ['SRPSABSNNCB', '환매조건부채권(RP)', 3, 'Nonfinancial corporate business; security repurchase agreements; asset', 1],
  ['CCABSNNCB', '소비자신용', 3, 'Nonfinancial corporate business; consumer credit; asset', 1],
  ['BOGZ1FL103065005Q', '모기지', 3, 'Nonfinancial corporate business; total mortgages; asset', 1],
  ['BOGZ1LM103064103Q', '주식', 2, 'Nonfinancial corporate business; corporate equities; asset'],
  ['BOGZ1LM103092105Q', '해외직접투자: 지분', 2, 'Nonfinancial corporate business; U.S. direct investment abroad: equity; asset (market value)'],
  ['NCBMTSQ027S', 'GSE 지분', 2, 'Nonfinancial corporate business; equity in Fannie Mae and Farm Credit System; asset'],
  ['BOGZ1FL103034000Q', 'MMF', 2, 'Nonfinancial corporate business; money market fund shares; asset'],
  ['NCBMFSA', '뮤추얼펀드', 2, 'Nonfinancial corporate business; mutual fund shares; asset'],
  ['TRABSNNCB', '매출채권', 2, 'Nonfinancial corporate business; trade receivables; asset'],
  ['BOGZ1LM103092305Q', '해외직접투자: 기업 간 채무', 2, 'Nonfinancial corporate business; U.S. direct investment abroad: intercompany debt (market value)'],
  ['MAABSNNCB', '기타 자산', 2, 'Nonfinancial corporate business; total miscellaneous assets'],
  ['NCBLEYQ027S', '부채와 자본 합계', 0, 'Nonfinancial corporate business; total liabilities and equity'],
  ['TLBSNNCB', '부채', 1, 'Nonfinancial corporate business; total liabilities'],
  ['NCBDBIQ027S', '채권', 2, 'Nonfinancial corporate business; debt securities; liability'],
  ['CPLBSNNCB', '기업어음(CP)', 3, 'Nonfinancial corporate business; commercial paper; liability'],
  ['MSLBSNNCB', '지방채 (산업수입채)', 3, 'Nonfinancial corporate business; municipal securities; liability'],
  ['BOGZ1FL103163005Q', '회사채', 3, 'Nonfinancial corporate business; corporate bonds; liability'],
  ['NCBLILQ027S', '대출', 2, 'Nonfinancial corporate business; total loans; liability'],
  ['BLNECLBSNNCB', '예금기관 기타 대출', 3, 'Nonfinancial corporate business; depository institution loans n.e.c.; liability'],
  ['BOGZ1FL103167205Q', '사모대출', 3, 'Nonfinancial corporate business; private credit loans; liability'],
  ['OLALBSNNCB', '기타 대출', 3, 'Nonfinancial corporate business; other loans and advances; liability'],
  ['MLBSNNCB', '모기지', 3, 'Nonfinancial corporate business; total mortgages; liability'],
  ['TPLBSNNCB', '매입채무', 2, 'Nonfinancial corporate business; trade payables; liability'],
  ['BOGZ1FL103178005Q', '미지급 세금', 2, 'Nonfinancial corporate business; total taxes payable; liability'],
  ['BOGZ1LM103192305Q', '외국인직접투자: 기업 간 채무', 2, 'Nonfinancial corporate business; foreign direct investment in U.S.: intercompany debt; liability (market value)'],
  ['MLLBSNNCB', '기타 부채', 2, 'Nonfinancial corporate business; total miscellaneous liabilities'],
  ['BOGZ1LM103181105Q', '자본 (시가)', 1, 'Nonfinancial corporate business; total equity; liability (IMA)'],
  ['NCBCEL', '주식', 2, 'Nonfinancial corporate business; corporate equities; liability'],
  ['BOGZ1LM103192105Q', '외국인직접투자: 지분', 2, 'Nonfinancial corporate business; foreign direct investment in U.S.; liability (market value)'],
  ['TNWMVBSNNCB', '순자산 (자산 − 부채)', 0, 'Nonfinancial corporate business; net worth'],
  ['NCBCEPNW', '자본/순자산 (%)', 0, 'Nonfinancial corporate business; corporate equities as a percentage of net worth'],
  ['NCBCMDPMVCE', '부채/자본 (%)', 0, 'Nonfinancial corporate business; debt as a percentage of the market value of corporate equities'],
  ['NCBCMDPNWMV', '부채/순자산 (%)', 0, 'Nonfinancial corporate business; debt as a percentage of net worth (market value)'],
  ['TATASHCBSNNCB', '자산 (비금융자산 취득원가 기준)', 0, 'Nonfinancial corporate business; total assets at historical cost'],
  ['TTAATASHCBSHNNCB', '비금융자산 (취득원가)', 1, 'Nonfinancial corporate business; nonfinancial assets at historical cost'],
  ['REATASHCBSNNCB', '부동산', 2, 'Nonfinancial corporate business; real estate, historical cost basis', 1],
  ['ESATASHCBSNNCB', '장비', 2, 'Nonfinancial corporate business; nonresidential equipment, historical cost basis', 1],
  ['NCBNIPPHCB', '지식재산', 2, 'Nonfinancial corporate business; nonresidential intellectual property products, historical cost basis', 1],
  ['IATASHCBSNNCB', '재고', 2, 'Nonfinancial corporate business; inventories, historical cost basis (SOI)', 1],
  ['TNWHCBSNNCB', '순자산 (취득원가 기준)', 0, 'Nonfinancial corporate business; net worth at historical cost'],
  ['HCVSRNWCHBSNNCB', '구조물 취득원가: 주거용', 0, 'Nonfinancial corporate business; residential structures, historical cost basis'],
  ['HCVSNNWHCBSNNCB', '구조물 취득원가: 비주거용', 0, 'Nonfinancial corporate business; nonresidential structures, historical cost basis'],
].map(([t, name, level, en, isNew], i) => [i + 1, t, 'z1nfc_quarterly', name, level, en, !!isNew]);
// H.8 상업은행 자산·부채 (FRED release 22, All Commercial Banks). 줄 번호는 원표 그대로 (증가율 표는 일부 줄 없음)
// 원표 행: [줄, 티커, 항목명, 단계, 영문, 처음에 접힘, 단위 환산(백만 달러 줄 → 십억 달러)]
// FRED 월간 계절조정 잔액 표 30줄은 증가율 시리즈가 잘못 걸려 있어 잔액 시리즈(H8B3092NCBAM)로 바꿈
const h8Rows = (table, rows) => rows.map(([line, t, name, level, en, fold, scale]) => [line, t, table, name, level, en, !!fold, scale]);
const H8_W_SA = h8Rows('h8_weekly', [
    [1, 'TOTBKCR', '은행 신용', 1, 'Bank credit', 0],
    [2, 'SBCACBW027SBOG', '증권', 2, 'Securities in bank credit', 0],
    [3, 'TASACBW027SBOG', '국채·정부기관채', 3, 'Treasury and agency securities', 0],
    [4, 'TMBACBW027SBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [5, 'TNMACBW027SBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [6, 'OSEACBW027SBOG', '기타 증권', 3, 'Other Securities', 0],
    [7, 'OMBACBW027SBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [8, 'ONMACBW027SBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [9, 'TOTLL', '대출·리스', 2, 'Loans and leases in bank credit', 0],
    [10, 'TOTCI', 'C&I 대출', 3, 'Commercial and industrial loans', 0],
    [11, 'RELACBW027SBOG', '부동산 대출', 3, 'Real estate loans', 0],
    [12, 'RREACBW027SBOG', '주거용', 4, 'Residential real estate loans', 0],
    [13, 'RHEACBW027SBOG', '주택담보 한도대출 (HELOC)', 5, 'Revolving home equity loans', 1],
    [14, 'CRLACBW027SBOG', '주택담보대출 (일반)', 5, 'Closed-end residential loans', 1],
    [15, 'CREACBW027SBOG', '상업용 부동산 (CRE)', 4, 'Commercial real estate loans', 0],
    [16, 'CLDACBW027SBOG', '건설·토지개발', 5, 'Construction and land development loans', 1],
    [17, 'SBFACBW027SBOG', '농지 담보', 5, 'Secured by farmland', 1],
    [18, 'SMPACBW027SBOG', '다가구 주택 담보', 5, 'Secured by multifamily properties', 1],
    [19, 'SNFACBW027SBOG', '비농업 비주거용 담보', 5, 'Secured by nonfarm nonresidential properties', 1],
    [20, 'CLSACBW027SBOG', '소비자 대출', 3, 'Consumer Loans', 0],
    [21, 'CCLACBW027SBOG', '신용카드·리볼빙', 4, 'Credit cards and other revolving plans', 0],
    [22, 'OCLACBW027SBOG', '기타 소비자 대출', 4, 'Other consumer loans', 0],
    [23, 'AOCACBW027SBOG', '자동차 대출', 5, 'Automobile loans', 1],
    [24, 'CARACBW027SBOG', '그 밖의 소비자 대출', 5, 'All other consumer loans', 1],
    [25, 'AOLACBW027SBOG', '기타 대출·리스', 3, 'All other loans and leases', 0],
    [26, 'LNFACBW027SBOG', '비은행 금융기관 대출', 4, 'Loans to nondepository financial institutions', 0],
    [27, 'OLNACBW027SBOG', '그 외 대출', 4, 'All loans not elsewhere classified', 0],
    [28, 'ALLACBW027SBOG', '(차감) 대손충당금', 2, 'LESS: Allowance for loan and lease losses', 0],
    [29, 'CASACBW027SBOG', '현금성 자산', 1, 'Cash Assets', 0],
    [30, 'H8B3092NCBA', '연방기금 매도·역RP', 1, 'Total federal funds sold and reverse RPs', 0, 0.001],
    [31, 'LCBACBW027SBOG', '상업은행 대출', 1, 'Loans to commercial banks', 0],
    [32, 'H8B3053NCBA', '기타 자산 (트레이딩 자산 포함)', 1, 'Other assets including trading assets', 0, 0.001],
    [33, 'TLAACBW027SBOG', '총자산', 1, 'Total Assets', 0],
    [34, 'DPSACBW027SBOG', '예금', 1, 'Deposits', 0],
    [35, 'LTDACBW027SBOG', '거액 정기예금', 2, 'Large time deposits', 0],
    [36, 'ODSACBW027SBOG', '기타 예금', 2, 'Other deposits', 0],
    [37, 'H8B3094NCBA', '차입', 1, 'Borrowings', 0, 0.001],
    [38, 'NDFACBW027SBOG', '해외 관계사 순부채', 1, 'Net due to related foreign offices', 0],
    [39, 'H8B3095NCBA', '기타 부채 (트레이딩 부채 포함)', 1, 'Other liabilities including trading liabilities', 0, 0.001],
    [40, 'TLBACBW027SBOG', '총부채', 1, 'Total Liabilities', 0],
    [41, 'RALACBW027SBOG', '잔여 (자산 − 부채)', 1, 'Residual (Assets Less Liabilities)', 0],
  ]);
const H8_W_NSA = h8Rows('h8_weekly', [
    [1, 'TOTBKCRNSA', '은행 신용', 1, 'Bank credit', 0],
    [2, 'SBCACBW027NBOG', '증권', 2, 'Securities in bank credit', 0],
    [3, 'TASACBW027NBOG', '국채·정부기관채', 3, 'Treasury and agency securities', 0],
    [4, 'TMBACBW027NBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [5, 'TNMACBW027NBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [6, 'OSEACBW027NBOG', '기타 증권', 3, 'Other Securities', 0],
    [7, 'OMBACBW027NBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [8, 'ONMACBW027NBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [9, 'TOTLLNSA', '대출·리스', 2, 'Loans and leases in bank credit', 0],
    [10, 'TOTCINSA', 'C&I 대출', 3, 'Commercial and industrial loans', 0],
    [11, 'RELACBW027NBOG', '부동산 대출', 3, 'Real estate loans', 0],
    [12, 'RREACBW027NBOG', '주거용', 4, 'Residential real estate loans', 0],
    [13, 'RHEACBW027NBOG', '주택담보 한도대출 (HELOC)', 5, 'Revolving home equity loans', 1],
    [14, 'CRLACBW027NBOG', '주택담보대출 (일반)', 5, 'Closed-end residential loans', 1],
    [15, 'CREACBW027NBOG', '상업용 부동산 (CRE)', 4, 'Commercial real estate loans', 0],
    [16, 'CLDACBW027NBOG', '건설·토지개발', 5, 'Construction and land development loans', 1],
    [17, 'SBFACBW027NBOG', '농지 담보', 5, 'Secured by farmland', 1],
    [18, 'SMPACBW027NBOG', '다가구 주택 담보', 5, 'Secured by multifamily properties', 1],
    [19, 'SNFACBW027NBOG', '비농업 비주거용 담보', 5, 'Secured by nonfarm nonresidential properties', 1],
    [20, 'CLSACBW027NBOG', '소비자 대출', 3, 'Consumer Loans', 0],
    [21, 'CCLACBW027NBOG', '신용카드·리볼빙', 4, 'Credit cards and other revolving plans', 0],
    [22, 'OCLACBW027NBOG', '기타 소비자 대출', 4, 'Other consumer loans', 0],
    [23, 'CARACBW027NBOG', '자동차 대출', 5, 'Automobile loans', 1],
    [24, 'AOCACBW027NBOG', '그 밖의 소비자 대출', 5, 'All other consumer loans', 1],
    [25, 'AOLACBW027NBOG', '기타 대출·리스', 3, 'All other loans and leases', 0],
    [26, 'LNFACBW027NBOG', '비은행 금융기관 대출', 4, 'Loans to nondepository financial institutions', 0],
    [27, 'OLNACBW027NBOG', '그 외 대출', 4, 'All loans not elsewhere classified', 0],
    [28, 'ALLACBW027NBOG', '(차감) 대손충당금', 2, 'LESS: Allowance for loan and lease losses', 0],
    [29, 'CASACBW027NBOG', '현금성 자산', 1, 'Cash Assets', 0],
    [30, 'H8B3092NCBD', '연방기금 매도·역RP', 1, 'Total federal funds sold and reverse RPs', 0, 0.001],
    [31, 'LCBACBW027NBOG', '상업은행 대출', 1, 'Loans to commercial banks', 0],
    [32, 'H8B3053NCBD', '기타 자산 (트레이딩 자산 포함)', 1, 'Other assets including trading assets', 0, 0.001],
    [33, 'TLAACBW027NBOG', '총자산', 1, 'Total Assets', 0],
    [34, 'DPSACBW027NBOG', '예금', 1, 'Deposits', 0],
    [35, 'LTDACBW027NBOG', '거액 정기예금', 2, 'Large time deposits', 0],
    [36, 'ODSACBW027NBOG', '기타 예금', 2, 'Other deposits', 0],
    [37, 'H8B3094NCBD', '차입', 1, 'Borrowings', 0, 0.001],
    [38, 'NDFACBW027NBOG', '해외 관계사 순부채', 1, 'Net due to related foreign offices', 0],
    [39, 'H8B3095NCBD', '기타 부채 (트레이딩 부채 포함)', 1, 'Other liabilities including trading liabilities', 0, 0.001],
    [40, 'TLBACBW027NBOG', '총부채', 1, 'Total Liabilities', 0],
    [41, 'RALACBW027NBOG', '잔여 (자산 − 부채)', 1, 'Residual (Assets Less Liabilities)', 0],
  ]);
const H8_M_SA = h8Rows('h8_monthly', [
    [1, 'LOANINV', '은행 신용', 1, 'Bank credit', 0],
    [2, 'INVEST', '증권', 2, 'Securities in bank credit', 0],
    [3, 'USGSEC', '국채·정부기관채', 3, 'Treasury and agency securities', 0],
    [4, 'TMBACBM027SBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [5, 'TNMACBM027SBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [6, 'OTHSEC', '기타 증권', 3, 'Other Securities', 0],
    [7, 'OMBACBM027SBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [8, 'ONMACBM027SBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [9, 'LOANS', '대출·리스', 2, 'Loans and leases in bank credit', 0],
    [10, 'BUSLOANS', 'C&I 대출', 3, 'Commercial and industrial loans', 0],
    [11, 'REALLN', '부동산 대출', 3, 'Real estate loans', 0],
    [12, 'RREACBM027SBOG', '주거용', 4, 'Residential real estate loans', 0],
    [13, 'RHEACBM027SBOG', '주택담보 한도대출 (HELOC)', 5, 'Revolving home equity loans', 1],
    [14, 'CRLACBM027SBOG', '주택담보대출 (일반)', 5, 'Closed-end residential loans', 1],
    [15, 'CREACBM027SBOG', '상업용 부동산 (CRE)', 4, 'Commercial real estate loans', 0],
    [16, 'CLDACBM027SBOG', '건설·토지개발', 5, 'Construction and land development loans', 1],
    [17, 'SBFACBM027SBOG', '농지 담보', 5, 'Secured by farmland', 1],
    [18, 'SMPACBM027SBOG', '다가구 주택 담보', 5, 'Secured by multifamily properties', 1],
    [19, 'SNFACBM027SBOG', '비농업 비주거용 담보', 5, 'Secured by nonfarm nonresidential properties', 1],
    [20, 'CONSUMER', '소비자 대출', 3, 'Consumer Loans', 0],
    [21, 'CCLACBM027SBOG', '신용카드·리볼빙', 4, 'Credit cards and other revolving plans', 0],
    [22, 'OCLACBM027SBOG', '기타 소비자 대출', 4, 'Other consumer loans', 0],
    [23, 'CARACBM027SBOG', '자동차 대출', 5, 'Automobile loans', 1],
    [24, 'AOCACBM027SBOG', '그 밖의 소비자 대출', 5, 'All other consumer loans', 1],
    [25, 'AOLACBM027SBOG', '기타 대출·리스', 3, 'All other loans and leases', 0],
    [26, 'LNFACBM027SBOG', '비은행 금융기관 대출', 4, 'Loans to nondepository financial institutions', 0],
    [27, 'OLNACBM027SBOG', '그 외 대출', 4, 'All loans not elsewhere classified', 0],
    [28, 'ALLACBM027SBOG', '(차감) 대손충당금', 2, 'LESS: Allowance for loan and lease losses', 0],
    [29, 'CASACBM027SBOG', '현금성 자산', 1, 'Cash Assets', 0],
    [30, 'H8B3092NCBAM', '연방기금 매도·역RP', 1, 'Total federal funds sold and reverse RPs', 0, 0.001],
    [31, 'LCBACBM027SBOG', '상업은행 대출', 1, 'Loans to commercial banks', 0],
    [32, 'H8B3053NCBAM', '기타 자산 (트레이딩 자산 포함)', 1, 'Other assets including trading assets', 0, 0.001],
    [33, 'TLAACBM027SBOG', '총자산', 1, 'Total Assets', 0],
    [34, 'DPSACBM027SBOG', '예금', 1, 'Deposits', 0],
    [35, 'LTDACBM027SBOG', '거액 정기예금', 2, 'Large time deposits', 0],
    [36, 'ODSACBM027SBOG', '기타 예금', 2, 'Other deposits', 0],
    [37, 'H8B3094NCBAM', '차입', 1, 'Borrowings', 0, 0.001],
    [38, 'NDFACBM027SBOG', '해외 관계사 순부채', 1, 'Net due to related foreign offices', 0],
    [39, 'H8B3095NCBAM', '기타 부채 (트레이딩 부채 포함)', 1, 'Other liabilities including trading liabilities', 0, 0.001],
    [40, 'TLBACBM027SBOG', '총부채', 1, 'Total Liabilities', 0],
    [41, 'RALACBM027SBOG', '잔여 (자산 − 부채)', 1, 'Residual (Assets Less Liabilities)', 0],
  ]);
const H8_M_NSA = h8Rows('h8_monthly', [
    [1, 'LOANINVNSA', '은행 신용', 1, 'Bank credit', 0],
    [2, 'INVESTNSA', '증권', 2, 'Securities in bank credit', 0],
    [3, 'USGSECNSA', '국채·정부기관채', 3, 'Treasury and agency securities', 0],
    [4, 'TMBACBM027NBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [5, 'TNMACBM027NBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [6, 'OTHSECNSA', '기타 증권', 3, 'Other Securities', 0],
    [7, 'OMBACBM027NBOG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [8, 'ONMACBM027NBOG', 'MBS 외', 4, 'Non-MBS', 0],
    [9, 'LOANSNSA', '대출·리스', 2, 'Loans and leases in bank credit', 0],
    [10, 'BUSLOANSNSA', 'C&I 대출', 3, 'Commercial and industrial loans', 0],
    [11, 'REALLNNSA', '부동산 대출', 3, 'Real estate loans', 0],
    [12, 'RREACBM027NBOG', '주거용', 4, 'Residential real estate loans', 0],
    [13, 'RHEACBM027NBOG', '주택담보 한도대출 (HELOC)', 5, 'Revolving home equity loans', 1],
    [14, 'CRLACBM027NBOG', '주택담보대출 (일반)', 5, 'Closed-end residential loans', 1],
    [15, 'CREACBM027NBOG', '상업용 부동산 (CRE)', 4, 'Commercial real estate loans', 0],
    [16, 'CLDACBM027NBOG', '건설·토지개발', 5, 'Construction and land development loans', 1],
    [17, 'SBFACBM027NBOG', '농지 담보', 5, 'Secured by farmland', 1],
    [18, 'SMPACBM027NBOG', '다가구 주택 담보', 5, 'Secured by multifamily properties', 1],
    [19, 'SNFACBM027NBOG', '비농업 비주거용 담보', 5, 'Secured by nonfarm nonresidential properties', 1],
    [20, 'CONSUMERNSA', '소비자 대출', 3, 'Consumer Loans', 0],
    [21, 'CCLACBM027NBOG', '신용카드·리볼빙', 4, 'Credit cards and other revolving plans', 0],
    [22, 'OCLACBM027NBOG', '기타 소비자 대출', 4, 'Other consumer loans', 0],
    [23, 'CARACBM027NBOG', '자동차 대출', 5, 'Automobile loans', 1],
    [24, 'AOCACBM027NBOG', '그 밖의 소비자 대출', 5, 'All other consumer loans', 1],
    [25, 'AOLACBM027NBOG', '기타 대출·리스', 3, 'All other loans and leases', 0],
    [26, 'LNFACBM027NBOG', '비은행 금융기관 대출', 4, 'Loans to nondepository financial institutions', 0],
    [27, 'OLNACBM027NBOG', '그 외 대출', 4, 'All loans not elsewhere classified', 0],
    [28, 'ALLACBM027NBOG', '(차감) 대손충당금', 2, 'LESS: Allowance for loan and lease losses', 0],
    [29, 'CASACBM027NBOG', '현금성 자산', 1, 'Cash Assets', 0],
    [30, 'H8B3092NCBDM', '연방기금 매도·역RP', 1, 'Total federal funds sold and reverse RPs', 0, 0.001],
    [31, 'LCBACBM027NBOG', '상업은행 대출', 1, 'Loans to commercial banks', 0],
    [32, 'H8B3053NCBDM', '기타 자산 (트레이딩 자산 포함)', 1, 'Other assets including trading assets', 0, 0.001],
    [33, 'TLAACBM027NBOG', '총자산', 1, 'Total Assets', 0],
    [34, 'DPSACBM027NBOG', '예금', 1, 'Deposits', 0],
    [35, 'LTDACBM027NBOG', '거액 정기예금', 2, 'Large time deposits', 0],
    [36, 'ODSACBM027NBOG', '기타 예금', 2, 'Other deposits', 0],
    [37, 'H8B3094NCBDM', '차입', 1, 'Borrowings', 0, 0.001],
    [38, 'NDFACBM027NBOG', '해외 관계사 순부채', 1, 'Net due to related foreign offices', 0],
    [39, 'H8B3095NCBDM', '기타 부채 (트레이딩 부채 포함)', 1, 'Other liabilities including trading liabilities', 0, 0.001],
    [40, 'TLBACBM027NBOG', '총부채', 1, 'Total Liabilities', 0],
    [41, 'RALACBM027NBOG', '잔여 (자산 − 부채)', 1, 'Residual (Assets Less Liabilities)', 0],
  ]);
const H8_M_RATE = h8Rows('h8_monthly', [
    [1, 'H8B1001NCBCMG', '은행 신용', 1, 'Bank credit', 0],
    [2, 'H8B1002NCBCMG', '증권', 2, 'Securities in bank credit', 0],
    [3, 'H8B1003NCBCMG', '국채·정부기관채', 3, 'Treasury and agency securities', 0],
    [4, 'H8B1301NCBCMG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [5, 'H8B1302NCBCMG', 'MBS 외', 4, 'Non-MBS', 0],
    [6, 'H8B1011NCBCMG', '기타 증권', 3, 'Other Securities', 0],
    [7, 'H8B1303NCBCMG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [8, 'H8B1304NCBCMG', 'MBS 외', 4, 'Non-MBS', 0],
    [9, 'H8B1020NCBCMG', '대출·리스', 2, 'Loans and leases in bank credit', 0],
    [10, 'H8B1023NCBCMG', 'C&I 대출', 3, 'Commercial and industrial loans', 0],
    [11, 'H8B1026NCBCMG', '부동산 대출', 3, 'Real estate loans', 0],
    [12, 'H8B1221NCBCMG', '주거용', 4, 'Residential real estate loans', 0],
    [13, 'H8B1027NCBCMG', '주택담보 한도대출 (HELOC)', 5, 'Revolving home equity loans', 1],
    [14, 'H8B1220NCBCMG', '주택담보대출 (일반)', 5, 'Closed-end residential loans', 1],
    [15, 'H8B3219NCBCMG', '상업용 부동산 (CRE)', 4, 'Commercial real estate loans', 0],
    [20, 'H8B1029NCBCMG', '소비자 대출', 3, 'Consumer Loans', 0],
    [21, 'H8B1247NCBCMG', '신용카드·리볼빙', 4, 'Credit cards and other revolving plans', 0],
    [22, 'H8B3248NCBCMG', '기타 소비자 대출', 4, 'Other consumer loans', 0],
    [25, 'H8B3305NCBCMG', '기타 대출·리스', 3, 'All other loans and leases', 0],
    [28, 'H8B1043NCBCMG', '(차감) 대손충당금', 2, 'LESS: Allowance for loan and lease losses', 0],
    [29, 'H8B1048NCBCMG', '현금성 자산', 1, 'Cash Assets', 0],
    [30, 'H8B3092NCBCMG', '연방기금 매도·역RP', 1, 'Total federal funds sold and reverse RPs', 0],
    [31, 'H8B1047NCBCMG', '상업은행 대출', 1, 'Loans to commercial banks', 0],
    [32, 'H8B3053NCBCMG', '기타 자산 (트레이딩 자산 포함)', 1, 'Other assets including trading assets', 0],
    [33, 'H8B1151NCBCMG', '총자산', 1, 'Total Assets', 0],
    [34, 'H8B1058NCBCMG', '예금', 1, 'Deposits', 0],
    [35, 'H8B1072NCBCMG', '거액 정기예금', 2, 'Large time deposits', 0],
    [36, 'H8B1110NCBCMG', '기타 예금', 2, 'Other deposits', 0],
    [37, 'H8B3094NCBCMG', '차입', 1, 'Borrowings', 0],
    [39, 'H8B3095NCBCMG', '기타 부채 (트레이딩 부채 포함)', 1, 'Other liabilities including trading liabilities', 0],
    [40, 'H8B1152NCBCMG', '총부채', 1, 'Total Liabilities', 0],
    [41, 'H8B1091NCBCMG', '잔여 (자산 − 부채)', 1, 'Residual (Assets Less Liabilities)', 0],
  ]);
const H8_Q_RATE = h8Rows('h8_quarterly', [
    [1, 'BC0ACBQ158SBOG', '은행 신용', 1, 'Bank credit', 0],
    [2, 'SBCACBQ158SBOG', '증권', 2, 'Securities in bank credit', 0],
    [3, 'TASACBQ158SBOG', '국채·정부기관채', 3, 'Treasury and agency securities', 0],
    [4, 'H8B1301NCBCQG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [5, 'H8B1302NCBCQG', 'MBS 외', 4, 'Non-MBS', 0],
    [6, 'OSEACBQ158SBOG', '기타 증권', 3, 'Other Securities', 0],
    [7, 'H8B1303NCBCQG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [8, 'H8B1304NCBCQG', 'MBS 외', 4, 'Non-MBS', 0],
    [9, 'LLBACBQ158SBOG', '대출·리스', 2, 'Loans and leases in bank credit', 0],
    [10, 'CILACBQ158SBOG', 'C&I 대출', 3, 'Commercial and industrial loans', 0],
    [11, 'RELACBQ158SBOG', '부동산 대출', 3, 'Real estate loans', 0],
    [12, 'RREACBQ158SBOG', '주거용', 4, 'Residential real estate loans', 0],
    [13, 'RHEACBQ158SBOG', '주택담보 한도대출 (HELOC)', 5, 'Revolving home equity loans', 1],
    [14, 'CRLACBQ158SBOG', '주택담보대출 (일반)', 5, 'Closed-end residential loans', 1],
    [15, 'CREACBQ158SBOG', '상업용 부동산 (CRE)', 4, 'Commercial real estate loans', 0],
    [20, 'CLSACBQ158SBOG', '소비자 대출', 3, 'Consumer Loans', 0],
    [21, 'CCLACBQ158SBOG', '신용카드·리볼빙', 4, 'Credit cards and other revolving plans', 0],
    [22, 'OCLACBQ158SBOG', '기타 소비자 대출', 4, 'Other consumer loans', 0],
    [25, 'H8B3305NCBCQG', '기타 대출·리스', 3, 'All other loans and leases', 0],
    [28, 'ALLACBQ158SBOG', '(차감) 대손충당금', 2, 'LESS: Allowance for loan and lease losses', 0],
    [29, 'CASACBQ158SBOG', '현금성 자산', 1, 'Cash Assets', 0],
    [30, 'H8B3092NCBCQG', '연방기금 매도·역RP', 1, 'Total federal funds sold and reverse RPs', 0],
    [31, 'H8B1047NCBCQG', '상업은행 대출', 1, 'Loans to commercial banks', 0],
    [32, 'H8B3053NCBCQG', '기타 자산 (트레이딩 자산 포함)', 1, 'Other assets including trading assets', 0],
    [33, 'TLAACBQ158SBOG', '총자산', 1, 'Total Assets', 0],
    [34, 'DPSACBQ158SBOG', '예금', 1, 'Deposits', 0],
    [35, 'LTDACBQ158SBOG', '거액 정기예금', 2, 'Large time deposits', 0],
    [36, 'ODSACBQ158SBOG', '기타 예금', 2, 'Other deposits', 0],
    [37, 'H8B3094NCBCQG', '차입', 1, 'Borrowings', 0],
    [39, 'H8B3095NCBCQG', '기타 부채 (트레이딩 부채 포함)', 1, 'Other liabilities including trading liabilities', 0],
    [40, 'TLBACBQ158SBOG', '총부채', 1, 'Total Liabilities', 0],
    [41, 'H8B1091NCBCQG', '잔여 (자산 − 부채)', 1, 'Residual (Assets Less Liabilities)', 0],
  ]);
const H8_A_RATE = h8Rows('h8_annual', [
    [1, 'H8B1001NCBCAG', '은행 신용', 1, 'Bank credit', 0],
    [2, 'H8B1002NCBCAG', '증권', 2, 'Securities in bank credit', 0],
    [3, 'H8B1003NCBCAG', '국채·정부기관채', 3, 'Treasury and agency securities', 0],
    [4, 'H8B1301NCBCAG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [5, 'H8B1302NCBCAG', 'MBS 외', 4, 'Non-MBS', 0],
    [6, 'H8B1011NCBCAG', '기타 증권', 3, 'Other Securities', 0],
    [7, 'H8B1303NCBCAG', 'MBS', 4, 'Mortgage-backed securities (MBS)', 0],
    [8, 'H8B1304NCBCAG', 'MBS 외', 4, 'Non-MBS', 0],
    [9, 'H8B1020NCBCAG', '대출·리스', 2, 'Loans and leases in bank credit', 0],
    [10, 'H8B1023NCBCAG', 'C&I 대출', 3, 'Commercial and industrial loans', 0],
    [11, 'H8B1026NCBCAG', '부동산 대출', 3, 'Real estate loans', 0],
    [12, 'H8B1221NCBCAG', '주거용', 4, 'Residential real estate loans', 0],
    [13, 'H8B1027NCBCAG', '주택담보 한도대출 (HELOC)', 5, 'Revolving home equity loans', 1],
    [14, 'H8B1220NCBCAG', '주택담보대출 (일반)', 5, 'Closed-end residential loans', 1],
    [15, 'H8B3219NCBCAG', '상업용 부동산 (CRE)', 4, 'Commercial real estate loans', 0],
    [20, 'H8B1029NCBCAG', '소비자 대출', 3, 'Consumer Loans', 0],
    [21, 'H8B1247NCBCAG', '신용카드·리볼빙', 4, 'Credit cards and other revolving plans', 0],
    [22, 'H8B3248NCBCAG', '기타 소비자 대출', 4, 'Other consumer loans', 0],
    [25, 'H8B3305NCBCAG', '기타 대출·리스', 3, 'All other loans and leases', 0],
    [28, 'H8B1043NCBCAG', '(차감) 대손충당금', 2, 'LESS: Allowance for loan and lease losses', 0],
    [29, 'H8B1048NCBCAG', '현금성 자산', 1, 'Cash Assets', 0],
    [30, 'H8B3092NCBCAG', '연방기금 매도·역RP', 1, 'Total federal funds sold and reverse RPs', 0],
    [31, 'H8B1047NCBCAG', '상업은행 대출', 1, 'Loans to commercial banks', 0],
    [32, 'H8B3053NCBCAG', '기타 자산 (트레이딩 자산 포함)', 1, 'Other assets including trading assets', 0],
    [33, 'H8B1151NCBCAG', '총자산', 1, 'Total Assets', 0],
    [34, 'H8B1058NCBCAG', '예금', 1, 'Deposits', 0],
    [35, 'H8B1072NCBCAG', '거액 정기예금', 2, 'Large time deposits', 0],
    [36, 'H8B1110NCBCAG', '기타 예금', 2, 'Other deposits', 0],
    [37, 'H8B3094NCBCAG', '차입', 1, 'Borrowings', 0],
    [39, 'H8B3095NCBCAG', '기타 부채 (트레이딩 부채 포함)', 1, 'Other liabilities including trading liabilities', 0],
    [40, 'H8B1152NCBCAG', '총부채', 1, 'Total Liabilities', 0],
    [41, 'H8B1091NCBCAG', '잔여 (자산 − 부채)', 1, 'Residual (Assets Less Liabilities)', 0],
  ]);
const H8_TABLE = (eid) => `https://fred.stlouisfed.org/release/tables?rid=22&eid=${eid}`;
// CPI 발표표 (BLS, FRED release 10) 계절조정. [티커, 항목명, 단계, 영문, 처음에 접힘]
const CPI_ROWS = (list) => list.map(([t, name, level, en, isNew], i) => [i + 1, t, FRED_M, name, level, en, !!isNew]);
// 품목별 (eid 34483). 여가 아래 일부 품목은 FRED 표의 단계가 어긋나 있어 여가 바로 아래로 맞춤
const CPI_ITEM = CPI_ROWS([
  ['CPIAUCSL', '전체 (헤드라인 CPI)', 0, 'All items'],
  ['CPIFABSL', '식품·음료', 1, 'Food and beverages'],
  ['CPIUFDSL', '식품', 2, 'Food'],
  ['CUSR0000SAF11', '가정 내 식품', 3, 'Food at home'],
  ['CUSR0000SAF111', '곡물·제과', 4, 'Cereals and bakery products', 1],
  ['CUSR0000SAF112', '육류·가금류·생선·달걀', 4, 'Meats, poultry, fish, and eggs', 1],
  ['CUSR0000SEFJ', '유제품', 4, 'Dairy and related products', 1],
  ['CUSR0000SAF113', '과일·채소', 4, 'Fruits and vegetables', 1],
  ['CUSR0000SAF114', '비알코올 음료', 4, 'Nonalcoholic beverages and beverage materials', 1],
  ['CUSR0000SEFP01', '커피', 5, 'Coffee', 1],
  ['CUSR0000SAF115', '기타 가정 내 식품', 4, 'Other food at home', 1],
  ['CUSR0000SEFR', '설탕·과자', 5, 'Sugar and sweets', 1],
  ['CUSR0000SEFS', '유지류', 5, 'Fats and oils', 1],
  ['CUSR0000SEFT', '기타 식품', 5, 'Other foods', 1],
  ['CUSR0000SEFV', '외식', 3, 'Food away from home'],
  ['CUSR0000SEFV05', '기타 외식', 4, 'Other food away from home', 1],
  ['CUSR0000SAF116', '주류', 3, 'Alcoholic beverages'],
  ['CUSR0000SEFW', '가정 내 주류', 4, 'Alcoholic beverages at home', 1],
  ['CUSR0000SEFX', '외부 주류', 4, 'Alcoholic beverages away from home', 1],
  ['CPIHOSSL', '주거', 1, 'Housing'],
  ['CUSR0000SAH1', '주거비 (Shelter)', 2, 'Shelter'],
  ['CUSR0000SEHA', '임차료 (주 거주지)', 3, 'Rent of primary residence'],
  ['CUSR0000SEHB', '숙박 (외부)', 3, 'Lodging away from home'],
  ['CUSR0000SEHC', '자가주거비 (OER)', 3, 'Owners\' equivalent rent of residences'],
  ['CUSR0000SEHC01', '자가주거비 (주 거주지)', 4, 'Owners\' equivalent rent of primary residence', 1],
  ['CUSR0000SAH2', '연료·공공요금', 2, 'Fuels and utilities'],
  ['CUSR0000SAH21', '가정용 에너지', 3, 'Household energy'],
  ['CUSR0000SEHE', '연료유 등', 4, 'Fuel oil and other fuels', 1],
  ['CUSR0000SEHF', '에너지 서비스', 4, 'Energy services', 1],
  ['CUSR0000SEHF01', '전기', 5, 'Electricity', 1],
  ['CUSR0000SEHF02', '도시가스', 5, 'Utility (piped) gas service', 1],
  ['CUSR0000SEHG', '상하수도·쓰레기 수거', 3, 'Water and sewer and trash collection services'],
  ['CUSR0000SAH3', '가구·가사용품', 2, 'Household furnishings and operations'],
  ['CPIAPPSL', '의류', 1, 'Apparel'],
  ['CUSR0000SAA1', '남성·남아 의류', 2, 'Men\'s and boys\' apparel'],
  ['CUSR0000SAA2', '여성·여아 의류', 2, 'Women\'s and girls\' apparel'],
  ['CUSR0000SEAE', '신발', 2, 'Footwear'],
  ['CUSR0000SEAF', '유아 의류', 2, 'Infants\' and toddlers\' apparel'],
  ['CPITRNSL', '교통', 1, 'Transportation'],
  ['CUSR0000SAT1', '개인 교통', 2, 'Private transportation'],
  ['CUSR0000SETA', '신차·중고차', 3, 'New and used motor vehicles'],
  ['CUSR0000SETA01', '신차', 4, 'New vehicles', 1],
  ['CUSR0000SETA02', '중고차', 4, 'Used cars and trucks', 1],
  ['CUSR0000SETB', '자동차 연료', 3, 'Motor fuel'],
  ['CUSR0000SETB01', '휘발유', 4, 'Gasoline (all types)', 1],
  ['CUSR0000SETC', '자동차 부품·장비', 3, 'Motor vehicle parts and equipment'],
  ['CUSR0000SETD', '자동차 정비·수리', 3, 'Motor vehicle maintenance and repair'],
  ['CUSR0000SETG', '대중교통', 2, 'Public transportation'],
  ['CUSR0000SETG01', '항공료', 3, 'Airline fare'],
  ['CPIMEDSL', '의료', 1, 'Medical care'],
  ['CUSR0000SAM1', '의료 상품', 2, 'Medical care commodities'],
  ['CUSR0000SAM2', '의료 서비스', 2, 'Medical care services'],
  ['CUSR0000SEMC', '전문 의료 서비스', 3, 'Professional services'],
  ['CUSR0000SEMC04', '기타 의료 전문가 서비스', 4, 'Services by other medical professionals', 1],
  ['CUSR0000SEMD', '병원 서비스', 3, 'Hospital and related services'],
  ['CPIRECSL', '여가', 1, 'Recreation'],
  ['CUSR0000SERA', '영상·음향', 2, 'Video and audio'],
  ['CUSR0000SERA02', '케이블·위성 TV·라디오', 3, 'Cable and satellite television and radio service'],
  ['CUSR0000SS61031', '반려동물 사료', 2, 'Pet food'],
  ['CUSR0000SERE01', '장난감', 2, 'Toys'],
  ['CUSR0000SERE03', '악기·액세서리', 2, 'Music instruments and accessories'],
  ['CUSR0000SERF01', '스포츠 클럽 회비', 2, 'Club dues and fees for participant sports and group exercises'],
  ['CUSR0000SS62031', '영화·공연 관람료', 2, 'Admission to movies, theaters, and concerts'],
  ['CUSR0000SERF03', '강습료', 2, 'Fees for lessons or instructions'],
  ['CPIEDUSL', '교육·통신', 1, 'Education and communication'],
  ['CUSR0000SAE1', '교육', 2, 'Education'],
  ['CUSR0000SEEA', '교재·학용품', 3, 'Educational books and supplies'],
  ['CUSR0000SEEB', '학비·보육료', 3, 'Tuition, other school fees, and childcare'],
  ['CUSR0000SAE2', '통신', 2, 'Communication'],
  ['CUSR0000SAE21', '정보·정보처리', 3, 'Information and information processing'],
  ['CUSR0000SEEE', 'IT 하드웨어·서비스', 3, 'Information technology, hardware and services'],
  ['CUSR0000SEEE01', 'PC·주변기기', 4, 'Personal computers and peripheral equipment', 1],
  ['CPIOGSSL', '기타 상품·서비스', 1, 'Other goods and services'],
  ['CUSR0000SEGA', '담배', 2, 'Tobacco and smoking products'],
  ['CUSR0000SAG1', '개인 관리', 2, 'Personal care'],
  ['CUSR0000SEGD', '기타 개인 서비스', 3, 'Miscellaneous personal services'],
  ['CUSR0000SEGD03', '세탁·드라이클리닝', 4, 'Laundry and dry cleaning services', 1],
]);
// 요약: BLS 뉴스 릴리스 요약표와 같은 순서·위계 (식품 / 에너지 / 근원). Fuel oil 단독 지수는 FRED에 없어 '연료유 등'으로 대신함
const CPI_SUMMARY = CPI_ROWS([
  ['CPIAUCSL', '전체 (헤드라인 CPI)', 0, 'All items'],
  ['CPIUFDSL', '식품', 1, 'Food'],
  ['CUSR0000SAF11', '가정 내 식품', 2, 'Food at home'],
  ['CUSR0000SEFV', '외식', 2, 'Food away from home'],
  ['CPIENGSL', '에너지', 1, 'Energy'],
  ['CUSR0000SACE', '에너지 상품', 2, 'Energy commodities'],
  ['CUSR0000SETB01', '휘발유', 3, 'Gasoline (all types)'],
  ['CUSR0000SEHE', '연료유 등', 3, 'Fuel oil and other fuels'],
  ['CUSR0000SEHF', '에너지 서비스', 2, 'Energy services'],
  ['CUSR0000SEHF01', '전기', 3, 'Electricity'],
  ['CUSR0000SEHF02', '도시가스', 3, 'Utility (piped) gas service'],
  ['CPILFESL', '근원 CPI (식품·에너지 제외)', 1, 'All items less food and energy'],
  ['CUSR0000SACL1E', '근원 상품', 2, 'Commodities less food and energy commodities'],
  ['CUSR0000SETA01', '신차', 3, 'New vehicles'],
  ['CUSR0000SETA02', '중고차', 3, 'Used cars and trucks'],
  ['CPIAPPSL', '의류', 3, 'Apparel'],
  ['CUSR0000SAM1', '의료 상품', 3, 'Medical care commodities'],
  ['CUSR0000SASLE', '근원 서비스 (에너지 서비스 제외)', 2, 'Services less energy services'],
  ['CUSR0000SAH1', '주거비 (Shelter)', 3, 'Shelter'],
  ['CUSR0000SAS4', '교통 서비스', 3, 'Transportation services'],
  ['CUSR0000SAM2', '의료 서비스', 3, 'Medical care services'],
]);
// 특수 집계 (eid 36714): 근원 CPI, 상품/서비스, 에너지 등
const CPI_SPECIAL = CPI_ROWS([
  ['CUSR0000SA0L5', '전체 (의료 제외)', 0, 'All items less medical care'],
  ['CPILEGSL', '전체 (에너지 제외)', 0, 'All items less energy'],
  ['CPIULFSL', '전체 (식품 제외)', 0, 'All items less food'],
  ['CPILFESL', '근원 CPI (식품·에너지 제외)', 0, 'All items less food and energy'],
  ['CUSR0000SA0L2', '전체 (주거비 제외)', 0, 'All items less shelter'],
  ['CUSR0000SA311', '의류 (신발 제외)', 0, 'Apparel less footwear'],
  ['CUSR0000SAC', '상품', 0, 'Commodities'],
  ['CUSR0000SACL1', '상품 (식품 제외)', 1, 'Commodities less food'],
  ['CUSR0000SACL11', '상품 (식품·음료 제외)', 1, 'Commodities less food and beverages'],
  ['CUSR0000SACL1E', '근원 상품 (식품·에너지 제외)', 1, 'Commodities less food and energy commodities'],
  ['CPIENGSL', '에너지', 0, 'Energy'],
  ['CUSR0000SACE', '에너지 상품', 1, 'Energy commodities'],
  ['CUSR0000SAD', '내구재', 0, 'Durables'],
  ['CUSR0000SAN', '비내구재', 0, 'Nondurables'],
  ['CUSR0000SANL1', '비내구재 (식품 제외)', 1, 'Nondurables less food'],
  ['CUSR0000SANL13', '비내구재 (식품·의류 제외)', 1, 'Nondurables less food and apparel'],
  ['CUSR0000SANL11', '비내구재 (식품·음료 제외)', 1, 'Nondurables less food and beverages'],
  ['CUSR0000SANL113', '비내구재 (식품·음료·의류 제외)', 1, 'Nondurables less food, beverages, and apparel'],
  ['CUSR0000SAS367', '기타 서비스', 0, 'Other services'],
  ['CUSR0000SAS2RS', '주거 임대료 (Rent of shelter)', 0, 'Rent of shelter'],
  ['CUSR0000SAS', '서비스', 0, 'Services'],
  ['CUSR0000SASLE', '서비스 (에너지 서비스 제외)', 1, 'Services less energy services'],
  ['CUSR0000SASL5', '서비스 (의료 서비스 제외)', 1, 'Services less medical care services'],
  ['CUSR0000SASL2RS', '서비스 (주거 임대료 제외)', 1, 'Services less rent of shelter'],
  ['CUSR0000SAS4', '교통 서비스', 1, 'Transportation services'],
  ['CUSR0000SERAC', '영상·음향 상품', 0, 'Video and audio products'],
]);
// PCE 물가 (FRED release 54, eid 3208 = BEA Table 2.8.4). 6번째 줄부터는 위와 겹치는 추가 집계(Addenda)
const PCE_PRICE = CPI_ROWS([
  ['PCEPI', '전체 (헤드라인 PCE)', 0, 'Personal consumption expenditures (PCE)'],
  ['DGDSRG3M086SBEA', '상품', 1, 'Goods'],
  ['DDURRG3M086SBEA', '내구재', 2, 'Durable goods'],
  ['DNDGRG3M086SBEA', '비내구재', 2, 'Nondurable goods'],
  ['DSERRG3M086SBEA', '서비스', 1, 'Services'],
  ['PCEPILFE', '근원 PCE (식품·에너지 제외)', 0, 'PCE excluding food and energy'],
  ['IA001260M', '슈퍼코어 PCE (에너지·주거 제외 서비스)', 0, 'PCE services excluding energy and housing'],
  ['DFXARG3M086SBEA', '식품', 0, 'Food'],
  ['DNRGRG3M086SBEA', '에너지 상품·서비스', 0, 'Energy goods and services'],
  ['DPCMRG3M086SBEA', '시장가격 기반 PCE', 0, 'Market-based PCE'],
  ['DPCXRG3M086SBEA', '시장가격 기반 근원 PCE', 0, 'Market-based PCE excluding food and energy'],
]);
// PCE 품목별 (BEA Table 2.4.4U): 4단계부터는 처음에 접어 둠
const BEA_ROWS = (list) => list.map(([code, name, level, en], i) => [i + 1, code || null, BEA_M, name, level, en, level >= 4]);
const PCE_ITEM = BEA_ROWS(PCE_ITEM_ROWS);
const PCE_SPECIAL = BEA_ROWS(PCE_SPECIAL_ROWS);
// 월간 표(CPI 등)용: modes 에 배열을 주면 그 버튼을 씀 (첫 번째가 기본)
const CPI_MODES = [{ key: 'yoy', label: 'YoY (전년동월비)' }, { key: 'mom', label: 'MoM (전월비)' }, { key: 'raw', label: '지수' }];
const CPI_TABLE = (eid) => `https://fred.stlouisfed.org/release/tables?rid=10&eid=${eid}`;
const FRED_TABLE = (eid) => `https://fred.stlouisfed.org/release/tables?rid=53&eid=${eid}`;

// ===== 사이드바 묶음 · 페이지 · 차트 정의 =====
// group: 사이드바 묶음. sub: 하위 탭이 있는 페이지에서 차트가 속한 탭. bar: 막대 차트. unit: 축/툴팁 단위.
// wide: 그리드 한 줄 전체 폭으로 그림 (추이가 촘촘한 막대 차트 등).
// since: 자료가 시작하는 해. 기간이 더 앞이면 빈 공간 없이 첫 자료부터. zero: 왼쪽 축을 0부터.
// max: 왼쪽 축 최댓값 고정 (예: 구성비 100). range2: 오른쪽 축 [최소, 최대] 고정. legendWrap: 범례가 길면 넘기기 대신 두 줄로.
// heading: 이 차트 앞에 소제목 줄을 넣고 새 줄부터 시작 (예: '연체잔액비중 : 상품별').
const GROUPS = [['us', '미국'], ['kr', '한국']];
// 사이드바 순서 (Bloomberg ECST 분류 기준). 하위 페이지(parent)는 상위 바로 뒤에. 여기 없는 페이지는 그 뒤에 정의 순서대로
// 지역 연은 제조업 서베이 현재 일반경기 (뉴욕·필라델피아·댈러스, 리치먼드 합성지수, 시카고 제조업). z-score 기준 시작 = 댈러스 시작월
const RFED_GA = ['GACDISA066MSFRBNY', 'GACDFSA066MSFRBPHI', 'BACTSAMFRBDAL', 'RICH_SA_COMPOSITE', 'CFSBCACTIVITYMFG'];
const Z_FROM = '2004-06-01';
// 소매판매 (Census MARTS, FRED release 9) 계절조정 금액. [티커, 항목명, 단계, 영문]
// 컨트롤그룹은 FRED에 시리즈가 없어 업종별 금액으로 계산 (DERIVED). 칼럼 이름이 곧 계산식이라 툴팁에 그대로 보임
const RS_CONTROL = 'RSAFS−RSMVPD−RSGASS−RSBMGESD−RSFSDP';
const RS_CONTROL_N = 'RSAFSNA−RSMVPDN−RSGASSN−RSBMGESDN−RSFSDPN';
const DERIVED = {
  [FRED_M]: [RS_CONTROL, RS_CONTROL_N].map((name) => ({ name, inputs: name.split('−'), fn: (t, ...ex) => t - ex.reduce((a, b) => a + b, 0) })),
};
function addDerived(name, table) {
  (DERIVED[name] || []).forEach(({ name: col, inputs, fn }) => {
    const cols = inputs.map((k) => table.cols[k]);
    if (cols.some((c) => !c)) return;
    table.cols[col] = table.dates.map((_, i) => { const xs = cols.map((c) => c[i]); return xs.some((x) => x === null) ? null : fn(...xs); });
  });
  return table;
}
// 위계는 Monthly Retail Trade 발표표(FRED release 436). 업종 큰 줄은 속보(MARTS), 세부 줄은 확정 집계(MRTS)라 한 달 늦음.
// 2025년 초에 끝난 백화점·창고형 시리즈는 후속 시리즈(4522SMY, SM4523~)로 바꿔 넣고, 발표가 중단된 업종(남성 의류·보석 등)은 뺌
const RETAIL_SA = CPI_ROWS([
  ['RSAFS', '소매판매 전체 (헤드라인)', 0, 'Retail Trade and Food Services'],
  ['RSFSXMV', '자동차 제외 (근원)', 1, 'Retail Trade and Food Services, excluding Auto'],
  ['MARTSSM44Z72USS', '주유소 제외', 1, 'Retail Trade and Food Services, excluding Gasoline Stations'],
  ['MARTSSM44W72USS', '자동차·주유소 제외', 1, 'Retail Trade and Food Services, excluding Auto and Gasoline Stations'],
  [RS_CONTROL, '컨트롤그룹 (핵심)', 1, 'Control group: ex Auto, Gasoline, Building Materials, Food Services'],
  ['RSXFS', '소매업 (외식 제외)', 1, 'Retail Trade'],
  ['MRTSSM4400AUSS', '소매업 (자동차 제외)', 2, 'Retail Trade, excluding Auto'],
  ['MRTSSM4400CUSS', 'GAFO (백화점형 상품)', 1, 'GAFO (General Merchandise Normally Sold in Department Stores)'],
  ['RSMVPD', '자동차·부품', 1, 'Motor Vehicle and Parts Dealers'],
  ['RSAOMV', '자동차·기타 차량', 2, 'Auto and Other Motor Vehicles'],
  ['MRTSSM4413USS', '자동차 부품·타이어', 2, 'Automotive Parts, Acc., and Tire Stores'],
  ['RSFHFS', '가구·인테리어', 1, 'Furniture and Home Furnishings Stores'],
  ['RSEAS', '전자제품·가전', 1, 'Electronics and Appliance Stores'],
  ['RSBMGESD', '건자재·정원용품', 1, 'Building Mat. and Garden Equip. and Supplies Dealers'],
  ['MRTSSM4441USS', '건자재', 2, 'Building Mat. and Supplies Dealers'],
  ['RSDBS', '식음료점', 1, 'Food and Beverage Stores'],
  ['RSGCS', '식료품점', 2, 'Grocery Stores'],
  ['MRTSSM4453USS', '주류 판매점', 2, 'Beer, Wine, and Liquor Stores'],
  ['RSHPCS', '건강·미용', 1, 'Health and Personal Care Stores'],
  ['MRTSSM44611USS', '약국·드러그스토어', 2, 'Pharmacies and Drug Stores'],
  ['RSGASS', '주유소', 1, 'Gasoline Stations'],
  ['RSCCAS', '의류·액세서리', 1, 'Clothing and Clothing Access. Stores'],
  ['MRTSSM4481USS', '의류점', 2, 'Clothing Stores'],
  ['MRTSSM44812USS', '여성 의류', 3, 'Women\'s Clothing Stores'],
  ['MRTSSM4482USS', '신발', 2, 'Shoe Stores'],
  ['RSSGHBMS', '스포츠·취미·서적', 1, 'Sporting Goods, Hobby, Book, and Music Stores'],
  ['RSGMS', '종합소매점', 1, 'General Merchandise Stores'],
  ['4522SMY', '백화점', 2, 'Department Stores'],
  ['SM4523USS', '기타 종합소매 (창고형 포함)', 2, 'General Merchandise Stores, Including Warehouse Clubs & Supercenters'],
  ['SM452311USS', '창고형 클럽·슈퍼센터', 3, 'Warehouse Clubs and Supercenters'],
  ['SM452319USS', '그 외 종합소매', 3, 'All Other General Merchandise Stores'],
  ['RSMSR', '기타 소매점', 1, 'Miscellaneous Store Retailers'],
  ['RSNSR', '무점포 (온라인 등)', 1, 'Nonstore Retailers'],
  ['MRTSSM4541USS', '온라인·통신판매', 2, 'Electronic Shopping and Mail-order Houses'],
  ['MRTSSM45431USS', '연료 판매', 2, 'Fuel Dealers'],
  ['RSFSDP', '외식·주점', 1, 'Food Services and Drinking Places'],
]);
// 원계열: 계절조정판이 없는 업종(신차·중고차, 슈퍼마켓, 서점 등)까지
const RETAIL_NSA = CPI_ROWS([
  ['RSAFSNA', '소매판매 전체 (헤드라인)', 0, 'Retail Trade and Food Services'],
  ['RSFSXMVN', '자동차 제외 (근원)', 1, 'Retail Trade and Food Services, excluding Auto'],
  ['MARTSSM44Z72USN', '주유소 제외', 1, 'Retail Trade and Food Services, excluding Gasoline Stations'],
  ['MARTSSM44W72USN', '자동차·주유소 제외', 1, 'Retail Trade and Food Services, excluding Auto and Gasoline Stations'],
  [RS_CONTROL_N, '컨트롤그룹 (핵심)', 1, 'Control group: ex Auto, Gasoline, Building Materials, Food Services'],
  ['RSXFSN', '소매업 (외식 제외)', 1, 'Retail Trade'],
  ['MRTSSM4400AUSN', '소매업 (자동차 제외)', 2, 'Retail Trade, excluding Auto'],
  ['MRTSSM4400CUSN', 'GAFO (백화점형 상품)', 1, 'GAFO (General Merchandise Normally Sold in Department Stores)'],
  ['RSMVPDN', '자동차·부품', 1, 'Motor Vehicle and Parts Dealers'],
  ['RSAOMVN', '자동차·기타 차량', 2, 'Auto and Other Motor Vehicles'],
  ['MRTSSM4411USN', '자동차 딜러', 3, 'Automobile Dealers', 1],
  ['MRTSSM44111USN', '신차 딜러', 4, 'New Car Dealers', 1],
  ['MRTSSM44112USN', '중고차 딜러', 4, 'Used Car Dealers', 1],
  ['MRTSSM4413USN', '자동차 부품·타이어', 2, 'Automotive Parts, Acc., and Tire Stores'],
  ['RSFHFSN', '가구·인테리어', 1, 'Furniture and Home Furnishings Stores'],
  ['MRTSSM4421USN', '가구점', 2, 'Furniture Stores'],
  ['RSEASN', '전자제품·가전', 1, 'Electronics and Appliance Stores'],
  ['SM443141USN', '가전 매장', 2, 'Household Appliance Stores'],
  ['MRTSSM443142USN', '전자제품 매장', 2, 'Electronics Stores'],
  ['RSBMGESDN', '건자재·정원용품', 1, 'Building Mat. and Garden Equip. and Supplies Dealers'],
  ['MRTSSM4441USN', '건자재', 2, 'Building Mat. and Supplies Dealers'],
  ['MRTSSM44412USN', '페인트·벽지', 3, 'Paint and Wallpaper Stores', 1],
  ['MRTSSM44413USN', '철물점', 3, 'Hardware Stores', 1],
  ['RSDBSN', '식음료점', 1, 'Food and Beverage Stores'],
  ['RSGCSN', '식료품점', 2, 'Grocery Stores'],
  ['MRTSSM44511USN', '슈퍼마켓 (편의점 제외)', 3, 'Supermarkets and Other Grocery (Except Convenience) Stores', 1],
  ['MRTSSM4453USN', '주류 판매점', 2, 'Beer, Wine, and Liquor Stores'],
  ['RSHPCSN', '건강·미용', 1, 'Health and Personal Care Stores'],
  ['MRTSSM44611USN', '약국·드러그스토어', 2, 'Pharmacies and Drug Stores'],
  ['RSGASSN', '주유소', 1, 'Gasoline Stations'],
  ['RSCCASN', '의류·액세서리', 1, 'Clothing and Clothing Access. Stores'],
  ['MRTSSM4481USN', '의류점', 2, 'Clothing Stores'],
  ['MRTSSM44812USN', '여성 의류', 3, 'Women\'s Clothing Stores', 1],
  ['MRTSSM44814USN', '패밀리 의류', 3, 'Family Clothing Stores', 1],
  ['MRTSSM44819USN', '기타 의류', 3, 'Other Clothing Stores', 1],
  ['MRTSSM4482USN', '신발', 2, 'Shoe Stores'],
  ['RSSGHBMSN', '스포츠·취미·서적', 1, 'Sporting Goods, Hobby, Book, and Music Stores'],
  ['MRTSSM45111USN', '스포츠용품', 2, 'Sporting Goods Stores'],
  ['MRTSSM45112USN', '취미·완구·게임', 2, 'Hobby, Toy, and Game Stores'],
  ['MRTSSM451211USN', '서점', 2, 'Book Stores'],
  ['RSGMSN', '종합소매점', 1, 'General Merchandise Stores'],
  ['4522SMN', '백화점', 2, 'Department Stores'],
  ['SM4523USN', '기타 종합소매 (창고형 포함)', 2, 'General Merchandise Stores, Including Warehouse Clubs & Supercenters'],
  ['SM452311USN', '창고형 클럽·슈퍼센터', 3, 'Warehouse Clubs and Supercenters', 1],
  ['SM452319USN', '그 외 종합소매', 3, 'All Other General Merchandise Stores', 1],
  ['RSMSRN', '기타 소매점', 1, 'Miscellaneous Store Retailers'],
  ['MRTSSM4532USN', '사무용품·문구·선물', 2, 'Office Supplies, Stationery, and Gift Stores'],
  ['MRTSSM45321USN', '사무용품·문구', 3, 'Office Supplies and Stationery Stores', 1],
  ['MRTSSM45322USN', '선물·기념품', 3, 'Gift, Novelty, and Souvenir Stores', 1],
  ['MRTSSM45330USN', '중고품점', 2, 'Used Merchandise Stores'],
  ['RSNSRN', '무점포 (온라인 등)', 1, 'Nonstore Retailers'],
  ['MRTSSM4541USN', '온라인·통신판매', 2, 'Electronic Shopping and Mail-order Houses'],
  ['MRTSSM45431USN', '연료 판매', 2, 'Fuel Dealers'],
  ['RSFSDPN', '외식·주점', 1, 'Food Services and Drinking Places'],
  ['MRTSSM7225USN', '음식점', 2, 'Restaurants and Other Eating Places'],
  ['SM72251XUSN', '간편식·패스트푸드 등', 3, 'Limited Service Eating Places', 1],
]);
const RETAIL_MODES = [{ key: 'mom', label: 'MoM (전월비)' }, { key: 'yoy', label: 'YoY (전년동월비)' }, { key: 'raw', label: '금액' }];

// 산업생산·가동률 (연준 G.17, FRED release 13) 계절조정. 세부 표(eid 49745·50002)에 요약표(49670)의 최종재·비산업 공급재 줄을 더한 위계. 티커 없는 줄은 묶음 제목
const IP_ROWS = CPI_ROWS([
  ['INDPRO', '산업생산 전체', 0, 'Total IP'],
  [null, '시장별', 1, 'Market groups'],
  ['IPFPNSS', '최종재·비산업 공급재', 2, 'Final products and nonindustrial supplies'],
  ['IPFINAL', '최종재', 3, 'Final products'],
  ['IPCONGD', '소비재', 4, 'Consumer goods'],
  ['IPDCONGD', '내구 소비재', 5, 'Durable', 1],
  ['IPB51110S', '자동차', 6, 'Automotive products'],
  ['IPB51121S', '가정용 전자제품', 6, 'Home electronics'],
  ['IPB51122S', '가전·가구·카펫', 6, 'Appliances, furniture, carpeting'],
  ['IPB51123S', '기타 내구재', 6, 'Miscellaneous goods'],
  ['IPNCONGD', '비내구 소비재', 5, 'Nondurable'],
  ['IPB51210S', '비에너지', 6, 'Non-energy'],
  ['IPB51211S', '식품·담배', 7, 'Foods and tobacco'],
  ['IPB51212S', '의류', 7, 'Clothing'],
  ['IPB51213S', '화학제품', 7, 'Chemical products'],
  ['IPB51214S', '종이제품', 7, 'Paper products'],
  ['IPB51220S', '에너지', 6, 'Energy'],
  ['IPBUSEQ', '기업 설비', 4, 'Business equipment'],
  ['IPB52110S', '운송 장비', 5, 'Transit', 1],
  ['IPB52120S', '정보처리 장비', 5, 'Information processing'],
  ['IPB52130S', '산업용·기타', 5, 'Industrial and other'],
  ['IPB52300S', '국방·우주 장비', 4, 'Defense and space equipment'],
  ['IPB54000S', '비산업 공급재', 3, 'Nonindustrial supplies'],
  ['IPB54100S', '건설 자재', 4, 'Construction supplies'],
  ['IPB54200S', '사업용 자재', 4, 'Business supplies'],
  ['IPMAT', '원자재·부품', 2, 'Materials'],
  ['IPZ53010S', '비에너지', 3, 'Non-energy', 1],
  ['IPDMAT', '내구재', 4, 'Durable'],
  ['IPB53110S', '소비재 부품', 5, 'Consumer parts'],
  ['IPB53120S', '설비 부품', 5, 'Equipment parts'],
  ['IPB53130S', '기타', 5, 'Other'],
  ['IPNMAT', '비내구재', 4, 'Nondurable'],
  ['IPB53210S', '섬유', 5, 'Textile'],
  ['IPB53220S', '종이', 5, 'Paper'],
  ['IPB53230S', '화학', 5, 'Chemical'],
  ['IPB53300S', '에너지', 3, 'Energy'],
  [null, '산업별', 1, 'Industry groups'],
  ['IPMANSICS', '제조업', 2, 'Manufacturing'],
  ['IPMAN', '제조업 (NAICS)', 3, 'Manufacturing (NAICS)', 1],
  ['IPDMAN', '내구재 제조업', 4, 'Durable manufacturing'],
  ['IPG321S', '목재', 5, 'Wood products'],
  ['IPG327S', '비금속 광물', 5, 'Nonmetallic mineral products'],
  ['IPG331S', '1차 금속', 5, 'Primary metals'],
  ['IPG332S', '금속 가공', 5, 'Fabricated metal products'],
  ['IPG333S', '기계', 5, 'Machinery'],
  ['IPG334S', '컴퓨터·전자', 5, 'Computer and electronic products'],
  ['IPG335S', '전기장비·가전', 5, 'Electrical equip., appliances, and component'],
  ['IPG3361T3S', '자동차·부품', 5, 'Motor vehicles and parts'],
  ['IPG3364T9S', '항공우주·기타 운송장비', 5, 'Aerospace and miscellaneous transportation equipment'],
  ['IPG337S', '가구', 5, 'Furniture and related products'],
  ['IPG339S', '기타 내구재', 5, 'Miscellaneous'],
  ['IPNMAN', '비내구재 제조업', 4, 'Nondurable manufacturing'],
  ['IPG311A2S', '식품·음료·담배', 5, 'Food, beverage, and tobacco products'],
  ['IPG313A4S', '섬유', 5, 'Textile and product mills'],
  ['IPG315A6S', '의류·가죽', 5, 'Apparel and leather'],
  ['IPG322S', '종이', 5, 'Paper'],
  ['IPG323S', '인쇄', 5, 'Printing and support'],
  ['IPG324S', '석유·석탄 제품', 5, 'Petroleum and coal products'],
  ['IPG325S', '화학', 5, 'Chemicals'],
  ['IPG326S', '플라스틱·고무', 5, 'Plastics and rubber products'],
  ['IPGMFOS', '기타 제조업 (출판·벌목 등)', 3, 'Other manufacturing (non-NAICS)'],
  ['IPMINE', '광업', 2, 'Mining'],
  ['IPUTIL', '유틸리티', 2, 'Utilities'],
  ['IPG2211S', '전기', 3, 'Electric', 1],
  ['IPG2212S', '천연가스', 3, 'Natural gas'],
]);
const CU_ROWS = CPI_ROWS([
  ['TCU', '가동률 전체', 0, 'Total industry'],
  [null, '산업별', 1, 'Industry groups'],
  ['CUMFNS', '제조업', 2, 'Manufacturing'],
  ['MCUMFN', '제조업 (NAICS)', 3, 'Manufacturing (NAICS)', 1],
  ['CAPUTLGMFDS', '내구재 제조업', 4, 'Durable manufacturing'],
  ['CAPUTLG321S', '목재', 5, 'Wood products'],
  ['CAPUTLG327S', '비금속 광물', 5, 'Nonmetallic mineral products'],
  ['CAPUTLG331S', '1차 금속', 5, 'Primary metals'],
  ['CAPUTLG332S', '금속 가공', 5, 'Fabricated metal products'],
  ['CAPUTLG333S', '기계', 5, 'Machinery'],
  ['CAPUTLG334S', '컴퓨터·전자', 5, 'Computer and electronic products'],
  ['CAPUTLG335S', '전기장비·가전', 5, 'Electrical equip., appliances, and components'],
  ['CAPUTLG3361T3S', '자동차·부품', 5, 'Motor vehicles and parts'],
  ['CAPUTLG3364T9S', '항공우주·기타 운송장비', 5, 'Aerospace and miscellaneous transportation equipment'],
  ['CAPUTLG337S', '가구', 5, 'Furniture and related products'],
  ['CAPUTLG339S', '기타 내구재', 5, 'Miscellaneous'],
  ['CAPUTLGMFNS', '비내구재 제조업', 4, 'Nondurable manufacturing'],
  ['CAPUTLG311A2S', '식품·음료·담배', 5, 'Food, beverage, and tobacco products'],
  ['CAPUTLG313A4S', '섬유', 5, 'Textile and product mills'],
  ['CAPUTLG315A6S', '의류·가죽', 5, 'Apparel and leather'],
  ['CAPUTLG322S', '종이', 5, 'Paper'],
  ['CAPUTLG323S', '인쇄', 5, 'Printing and support'],
  ['CAPUTLG324S', '석유·석탄 제품', 5, 'Petroleum and coal products'],
  ['CAPUTLG325S', '화학', 5, 'Chemicals'],
  ['CAPUTLG326S', '플라스틱·고무', 5, 'Plastics and rubber products'],
  ['CAPUTLGMFOS', '기타 제조업 (출판·벌목 등)', 3, 'Other manufacturing (non-NAICS)'],
  ['CAPUTLG21S', '광업', 2, 'Mining'],
  ['CAPUTLG2211A2S', '유틸리티', 2, 'Utilities'],
  ['CAPUTLHITEK2S', '첨단기술 산업', 2, 'Selected high-technology industries'],
  ['CAPUTLG3341S', '컴퓨터·주변기기', 3, 'Computers and peripheral equipment', 1],
  ['CAPUTLG3342S', '통신장비', 3, 'Communications equipment'],
  [null, '첨단기술 산업 제외', 1, 'Measures excluding selected high-technology industries'],
  ['CAPUTLX50HTKS', '전체', 2, 'Total industry'],
  ['CAPUTLX4HTK2S', '제조업', 2, 'Manufacturing'],
  [null, '생산 단계별', 1, 'Stage-of-process groups'],
  ['CAPUTLB5610CS', '원재료', 2, 'Crude'],
  ['CAPUTLB562A3CS', '1차·중간재', 2, 'Primary and semifinished'],
  ['CAPUTLB5640CS', '완제품', 2, 'Finished'],
]);
const IP_TABLE = (eid) => `https://fred.stlouisfed.org/release/tables?rid=13&eid=${eid}`;
const IP_MODES = [{ key: 'mom', label: 'MoM (전월비)' }, { key: 'yoy', label: 'YoY (전년동월비)' }, { key: 'raw', label: '지수' }];

const NAV_ORDER = ['growth', 'gdp', 'flow', 'inflation', 'labor', 'industry', 'production', 'business', 'ism', 'household', 'retail', 'housing',
  'trade', 'fiscal', 'money', 'banks', 'finance', 'credit', 'kr-household', 'kr-consume', 'kr-labor'];

// 신용카드 이용금액 (백만 원 → 조 원)
const CARD_MODES = [{ key: 'yoy', label: 'YoY (전년동월비)' }, { key: 'raw', label: '금액' }];
const CARD_ROWS = [
  ['CARD_200000', '전체', 0], ['CARD_201000', '개인', 1], ['CARD_201010', '일반구매', 2], ['CARD_201020', '할부구매', 2],
  ['CARD_201030', '현금서비스', 2], ['CARD_202000', '법인', 1], ['CARD_200000_BANK', '은행계', 1], ['CARD_200000_NONBANK', '비은행계', 1],
].map(([code, name, level], i) => [i + 1, code, KRCARD_M, name, level, name]);

// 소비 페이지: [칼럼, 이름, 단계]
const rowsOf = (table, list) => list.map(([code, name, level], i) => [i + 1, code, table, name, level, name]);
const NC_AGES = [['NC_CARD_AGE_20', '20대 이하', '--slot-1'], ['NC_CARD_AGE_30', '30대', '--slot-2'], ['NC_CARD_AGE_40', '40대', '--slot-3'],
  ['NC_CARD_AGE_50', '50대', '--slot-4'], ['NC_CARD_AGE_60', '60대', '--slot-5'], ['NC_CARD_AGE_70', '70대 이상', '--slot-6']];
const GREEN_ROWS = rowsOf(GREEN_M, [['GB_CARD', '카드 국내승인액', 0], ['GB_ONLINE', '온라인 매출액', 0], ['GB_DEPT_CARD', '백화점 카드승인액', 0], ['GB_MART_CARD', '할인점 카드승인액', 0],
  ['GB_AUTO', '국산 승용차 내수판매량', 0], ['GB_FUEL', '차량연료 판매량', 0], ['GB_HIGHWAY', '고속도로 통행량', 0], ['GB_CHINA', '방한 중국인 관광객 수', 0]]);
const CCSI_ROWS = rowsOf(CCSI_M, [['CSI_FME', '소비자심리지수', 0], ['CSI_FMAA', '현재생활형편', 1], ['CSI_FMBA', '생활형편전망', 1], ['CSI_FMCA', '가계수입전망', 1], ['CSI_FMCB', '소비지출전망', 1],
  ['CSI_FMCCA', '내구재', 2], ['CSI_FMCCB', '의류비', 2], ['CSI_FMCCC', '외식비', 2], ['CSI_FMCCD', '여행비', 2], ['CSI_FMCCE', '교육비', 2], ['CSI_FMCCF', '의료·보건비', 2],
  ['CSI_FMCCG', '교양·오락·문화생활비', 2], ['CSI_FMCCH', '교통·통신비', 2], ['CSI_FMCCI', '주거비', 2], ['CSI_FMAB', '현재경기판단', 1], ['CSI_FMBB', '향후경기전망', 1],
  ['CSI_FMBE', '취업기회전망', 0], ['CSI_FMBG', '금리수준전망', 0], ['CSI_FMFA', '물가수준전망 (1년 후)', 0], ['CSI_FMFB', '주택가격전망', 0], ['CSI_FMFC', '임금수준전망', 0]]);
const SBIZ_ROWS = rowsOf(SBIZ_M, [['BSI_SB_NOW', '소상공인 체감', 0], ['BSI_SB_SALES_NOW', '매출', 1], ['BSI_SB_CASH_NOW', '자금사정', 1], ['BSI_SB_VISITORS_NOW', '구매고객 수', 1], ['BSI_SB_COST_NOW', '비용상황', 1],
  ['BSI_SB_RETAIL_NOW', '소매업', 1], ['BSI_SB_FOOD_NOW', '음식점업', 1], ['BSI_SB_MFG_NOW', '제조업', 1], ['BSI_SB_PERSONAL_NOW', '개인서비스업', 1], ['BSI_SB_EDU_NOW', '교육 서비스업', 1],
  ['BSI_SB_SPORTS_NOW', '스포츠·오락 서비스업', 1], ['BSI_SB_REALTY_NOW', '부동산업', 1], ['BSI_SB_REPAIR_NOW', '수리업', 1], ['BSI_SB_PROF_NOW', '전문·과학·기술 서비스업', 1],
  ['BSI_SB_NEXT', '소상공인 전망', 0], ['BSI_MK_NOW', '전통시장 체감', 0], ['BSI_MK_NEXT', '전통시장 전망', 0]]);

// 연령별 자영업자 (만 명). [칼럼, 이름, 색, 선 모양]
const KR_SE_AGES = [
  ['KR_SE_15_29', '29세 이하', '--slot-7', 'dashed'],
  ['KR_SE_30_39', '30대', '--slot-2'],
  ['KR_SE_40_49', '40대', '--slot-4', 'dashed'],
  ['KR_SE_50_59', '50대', '--slot-1', 'dotted'],
  ['KR_SE_60_OVER', '60세 이상', '--up'],
];
const krSeAges = (extra) => KR_SE_AGES.map(([exact, label, color, dash]) => ({ exact, label, color, dash, ...extra }));

// 업종별 근로자. [칼럼 끝, 이름(줄바꿈은 비교 차트용)]. 앞의 7개 = 상용근로자가 많은 업종
const KR_IND = [['MFG', '제조업'], ['HEALTH', '보건·\n복지'], ['TRADE', '도소매'], ['EDU', '교육'], ['PROF', '전문·\n과학'], ['PUBLIC', '공공\n행정'], ['ICT', '정보\n통신'],
  ['CONST', '건설업'], ['SUPPORT', '사업\n지원'], ['TRANS', '운수·\n창고'], ['FOOD', '숙박·\n음식점'], ['FIN', '금융·\n보험'], ['PERSONAL', '개인\n서비스'], ['AGRI', '농림\n어업']];
const KR_IND_COLORS = ['--slot-1', '--slot-2', '--slot-3', '--slot-4', '--slot-5', '--slot-6', '--slot-7'];
const krInd = (g) => KR_IND.map(([c, label]) => ({ exact: `IND_${g}_${c}`, div: `IND_${g}_TOTAL`, scale: 100, label, half: true }));

const OECD_NAMES = { AUS: '호주', AUT: '오스트리아', BEL: '벨기에', CAN: '캐나다', CHE: '스위스', CHL: '칠레', COL: '콜롬비아', CRI: '코스타리카', CZE: '체코', DEU: '독일', DNK: '덴마크', ESP: '스페인', FIN: '핀란드', FRA: '프랑스', GRC: '그리스', HUN: '헝가리', IRL: '아일랜드', ISR: '이스라엘', ITA: '이탈리아', JPN: '일본', KOR: '한국', LTU: '리투아니아', LUX: '룩셈부르크', LVA: '라트비아', MEX: '멕시코', NLD: '네덜란드', NZL: '뉴질랜드', POL: '폴란드', PRT: '포르투갈', SVN: '슬로베니아', SWE: '스웨덴', TUR: '튀르키예', USA: '미국' };
const oecdDefs = (kind) => Object.entries(OECD_NAMES).map(([c, label]) => ({ exact: `OECD_${kind}_${c}`, label, country: c }));

const PAGES = {
  // 한국 › 개인·가계 (내용은 하위 페이지에)
  'kr-household': { group: 'kr', title: '개인·가계', charts: [] },
  'kr-consume': {
    group: 'kr',
    parent: 'kr-household',
    title: '소비',
    subtabs: [['nowcast', '나우캐스트 (주간)'], ['card', '카드 이용금액'], ['green', '그린북 속보'], ['ccsi', '소비자심리지수'], ['sbiz', '소상공인 BSI']],
    descs: {
      nowcast: '국가데이터처 나우캐스트의 신용카드 이용금액(신한카드 자료), 매주 금요일 기준. 2주쯤 뒤에 나와요. 정식 승인 통계가 아닌 실험적 통계예요. 설·추석이 든 주는 해마다 날짜가 달라 전년비가 크게 튀니 4주 평균으로 보세요. <a href="https://data.kostat.go.kr/nowcast/main.do?initId=1" target="_blank" rel="noopener">원본 화면 ↗</a>',
      card: '한국은행 ECOS 신용카드 통계(601Y003), 월간. 계절조정을 하지 않은 값이라 명절·연말·영업일 수에 따라 달마다 출렁여요. 체크카드는 들어 있지 않아요.',
      green: '재정경제부 「최근 경제동향」(그린북, 매월 중순)의 민간소비·서비스업 장에 실린 지난달 속보 지표. 모두 전년동월비예요. 속보치라 나중에 나오는 정식 통계와 다를 수 있어요.',
      ccsi: '한국은행 소비자동향조사(ECOS 511Y002), 월간. 소비자심리지수는 장기평균(2003년~전년 12월)을 100으로 놓은 값, 나머지 CSI는 100보다 크면 좋아졌다(늘었다·오른다)는 답이 더 많다는 뜻이에요.',
      sbiz: '소상공인시장진흥공단 소상공인시장 경기동향조사, 월간. 100보다 작으면 나빠졌다는 답이 더 많다는 뜻. 전망은 그 달을 앞두고 전월에 물은 값이에요. 2007~2010년은 격월·분기 조사라 띄엄띄엄 있어요.',
    },
    updatedBySub: true,
    cols: 3,
    defaultPeriod: 's2020',
    nipa: [
      { sub: 'card', id: 'kr-card-table', title: '신용카드 이용금액', unit: '조 원', digits: 1, scale: 1e-6, modes: CARD_MODES, rows: CARD_ROWS, sep: [7], src: 'https://ecos.bok.or.kr/',
        note: '원계열. 구분선 아래는 전체 금액을 카드사 종류별로 나눈 것. 은행계 = 은행과 은행 계열 카드사.' },
      { sub: 'green', id: 'kr-green-table', title: '그린북 소비 속보 지표', unit: '전년동월비 %', digits: 1, rows: GREEN_ROWS, src: 'https://eiec.kdi.re.kr/policy/materialList.do?search_txt=%EC%B5%9C%EA%B7%BC%20%EA%B2%BD%EC%A0%9C%EB%8F%99%ED%96%A5',
        note: '카드 국내승인액은 공과금 제외(여신금융협회 속보)' },
      { sub: 'ccsi', id: 'kr-ccsi-table', title: '소비자동향조사 세부 지수', unit: '지수', digits: 0, rows: CCSI_ROWS, src: 'https://ecos.bok.or.kr/', note: '소비자심리지수는 소수 첫째 자리까지 발표되지만 여기서는 반올림' },
      { sub: 'sbiz', id: 'kr-sbiz-table', title: '소상공인 체감 BSI (부문·업종별)', unit: '지수', digits: 1, rows: SBIZ_ROWS, src: 'https://www.mss.go.kr/site/smba/foffice/ex/statDB/stReportRoList.do?gb=1',
        note: '부문·업종별은 2025년 3월부터. 비용상황은 다른 부문과 반대로 움직이는 일이 많아 따로 보세요' },
    ],
    charts: [
      { sub: 'nowcast', id: 'nc-yoy', span2: true, title: '신용카드 이용금액 증가율 (전년동기비)', table: NOWCAST_W, unit: '%', digits: 1, ref: 0, defs: [
        { color: '--slot-1', label: '4주 평균', exact: 'NC_CARD_ALL', ma: 4, transform: 'yoy52' },
        { other: true, hidden: true, label: '주별', exact: 'NC_CARD_ALL', transform: 'yoy52' },
      ], note: '52주 전과 비교. 주별 값은 범례를 누르면 보여요' },
      { sub: 'nowcast', id: 'nc-level', title: '신용카드 이용금액 (2020년 1월=100)', table: NOWCAST_W, unit: 'p', digits: 1, defs: [
        { color: '--slot-1', label: '4주 평균', exact: 'NC_CARD_ALL', ma: 4 },
        { other: true, hidden: true, label: '주별', exact: 'NC_CARD_ALL' },
      ] },
      { sub: 'nowcast', id: 'nc-age', title: '연령대별 증가율', table: NOWCAST_W, unit: '%', digits: 1, ref: 0, legendWrap: true, defs: NC_AGES.map(([exact, label, color]) => ({ exact, label, color, ma: 4, transform: 'yoy52' })), note: '4주 평균, 전년동기비' },
      { sub: 'nowcast', id: 'nc-ind1', title: '업종별 증가율: 생활', table: NOWCAST_W, unit: '%', digits: 1, ref: 0, legendWrap: true, defs: [
        { color: '--slot-1', label: '식료품·음료', exact: 'NC_CARD_IND_01' }, { color: '--slot-2', label: '외식', exact: 'NC_CARD_IND_111' },
        { color: '--slot-3', label: '보건', exact: 'NC_CARD_IND_06' }, { color: '--slot-4', label: '교육', exact: 'NC_CARD_IND_10' },
      ].map((d) => ({ ...d, ma: 4, transform: 'yoy52' })), note: '4주 평균, 전년동기비' },
      { sub: 'nowcast', id: 'nc-ind2', title: '업종별 증가율: 여가·의류', table: NOWCAST_W, unit: '%', digits: 1, ref: 0, legendWrap: true, defs: [
        { color: '--slot-1', label: '의류·신발', exact: 'NC_CARD_IND_03' }, { color: '--slot-2', label: '오락·문화', exact: 'NC_CARD_IND_09' }, { color: '--slot-3', label: '숙박', exact: 'NC_CARD_IND_112' },
      ].map((d) => ({ ...d, ma: 4, transform: 'yoy52' })), note: '4주 평균, 전년동기비' },
      { sub: 'card', id: 'kr-card-amt', span2: true, title: '월별 신용카드 이용금액', table: KRCARD_M, unit: '조 원', digits: 1, bar: true, stack: true, defs: [
        { color: '--slot-1', label: '개인', exact: 'CARD_201000', scale: 1e-6 },
        { color: '--slot-2', label: '법인', exact: 'CARD_202000', scale: 1e-6 },
      ], note: '현금서비스 포함' },
      { sub: 'card', id: 'kr-card-yoy', title: '이용금액 증가율 (YoY)', table: KRCARD_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '개인', exact: 'CARD_201000', transform: 'yoy' },
        { color: '--slot-5', label: '전체', exact: 'CARD_200000', transform: 'yoy' },
        { color: '--slot-2', hidden: true, label: '법인', exact: 'CARD_202000', transform: 'yoy' },
      ], note: '법인은 변동이 커서 숨겨 뒀어요. 범례를 누르면 보여요' },
      { sub: 'card', id: 'kr-card-type', title: '개인 이용금액 구성', table: KRCARD_M, unit: '조 원', digits: 1, bar: true, stack: true, defs: [
        { color: '--slot-1', label: '일반구매', exact: 'CARD_201010', scale: 1e-6 },
        { color: '--slot-4', label: '할부구매', exact: 'CARD_201020', scale: 1e-6 },
        { color: '--slot-2', label: '현금서비스', exact: 'CARD_201030', scale: 1e-6 },
      ] },
      { sub: 'card', id: 'kr-card-share', title: '개인 이용금액 중 할부·현금서비스', table: KRCARD_M, unit: '%', digits: 1, zero: true, defs: [
        { color: '--slot-4', label: '할부구매', exact: 'CARD_201020', div: 'CARD_201000', scale: 100 },
        { color: '--slot-2', label: '현금서비스', exact: 'CARD_201030', div: 'CARD_201000', scale: 100 },
      ], note: '분모는 개인 이용금액 전체' },
      { sub: 'card', id: 'kr-card-ticket', title: '개인 일반구매 1건당 금액', table: KRCARD_M, unit: '만 원', digits: 2, defs: [
        { color: '--slot-1', label: '1건당 금액', exact: 'CARD_201010', div: 'CARD_101010', scale: 0.1 },
      ], note: '일반구매 금액 ÷ 건수 (할부 제외)' },
      { sub: 'green', id: 'gb-card', span2: true, title: '카드 국내승인액 (전년동월비)', table: GREEN_M, unit: '%', digits: 1, ref: 0, defs: [
        { color: '--slot-1', label: '카드 국내승인액', exact: 'GB_CARD' },
      ], note: '공과금 제외' },
      { sub: 'green', id: 'gb-online', title: '온라인 매출액', table: GREEN_M, unit: '%', digits: 1, ref: 0, defs: [
        { color: '--slot-2', label: '온라인 매출액', exact: 'GB_ONLINE' },
      ], note: '전년동월비. 2020년부터 온라인 카드승인액' },
      { sub: 'green', id: 'gb-store', title: '백화점·할인점', table: GREEN_M, unit: '%', digits: 1, ref: 0, defs: [
        { color: '--slot-1', label: '백화점', splice: ['GB_DEPT_SALES', 'GB_DEPT_CARD'] },
        { color: '--slot-2', label: '할인점', splice: ['GB_MART_SALES', 'GB_MART_CARD'] },
      ], note: '전년동월비. 2023년 6월부터 카드승인액, 그전은 매출액' },
      { sub: 'green', id: 'gb-auto', title: '국산 승용차 내수판매량', table: GREEN_M, unit: '%', digits: 1, ref: 0, defs: [
        { color: '--slot-4', label: '승용차 내수판매량', exact: 'GB_AUTO' },
      ], note: '전년동월비' },
      { sub: 'green', id: 'gb-china', since: 2025, title: '방한 중국인 관광객', table: GREEN_M, unit: '%', digits: 1, ref: 0, defs: [
        { color: '--slot-3', label: '중국인 관광객 수', exact: 'GB_CHINA', since: 2025 },
      ], note: '전년동월비. 2023~2024년은 코로나 기저효과로 최고 1,300%까지 올라 2025년부터 표시' },
      { sub: 'ccsi', id: 'ccsi-main', span2: true, title: '소비자심리지수 (CCSI)', table: CCSI_M, unit: 'p', digits: 1, ref: 100, defs: [
        { color: '--slot-1', label: '소비자심리지수', exact: 'CSI_FME', sameMonth: true },
      ], note: '점선 = 장기평균 100' },
      { sub: 'ccsi', id: 'ccsi-econ', title: '경기·취업', table: CCSI_M, unit: 'p', digits: 0, ref: 100, legendWrap: true, defs: [
        { color: '--slot-1', label: '현재경기판단', exact: 'CSI_FMAB' }, { color: '--slot-2', label: '향후경기전망', exact: 'CSI_FMBB' }, { color: '--slot-3', label: '취업기회전망', exact: 'CSI_FMBE' },
      ] },
      { sub: 'ccsi', id: 'ccsi-home', title: '생활형편·수입·지출', table: CCSI_M, unit: 'p', digits: 0, ref: 100, legendWrap: true, defs: [
        { color: '--slot-1', label: '현재생활형편', exact: 'CSI_FMAA' }, { color: '--slot-2', label: '생활형편전망', exact: 'CSI_FMBA' },
        { color: '--slot-3', label: '가계수입전망', exact: 'CSI_FMCA' }, { color: '--slot-4', label: '소비지출전망', exact: 'CSI_FMCB' },
      ] },
      { sub: 'ccsi', id: 'ccsi-items', title: '항목별 지출전망', table: CCSI_M, unit: 'p', digits: 0, ref: 100, legendWrap: true, defs: [
        { color: '--slot-1', label: '내구재', exact: 'CSI_FMCCA' }, { color: '--slot-2', label: '의류비', exact: 'CSI_FMCCB' }, { color: '--slot-3', label: '외식비', exact: 'CSI_FMCCC' },
        { color: '--slot-4', label: '여행비', exact: 'CSI_FMCCD' }, { color: '--slot-5', label: '의료·보건비', exact: 'CSI_FMCCF' },
      ], note: '교육·교통·주거비 등은 아래 표에' },
      { sub: 'ccsi', id: 'ccsi-price', title: '물가·금리·집값·임금 전망', table: CCSI_M, unit: 'p', digits: 0, ref: 100, legendWrap: true, defs: [
        { color: '--slot-1', label: '주택가격', exact: 'CSI_FMFB' }, { color: '--slot-2', label: '금리수준', exact: 'CSI_FMBG' }, { color: '--slot-3', label: '물가수준', exact: 'CSI_FMFA' }, { color: '--slot-4', label: '임금수준', exact: 'CSI_FMFC' },
      ], note: '100보다 크면 오를 것이라는 답이 더 많음' },
      { sub: 'sbiz', id: 'sb-main', span2: true, title: '소상공인 체감·전망 BSI', table: SBIZ_M, unit: 'p', digits: 1, ref: 100, defs: [
        { color: '--slot-1', label: '체감', exact: 'BSI_SB_NOW' }, { color: '--slot-2', label: '전망', exact: 'BSI_SB_NEXT' },
      ], note: '점선 = 보합 100' },
      { sub: 'sbiz', id: 'sb-market', title: '전통시장 체감·전망 BSI', table: SBIZ_M, unit: 'p', digits: 1, ref: 100, defs: [
        { color: '--slot-1', label: '체감', exact: 'BSI_MK_NOW' }, { color: '--slot-2', label: '전망', exact: 'BSI_MK_NEXT' },
      ] },
      { sub: 'sbiz', id: 'sb-part', since: 2025, title: '부문별 체감 BSI', table: SBIZ_M, unit: 'p', digits: 1, legendWrap: true, defs: [
        { color: '--slot-1', label: '매출', exact: 'BSI_SB_SALES_NOW' }, { color: '--slot-2', label: '자금사정', exact: 'BSI_SB_CASH_NOW' }, { color: '--slot-3', label: '구매고객 수', exact: 'BSI_SB_VISITORS_NOW' },
      ], note: '2025년 3월부터' },
      { sub: 'sbiz', id: 'sb-ind1', since: 2025, title: '업종별 체감 BSI: 소매·음식점 등', table: SBIZ_M, unit: 'p', digits: 1, legendWrap: true, defs: [
        { color: '--slot-1', label: '소매업', exact: 'BSI_SB_RETAIL_NOW' }, { color: '--slot-2', label: '음식점업', exact: 'BSI_SB_FOOD_NOW' }, { color: '--slot-3', label: '개인서비스업', exact: 'BSI_SB_PERSONAL_NOW' }, { color: '--slot-4', label: '제조업', exact: 'BSI_SB_MFG_NOW' },
      ], note: '2025년 3월부터' },
      { sub: 'sbiz', id: 'sb-ind2', since: 2025, title: '업종별 체감 BSI: 교육·여가 등', table: SBIZ_M, unit: 'p', digits: 1, legendWrap: true, defs: [
        { color: '--slot-1', label: '교육', exact: 'BSI_SB_EDU_NOW' }, { color: '--slot-2', label: '스포츠·오락', exact: 'BSI_SB_SPORTS_NOW' }, { color: '--slot-3', label: '부동산', exact: 'BSI_SB_REALTY_NOW' }, { color: '--slot-4', label: '수리', exact: 'BSI_SB_REPAIR_NOW' }, { color: '--slot-5', label: '전문·과학', exact: 'BSI_SB_PROF_NOW' },
      ], note: '2025년 3월부터' },
    ],
  },
  'kr-labor': {
    group: 'kr',
    title: '고용 및 인구',
    desc: '국가데이터처 경제활동인구조사(MDIS 원자료 집계), 연평균. 자영업자 = 고용원 있는 자영업자 + 고용원 없는 자영업자. OECD 비교는 OECD 자료로, 무급가족종사자도 자영업자에 포함. 가구 소득·상환액은 가계금융복지조사(평균은 ECOS와 국가데이터처 통계표, 중앙값은 KOSIS). 업종별 근로자는 지역별고용조사(KOSIS).',
    cols: 3,
    defaultPeriod: 's2000',
    charts: [
      { id: 'kr-se-share', heading: '연령별 자영업자', title: '전체 취업자 중 연령별 자영업자 비중', table: KOREA_A, unit: '%', unit2: '%', digits: 1, range2: [12, 30], legendWrap: true, defs: [
        ...krSeAges({ div: 'KR_EMPLOYED', scale: 100 }),
        { color: '--slot-5', label: '전체(우)', exact: 'KR_SE_TOTAL', div: 'KR_EMPLOYED', scale: 100, right: true },
        { other: true, dash: 'dashed', label: '전체 추세(우)', exact: 'KR_SE_SHARE_TREND', right: true },
      ], note: '연령별 합 = 전체. 추세 = 2000~14년 감소폭이 이어졌다고 가정' },
      { id: 'kr-se-count', title: '연령별 자영업자 수', table: KOREA_A, unit: '만 명', unit2: '만 명', digits: 1, range2: [450, 700], legendWrap: true, defs: [
        ...krSeAges(),
        { color: '--slot-5', label: '전체(우)', exact: 'KR_SE_TOTAL', right: true },
      ] },
      { id: 'kr-se-mix', title: '자영업자의 연령별 구성', table: KOREA_A, unit: '%', digits: 1, max: 100, bar: true, stack: true, defs: krSeAges({ div: 'KR_SE_TOTAL', scale: 100 }) },
      { id: 'kr-se-emp', title: '연령대별 취업자 중 자영업자 비중', table: KOREA_A, unit: '%', digits: 1, legendWrap: true, defs: [
        ...KR_SE_AGES.map(([exact, label, color, dash]) => ({ exact, label, color, dash, div: exact.replace('KR_SE_', 'KR_EMP_'), scale: 100 })),
        { color: '--slot-5', label: '전체', exact: 'KR_SE_TOTAL', div: 'KR_EMPLOYED', scale: 100 },
      ], note: '분모는 그 연령대 취업자 (예: 60세 이상 자영업자 ÷ 60세 이상 취업자)' },
      { id: 'kr-hh-income', heading: '자영업자·상용근로자 가구 비교', title: '가구당 처분가능소득 (평균)', table: KOREA_A, unit: '만 원', digits: 0, since: 2016, zero: true, defs: [
        { color: '--slot-1', label: '상용근로자 가구', exact: 'KR_HH_INC_EMP' },
        { color: '--slot-2', label: '자영업자 가구', exact: 'KR_HH_INC_SE' },
      ], note: '연간, 가구주 직업 기준. 자료: 가계금융복지조사' },
      { id: 'kr-hh-income-med', title: '가구당 처분가능소득 (중앙값)', table: KOREA_A, unit: '만 원', digits: 0, since: 2016, zero: true, max: 8000, defs: [
        { color: '--slot-1', label: '상용근로자 가구', exact: 'KR_HH_INC_MED_EMP' },
        { color: '--slot-2', label: '자영업자 가구', exact: 'KR_HH_INC_MED_SE' },
      ], note: '연간, 소득순으로 세웠을 때 한가운데 가구의 소득' },
      { id: 'kr-hh-repay', title: '처분가능소득 대비 원리금 상환액', table: KOREA_A, unit: '%', digits: 1, since: 2016, zero: true, defs: [
        { color: '--slot-1', label: '상용근로자 가구', exact: 'KR_HH_REPAY_EMP', div: 'KR_HH_INC_EMP', scale: 100 },
        { color: '--slot-2', label: '자영업자 가구', exact: 'KR_HH_REPAY_SE', div: 'KR_HH_INC_SE', scale: 100 },
      ], note: '가구 평균 상환액 ÷ 가구 평균 소득. 빚 없는 가구 포함' },
      { id: 'kr-ind-mix', heading: '업종별 근로자', title: '상용근로자의 업종별 구성', table: KORIND_A, unit: '%', digits: 1, max: 100, bar: true, stack: true, legendWrap: true, since: 2013, defs: [
        ...krInd('EMP').slice(0, 7).map((d, i) => ({ ...d, label: d.label.replace('\n', ''), color: KR_IND_COLORS[i] })),
        { other: true, label: '기타', exact: 'IND_EMP_REST', div: 'IND_EMP_TOTAL', scale: 100, half: true },
      ], note: '매년 상반기(4월) 기준. 자료: 지역별고용조사' },
      { id: 'kr-ind-compare', span2: true, title: '업종별 비중: 상용근로자와 비임금근로자', table: KORIND_A, unit: '%', digits: 1, cross: 'industry', defs: [...krInd('EMP'), ...krInd('NW')] },
      { id: 'oecd-se', heading: 'OECD 비교', span2: true, title: 'OECD 국가별 취업자 중 자영업자 비중', table: OECD_A, unit: '%', digits: 1, cross: 'bar', defs: oecdDefs('SE') },
      { id: 'oecd-se-gdp', title: '자영업자 비중과 명목 GDP', table: OECD_A, unit: '%', digits: 1, cross: 'scatter', xMax: 6,
        labels: { COL: '', MEX: '', GRC: 'up', TUR: 'left', KOR: 'up', ITA: 'down', FRA: '', JPN: '', DEU: '', CAN: '' }, defs: [...oecdDefs('SE'), ...oecdDefs('GDP')] },
    ],
  },
  inflation: {
    group: 'us',
    title: '물가',
    desc: 'FRED 기준. 물가지표는 지수의 전년동월비(%)로 계산.',
    subtabs: [['main', 'Main'], ['cpi', 'CPI'], ['pce', 'PCE']],
    cols: 3,
    defaultPeriod: 's2020',
    nipa: [
      // variants: 품목별 / 특수 집계(근원 등)를 버튼으로 고름. modes: 전월비·전년동월비·지수
      // 성격별: BLS 뉴스 릴리스 요약표와 같은 구성 (식품 / 에너지 / 근원)
      { sub: 'cpi', id: 'cpi-type', title: 'CPI 성격별 (계절조정)', unit: '지수, 1982-84=100', digits: 1, modes: CPI_MODES, rows: CPI_SUMMARY, src: 'https://www.bls.gov/news.release/cpi.t0a.htm',
        note: 'BLS CPI-U 요약표와 같은 구성. 계절조정 지수(FRED)로 계산해서 YoY는 BLS 발표(원계열 기준)와 0.1%p 정도 다를 수 있어요. \'연료유 등\'은 BLS 표의 Fuel oil(단독 지수는 FRED에 없음)과 달라요. 2025년 10월 CPI는 셧다운으로 발표되지 않아 2026년 10월 YoY·2025년 11월 MoM이 비어 있어요.' },
      // 품목별: 지출 항목 기준 (FRED 발표표). 특수 집계는 버튼으로
      { sub: 'cpi', id: 'cpi-table', title: 'CPI 품목별 (계절조정)', digits: 1, modes: CPI_MODES, foldByVariant: true, src: CPI_TABLE(34483), variants: [
        { key: 'item', label: '품목별 (지출 항목)', rows: CPI_ITEM, unit: '지수, 1982-84=100' },
        { key: 'special', label: '특수 집계', rows: CPI_SPECIAL, unit: '지수, 1982-84=100' },
      ], note: 'BLS CPI-U 지출 항목별 계절조정 지수(FRED). ▸ 줄을 누르면 세부 품목이 펼쳐져요.' },
      { sub: 'pce', id: 'pce-table', title: 'PCE 물가 (계절조정)', unit: '지수, 2017=100', digits: 1, modes: CPI_MODES, rows: PCE_PRICE, highlight: [1, 6], sep: [6], memoFrom: 7, src: 'https://fred.stlouisfed.org/release/tables?rid=54&eid=3208',
        note: 'BEA 개인소득·지출 발표의 PCE 물가지수(FRED). 구분선 아래는 같은 품목을 다르게 묶은 집계예요. \'시장가격 기반\'은 은행 무료 서비스처럼 실제 가격이 없어 BEA가 추정하는 항목을 뺀 물가예요. 슈퍼코어는 원표에 없어 FRED 별도 시리즈(IA001260M)로 넣었어요.' },
      { sub: 'pce', id: 'pce-items', title: 'PCE 물가 품목별 (계절조정)', digits: 1, modes: CPI_MODES, foldByVariant: true, src: 'https://apps.bea.gov/iTable/?reqid=19&step=2&isuri=1&categories=underlying', variants: [
        { key: 'item', label: '품목별', rows: PCE_ITEM, unit: '지수, 2017=100' },
        { key: 'special', label: '추가 집계', rows: PCE_SPECIAL, unit: '지수, 2017=100' },
      ], note: 'BEA 세부표 Table 2.4.4U (원표 링크에서 Section 2). ▸ 줄을 누르면 세부 품목이 펼쳐져요. 세부 품목은 BEA가 추정에 많이 의존해 정확도가 낮고 자주 수정돼요.' },
    ],
    charts: [
      { sub: 'main', id: 'chart-price', title: '기준금리 · CPI · 근원 CPI · PCE · Core PCE', table: FRED_M, unit: '%', wide: true, defs: [
        { ...FED_UPPER, monthly: true },
        { color: '--slot-1', label: 'CPI', exact: 'CPIAUCSL', transform: 'yoy' },
        { color: '--slot-4', label: '근원 CPI', exact: 'CPILFESL', transform: 'yoy' },
        { color: '--slot-2', label: 'PCE', exact: 'PCEPI', transform: 'yoy' },
        { color: '--slot-3', label: 'Core PCE', exact: 'PCEPILFE', transform: 'yoy' },
      ] },
      { sub: 'cpi', id: 'cpi-yoy', title: 'CPI · 근원 CPI (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: 'CPI', exact: 'CPIAUCSL', transform: 'yoy' },
        { color: '--slot-2', label: '근원 CPI', exact: 'CPILFESL', transform: 'yoy' },
      ] },
      { sub: 'cpi', id: 'cpi-mom', title: 'CPI · 근원 CPI (MoM)', table: FRED_M, unit: '%', digits: 1, bar: true, defs: [
        { color: '--slot-1', label: 'CPI', exact: 'CPIAUCSL', transform: 'mom' },
        { color: '--slot-2', label: '근원 CPI', exact: 'CPILFESL', transform: 'mom' },
      ], note: '계절조정 지수의 전월비' },
      { sub: 'cpi', id: 'cpi-core', title: '근원 상품 · 주거비 · 서비스 (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '근원 상품', exact: 'CUSR0000SACL1E', transform: 'yoy' },
        { color: '--slot-2', label: '주거비', exact: 'CUSR0000SAH1', transform: 'yoy' },
        { color: '--slot-3', label: '서비스(주거 임대료 제외)', exact: 'CUSR0000SASL2RS', transform: 'yoy' },
        { other: true, hidden: true, dash: 'dashed', label: '에너지', exact: 'CPIENGSL', transform: 'yoy' },
        { other: true, hidden: true, dash: 'dotted', label: '식품', exact: 'CPIUFDSL', transform: 'yoy' },
      ], note: '근원 상품 = 식품·에너지 제외 상품, 주거비 = Shelter. 에너지·식품은 범례를 누르면 보여요' },
      { sub: 'pce', id: 'pce-yoy', title: 'PCE · 근원 · 슈퍼코어 (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: 'PCE', exact: 'PCEPI', transform: 'yoy' },
        { color: '--slot-2', label: '근원 PCE', exact: 'PCEPILFE', transform: 'yoy' },
        { color: '--slot-3', label: '슈퍼코어', exact: 'IA001260M', transform: 'yoy' },
      ], note: '슈퍼코어 = 에너지·주거를 뺀 서비스' },
      { sub: 'pce', id: 'pce-mom', title: 'PCE · 근원 PCE (MoM)', table: FRED_M, unit: '%', digits: 1, bar: true, defs: [
        { color: '--slot-1', label: 'PCE', exact: 'PCEPI', transform: 'mom' },
        { color: '--slot-2', label: '근원 PCE', exact: 'PCEPILFE', transform: 'mom' },
      ], note: '계절조정 지수의 전월비' },
      { sub: 'pce', id: 'pce-type', title: '내구재 · 비내구재 · 서비스 (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '내구재', exact: 'DDURRG3M086SBEA', transform: 'yoy' },
        { color: '--slot-2', label: '비내구재', exact: 'DNDGRG3M086SBEA', transform: 'yoy' },
        { color: '--slot-3', label: '서비스', exact: 'DSERRG3M086SBEA', transform: 'yoy' },
        { other: true, hidden: true, dash: 'dashed', label: '에너지', exact: 'DNRGRG3M086SBEA', transform: 'yoy' },
        { other: true, hidden: true, dash: 'dotted', label: '식품', exact: 'DFXARG3M086SBEA', transform: 'yoy' },
      ], note: '에너지·식품은 범례를 누르면 보여요' },
    ],
  },
  labor: {
    group: 'us',
    title: '고용',
    desc: 'FRED 기준. 미국 고용지표.',
    charts: [
      { id: 'chart-nfp', title: '미국 비농업 취업자수 증감 (전월대비)', table: FRED_M, unit: '천 명', digits: 0, bar: true, defs: [
        { color: '--slot-1', label: '취업자 증감', exact: 'PAYEMS', transform: 'diff' },
      ] },
      { id: 'chart-unemp', title: '미국 실업률 · JOLTS 구인비율', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '실업률', exact: 'UNRATE' },
        { color: '--slot-2', label: '구인비율', exact: 'JTSJOR' },
      ] },
    ],
  },
  housing: {
    group: 'us',
    title: '주택 및 부동산',
    desc: 'FRED 기준(기존주택판매는 인포맥스). 계절조정 연율(SAAR).',
    charts: [
      { id: 'chart-starts', title: '미국 주택착공 · 허가건수', table: FRED_M, unit: '천 호', digits: 0, defs: [
        { color: '--slot-1', label: '착공', exact: 'HOUST' },
        { color: '--slot-2', label: '허가', exact: 'PERMIT' },
      ] },
      { id: 'chart-newhome', title: '미국 신규주택판매', table: FRED_M, unit: '천 호', digits: 0, defs: [
        { color: '--slot-1', label: '신규주택판매', exact: 'HSN1F' },
      ] },
    ],
  },
  growth: { group: 'us', title: '국민계정(GDP)', charts: [] },
  // parent: 사이드바에서 이 페이지 아래에 들여써서 보여줌
  gdp: {
    group: 'us',
    parent: 'growth',
    title: 'GDP',
    desc: 'BEA 국민계정 발표표(FRED release 53) 기준 — fred 리포 NIPA 항목 DB를 바로 읽어요. 표는 최신 분기가 오른쪽이에요.',
    subtabs: [['chg', '변동'], ['contrib', '기여도'], ['core', 'Core GDP'], ['gdi', 'GDI']],
    defaultPeriod: 's2020',
    // nipa: 발표표 블록 (rows = [줄, 티커, DB, 항목명, 단계, 영문, 새 줄]). 열은 기간 안의 분기, 최신이 오른쪽
    // src: FRED 원표 링크, modes: 기준 버튼(YoY/QoQ/원래 값) 표시, noPct: 음수가 될 수 있어 증가율을 비우는 줄
    // highlight: 강조할 줄, sep: 위에 구분선을 넣을 줄 (위계와 무관)
    nipa: [
      { sub: 'chg', id: 'nipa-111', title: '실질 GDP 변동률', unit: '%', digits: 1, rows: NIPA_151, src: FRED_TABLE(13498),
        note: '전기 대비 연율(%). 1줄이 헤드라인 성장률이에요. 재고 변동·순수출은 수준이 음수가 될 수 있어 BEA가 변동률을 내지 않아 비워 둬요. ▸ 줄을 누르면 세부 항목이 펼쳐져요.' },
      { sub: 'contrib', id: 'nipa-112', title: '실질 GDP 성장률 기여도', unit: '%p', digits: 2, rows: NIPA_152, src: FRED_TABLE(13562),
        note: '전기 대비 연율(%). 1줄은 실질 GDP 성장률, 나머지는 성장률에 대한 기여도(%p)라 하위 항목을 더하면 위 항목이 돼요.' },
      { sub: 'core', id: 'nipa-141', title: 'Core GDP (민간 국내구매자 최종판매)', unit: '%', digits: 1, rows: NIPA_141, src: FRED_TABLE(13445), highlight: [1, 8], sep: [7],
        note: '전기 대비 연율(%). Core GDP(8줄) = 개인소비 + 민간 고정투자. 변동이 큰 순수출·재고·정부를 빼서 민간 수요의 기조를 봐요. 재고 변동은 BEA가 변동률을 내지 않아 비워 둬요. 7줄부터는 참고 항목이에요.' },
      { sub: 'gdi', id: 'nipa-110', title: '국내총소득 (GDI)', unit: '십억 달러', digits: 1, rows: NIPA_110, src: FRED_TABLE(17636), modes: true, noPct: new Set([19, 20, 24]),
        note: '계절조정 연율. 소득 쪽에서 잰 GDP로, GDP − GDI = 통계적 불일치(24줄). 기업이익은 한 달 늦게 나와 속보치 분기엔 GDI·순영업잉여·기업이익이 비어 있어요. 음수가 될 수 있는 줄은 증가율을 비워 둬요.' },
      { sub: 'chg', id: 'nipa-115', title: '명목 GDP', unit: '십억 달러', digits: 1, rows: NIPA_155, src: FRED_TABLE(14897), modes: true, noPct: NIPA_NO_PCT,
        note: '계절조정 연율. 원래 값 기준 소비 + 투자 + 순수출 + 정부 = GDP, 순수출 = 수출 − 수입. 재고 변동·순수출은 음수가 될 수 있어 증가율은 비워 둬요.' },
    ],
    charts: [
      { sub: 'contrib', id: 'chart-gdp-contrib', title: '실질 GDP 성장률 기여도 추이', src: FRED_TABLE(12914), table: 'gdp_quarterly', unit: '%', digits: 2, bar: true, stack: true, wide: true, defs: [
        { color: '--slot-1', label: '개인소비', exact: 'DPCERY2Q224SBEA', table: 'pio_quarterly' },
        { color: '--slot-2', label: '민간투자', exact: 'A006RY2Q224SBEA', table: 'dca_quarterly' },
        { color: '--slot-3', label: '순수출', exact: 'A019RY2Q224SBEA', table: 'exp_quarterly' },
        { color: '--slot-4', label: '정부', exact: 'A822RY2Q224SBEA', table: 'gov_quarterly' },
        { color: '--base-rate', label: '실질 GDP 성장률', exact: 'A191RL1Q225SBEA', line: true },
      ], note: '막대 = 항목별 기여도(%p), 선 = 실질 GDP 성장률(전기 대비 연율, %)' },
      // 항목별 기여도 추이 (2열): 상위 항목 = 검정 선, 하위 항목 = 색 선, 더 깊은 하위는 회색 점선(범례 클릭으로 표시)
      { sub: 'contrib', id: 'chart-gdp-pce', heading: '항목별 기여도 추이', title: '개인소비지출', src: FRED_TABLE(12914), table: 'pio_quarterly', unit: '%p', digits: 2, defs: [
        { color: '--base-rate', label: '개인소비지출', exact: 'DPCERY2Q224SBEA' },
        { color: '--slot-1', label: '상품', exact: 'DGDSRY2Q224SBEA' },
        { color: '--slot-2', label: '서비스', exact: 'DSERRY2Q224SBEA' },
        { other: true, hidden: true, dash: 'dashed', label: '내구재', exact: 'DDURRY2Q224SBEA' },
        { other: true, hidden: true, dash: 'dotted', label: '비내구재', exact: 'DNDGRY2Q224SBEA' },
      ], note: '실질 GDP 성장률에 대한 기여도(%p, 전기 대비 연율)' },
      { sub: 'contrib', id: 'chart-gdp-inv', title: '민간총투자', src: FRED_TABLE(12914), table: 'dca_quarterly', unit: '%p', digits: 2, defs: [
        { color: '--base-rate', label: '민간총투자', exact: 'A006RY2Q224SBEA' },
        { color: '--slot-1', label: '비주거', exact: 'A008RY2Q224SBEA' },
        { color: '--slot-2', label: '주거', exact: 'A011RY2Q224SBEA' },
        { color: '--slot-3', label: '재고 변동', exact: 'A014RY2Q224SBEA' },
        { other: true, hidden: true, dash: 'dashed', label: '구조물', exact: 'A009RY2Q224SBEA' },
        { other: true, hidden: true, dash: 'dotted', label: '장비', exact: 'Y033RY2Q224SBEA', table: 'gdp_quarterly' },
        { other: true, hidden: true, dash: [8, 3, 2, 3], label: '지식재산', exact: 'Y001RY2Q224SBEA', table: 'gdp_quarterly' },
      ], note: '고정투자 = 비주거 + 주거. 구조물·장비·지식재산(비주거 하위)은 범례 클릭으로 표시' },
      { sub: 'contrib', id: 'chart-gdp-nx', title: '순수출', src: FRED_TABLE(12914), table: 'exp_quarterly', unit: '%p', digits: 2, defs: [
        { color: '--base-rate', label: '순수출', exact: 'A019RY2Q224SBEA' },
        { color: '--slot-1', label: '수출', exact: 'A020RY2Q224SBEA' },
        { color: '--slot-2', label: '수입', exact: 'A021RY2Q224SBEA', table: 'imp_quarterly' },
        { other: true, hidden: true, dash: 'dashed', label: '수출 상품', exact: 'A253RY2Q224SBEA' },
        { other: true, hidden: true, dash: 'dotted', label: '수출 서비스', exact: 'A646RY2Q224SBEA' },
        { other: true, hidden: true, dash: [8, 3, 2, 3], label: '수입 상품', exact: 'A255RY2Q224SBEA', table: 'imp_quarterly' },
        { other: true, hidden: true, dash: [2, 6], label: '수입 서비스', exact: 'A656RY2Q224SBEA', table: 'imp_quarterly' },
      ], note: '수입이 늘면 기여도는 음수. 상품·서비스 세부는 범례 클릭으로 표시' },
      { sub: 'contrib', id: 'chart-gdp-gov', title: '정부 소비·투자', src: FRED_TABLE(12914), table: 'gov_quarterly', unit: '%p', digits: 2, defs: [
        { color: '--base-rate', label: '정부 소비·투자', exact: 'A822RY2Q224SBEA' },
        { color: '--slot-1', label: '연방', exact: 'A823RY2Q224SBEA' },
        { color: '--slot-2', label: '주·지방', exact: 'A829RY2Q224SBEA' },
        { other: true, hidden: true, dash: 'dashed', label: '국방', exact: 'A824RY2Q224SBEA' },
        { other: true, hidden: true, dash: 'dotted', label: '비국방', exact: 'A825RY2Q224SBEA' },
      ], note: '연방 = 국방 + 비국방. 세부는 범례 클릭으로 표시' },
    ],
  },
  // 01. US 매크로 엑셀 Main(분기)의 신용 관련 차트. 모두 FRED 분기 데이터, 기준금리는 오른쪽 축.
  credit: {
    group: 'us',
    parent: 'finance',
    title: '신용',
    desc: 'FRED 분기 데이터 기준 (엑셀 Main(분기) 신용 차트). 기준금리는 실효 연방기금금리 분기 평균(오른쪽 축). '
      + 'HY 스프레드·수익률과 주요 상업은행(Citi·JPM 등) 카드 데이터는 아직 DB에 없어 뺐어요. GDP·투자 차트는 제외. '
      + '가계신용 탭은 NY Fed 가계신용 보고서(Quarterly Report on Household Debt and Credit) 엑셀 기준.',
    subtabs: [['leverage', '레버리지'], ['delinq', '연체율'], ['sloos', 'SLOOS'], ['hhdc', '가계신용 보고서']],
    cols: 3,
    defaultPeriod: 's2000',
    charts: [
      // --- 대출태도 (SLOOS) ---
      { sub: 'sloos', id: 'cr-sloos-ci', title: 'SLOOS 대출기준 강화: C&I', table: FRED_Q, unit: '%p', unit2: '%', digits: 1, defs: [
        { color: '--slot-1', label: '대·중견기업', exact: 'DRTSCILM' },
        { color: '--slot-2', label: '소기업', exact: 'DRTSCIS' },
        FFR_Q,
      ] },
      { sub: 'sloos', id: 'cr-sloos-ci2', title: 'SLOOS 대출기준 강화: C&I (금리 제외)', table: FRED_Q, unit: '%p', digits: 1, defs: [
        { color: '--slot-1', label: '대·중견기업', exact: 'DRTSCILM' },
        { color: '--slot-2', label: '소기업', exact: 'DRTSCIS' },
      ] },
      { sub: 'sloos', id: 'cr-sloos-mix', title: 'SLOOS 대출기준 강화: 기업·소비자', table: FRED_Q, unit: '%p', digits: 1, defs: [
        { color: '--slot-1', label: 'C&I 대·중견', exact: 'DRTSCILM' },
        { color: '--slot-2', label: 'C&I 소기업', exact: 'DRTSCIS' },
        { color: '--slot-3', label: '신용카드', exact: 'DRTSCLCC' },
        { color: '--slot-4', label: '오토론', exact: 'STDSAUTO' },
      ] },
      { sub: 'sloos', id: 'cr-sloos-all', title: 'SLOOS 대출기준 강화: 전체', table: FRED_Q, unit: '%p', digits: 1, defs: [
        { color: '--slot-1', label: 'C&I 대·중견', exact: 'DRTSCILM' },
        { color: '--slot-2', label: 'C&I 소기업', exact: 'DRTSCIS' },
        { color: '--slot-3', label: '신용카드', exact: 'DRTSCLCC' },
        { color: '--slot-4', label: '오토론', exact: 'STDSAUTO' },
        { color: '--slot-5', label: '기타 소비자', exact: 'STDSOTHCONS' },
        { color: '--slot-6', label: 'CRE 건설·개발', exact: 'SUBLPDRCSC' },
        { color: '--slot-7', label: 'CRE 다가구', exact: 'SUBLPDRCSM' },
      ] },
      { sub: 'sloos', id: 'cr-sloos-cre', title: 'SLOOS 대출기준 강화: CRE', table: FRED_Q, unit: '%p', digits: 1, defs: [
        { color: '--slot-1', label: '건설·개발', exact: 'SUBLPDRCSC' },
        { color: '--slot-2', label: '다가구', exact: 'SUBLPDRCSM' },
        { color: '--slot-3', label: '비농업 비주거', exact: 'SUBLPDRCSN' },
      ] },
      // --- 연체율 ---
      { sub: 'delinq', id: 'cr-dq-mix', title: '연체율: 가계·기업·카드', table: FRED_Q, unit: '%', unit2: '%', defs: [
        { color: '--slot-1', label: '가계대출', exact: 'DRCLACBS' },
        { color: '--slot-2', label: '기업대출', exact: 'DRBLACBS' },
        { color: '--slot-3', label: '신용카드', exact: 'DRCCLACBS' },
        FFR_Q,
      ] },
      { sub: 'delinq', id: 'cr-dq-bizcard', title: '연체율: 기업·카드 · 기준금리', table: FRED_Q, unit: '%', unit2: '%', defs: [
        { color: '--slot-1', label: '기업대출', exact: 'DRBLACBS' },
        { color: '--slot-3', label: '신용카드', exact: 'DRCCLACBS' },
        FFR_Q,
      ], note: '엑셀의 HY 스프레드 선은 DB에 없어 뺐어요.' },
      { sub: 'delinq', id: 'cr-dq-mortgage', title: '연체율: 주택담보대출', table: FRED_Q, unit: '%', unit2: '%', defs: [
        { color: '--slot-1', label: '모기지', exact: 'DRSFRMACBS' },
        FFR_Q,
      ] },
      { sub: 'delinq', id: 'cr-dq-business', title: '연체율: 기업대출', table: FRED_Q, unit: '%', unit2: '%', defs: [
        { color: '--slot-1', label: '기업대출', exact: 'DRBLACBS' },
        FFR_Q,
      ] },
      { sub: 'delinq', id: 'cr-dq-card', title: '연체율: 신용카드', table: FRED_Q, unit: '%', unit2: '%', defs: [
        { color: '--slot-1', label: '신용카드', exact: 'DRCCLACBS' },
        FFR_Q,
      ] },
      { sub: 'delinq', id: 'cr-dq-cre', title: 'CRE 연체율: 대형 vs 소형 은행', table: FRED_Q, unit: '%', defs: [
        { color: '--slot-1', label: '대형(상위 100)', exact: 'DRCRELEXFT100S' },
        { color: '--slot-2', label: '소형', exact: 'DRCRELEXFOBS' },
      ] },
      { sub: 'delinq', id: 'cr-dq-curve', title: '기업대출 연체율 vs 10Y-2Y(2년 선행)', table: FRED_Q, unit: '%', unit2: '%p', defs: [
        { color: '--slot-1', label: '기업대출 연체율', exact: 'DRBLACBS' },
        { color: '--slot-2', label: '10Y-2Y (2년 선행)', right: true, shiftYears: 2, calc: { inputs: [Q('T10Y2Y', FRED_D, 'mean')], fn: (x) => x } },
      ], note: '10Y-2Y는 분기 평균을 2년 뒤로 옮겨 그렸어요.' },
      { sub: 'delinq', id: 'cr-dq-burden', title: '카드 연체율 · 모기지 부담', table: FRED_Q, unit: '%', unit2: '%', defs: [
        { color: '--slot-1', label: '신용카드 연체율', exact: 'DRCCLACBS' },
        { color: '--slot-2', label: '모기지 상환/가처분소득', exact: 'MDSP' },
        FFR_Q,
      ] },
      // --- 상각률 ---
      { sub: 'delinq', id: 'cr-co-cre', title: '상각률: CRE · 부동산', table: FRED_Q, unit: '%', defs: [
        { color: '--slot-1', label: 'CRE', exact: 'CORCREXFACBS' },
        { color: '--slot-2', label: '부동산 담보', exact: 'CORSREACBS' },
      ] },
      { sub: 'delinq', id: 'cr-co-all', title: '상각률: 대출 종류별', table: FRED_Q, unit: '%', unit2: '%', defs: [
        { color: '--slot-1', label: '기업대출', exact: 'CORBLACBS' },
        { color: '--slot-2', label: 'CRE', exact: 'CORCREXFACBS' },
        { color: '--slot-3', label: '리스', exact: 'CORLFRACBS' },
        { color: '--slot-4', label: '신용카드(우)', exact: 'CORCCACBS', right: true },
        FFR_Q,
      ] },
      // --- 부채 ---
      { sub: 'leverage', id: 'cr-debt-gdp', title: '기업·가계 부채 / GDP', table: FRED_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '비금융기업', calc: { inputs: [Q('BCNSDODNS'), Q('GDP')], fn: (d, g) => d / (g * 1000) * 100 } },
        { color: '--slot-2', label: '가계', calc: { inputs: [Q('CMDEBT'), Q('GDP')], fn: (d, g) => d / (g * 1000) * 100 } },
      ] },
      { sub: 'leverage', id: 'cr-debt-corp', title: '기업 부채/GDP · 부채/자기자본', table: FRED_Q, unit: '%', unit2: '%', digits: 1, defs: [
        { color: '--slot-1', label: '부채/GDP', calc: { inputs: [Q('BCNSDODNS'), Q('GDP')], fn: (d, g) => d / (g * 1000) * 100 } },
        { color: '--slot-2', label: '부채/자기자본(우)', exact: 'NCBCMDPMVCE', right: true },
      ] },
      { sub: 'leverage', id: 'cr-capex-ci', title: 'CapEx · C&I 대출 / GDP', table: FRED_Q, unit: '%', unit2: '%', digits: 1, defs: [
        { color: '--slot-1', label: '비금융기업 CapEx', calc: { inputs: [Q('BOGZ1FA105050005Q'), Q('GDP')], fn: (c, g) => c / (g * 1000) * 100 } },
        { color: '--slot-2', label: 'C&I 대출(우)', right: true, calc: { inputs: [Q('TOTCI', FRED_W, 'mean'), Q('GDP')], fn: (c, g) => c / g * 100 } },
      ] },
      { sub: 'leverage', id: 'cr-debt-hh', title: '가계 부채: GDP · 소득 대비', table: FRED_Q, unit: '%', unit2: '%', digits: 1, defs: [
        { color: '--slot-1', label: '부채/GDP', calc: { inputs: [Q('CMDEBT'), Q('GDP')], fn: (d, g) => d / (g * 1000) * 100 } },
        { color: '--slot-2', label: '부채/개인소득', calc: { inputs: [Q('CMDEBT'), Q('PINCOME')], fn: (d, i) => d / (i * 1000) * 100 } },
        { color: '--slot-3', label: '부채상환/가처분소득(우)', exact: 'TDSP', right: true },
      ] },
      { sub: 'leverage', id: 'cr-dsr', title: '가계 부채상환 부담 / 가처분소득', table: FRED_Q, unit: '%', defs: [
        { color: '--slot-1', label: '모기지', exact: 'MDSP' },
        { color: '--slot-2', label: '소비자 부채', exact: 'CDSP' },
      ] },
      { sub: 'leverage', id: 'cr-debt-equity', title: '비금융기업 부채/자기자본', table: FRED_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '부채/자기자본(시가)', exact: 'NCBCMDPMVCE' },
      ], note: '엑셀의 US HY 수익률·WAM 선은 DB에 없어 뺐어요.' },
      // --- 가계 재무 ---
      { sub: 'leverage', id: 'hh-assets', title: '가계 자산 구성 (총자산 대비)', table: FRED_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '부동산', calc: { inputs: [Q('HOOREVLMHMV'), Q('BOGZ1FL192000005Q')], fn: (a, t) => a / t * 100 } },
        { color: '--slot-2', label: '예금', calc: { inputs: [Q('BOGZ1FL193020005Q'), Q('BOGZ1FL193030205Q'), Q('BOGZ1FL193034005Q'), Q('BOGZ1FL192000005Q')], fn: (a, b, c, t) => (a + b + c) / t * 100 } },
        { color: '--slot-3', label: '채권', calc: { inputs: [Q('BOGZ1LM194022005Q'), Q('BOGZ1FL192000005Q')], fn: (a, t) => a / t * 100 } },
        { color: '--slot-4', label: '주식', calc: { inputs: [Q('BOGZ1LM193064005Q'), Q('BOGZ1FL192000005Q')], fn: (a, t) => a / t * 100 } },
      ], note: '예금 = 요구불·현금 + 저축성 예금 + MMF' },
      { sub: 'leverage', id: 'hh-cash-wage', title: '가계 현금성 자산 · 임금 상승률', table: FRED_Q, unit: '십억 달러', unit2: '%', digits: 0, defs: [
        { color: '--slot-1', label: '요구불예금·현금', calc: { inputs: [Q('BOGZ1FL193020005Q')], fn: (a) => a / 1000 } },
        { color: '--slot-2', label: 'Wage Tracker(우)', right: true, calc: { inputs: [Q('FRBATLWGT3MMAUMHWGO', FRED_M)], fn: (a) => a } },
      ] },
      { sub: 'leverage', id: 'hh-networth', title: '가계 순자산 / 가처분소득', table: FRED_Q, unit: '배', digits: 2, defs: [
        { color: '--slot-1', label: '순자산/가처분소득', calc: { inputs: [Q('BOGZ1FL192090005Q'), Q('DPI')], fn: (n, d) => n / (d * 1000) } },
      ] },
      { sub: 'leverage', id: 'hh-networth-saving', title: '가계 순자산/소득 · 저축률', table: FRED_Q, unit: '배', unit2: '%', digits: 2, defs: [
        { color: '--slot-1', label: '순자산/가처분소득', calc: { inputs: [Q('BOGZ1FL192090005Q'), Q('DPI')], fn: (n, d) => n / (d * 1000) } },
        { color: '--slot-2', label: '저축률(우)', exact: 'A072RC1Q156SBEA', right: true },
      ] },
      // --- 자산 분포 ---
      { sub: 'leverage', id: 'dist-share', title: '자산 그룹별 총자산 비중', table: FRED_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '상위 1%', exact: 'WFRBST01108' },
        { color: '--slot-2', label: '상위 1~10%', exact: 'WFRBSN09135' },
        { color: '--slot-3', label: '상위 10~50%', exact: 'WFRBSN40162' },
        { color: '--slot-4', label: '하위 50%', exact: 'WFRBSB50189' },
      ] },
      { sub: 'leverage', id: 'dist-share-change', title: '총자산 비중 변동: 2010.2Q vs 최근', table: FRED_Q, unit: '%', digits: 1, compare: { base: '2010-04-01' }, defs: [
        { label: '상위 1%', exact: 'WFRBST01108' },
        { label: '상위 1~10%', exact: 'WFRBSN09135' },
        { label: '상위 10~50%', exact: 'WFRBSN40162' },
        { label: '하위 50%', exact: 'WFRBSB50189' },
      ], note: '엑셀은 2025.2Q 고정, 여기선 최근 분기와 비교해요.' },
      { sub: 'leverage', id: 'dist-fin-assets', title: '그룹별 금융자산 추이 (2020.1Q=100)', table: FRED_Q, unit: '', digits: 1, defs: [
        { color: '--slot-1', label: '상위 1%', exact: 'WFRBLT01004', indexTo: '2020-01-01' },
        { color: '--slot-2', label: '상위 1~10%', exact: 'WFRBLN09031', indexTo: '2020-01-01' },
        { color: '--slot-3', label: '상위 10~50%', exact: 'WFRBLN40058', indexTo: '2020-01-01' },
        { color: '--slot-4', label: '하위 50%', exact: 'WFRBLB50085', indexTo: '2020-01-01' },
      ] },
      // --- 기타 ---
      { sub: 'leverage', id: 'etc-wage-q', title: '분위별 주간 임금 상승률 (YoY)', table: FRED_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '1분위', exact: 'LEU0252916100Q', transform: 'yoy' },
        { color: '--slot-2', label: '2분위(중위)', exact: 'LEU0252887700Q', transform: 'yoy' },
        { color: '--slot-3', label: '3분위', exact: 'LEU0252916200Q', transform: 'yoy' },
        { color: '--slot-4', label: '상위 10%', exact: 'LEU0252916300Q', transform: 'yoy' },
      ] },
      { sub: 'leverage', id: 'etc-capex-index', title: 'CapEx · 소매판매 · 고용 (2021.1Q=100)', table: FRED_Q, unit: '', digits: 1, defs: [
        { color: '--slot-1', label: '비금융기업 CapEx', calc: { inputs: [Q('BOGZ1FA105050005Q')], fn: (a) => a }, indexTo: '2021-01-01' },
        { color: '--slot-2', label: '소매판매', calc: { inputs: [Q('RSAFS', FRED_M)], fn: (a) => a }, indexTo: '2021-01-01' },
        { color: '--slot-3', label: '비농업 고용', calc: { inputs: [Q('PAYEMS', FRED_M)], fn: (a) => a }, indexTo: '2021-01-01' },
      ], note: '소매판매·고용은 분기 마지막 달 값' },
      { sub: 'leverage', id: 'etc-m2-spx', title: 'M2 · S&P500', table: FRED_Q, unit: '십억 달러', unit2: 'pt', digits: 0, defs: [
        { color: '--slot-1', label: 'M2', calc: { inputs: [Q('M2SL', FRED_M)], fn: (a) => a } },
        { color: '--slot-2', label: 'S&P500(우)', right: true, calc: { inputs: [Q('SP500', FRED_D)], fn: (a) => a } },
      ], note: 'FRED S&P500은 최근 10년치만 제공돼요. 분기 마지막 값' },
      { sub: 'leverage', id: 'etc-pce', title: '명목 PCE 증가율 (YoY)', table: FRED_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: 'PCE', exact: 'PCEC', transform: 'yoy' },
      ] },
      // --- 가계신용: NY Fed Quarterly Report on Household Debt and Credit (HHD_C_Report 엑셀) ---
      { sub: 'hhdc', heading: '부채 잔액 : 상품 구성', id: 'hh-debt-mix', title: '가계부채 잔액 · 구성', table: HHDC_Q, unit: '조 달러', unit2: '조 달러', digits: 2, defs: [
        { color: '--slot-1', label: '모기지', exact: 'P03_MORTGAGE' },
        { color: '--slot-2', label: '자동차', exact: 'P03_AUTO_LOAN' },
        { color: '--slot-3', label: '신용카드', exact: 'P03_CREDIT_CARD' },
        { color: '--slot-4', label: '학자금', exact: 'P03_STUDENT_LOAN' },
        { color: '--slot-5', label: 'HELOC', exact: 'P03_HE_REVOLVING' },
        { color: '--slot-6', label: '기타', exact: 'P03_OTHER' },
        { other: true, dash: 'dashed', label: '전체(우)', exact: 'P03_TOTAL', right: true },
      ], note: '모기지·전체는 규모가 커서 범례로 끄고 보면 나머지가 잘 보여요' },
      { sub: 'hhdc', id: 'hh-debt-share', title: '가계부채 구성 비중', table: HHDC_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '모기지', exact: 'P03_MORTGAGE', div: 'P03_TOTAL', scale: 100 },
        { color: '--slot-2', label: '자동차', exact: 'P03_AUTO_LOAN', div: 'P03_TOTAL', scale: 100 },
        { color: '--slot-3', label: '신용카드', exact: 'P03_CREDIT_CARD', div: 'P03_TOTAL', scale: 100 },
        { color: '--slot-4', label: '학자금', exact: 'P03_STUDENT_LOAN', div: 'P03_TOTAL', scale: 100 },
        { color: '--slot-5', label: 'HELOC', exact: 'P03_HE_REVOLVING', div: 'P03_TOTAL', scale: 100 },
        { color: '--slot-6', label: '기타', exact: 'P03_OTHER', div: 'P03_TOTAL', scale: 100 },
      ], note: '전체 가계부채 대비 비중. 모기지를 범례로 끄면 나머지가 잘 보여요' },
      // 상품별: 분기 증감(막대, 왼쪽 십억 달러) + 잔액(선, 오른쪽 조 달러)
      ...[['TOTAL', '전체'], ['MORTGAGE', '모기지'], ['HE_REVOLVING', 'HELOC'], ['AUTO_LOAN', '자동차'],
        ['CREDIT_CARD', '신용카드'], ['STUDENT_LOAN', '학자금'], ['OTHER', '기타']].map(([code, name], i) => ({
        sub: 'hhdc', heading: i === 0 ? '부채 잔액 : 상품별' : undefined, id: `hh-bal-${code.toLowerCase()}`,
        title: `${name}: 증감 · 잔액`, table: HHDC_Q, unit: '십억 달러', unit2: '조 달러', digits: 1, defs: [
          { color: '--slot-1', bar: true, label: '분기 증감(좌)', exact: `P03_${code}`, scale: 1000, transform: 'diff' },
          { color: '--slot-2', label: '잔액(우)', exact: `P03_${code}`, right: true },
        ],
        note: i === 0 ? '데이터가 분기라 증감도 전분기 대비. 막대(왼쪽, 십억 달러) = 증감, 선(오른쪽, 조 달러) = 잔액' : undefined,
      })),
      { sub: 'hhdc', heading: '연체잔액비중 : 연체 종류별', id: 'hh-dq90', title: '90일+ 연체 잔액 비중', table: HHDC_Q, unit: '%', digits: 2, defs: [
        { color: '--slot-1', label: '신용카드', exact: 'P12_CC' },
        { color: '--slot-2', label: '학자금', exact: 'P12_STUDENT_LOAN' },
        { color: '--slot-3', label: '자동차', exact: 'P12_AUTO' },
        { color: '--slot-4', label: '모기지', exact: 'P12_MORTGAGE' },
        { color: '--slot-5', label: 'HELOC', exact: 'P12_HELOC' },
        { other: true, dash: 'dashed', label: '전체', exact: 'P12_ALL' },
      ] },
      { sub: 'hhdc', id: 'hh-new-dq30', title: '신규 연체 전이율 (30일+)', table: HHDC_Q, unit: '%', digits: 2, defs: [
        { color: '--slot-1', label: '신용카드', exact: 'P13_CC' },
        { color: '--slot-2', label: '학자금', exact: 'P13_STUDENT_LOAN' },
        { color: '--slot-3', label: '자동차', exact: 'P13_AUTO' },
        { color: '--slot-4', label: '모기지', exact: 'P13_MORTGAGE' },
        { color: '--slot-5', label: 'HELOC', exact: 'P13_HELOC' },
        { other: true, dash: 'dashed', label: '전체', exact: 'P13_TOTAL' },
      ], note: '정상 잔액 중 해당 분기에 30일 이상 연체로 넘어간 비율 (연율)' },
      { sub: 'hhdc', id: 'hh-new-dq90', title: '신규 심각 연체 전이율 (90일+)', table: HHDC_Q, unit: '%', digits: 2, defs: [
        { color: '--slot-1', label: '신용카드', exact: 'P14_CC' },
        { color: '--slot-2', label: '학자금', exact: 'P14_STUDENT_LOAN' },
        { color: '--slot-3', label: '자동차', exact: 'P14_AUTO' },
        { color: '--slot-4', label: '모기지', exact: 'P14_MORTGAGE' },
        { color: '--slot-5', label: 'HELOC', exact: 'P14_HELOC' },
        { other: true, dash: 'dashed', label: '전체', exact: 'P14_ALL' },
      ], note: '시장이 가장 많이 보는 지표. 해당 분기에 90일 이상 연체로 새로 넘어간 잔액 비율 (연율)' },
      // 상품별: 한 상품의 90일+ 연체 비중(P12) · 신규 연체 전이율(P13) · 신규 심각 연체 전이율(P14)
      ...[['CC', '신용카드'], ['STUDENT_LOAN', '학자금'], ['AUTO', '자동차'], ['MORTGAGE', '모기지'], ['HELOC', 'HELOC']].map(([code, name], i) => ({
        sub: 'hhdc', heading: i === 0 ? '연체잔액비중 : 상품별' : undefined, id: `hh-product-${code.toLowerCase()}`,
        title: `${name}: 연체 비중 · 전이율`, table: HHDC_Q, unit: '%', digits: 2, defs: [
          { color: '--slot-1', label: '90일+ 비중', exact: `P12_${code}` },
          { color: '--slot-2', label: '신규 30일+', exact: `P13_${code}` },
          { color: '--slot-3', label: '신규 90일+', exact: `P14_${code}` },
        ], note: '90일+ 비중 = 90일 이상 연체 잔액 비중, 신규 30일+/90일+ = 신규 연체·심각 연체 전이율 (연율)',
      })),
      { sub: 'hhdc', heading: '전이율 : 연령대별', id: 'hh-cc-age', title: '카드 90일+ 전이율: 연령대별', table: HHDC_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '18-29', exact: 'P27_18_29' },
        { color: '--slot-2', label: '30-39', exact: 'P27_30_39' },
        { color: '--slot-3', label: '40-49', exact: 'P27_40_49' },
        { color: '--slot-4', label: '50-59', exact: 'P27_50_59' },
        { color: '--slot-5', label: '60-69', exact: 'P27_60_69' },
        { color: '--slot-6', label: '70+', exact: 'P27_70' },
        { other: true, dash: 'dashed', label: '전체', exact: 'P27_ALL' },
      ], note: '4분기 이동합계' },
      { sub: 'hhdc', id: 'hh-auto-age', title: '자동차 90일+ 전이율: 연령대별', table: HHDC_Q, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '18-29', exact: 'P26_18_29' },
        { color: '--slot-2', label: '30-39', exact: 'P26_30_39' },
        { color: '--slot-3', label: '40-49', exact: 'P26_40_49' },
        { color: '--slot-4', label: '50-59', exact: 'P26_50_59' },
        { color: '--slot-5', label: '60-69', exact: 'P26_60_69' },
        { color: '--slot-6', label: '70+', exact: 'P26_70' },
        { other: true, dash: 'dashed', label: '전체', exact: 'P26_ALL' },
      ], note: '4분기 이동합계' },
      { sub: 'hhdc', heading: '기타 : 카드 한도 · 부실 · 신용점수', id: 'hh-cc-util', title: '신용카드 잔액 · 한도 · 사용률', table: HHDC_Q, unit: '조 달러', unit2: '%', digits: 2, defs: [
        { color: '--slot-1', label: '잔액', exact: 'P10_CREDIT_CARD_BALANCE' },
        { color: '--slot-2', label: '한도', exact: 'P10_CREDIT_CARD_LIMIT' },
        { color: '--slot-3', label: '사용률(우)', exact: 'P10_CREDIT_CARD_BALANCE', div: 'P10_CREDIT_CARD_LIMIT', scale: 100, right: true },
      ] },
      { sub: 'hhdc', id: 'hh-fc-bk', title: '신규 압류 · 파산 소비자 수', table: HHDC_Q, unit: '천 명', digits: 0, defs: [
        { color: '--slot-1', label: '압류', exact: 'P17_FORECLOSURE' },
        { color: '--slot-2', label: '파산', exact: 'P17_BANKRUPTCY' },
      ] },
      { sub: 'hhdc', id: 'hh-score', title: '신규 대출 신용점수 (중위값)', table: HHDC_Q, unit: '점', digits: 0, defs: [
        { color: '--slot-1', label: '모기지', exact: 'P07_MEDIAN' },
        { color: '--slot-2', label: '자동차', exact: 'P09_MEDIAN' },
        { color: '--slot-1', dash: 'dotted', hidden: true, label: '모기지 하위 10%', exact: 'P07_10TH_PERCENTILE' },
        { color: '--slot-2', dash: 'dotted', hidden: true, label: '자동차 하위 10%', exact: 'P09_10TH_PERCENTILE' },
      ], note: '모기지는 2026Q1부터 VantageScore 4.0 (이전 Equifax Riskscore 3.0)' },
    ],
  },
  // 기업/생산: 제조업 = Census M3 내구재 주문 (FRED 월별, 계절조정)
  // panels: 차트 그리드 아래 전체 폭 블록 (MoM/YoY 버튼 + 선택 업종 추이 차트 + 변동률 표)
  industry: { group: 'us', title: '산업', charts: [] },
  production: {
    group: 'us',
    parent: 'industry',
    title: '산업생산',
    desc: '연준 G.17 (FRED, 월별, 계절조정). 제조업·광업·유틸리티의 실제 생산량 지수와 설비 가동률.',
    subtabs: [['ip', '산업생산'], ['cu', '가동률']],
    rangeStarts: [2022],
    defaultPeriod: 's2022',
    cols: 3,
    charts: [
      { sub: 'ip', id: 'ip-mom', title: '산업생산 (MoM)', table: FRED_M, unit: '%', digits: 1, bar: true, defs: [
        { color: '--slot-1', label: '전체', exact: 'INDPRO', transform: 'mom' },
        { color: '--slot-2', label: '제조업', exact: 'IPMANSICS', transform: 'mom' },
      ] },
      { sub: 'ip', id: 'ip-yoy', title: '산업생산 (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '전체', exact: 'INDPRO', transform: 'yoy' },
        { color: '--slot-2', label: '제조업', exact: 'IPMANSICS', transform: 'yoy' },
        { other: true, hidden: true, dash: 'dashed', label: '광업', exact: 'IPMINE', transform: 'yoy' },
        { other: true, hidden: true, dash: 'dotted', label: '유틸리티', exact: 'IPUTIL', transform: 'yoy' },
      ], note: '광업·유틸리티는 범례를 누르면 보여요' },
      { sub: 'ip', id: 'ip-mkt', title: '소비재 · 기업 설비 (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '소비재', exact: 'IPCONGD', transform: 'yoy' },
        { color: '--slot-2', label: '기업 설비', exact: 'IPBUSEQ', transform: 'yoy' },
      ] },
      { sub: 'cu', id: 'cu-main', title: '가동률: 전체 · 제조업', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '전체', exact: 'TCU' },
        { color: '--slot-2', label: '제조업', exact: 'CUMFNS' },
      ] },
      { sub: 'cu', id: 'cu-ind', title: '가동률: 광업 · 유틸리티', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '광업', exact: 'CAPUTLG21S' },
        { color: '--slot-2', label: '유틸리티', exact: 'CAPUTLG2211A2S' },
      ] },
      { sub: 'cu', id: 'cu-stage', title: '가동률: 생산 단계별', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '원재료', exact: 'CAPUTLB5610CS' },
        { color: '--slot-2', label: '1차·중간재', exact: 'CAPUTLB562A3CS' },
        { color: '--slot-3', label: '완제품', exact: 'CAPUTLB5640CS' },
      ] },
    ],
    nipa: [
      { sub: 'ip', id: 'ip-table', title: '시장별·산업별 산업생산', unit: '지수, 2022=100', digits: 1, modes: IP_MODES, rows: IP_ROWS, src: IP_TABLE(49745), note: '물량 기준이라 가격 변화는 빠져 있어요. 최근 몇 달은 다음 발표 때 수정돼요. ▸ 줄을 누르면 세부 업종이 펼쳐져요.' },
      { sub: 'cu', id: 'cu-table', title: '산업별·단계별 가동률', unit: '%', digits: 1, rows: CU_ROWS, src: IP_TABLE(50002), note: '가동률 = 실제 생산 ÷ 생산능력. ▸ 줄을 누르면 세부 업종이 펼쳐져요.' },
    ],
  },
  household: { group: 'us', title: '개인·가계', charts: [] },
  retail: {
    group: 'us',
    parent: 'household',
    title: '소매판매',
    desc: '미국 인구조사국(Census) 소매판매 속보치 (FRED, 월별, 계절조정). 물가를 반영하지 않은 명목 금액이라 휘발유 등 가격이 오르면 판매액도 늘어요.',
    rangeStarts: [2022], // 2020~21년 급등락이 커서 최근 흐름이 안 보이므로 2022~ 를 기본으로
    defaultPeriod: 's2022',
    cols: 3,
    charts: [
      { id: 'rs-main', wide: true, title: '소매판매 · 컨트롤그룹 (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '전체', exact: 'RSAFS', transform: 'yoy' },
        { color: '--slot-2', label: '컨트롤그룹', exact: RS_CONTROL, transform: 'yoy' },
      ] },
      { id: 'rs-mom', title: '소매판매 · 자동차 제외 (MoM)', table: FRED_M, unit: '%', digits: 1, bar: true, defs: [
        { color: '--slot-1', label: '전체', exact: 'RSAFS', transform: 'mom' },
        { color: '--slot-2', label: '자동차 제외', exact: 'RSFSXMV', transform: 'mom' },
      ] },
      { id: 'rs-control', title: '컨트롤그룹 (MoM)', table: FRED_M, unit: '%', digits: 1, bar: true, defs: [
        { color: '--slot-1', label: '컨트롤그룹', exact: RS_CONTROL, transform: 'mom' },
      ], note: '전체에서 자동차·주유소·건자재·외식을 뺀 값' },
      { id: 'rs-yoy', title: '온라인 · 외식 (YoY)', table: FRED_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '온라인 (무점포)', exact: 'RSNSR', transform: 'yoy' },
        { color: '--slot-2', label: '외식·주점', exact: 'RSFSDP', transform: 'yoy' },
      ] },
    ],
    nipa: [
      { id: 'rs-table', title: '업종별 소매판매', digits: 0, modes: RETAIL_MODES, foldByVariant: true, sep: [9], src: 'https://fred.stlouisfed.org/release/tables?rid=436&eid=204774', variants: [
        { key: 'sa', label: '계절조정', rows: RETAIL_SA, unit: '백만 달러', mode: 'mom' },
        { key: 'nsa', label: '원계열 (더 세부)', rows: RETAIL_NSA, unit: '백만 달러', mode: 'yoy' },
      ], note: '큰 업종은 속보치, 세부 업종은 한 달 늦게 나와서 최신 달이 비어 있어요. 원계열은 계절 요인이 커서 YoY로 보세요. 컨트롤그룹은 전체 − 자동차 − 주유소 − 건자재 − 외식으로 계산했어요. ▸ 줄을 누르면 더 세부 업종이 펼쳐져요.' },
    ],
  },
  // 대차대조표: 연준 Financial Accounts(Z.1). 하위 탭 = 부문별 대차대조표
  flow: {
    group: 'us',
    parent: 'growth',
    title: '대차대조표',
    desc: '연준 Financial Accounts(Z.1) 기준 — fred 리포 Z.1 DB를 바로 읽어요. 분기 말 잔액, 계절조정 없음.',
    subtabs: [['hh', '가계 및 비영리기관'], ['nfc', '비금융기업']],
    cols: 3,
    defaultPeriod: 's2020',
    nipa: [
      { sub: 'hh', id: 'nipa-s1mb', title: '가계·비영리단체 대차대조표', unit: '십억 달러', digits: 1, rows: Z1_S1MB, modes: true,
        src: 'https://www.federalreserve.gov/releases/z1/current/html/S1M_b.htm', scale: 0.001, noScale: new Set([52, 54]), noPct: new Set([52, 54]), sep: [43], memoFrom: 43,
        note: '분기 말 잔액(FRED 백만 달러 → 십억 달러). 자산 − 부채 = 순자산. 43줄부터는 참고 항목이에요. ▸ 줄을 누르면 세부 항목이 펼쳐져요.' },
      { sub: 'nfc', id: 'nipa-s111b', title: '비금융기업 대차대조표', unit: '십억 달러', digits: 1, rows: Z1_S111B, modes: true,
        src: 'https://www.federalreserve.gov/releases/z1/current/html/S11_1_b.htm', scale: 0.001, noScale: new Set([48, 49, 50]), noPct: new Set([19, 27, 48, 49, 50]), sep: [47], memoFrom: 47,
        note: '분기 말 잔액(FRED 백만 달러 → 십억 달러). 부채 + 자본(시가) = 부채와 자본 합계, 순자산 = 자산 − 부채. 47줄부터는 참고 항목(비율·취득원가 기준)이에요. 음수·0이 될 수 있는 줄은 증가율을 비워 둬요.' },
    ],
    charts: [
      { sub: 'hh', id: 'chart-hh-nwdpi', title: '가처분소득 대비 순자산', table: 'z1hh_quarterly', unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '순자산/가처분소득', exact: 'HNONWPDPI' },
      ], note: '순자산 ÷ 가처분소득(연율) × 100' },
      { sub: 'hh', id: 'chart-hh-lev', title: '레버리지 (총부채/총자산)', table: 'z1hh_quarterly', unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '총부채/총자산', exact: 'TLBSHNO', div: 'TABSHNO', scale: 100 },
      ], note: '총부채 ÷ 총자산 × 100' },
      { sub: 'hh', id: 'chart-hh-mix', heading: '자산', title: '총자산 중 부동산·주식·연금 비중', table: 'z1hh_quarterly', unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '부동산', exact: 'HNOREMV', div: 'TABSHNO', scale: 100 },
        { color: '--slot-2', label: '주식', exact: 'HNOCEA', div: 'TABSHNO', scale: 100 },
        { color: '--slot-3', label: '연금 수급권', exact: 'HNOPFAQ027S', div: 'TABSHNO', scale: 100 },
      ], note: '각 항목 ÷ 총자산 × 100. 주식은 직접 보유분(펀드·연금 통한 간접 보유 제외)' },
      { sub: 'nfc', id: 'chart-nfcbs', title: '비금융기업 자산·부채·순자산', table: 'z1nfc_quarterly', unit: '조 달러', digits: 1, wide: true, defs: [
        { color: '--slot-1', label: '자산', exact: 'TABSNNCB', scale: 1e-6 },
        { color: '--slot-3', label: '부채', exact: 'TLBSNNCB', scale: 1e-6 },
        { color: '--base-rate', label: '순자산', exact: 'TNWMVBSNNCB', scale: 1e-6 },
        { color: '--slot-2', label: '부채/순자산(우, %)', exact: 'NCBCMDPNWMV', right: true },
      ], note: '분기 말 잔액(조 달러). 부채/순자산은 오른쪽 축(%).' },
    ],
  },
  trade: { group: 'us', title: '국제수지 및 무역', desc: '준비 중이에요.', charts: [] },
  fiscal: { group: 'us', title: '정부재정과 부채', desc: '준비 중이에요.', charts: [] },
  money: { group: 'us', title: '통화', charts: [] },
  banks: {
    group: 'us',
    parent: 'money',
    title: '은행 대차대조표',
    desc: '연준 H.8 미국 상업은행 자산·부채(All Commercial Banks) 기준 — fred 리포 은행 DB를 바로 읽어요. 매주 금요일 발표, 수요일 기준.',
    subtabs: [['w', '주간'], ['m', '월간'], ['q', '분기'], ['a', '연간']],
    defaultPeriod: 's2020',
    // variants: 같은 표의 다른 판(계절조정·원계열·증가율)을 버튼으로 고름
    nipa: [
      { sub: 'w', id: 'h8-w', title: '상업은행 자산·부채 (주간)', digits: 1, highlight: [33, 40], sep: [34], src: H8_TABLE(822915), variants: [
        { key: 'sa', label: '잔액 (계절조정)', rows: H8_W_SA, unit: '십억 달러' },
        { key: 'nsa', label: '잔액 (원계열)', rows: H8_W_NSA, unit: '십억 달러' },
      ], note: '수요일 기준 잔액(십억 달러). 총자산 − 총부채 = 잔여(자본에 해당). ▸ 줄을 누르면 세부 항목이 펼쳐져요.' },
      { sub: 'm', id: 'h8-m', title: '상업은행 자산·부채 (월간)', digits: 1, highlight: [33, 40], sep: [34], src: H8_TABLE(822785), variants: [
        { key: 'sa', label: '잔액 (계절조정)', rows: H8_M_SA, unit: '십억 달러' },
        { key: 'nsa', label: '잔액 (원계열)', rows: H8_M_NSA, unit: '십억 달러' },
        { key: 'rate', label: '증가율 (계절조정, 연율)', rows: H8_M_RATE, unit: '%' },
      ], note: '월평균 잔액(십억 달러) 또는 전월 대비 연율 증가율(%). 증가율 표에는 일부 세부 줄이 없어요.' },
      { sub: 'q', id: 'h8-q', title: '상업은행 자산·부채 증가율 (분기)', unit: '%', digits: 1, rows: H8_Q_RATE, src: H8_TABLE(822750), highlight: [33, 40], sep: [34],
        note: '전기 대비 연율 증가율(%, 계절조정). H.8의 대표 표예요.' },
      { sub: 'a', id: 'h8-a', title: '상업은행 자산·부채 증가율 (연간)', unit: '%', digits: 1, rows: H8_A_RATE, src: H8_TABLE(822715), highlight: [33, 40], sep: [34],
        note: '전년 대비 증가율(%, 계절조정).' },
    ],
    charts: [],
  },
  finance: { group: 'us', title: '금융지표', charts: [] },
  // ISM: 인포맥스 엑셀 → scripts/excel/build_ism_db.py → data/ism.db, fred_monthly.db 에 ISM_* 칼럼으로 병합
  ism: {
    group: 'us',
    parent: 'industry',
    title: 'ISM 지수',
    desc: 'ISM 제조업·서비스업 PMI (월별, 계절조정). 50보다 높으면 확장, 낮으면 위축. 지역 연은 서베이는 FRED와 리치먼드 연은.',
    defaultPeriod: 's2020',
    charts: [
      { id: 'chart-ism-mfg', title: 'ISM 제조업 PMI', table: FRED_M, unit: 'pt', digits: 1, wide: true, ref: 50, defs: [
        { color: '--base-rate', label: '제조업 PMI', exact: 'ISM_MFG_PMI' },
        { other: true, hidden: true, dash: 'dashed', label: '신규주문', exact: 'ISM_MFG_NEWORD' },
        { other: true, hidden: true, dash: 'dotted', label: '생산', exact: 'ISM_MFG_PROD' },
        { other: true, hidden: true, dash: [8, 3, 2, 3], label: '고용', exact: 'ISM_MFG_EMP' },
        { other: true, hidden: true, dash: [2, 6], label: '가격', exact: 'ISM_MFG_PRICES' },
      ], note: '점선 = 50(확장·위축 기준). 세부지수는 범례를 누르면 보여요' },
      { id: 'chart-ism-rfed', title: 'ISM 제조업 vs 지역 연은 서베이 (z-score)', table: FRED_M, unit: 'z', digits: 2, wide: true, ref: 0, defs: [
        { color: '--base-rate', label: 'ISM 제조업', exact: 'ISM_MFG_PMI', zscore: Z_FROM },
        { color: '--slot-1', label: '지역 연은 5곳 평균', zavg: RFED_GA, zscore: Z_FROM },
        { other: true, hidden: true, dash: 'dashed', label: '뉴욕', exact: 'GACDISA066MSFRBNY', zscore: Z_FROM },
        { other: true, hidden: true, dash: 'dotted', label: '필라델피아', exact: 'GACDFSA066MSFRBPHI', zscore: Z_FROM },
        { other: true, hidden: true, dash: [8, 3, 2, 3], label: '댈러스', exact: 'BACTSAMFRBDAL', zscore: Z_FROM },
        { other: true, hidden: true, dash: [4, 2], label: '리치먼드', exact: 'RICH_SA_COMPOSITE', zscore: Z_FROM },
        { other: true, hidden: true, dash: [2, 6], label: '시카고', exact: 'CFSBCACTIVITYMFG', zscore: Z_FROM },
      ], note: '각 지수를 2004.6 이후 평균·표준편차로 표준화(시카고는 2013.2~ 자료 전체). 지역 연은 = 뉴욕·필라델피아·댈러스 현재 일반경기, 리치먼드 합성지수, 시카고 제조업 활동 지수 평균(5곳 모두 나온 달만). 캔자스시티는 제외. 리치먼드 출처: Federal Reserve Bank of Richmond. 지역 서베이는 ISM보다 먼저 발표돼요' },
      { id: 'chart-ism-svc', title: 'ISM 서비스업 PMI', table: FRED_M, unit: 'pt', digits: 1, wide: true, ref: 50, defs: [
        { color: '--base-rate', label: '서비스업 PMI', exact: 'ISM_SVC_PMI' },
        { other: true, hidden: true, dash: 'dashed', label: '신규주문', exact: 'ISM_SVC_NEWORD' },
        { other: true, hidden: true, dash: 'dotted', label: '기업활동', exact: 'ISM_SVC_BUSACT' },
        { other: true, hidden: true, dash: [8, 3, 2, 3], label: '고용', exact: 'ISM_SVC_EMP' },
        { other: true, hidden: true, dash: [2, 6], label: '가격', exact: 'ISM_SVC_PRICES' },
      ], note: '점선 = 50(확장·위축 기준). 세부지수는 범례를 누르면 보여요' },
    ],
  },
  business: {
    group: 'us',
    parent: 'industry',
    title: '제조업 수주',
    desc: 'FRED 월별 데이터 기준. 제조업: Census M3(제조업 출하·재고·수주) — fred 리포(HYANGKI-LEE/fred)의 Manufacturing 항목 DB를 바로 읽고, 수주·출하·재고 모두 계절조정 금액(백만 달러)에서 계산.',
    cols: 3,
    defaultPeriod: 's2020',
    charts: [
      { sub: 'manufacturing', id: 'dg-mom', title: '내구재 수주 전월비', table: MFG_M, unit: '%', digits: 1, bar: true, wide: true, defs: [
        { color: '--slot-1', label: '내구재', exact: 'DGORDER', transform: 'mom' },
        { color: '--slot-2', label: '운송 제외', exact: 'ADXTNO', transform: 'mom' },
        { color: '--slot-3', label: '근원 자본재', exact: 'NEWORDER', transform: 'mom' },
      ], note: '근원 자본재 = 비국방 자본재(항공기 제외)' },
      { sub: 'manufacturing', id: 'dg-spx', title: 'S&P500 vs 내구재 수주 (YoY)', table: MFG_M, unit: '%', unit2: '%', digits: 1, wide: true, defs: [
        { color: '--up', label: 'S&P500', exact: 'SP500', table: FIN_D, monthly: true, transform: 'yoy' },
        { color: '--slot-1', label: '근원 자본재 수주(우)', exact: 'NEWORDER', transform: 'yoy', right: true },
        { color: '--slot-3', label: '운송 제외(우)', exact: 'ADXTNO', transform: 'yoy', right: true },
        { other: true, hidden: true, label: '내구재(우)', exact: 'DGORDER', transform: 'yoy', right: true },
      ], note: 'S&P500은 월말 종가 기준. 1990~2016.10은 인포맥스 값으로 채움(FRED는 최근 10년만 제공). 내구재(헤드라인)는 범례를 누르면 보여요' },
      { sub: 'manufacturing', id: 'dg-yoy', title: '내구재 수주 전년비', table: MFG_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '내구재', exact: 'DGORDER', transform: 'yoy' },
        { color: '--slot-2', label: '운송 제외', exact: 'ADXTNO', transform: 'yoy' },
        { color: '--slot-3', label: '국방 제외', exact: 'ADXDNO', transform: 'yoy' },
      ] },
      { sub: 'manufacturing', id: 'dg-core', title: '근원 자본재 수주 · 출하 (YoY)', table: MFG_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '수주', exact: 'NEWORDER', transform: 'yoy' },
        { color: '--slot-2', label: '출하', exact: 'ANXAVS', transform: 'yoy' },
      ], note: '수주는 설비투자 선행, 출하는 GDP 장비투자 추정에 쓰임' },
      { sub: 'manufacturing', id: 'dg-industry', title: '업종별 수주 전년비', table: MFG_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '컴퓨터·전자', exact: 'A34SNO', transform: 'yoy' },
        { color: '--slot-2', label: '기계', exact: 'A33SNO', transform: 'yoy' },
        { color: '--slot-3', label: '전기장비', exact: 'A35SNO', transform: 'yoy' },
        { color: '--slot-4', label: '1차 금속', exact: 'A31SNO', transform: 'yoy' },
        { color: '--slot-5', label: '금속가공', exact: 'A32SNO', transform: 'yoy' },
      ] },
      // 재고·수주잔고·선행 지표 (Census M3 Table 3·4·5·6·7)
      { sub: 'manufacturing', id: 'dg-is', title: '재고 / 출하 비율', table: MFG_M, unit: '개월', digits: 2, defs: [
        { color: '--slot-1', label: '제조업 전체', exact: 'AMTMIS' },
        { color: '--slot-2', label: '내구재', exact: 'AMDMIS' },
        { color: '--slot-3', label: '비내구재', exact: 'AMNMIS' },
      ], note: '월 출하액 대비 재고가 몇 개월치인지. 오르면 수요 둔화로 재고가 쌓이는 신호' },
      { sub: 'manufacturing', id: 'dg-uo', title: '수주잔고 전년비', table: MFG_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '내구재', exact: 'AMDMUO', transform: 'yoy' },
        { color: '--slot-2', label: '근원 자본재', exact: 'ANXAUO', transform: 'yoy' },
        { color: '--slot-3', label: '민간 항공기', exact: 'ANAPUO', transform: 'yoy' },
      ], note: '앞으로 생산할 일감. 늘면 생산 둔화를 막아주고, 줄면 경기 둔화 신호' },
      { sub: 'manufacturing', id: 'dg-us', title: '수주잔고 / 출하 비율', table: MFG_M, unit: '개월', unit2: '개월', digits: 2, defs: [
        { color: '--slot-1', label: '내구재', exact: 'AMDMUS' },
        { color: '--slot-2', label: '운송장비(우)', exact: 'A36SUS', right: true },
        { color: '--slot-3', label: '기계', exact: 'A33SUS' },
        { color: '--slot-4', label: '컴퓨터·전자', exact: 'A34SUS' },
      ], note: '쌓인 주문이 월 출하액의 몇 개월치인지. 수주잔고는 내구재만 집계돼 제조업 전체 = 내구재. 운송장비(항공기 잔고)는 오른쪽 축' },
      { sub: 'manufacturing', id: 'dg-gap', title: '신규 수주 − 재고 증가율 (YoY)', table: MFG_M, unit: '%p', digits: 1, defs: [
        { color: '--slot-1', label: '제조업 전체', exact: 'AMTMNO', minus: 'AMTMTI', transform: 'yoy' },
        { color: '--slot-2', label: '내구재', exact: 'DGORDER', minus: 'AMDMTI', transform: 'yoy' },
      ], note: 'ISM 신규주문−재고와 같은 발상. 0보다 크면 주문이 재고보다 빨리 늘어 생산 증가 선행' },
      { sub: 'manufacturing', id: 'dg-theme', title: '소비재 · IT 수주 전년비', table: MFG_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '소비재', exact: 'ACOGNO', transform: 'yoy' },
        { color: '--slot-2', label: '소비 내구재', exact: 'ACDGNO', transform: 'yoy' },
        { color: '--slot-3', label: 'IT 산업', exact: 'AITINO', transform: 'yoy' },
      ], note: 'IT 산업 수주는 반도체 제외' },
      { sub: 'manufacturing', id: 'dg-stage', title: '가공단계별 재고 전년비 (제조업 전체)', table: MFG_M, unit: '%', digits: 1, defs: [
        { color: '--slot-1', label: '원자재', exact: 'AMTMMI', transform: 'yoy' },
        { color: '--slot-2', label: '재공품', exact: 'AMTMWI', transform: 'yoy' },
        { color: '--slot-3', label: '완제품', exact: 'AMTMFI', transform: 'yoy' },
      ], note: '재고가 어느 단계에 쌓이는지. 완제품 재고가 빠르게 늘면 판매 부진 신호' },
    ],
    panels: [
      { sub: 'manufacturing', id: 'm3-table2', title: '업종별 신규 수주 변동률 (Census M3 Table 2, 계절조정)', table: MFG_M,
        rows: TABLE2, selected: ['AMTMNO', 'DGORDER', 'AMNMNO'],
        note: '표의 업종 행을 누르면 차트에 추가·제거돼요 (최대 7개). 업종명에 마우스를 올리면 Census 원문 이름이 보여요.' },
    ],
  },
};

// ===== 상태 =====
// panel: 패널 id → { mode: 'mom'|'yoy', slots: Map(티커 → 색 번호) }
// nipa: 발표표 id → { mode: 'yoy'|'qoqa'|'raw', collapsed: Set(접은 줄 번호) }
const state = { data: {}, page: NAV_ORDER[0], sub: { inflation: 'main', production: 'ip', gdp: 'chg', flow: 'hh', banks: 'w', credit: 'leverage', 'kr-consume': 'nowcast' }, period: {}, legend: {}, ready: {}, panel: {}, nipa: {} };
const charts = {};

// ===== 유틸 =====
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const ymd = (t) => new Date(t).toISOString().slice(0, 10);
const ym = (t) => new Date(t).toISOString().slice(0, 7);
const quarterLabel = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}.${Math.floor(d.getUTCMonth() / 3) + 1}Q`; };
const defsOf = (spec) => (typeof spec.defs === 'function' ? spec.defs() : spec.defs);
const tableOf = (spec, def) => def.table || spec.table;
// 툴팁에 붙일 티커 (FRED·항목별 DB일 때만. NY Fed는 P<쪽>_<항목>. 인포맥스는 빈 문자열)
const isFred = (table) => table.startsWith('fred_') || !!LONG_DB[table];
function fredTicker(spec, def) {
  if (def.calc) return def.calc.inputs.filter((i) => isFred(i.table)).map((i) => i.col).join(', ');
  if (!isFred(tableOf(spec, def))) return '';
  if (def.splice) return def.splice.join('→');
  if (def.minus) return `${def.exact}−${def.minus}`;
  return def.div ? `${def.exact}/${def.div}` : def.exact || '';
}

function findCol(cols, def) {
  if (def.splice) {
    const parts = def.splice.map((n) => cols[n]).filter(Boolean);
    if (!parts.length) return null;
    return parts[0].map((_, i) => parts.reduce((v, p) => (p[i] !== null ? p[i] : v), null));
  }
  const names = Object.keys(cols);
  const name = def.exact ? names.find((n) => n === def.exact) : names.find((n) => n.startsWith(def.prefix));
  return name ? cols[name] : null;
}

// 정의에 따라 가공한 { dates, vals } (monthly, since, transform 적용). 열이 없으면 null.
const quarterKey = (t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / 3) * 3, 1); };

// 칼럼 하나를 분기별 Map(분기 첫날 → 값)으로. agg: 'last'(분기 마지막 값) | 'mean'(분기 평균)
function quarterMap({ col, table, agg }) {
  const t = state.data[table];
  const vals = t && t.cols[col];
  if (!vals) return null;
  const groups = new Map();
  t.dates.forEach((d, i) => {
    if (vals[i] === null) return;
    const k = quarterKey(d);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(vals[i]);
  });
  return new Map([...groups].map(([k, xs]) => [k, agg === 'mean' ? xs.reduce((a, b) => a + b, 0) / xs.length : xs[xs.length - 1]]));
}

function calcValues(def) {
  const maps = def.calc.inputs.map(quarterMap);
  if (maps.some((m) => !m)) return null;
  const dates = [...maps[0].keys()].sort((a, b) => a - b);
  const vals = dates.map((k) => {
    const xs = maps.map((m) => m.get(k));
    return xs.some((x) => x === undefined) ? null : def.calc.fn(...xs);
  });
  return { dates, vals };
}

function shiftYears({ dates, vals }, n) {
  return { dates: dates.map((t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate()); }), vals };
}

function indexTo({ dates, vals }, day) {
  const i = dates.indexOf(Date.parse(`${day}T00:00:00Z`));
  const base = i >= 0 ? vals[i] : null;
  return { dates, vals: vals.map((v) => (v !== null && base ? (v / base) * 100 : null)) };
}

function zscore({ dates, vals }, day) {
  const from = Date.parse(`${day}T00:00:00Z`);
  const xs = vals.filter((v, i) => v !== null && dates[i] >= from);
  if (xs.length < 2) return { dates, vals: vals.map(() => null) };
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (xs.length - 1));
  return { dates, vals: vals.map((v) => (v === null ? null : (v - mean) / sd)) };
}

function zavgValues(table, def) {
  const parts = def.zavg.map((c) => valuesOf(table, { exact: c, zscore: def.zscore }));
  if (parts.some((p) => !p)) return null;
  const maps = parts.map((p) => new Map(p.dates.map((t, i) => [t, p.vals[i]])));
  const dates = [...new Set(parts.flatMap((p) => p.dates))].sort((a, b) => a - b);
  const vals = dates.map((t) => {
    const xs = maps.map((m) => m.get(t));
    return xs.some((x) => x == null) ? null : xs.reduce((a, b) => a + b, 0) / xs.length;
  });
  return { dates, vals };
}

function valuesOf(table, def) {
  if (def.zavg) return table ? zavgValues(table, def) : null;
  if (def.calc) {
    let v = calcValues(def);
    if (v && def.shiftYears) v = shiftYears(v, def.shiftYears);
    if (v && def.indexTo) v = indexTo(v, def.indexTo);
    return v;
  }
  if (!table) return null;
  let vals = findCol(table.cols, def);
  if (!vals) return null;
  let { dates } = table;
  if (def.monthly) {
    // 일별 → 월별: 그 달 마지막 값, 날짜는 FRED 월별처럼 1일
    const byMonth = new Map();
    dates.forEach((t, i) => {
      if (vals[i] === null) return;
      const d = new Date(t);
      byMonth.set(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), vals[i]);
    });
    dates = [...byMonth.keys()];
    vals = [...byMonth.values()];
  }
  if (def.div) {
    const den = table.cols[def.div];
    if (!den) return null;
    vals = vals.map((v, i) => (v !== null && den[i] ? v / den[i] : null));
  }
  if (def.scale) vals = vals.map((v) => (v === null ? null : v * def.scale));
  if (def.since) {
    const from = Date.UTC(def.since, 0, 1);
    vals = vals.map((v, i) => (dates[i] < from ? null : v));
  }
  if (def.ma) {
    vals = vals.map((_, i) => {
      const w = i >= def.ma - 1 ? vals.slice(i - def.ma + 1, i + 1) : [];
      return w.length && w.every((v) => v !== null) ? w.reduce((a, b) => a + b, 0) / def.ma : null;
    });
  }
  if (def.transform === 'yoy52') {
    const at = new Map(dates.map((t, i) => [t, vals[i]]));
    vals = vals.map((v, i) => { const prev = at.get(dates[i] - 364 * 864e5); return v !== null && prev ? (v / prev - 1) * 100 : null; });
  }
  if (def.transform === 'diff') {
    vals = vals.map((v, i) => (i > 0 && v !== null && vals[i - 1] !== null ? v - vals[i - 1] : null));
  }
  if (def.transform === 'mom') {
    vals = vals.map((v, i) => (i > 0 && v !== null && vals[i - 1] ? (v / vals[i - 1] - 1) * 100 : null));
  }
  if (def.transform === 'qoqa') { // 전기비 연율 (BEA 방식)
    vals = vals.map((v, i) => (i > 0 && v !== null && vals[i - 1] ? ((v / vals[i - 1]) ** 4 - 1) * 100 : null));
  }
  if (def.transform === 'yoy') {
    const at = new Map(dates.map((t, i) => [t, vals[i]]));
    vals = vals.map((v, i) => {
      const d = new Date(dates[i]);
      const prev = at.get(Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), d.getUTCDate()));
      return v !== null && prev ? (v / prev - 1) * 100 : null;
    });
  }
  if (def.minus) {
    const other = valuesOf(table, { ...def, exact: def.minus, minus: undefined, indexTo: undefined });
    if (!other) return null;
    const at = new Map(other.dates.map((t, i) => [t, other.vals[i]]));
    vals = vals.map((v, i) => { const w = at.get(dates[i]); return v !== null && w != null ? v - w : null; });
  }
  if (def.zscore) return zscore({ dates, vals }, def.zscore);
  return def.indexTo ? indexTo({ dates, vals }, def.indexTo) : { dates, vals };
}

// 기간: 연도 하나(1.1~12.31), 'N년 이후', MAX(전체), 직접 선택(시작 월 ~ 끝 월, 끝 월 포함)
const RANGE_STARTS = [1990, 2000, 2010, 2020];
const MAX_PERIOD = { key: 'max', label: 'MAX', from: -Infinity, to: Infinity };
const sincePeriod = (y) => ({ key: `s${y}`, label: `${y}~`, from: Date.UTC(y, 0, 1), to: Infinity });
const yearPeriod = (y) => ({ key: `y${y}`, label: `${y}`, from: Date.UTC(y, 0, 1), to: Date.UTC(y + 1, 0, 1), year: y });
const customPeriod = (fy, fm, ty, tm) => ({
  key: `c${fy}${fm}-${ty}${tm}`, label: `${fy}.${String(fm).padStart(2, '0')}~${ty}.${String(tm).padStart(2, '0')}`,
  from: Date.UTC(fy, fm - 1, 1), to: Date.UTC(ty, tm, 1),
});
const periodName = (p) => (p.year ? `${p.year}년` : p.label);

function pointsInPeriod({ dates, vals }, { from, to }) {
  const out = [];
  for (let i = 0; i < dates.length; i++) {
    const t = dates[i];
    if (t < from) continue;
    if (t >= to) break;
    if (vals[i] !== null) out.push([t, vals[i]]);
  }
  return out;
}

function buildSeries(spec, period) {
  const missing = [];
  const series = defsOf(spec).map((def) => {
    const v = valuesOf(state.data[tableOf(spec, def)], def);
    if (!v) { missing.push(def.label); return null; }
    return { def, data: pointsInPeriod(v, period) };
  }).filter(Boolean);
  return { series, missing };
}

// ===== 차트 옵션 =====
function chartOption(spec, built, period) {
  const single = !!period.year;
  const freq = freqOf(spec.table);
  const quarterly = freq === 'quarterly';
  const annual = freq === 'annual';
  // 분기 데이터를 한 해만 볼 때는 1Q~4Q 카테고리 축, 그 외에는 시간 축
  const byQuarter = quarterly && single;
  // 2년보다 짧게 볼 때만 월 라벨을 붙임. 길면 연도만 (반년 눈금에 같은 연도가 두 번 찍히지 않게)
  const short = Math.min(period.to ?? Infinity, Date.now()) - (period.from ?? -Infinity) < 2 * 365 * 864e5;
  const digits = spec.digits ?? 2;
  const fmt = (v) => v.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const unitOf = (def) => (def.right ? spec.unit2 : spec.unit);
  const suffix = (unit) => (unit === '%' ? '%' : ` ${unit}`);
  const hasRight = built.series.some((s) => s.def.right);

  const text = css('--text-primary');
  const muted = css('--text-muted');
  const grid = css('--grid');
  const surface = css('--surface-1');
  const other = css('--other-series');

  const selected = { ...Object.fromEntries(built.series.map((s) => [s.def.label, !s.def.hidden])), ...state.legend[spec.id] };
  const showLegend = built.series.length > 1;

  const series = built.series.map(({ def, data }) => {
    const color = def.other ? other : css(def.color || `--s-${def.key}`);
    const base = {
      name: def.label,
      data: byQuarter ? data.map(([t, v]) => [quarterLabel(t).slice(5), v]) : data,
      color,
      yAxisIndex: def.right ? 1 : 0,
      emphasis: { focus: 'series' },
    };
    if ((spec.bar || def.bar) && !def.line) return { ...base, type: 'bar', barMaxWidth: 12, stack: spec.stack ? 'total' : undefined };
    return {
      ...base,
      type: 'line',
      step: spec.step || def.step ? 'end' : false,
      showSymbol: freq !== 'daily' && !annual && data.length <= 40,
      symbol: 'circle',
      symbolSize: 8,
      itemStyle: { borderColor: surface, borderWidth: 2 },
      lineStyle: { width: 2, type: def.dash || 'solid' },
    };
  });

  // ref: 기준선 (예: PMI 50)
  if (spec.ref != null && series[0]) {
    series[0].markLine = { silent: true, symbol: 'none', label: { show: false }, lineStyle: { color: muted, type: 'dashed', width: 1 }, data: [{ yAxis: spec.ref }] };
  }

  // 연간 막대는 첫해·마지막 해 막대가 반쯤 잘리지 않게 양옆을 반년씩 넓힌다
  const pad = annual && spec.bar ? 183 * 864e5 : 0;
  const head = (v) => (annual ? `${new Date(v).getUTCFullYear()}년` : byQuarter ? `${period.year}.${v}` : quarterly ? quarterLabel(v) : freq === 'monthly' ? ym(v) : ymd(v));

  return {
    animation: false,
    textStyle: { fontFamily: 'Pretendard, "Malgun Gothic", sans-serif', color: text },
    grid: { left: 56, right: hasRight ? 56 : 16, top: spec.legendWrap ? 80 : showLegend ? 56 : 32, bottom: 32 },
    legend: { show: showLegend, type: spec.legendWrap ? 'plain' : 'scroll', top: 0, left: 0, selected, textStyle: { color: text }, icon: 'roundRect', itemWidth: 14, itemHeight: 4 },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: spec.bar ? 'shadow' : 'line', lineStyle: { color: muted } },
      backgroundColor: surface,
      borderColor: grid,
      textStyle: { color: text },
      formatter: (ps) => {
        if (!ps.length) return '';
        const rows = ps
          .filter((p) => p.value && p.value[1] !== null)
          .sort((a, b) => b.value[1] - a.value[1])
          .map((p) => {
            const { def } = built.series[p.seriesIndex];
            const ticker = fredTicker(spec, def);
            const tag = ticker ? ` <span style="color:${muted};font-size:11px">${ticker}</span>` : '';
            return `<div style="display:flex;gap:12px;justify-content:space-between"><span>${p.marker}${p.seriesName}${tag}</span><b>${fmt(p.value[1])}${suffix(unitOf(def))}</b></div>`;
          });
        return `<div style="margin-bottom:4px;color:${muted}">${head(ps[0].axisValue)}</div>${rows.join('')}`;
      },
    },
    xAxis: byQuarter
      ? { type: 'category', data: ['1Q', '2Q', '3Q', '4Q'], boundaryGap: false, axisLine: { lineStyle: { color: grid } }, axisLabel: { color: muted } }
      : {
          type: 'time',
          min: single ? period.from : pad ? (r) => Math.max(r.min, period.from) - pad : (!spec.since || period.from > Date.UTC(spec.since, 0, 1)) && Number.isFinite(period.from) ? period.from : 'dataMin',
          max: single ? Date.UTC(period.year, 11, 31) : pad ? (r) => r.max + pad : 'dataMax',
          axisLine: { lineStyle: { color: grid } },
          axisLabel: { color: muted, formatter: single ? '{M}월' : { year: '{yyyy}', month: short ? '{M}월' : '', day: '', hour: '', minute: '', second: '', millisecond: '', none: '' } },
          splitLine: { show: false },
        },
    yAxis: [
      {
        type: 'value',
        scale: !spec.bar && !spec.zero,
        max: spec.max,
        name: spec.unit,
        nameTextStyle: { color: muted, align: 'left' },
        axisLabel: { color: muted },
        splitLine: { lineStyle: { color: grid } },
      },
      // 오른쪽 축 (right: true 시리즈가 있을 때만)
      {
        type: 'value',
        show: hasRight,
        scale: true,
        min: spec.range2?.[0],
        max: spec.range2?.[1],
        name: hasRight ? spec.unit2 : '',
        nameTextStyle: { color: muted, align: 'right' },
        axisLabel: { color: muted },
        splitLine: { show: false },
      },
    ],
    series,
  };
}

// compare 차트: 항목(defs)별로 기준 분기와 최근 분기(모든 항목에 값이 있는 마지막 분기) 값을 막대로 비교. 기간 버튼과 무관.
function compareOption(spec) {
  const vs = defsOf(spec).map((def) => valuesOf(state.data[tableOf(spec, def)], def));
  if (vs.some((v) => !v)) return null;
  const at = vs.map((v) => new Map(v.dates.map((t, i) => [t, v.vals[i]])));
  const common = vs[0].dates.filter((t) => at.every((m) => m.get(t) !== null && m.get(t) !== undefined));
  const base = Date.parse(`${spec.compare.base}T00:00:00Z`);
  const last = common[common.length - 1];
  const muted = css('--text-muted');
  const grid = css('--grid');
  const digits = spec.digits ?? 1;
  const bar = (t, color) => ({
    name: quarterLabel(t), type: 'bar', color, barMaxWidth: 28,
    data: at.map((m) => m.get(t) ?? null),
    label: { show: true, position: 'top', color: muted, fontSize: 11, formatter: (p) => p.value?.toFixed(digits) },
  });
  return {
    animation: false,
    textStyle: { fontFamily: 'Pretendard, "Malgun Gothic", sans-serif', color: css('--text-primary') },
    grid: { left: 56, right: 16, top: 56, bottom: 32 },
    legend: { top: 0, left: 0, textStyle: { color: css('--text-primary') }, icon: 'roundRect', itemWidth: 14, itemHeight: 4 },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: css('--surface-1'), borderColor: grid, valueFormatter: (v) => `${v?.toFixed(digits)}${spec.unit === '%' ? '%' : ` ${spec.unit}`}` },
    xAxis: { type: 'category', data: defsOf(spec).map((d) => d.label), axisLine: { lineStyle: { color: grid } }, axisLabel: { color: muted } },
    yAxis: { type: 'value', name: spec.unit, nameTextStyle: { color: muted, align: 'left' }, axisLabel: { color: muted }, splitLine: { lineStyle: { color: grid } } },
    series: [bar(base, css('--other-series')), bar(last, css('--slot-1'))],
  };
}

// cross 차트: 나라별 최신 값 한 시점 비교 (막대 / GDP 산점도). 기간 버튼과 무관.
// 기준 연도 = 25개국 이상 값이 있는 마지막 해. 그 해 값이 없는 나라는 2년 전까지의 마지막 값을 쓰고 * 로 표시한다.
function crossData(spec) {
  const data = state.data[tableOf(spec, {})];
  const by = {};
  spec.defs.forEach((def) => {
    const v = valuesOf(data, def);
    if (!v) return;
    const row = (by[def.country] ||= { code: def.country, name: def.label });
    row[def.exact.split('_')[1]] = new Map(v.dates.map((t, i) => [new Date(t).getUTCFullYear(), v.vals[i]]));
  });
  const rows = Object.values(by).filter((r) => r.SE);
  const years = [...new Set(rows.flatMap((r) => [...r.SE.keys()]))].sort((a, b) => b - a);
  const has = (m, y) => m?.get(y) !== null && m?.get(y) !== undefined;
  const year = years.find((y) => rows.filter((r) => has(r.SE, y)).length >= 25);
  if (!year) return null;
  const pick = (m) => { const y = [year, year - 1, year - 2].find((n) => has(m, n)); return y ? { y, v: m.get(y) } : null; };
  return { year, list: rows.map((r) => ({ code: r.code, name: r.name, se: pick(r.SE), gdp: pick(r.GDP) })).filter((r) => r.se).sort((a, b) => b.se.v - a.se.v) };
}

// 업종별 비중 비교: 마지막 해의 상용근로자와 비임금근로자를 나란히. 목록에 없는 작은 업종은 '기타'
function industryOption(spec) {
  const vs = spec.defs.map((def) => valuesOf(state.data[spec.table], def));
  if (vs.some((v) => !v)) return null;
  const n = spec.defs.length / 2;
  const last = vs[0].dates.length - 1;
  const year = new Date(vs[0].dates[last]).getUTCFullYear();
  const at = vs.map((v) => v.vals[last]);
  const rows = spec.defs.slice(0, n).map((def, i) => ({ name: def.label, emp: at[i], nw: at[n + i] })).sort((a, b) => b.emp - a.emp);
  const narrow = document.getElementById(spec.id).clientWidth < 520; // 휴대폰에서는 이름을 세로로
  const rest = (k) => 100 - rows.reduce((s, r) => s + r[k], 0);
  rows.push({ name: '기타', emp: rest('emp'), nw: rest('nw') });
  const [muted, grid, ink] = ['--text-muted', '--grid', '--text-primary'].map(css);
  const bar = (name, k, color) => ({ name, type: 'bar', barMaxWidth: 16, barGap: '10%', color: css(color), data: rows.map((r) => r[k]), emphasis: { focus: 'series' } });
  return {
    title: `${spec.title} (${year}년)`,
    note: `상반기(4월) 기준, 각 집단 전체 = 100%. 비임금근로자 = 자영업자 + 무급가족종사자`,
    option: {
      animation: false,
      textStyle: { fontFamily: 'Pretendard, "Malgun Gothic", sans-serif', color: ink },
      grid: { left: 8, right: 16, top: 56, bottom: 8, containLabel: true },
      legend: { top: 0, left: 0, textStyle: { color: ink }, icon: 'roundRect', itemWidth: 14, itemHeight: 4 },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, backgroundColor: css('--surface-1'), borderColor: grid, confine: true,
        formatter: (ps) => `${ps[0].name.replace('\n', '')}<br>${ps.map((p) => `${p.marker}${p.seriesName} <b>${p.value.toFixed(1)}%</b>`).join('<br>')}` },
      xAxis: { type: 'category', data: rows.map((r) => r.name), axisTick: { show: false }, axisLine: { lineStyle: { color: grid } }, axisLabel: { color: muted, interval: 0, fontSize: 11, lineHeight: 13, formatter: (n) => (narrow ? [...n.replace(/[·\n]/g, '')].join('\n') : n) } },
      yAxis: { type: 'value', name: spec.unit, nameTextStyle: { color: muted, align: 'left' }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: muted }, splitLine: { lineStyle: { color: grid } } },
      series: [bar('상용근로자', 'emp', '--slot-1'), bar('비임금근로자', 'nw', '--slot-2')],
    },
  };
}

function crossOption(spec) {
  if (spec.cross === 'industry') return industryOption(spec);
  const d = crossData(spec);
  if (!d) return null;
  const { year, list } = d;
  const [muted, grid, ink, blue, red] = ['--text-muted', '--grid', '--text-primary', '--slot-1', '--s-ca'].map(css);
  const kr = (r) => r.code === 'KOR';
  const pct = (v) => `${v.toFixed(1)}%`;
  const line = { color: muted, type: 'dashed', width: 1 };
  const common = {
    animation: false,
    textStyle: { fontFamily: 'Pretendard, "Malgun Gothic", sans-serif', color: ink },
    grid: { left: 40, right: 16, top: 56, bottom: 8, containLabel: true },
    yAxis: { type: 'value', name: spec.unit, nameTextStyle: { color: muted, align: 'left' }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: muted }, splitLine: { lineStyle: { color: grid } } },
  };
  const tip = { backgroundColor: css('--surface-1'), borderColor: grid, confine: true };
  const late = list.filter((r) => r.se.y !== year).map((r) => `${r.name} ${r.se.y}년`);
  if (spec.cross === 'bar') {
    const avg = list.reduce((s, r) => s + r.se.v, 0) / list.length;
    return {
      title: `${spec.title} (${year}년)`,
      note: `빨강 = 한국 (${list.length}개국 중 ${list.findIndex(kr) + 1}위). 무급가족종사자를 포함한 OECD 기준이라 위 차트보다 높음${late.length ? `. * = ${late.join(', ')}` : ''}`,
      option: {
        ...common,
        grid: { ...common.grid, left: 8 },
        tooltip: { ...tip, trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: ([p]) => { const r = list[p.dataIndex]; return `${r.name} (${r.se.y}년)<br><b>${pct(r.se.v)}</b> · ${p.dataIndex + 1}위`; } },
        xAxis: { type: 'category', data: list.map((r) => r.name + (r.se.y === year ? '' : '*')), axisTick: { show: false }, axisLine: { lineStyle: { color: grid } },
          axisLabel: { color: muted, interval: 0, fontSize: 11, lineHeight: 12, formatter: (n) => [...n].join('\n') } },
        series: [{
          name: '자영업자 비중', type: 'bar', barMaxWidth: 16, data: list.map((r) => r.se.v), itemStyle: { color: (p) => (kr(list[p.dataIndex]) ? red : blue) },
          label: { show: true, position: 'top', color: red, fontWeight: 'bold', fontSize: 12, formatter: (p) => (kr(list[p.dataIndex]) ? p.value.toFixed(1) : '') },
          markLine: { silent: true, symbol: 'none', lineStyle: line, label: { position: 'insideEndTop', color: ink, formatter: `${list.length}개국 평균 ${pct(avg)}` }, data: [{ yAxis: avg }] },
        }],
      },
    };
  }
  const pts = list.filter((r) => r.gdp);
  const out = pts.filter((r) => r.gdp.v > spec.xMax);
  const inside = pts.filter((r) => r.gdp.v <= spec.xMax);
  const me = inside.find(kr);
  return {
    title: `${spec.title} (${year}년)`,
    note: `가로축 = 명목 GDP(조 달러), 점선 = 한국${out.length ? `. 범위 밖: ${out.map((r) => `${r.name} ${r.gdp.v.toFixed(1)}조 달러·${pct(r.se.v)}`).join(', ')}` : ''}`,
    option: {
      ...common,
      tooltip: { ...tip, trigger: 'item', formatter: (p) => { const r = inside[p.dataIndex]; return `${r.name}<br>자영업자 비중 <b>${pct(r.se.v)}</b> (${r.se.y}년)<br>명목 GDP <b>${r.gdp.v.toFixed(2)}조 달러</b> (${r.gdp.y}년)`; } },
      xAxis: { type: 'value', min: 0, max: spec.xMax, axisLine: { onZero: false, lineStyle: { color: grid } }, axisLabel: { color: muted, formatter: (v) => (v ? `${v}조` : '0') }, splitLine: { show: false } },
      series: [{
        name: '자영업자 비중', type: 'scatter', data: inside.map((r) => [r.gdp.v, r.se.v]),
        symbolSize: (_, p) => (kr(inside[p.dataIndex]) ? 12 : 7), itemStyle: { color: (p) => (kr(inside[p.dataIndex]) ? red : blue) },
        label: { show: true, position: 'right', color: ink, fontSize: 11, formatter: (p) => { const r = inside[p.dataIndex]; return r.code in spec.labels ? r.name : ''; } },
        // 이름이 한국 점선과 겹치지 않게 옮긴다
        labelLayout: (p) => ({ left: { dx: -(p.labelRect.width + p.rect.width + 10), dy: p.labelRect.height * 0.7 }, up: { dy: -p.labelRect.height * 0.8 }, down: { dy: p.labelRect.height * 0.7 } }[spec.labels[inside[p.dataIndex].code]] || {}),
        markLine: { silent: true, symbol: 'none', lineStyle: line, label: { show: false }, data: me ? [{ xAxis: me.gdp.v }, { yAxis: me.se.v }] : [] },
      }],
    },
  };
}

// 차트 만들기 (처음 한 번): 범례 선택 기억 + 도구모음(js/chart-tools.js)
function mountChart(spec) {
  if (charts[spec.id]) return;
  const el = document.getElementById(spec.id);
  const chart = echarts.init(el);
  chart.on('legendselectchanged', (e) => { state.legend[spec.id] = e.selected; });
  charts[spec.id] = chart;
  ChartTools.attach(chart, el, spec.title);
}

function drawChart(spec) {
  const page = Object.keys(PAGES).find((p) => PAGES[p].charts.includes(spec));
  const period = state.period[page];

  mountChart(spec);
  if (spec.compare) {
    const option = compareOption(spec);
    if (option) {
      charts[spec.id].setOption(option, { notMerge: true });
      ChartTools.reset(charts[spec.id]);
    }
    document.getElementById(`note-${spec.id}`).textContent = option ? (spec.note || '') : '데이터 없음';
    return;
  }
  if (spec.cross) {
    const made = crossOption(spec);
    const el = document.getElementById(spec.id);
    if (made) {
      charts[spec.id].setOption(made.option, { notMerge: true });
      ChartTools.reset(charts[spec.id], made.title);
      el.parentElement.querySelector('h2').textContent = made.title; // 제목의 연도는 데이터에서
    }
    document.getElementById(`note-${spec.id}`).textContent = made ? made.note : '데이터 없음';
    return;
  }
  const built = buildSeries(spec, period);
  charts[spec.id].setOption(chartOption(spec, built, period), { notMerge: true });
  ChartTools.reset(charts[spec.id]);

  const empty = built.series.filter((s) => !s.data.length).map((s) => s.def.label);
  const notes = [];
  if (spec.note) notes.push(spec.note);
  if (built.missing.length) notes.push(`데이터 없음: ${built.missing.join(', ')}`);
  if (empty.length) notes.push(`${periodName(period)} 값 없음: ${empty.join(', ')}`);
  document.getElementById(`note-${spec.id}`).textContent = notes.join(' · ');
}

// ===== 패널: 업종별 변동률 표 + 선택 업종 추이 차트 =====
function panelState(panel) {
  if (!state.panel[panel.id]) state.panel[panel.id] = { mode: 'mom', slots: new Map(panel.selected.map((t, i) => [t, i + 1])) };
  return state.panel[panel.id];
}

function toggleRow(panel, page, ticker) {
  const { slots } = panelState(panel);
  if (slots.has(ticker)) {
    slots.delete(ticker);
  } else {
    const used = new Set(slots.values());
    const free = Array.from({ length: SLOTS }, (_, i) => i + 1).find((n) => !used.has(n));
    if (!free) return; // 최대 SLOTS개
    slots.set(ticker, free);
  }
  drawPanel(panel, page);
}

function drawPanel(panel, page) {
  const period = state.period[page];
  const { mode, slots } = panelState(panel);
  const table = state.data[panel.table];
  const label = mode === 'yoy' ? '전년비' : '전월비';

  // 차트: 선택한 업종 (표 순서대로)
  const spec = {
    id: `chart-${panel.id}`, title: `${panel.title} (${label})`, table: panel.table, unit: '%', digits: 1,
    defs: panel.rows.filter(([t]) => slots.has(t)).map(([t, name]) => ({ label: name, exact: t, transform: mode, color: `--slot-${slots.get(t)}` })),
  };
  mountChart(spec);
  charts[spec.id].setOption(chartOption(spec, buildSeries(spec, period), period), { notMerge: true });
  ChartTools.reset(charts[spec.id]);

  // 표: 행 = 업종, 열 = 기간 안의 월 (옛날 → 최신)
  const rows = panel.rows.map((row) => {
    const v = valuesOf(table, { exact: row[0], transform: mode });
    return { row, at: new Map(v ? pointsInPeriod(v, period) : []) };
  });
  const months = [...new Set(rows.flatMap((r) => [...r.at.keys()]))].sort((a, b) => a - b);
  const cell = (v) => (v === undefined ? '<td></td>' : `<td class="${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v.toFixed(1)}</td>`);
  const html = `
    <thead><tr><th class="name">업종 (${label}, %)</th>${months.map((t) => `<th>${ym(t).replace('-', '.')}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(({ row: [t, name, en, level, top], at }, i) => {
      const sep = !top && rows[i - 1]?.row[4] === 'top'; // 따로 묶은 행 다음 첫 행
      const slot = slots.get(t);
      const chip = slot ? `<i class="chip" style="background:var(--slot-${slot})"></i>` : '<i class="chip"></i>';
      return `<tr data-ticker="${t}" class="lv${level}${slot ? ' on' : ''}${sep ? ' sep' : ''}"><th class="name" title="${en} (${t})">${chip}${name}</th>${months.map((m) => cell(at.get(m))).join('')}</tr>`;
    }).join('')}</tbody>`;
  const el = document.getElementById(`table-${panel.id}`);
  el.innerHTML = html;
  el.querySelectorAll('tbody tr').forEach((tr) => { tr.onclick = () => toggleRow(panel, page, tr.dataset.ticker); });
  const wrap = el.parentElement;
  if (wrap.dataset.view !== `${period.key}/${mode}`) { // 기간·기준이 바뀌었을 때만 최신 월(오른쪽 끝)로 스크롤
    wrap.scrollLeft = wrap.scrollWidth;
    wrap.dataset.view = `${period.key}/${mode}`;
  }
  const notes = [panel.note];
  if (slots.size >= SLOTS) notes.push(`차트에는 최대 ${SLOTS}개까지 넣을 수 있어요`);
  document.getElementById(`note-${panel.id}`).textContent = notes.join(' · ');
}

// ===== 발표표 (BEA NIPA 등): 행 = 표의 줄(위계), 열 = 기간 안의 분기 (옛날 → 최신) =====
// 하위 항목이 있는 줄은 ▾/▸ 로 접고 편다. modes 표는 YoY/QoQ(연율)/원래 값 기준을 고른다.
const NIPA_MODES = [{ key: 'yoy', label: 'YoY (전년동기비)' }, { key: 'qoqa', label: 'QoQ (전기비 연율)' }, { key: 'raw', label: '원래 값' }];
const nipaModes = (spec) => (Array.isArray(spec.modes) ? spec.modes : NIPA_MODES);
// 발표표의 모든 행 (variants 가 있으면 모든 판의 행)
const nipaRowsAll = (spec) => (spec.variants ? spec.variants.flatMap((v) => v.rows) : spec.rows);
const nipaVariant = (spec) => spec.variants?.find((v) => v.key === nipaState(spec).variant);

function nipaState(spec) {
  if (!state.nipa[spec.id]) {
    // 처음엔 세부(새 줄)를 접어 둔다: 바로 아래 줄이 새 줄인 부모 줄을 접힌 상태로 시작 (판마다 줄 번호가 같아 합쳐서 계산)
    const groups = spec.variants ? spec.variants.map((v) => v.rows) : [spec.rows];
    const folded = (rows) => rows.filter((r, i) => rows[i + 1]?.[6] && rows[i + 1][4] > r[4]).map((r) => r[0]);
    // foldByVariant: 판마다 줄 구성이 달라 접힘 상태를 판별로 따로 둠 (CPI)
    const collapsed = spec.foldByVariant ? Object.fromEntries(spec.variants.map((v) => [v.key, new Set(folded(v.rows))])) : new Set(groups.flatMap(folded));
    state.nipa[spec.id] = { mode: spec.modes ? nipaModes(spec)[0].key : 'raw', variant: spec.variants?.[0].key, collapsed };
  }
  return state.nipa[spec.id];
}

function drawNipa(spec, page) {
  const period = state.period[page];
  const st = nipaState(spec);
  const { mode } = st;
  const collapsed = spec.foldByVariant ? st.collapsed[st.variant] : st.collapsed;
  const pct = mode !== 'raw';
  const noPct = spec.noPct || new Set();
  const variant = nipaVariant(spec);
  const specRows = variant ? variant.rows : spec.rows;
  const rows = specRows.map((row) => {
    const v = !row[1] || (pct && noPct.has(row[0])) ? null : valuesOf(state.data[row[2]], { exact: row[1], transform: pct ? mode : undefined, scale: pct || spec.noScale?.has(row[0]) ? undefined : row[7] ?? spec.scale });
    return { row, at: new Map(v ? pointsInPeriod(v, period) : []) };
  });
  // 위계: 각 줄의 상위 줄 목록, 하위 항목 유무
  const parents = [];
  const stack = [];
  rows.forEach(({ row: [line, , , , level] }) => {
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
    parents.push(stack.map((x) => x.line));
    stack.push({ line, level });
  });
  const hasKids = (i) => rows[i + 1] && rows[i + 1].row[4] > rows[i].row[4];
  const quarters = [...new Set(rows.flatMap((r) => [...r.at.keys()]))].sort((a, b) => a - b);
  const digits = pct ? 1 : spec.digits;
  const fmt = (v) => v.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const cell = (v) => {
    if (v === undefined) return '<td></td>';
    const r = Number(v.toFixed(digits)) || 0; // -0.0 대신 0.0
    return `<td class="${r < 0 ? 'down' : ''}">${fmt(r)}</td>`;
  };
  const unit = pct ? '%' : variant?.unit ?? spec.unit;
  const freq = freqOf(specRows.find((r) => r[2])[2]);
  const colLabel = { weekly: ymd, monthly: ym, annual: (t) => String(new Date(t).getUTCFullYear()) }[freq] || quarterLabel;
  const el = document.getElementById(`table-${spec.id}`);
  el.innerHTML = `
    <thead><tr><th class="line">줄</th><th class="name">항목 (${unit})</th>${quarters.map((t) => `<th>${colLabel(t)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(({ row: [line, t, , name, level, en], at }, i) => {
      if (parents[i].some((l) => collapsed.has(l))) return ''; // 접힌 줄은 그리지 않음 (PCE 품목별은 360줄이 넘음). 펼치면 다시 그린다
      const toggle = hasKids(i) ? `<span class="fold">${collapsed.has(line) ? '▸' : '▾'}</span>` : '<span class="fold"></span>';
      // memoFrom: 그 줄부터는 참고 항목이라 한 단계 들여 보여줌 (위계는 그대로)
      const shown = spec.highlight?.includes(line) ? 0 : line >= (spec.memoFrom ?? Infinity) ? level + 1 : level;
      const cls = [`lv${shown}`, hasKids(i) && 'parent', spec.sep?.includes(line) && 'sep'].filter(Boolean).join(' ');
      return `<tr class="${cls}" data-line="${line}"><td class="line">${line}</td><th class="name" title="${en}${t ? ` (${t})` : ''}">${toggle}${name}</th>${quarters.map((q) => cell(at.get(q))).join('')}</tr>`;
    }).join('')}</tbody>`;
  el.querySelectorAll('tbody tr.parent').forEach((tr) => {
    tr.onclick = () => {
      const line = Number(tr.dataset.line);
      if (collapsed.has(line)) collapsed.delete(line); else collapsed.add(line);
      drawNipa(spec, page);
    };
  });
  const wrap = el.parentElement;
  const view = `${period.key}/${mode}/${variant?.key}`;
  if (wrap.dataset.view !== view) { // 기간·기준이 바뀌었을 때만 최신 기간(오른쪽 끝)으로 스크롤
    wrap.scrollLeft = wrap.scrollWidth;
    wrap.dataset.view = view;
    document.fonts?.ready.then(() => { if (wrap.dataset.view === view) wrap.scrollLeft = wrap.scrollWidth; }); // 글꼴이 늦게 오면 칸이 넓어져 끝이 밀림
  }
  const missing = rows.filter((r) => r.row[1] && !r.at.size && !(pct && noPct.has(r.row[0]))).map((r) => r.row[1]);
  document.getElementById(`note-${spec.id}`).textContent = [spec.note, missing.length ? `${periodName(period)} 값 없음: ${missing.join(', ')}` : ''].filter(Boolean).join(' · ');
}

function renderPage(page) {
  const cfg = PAGES[page];
  const onSub = (c) => !cfg.subtabs || c.sub === state.sub[page];
  if (cfg.updatedBySub) document.getElementById(`updated-${page}`).textContent = updatedText(page);
  cfg.charts.filter(onSub).forEach(drawChart);
  (cfg.panels || []).filter(onSub).forEach((p) => drawPanel(p, page));
  (cfg.nipa || []).filter(onSub).forEach((n) => drawNipa(n, page));
}

// ===== 화면 만들기 =====
// 사이드바 하위 메뉴 접힘 상태 (브라우저에 기억, 저장이 막혀 있으면 기본 = 펼침)
const NAV_FOLD_KEY = 'macro-nav-folded';
const navFolded = new Set((() => { try { return JSON.parse(localStorage.getItem(NAV_FOLD_KEY)) || []; } catch { return []; } })());
function setNavFold(parent, folded) {
  if (folded) navFolded.add(parent); else navFolded.delete(parent);
  try { localStorage.setItem(NAV_FOLD_KEY, JSON.stringify([...navFolded])); } catch { /* 저장 안 돼도 화면만 바꿈 */ }
  document.querySelectorAll(`.sidebar a[data-parent="${parent}"]`).forEach((a) => { a.hidden = folded; });
  const fold = document.querySelector(`.nav-fold[data-fold="${parent}"]`);
  fold.textContent = folded ? '▸' : '▾';
  fold.title = folded ? '하위 메뉴 펼치기' : '하위 메뉴 접기';
}

function buildPages() {
  const nav = document.getElementById('nav');
  const main = document.querySelector('main');
  const hasSub = (id) => Object.values(PAGES).some((c) => c.parent === id);
  const link = ([id, cfg]) => (cfg.parent
    ? `<a href="#${id}" data-page="${id}" data-parent="${cfg.parent}" class="nav-sub">${cfg.title}</a>`
    : `<a href="#${id}" data-page="${id}"${hasSub(id) ? ' class="has-sub"' : ''}>${cfg.title}${hasSub(id) ? `<span class="nav-fold" role="button" data-fold="${id}"></span>` : ''}</a>`);
  for (const [group, label] of GROUPS) {
    const rank = (id) => (NAV_ORDER.includes(id) ? NAV_ORDER.indexOf(id) : NAV_ORDER.length);
    const pages = Object.entries(PAGES).filter(([, cfg]) => cfg.group === group).sort(([a], [b]) => rank(a) - rank(b));
    nav.insertAdjacentHTML('beforeend', `
      <div class="nav-group">
        <div class="nav-group-title"><span class="code">${group.toUpperCase()}</span>${label}</div>
        ${pages.length ? pages.map(link).join('') : '<p class="nav-empty">준비 중</p>'}
      </div>`);
  }
  nav.querySelectorAll('.nav-fold').forEach((f) => {
    setNavFold(f.dataset.fold, navFolded.has(f.dataset.fold));
    f.onclick = (e) => { // 화살표만 누르면 페이지 이동 없이 접기·펼치기
      e.preventDefault();
      e.stopPropagation();
      setNavFold(f.dataset.fold, !navFolded.has(f.dataset.fold));
    };
  });

  // src: 원표 링크 (FRED 발표표 등)
  const src = (c) => (c.src ? `<p class="note src"><a href="${c.src}" target="_blank" rel="noopener">${c.src.includes('federalreserve.gov') ? '연준' : c.src.includes('bls.gov') ? 'BLS' : c.src.includes('bea.gov') ? 'BEA' : c.src.includes('bok.or.kr') ? 'ECOS' : c.src.includes('kdi.re.kr') ? '그린북(KDI)' : c.src.includes('mss.go.kr') ? '중소벤처기업부' : 'FRED'} 원표 보기 ↗</a></p>` : '');
  for (const [id, cfg] of Object.entries(PAGES)) {
    const cell = (c) => `
      <div${c.wide ? ' class="wide"' : c.span2 ? ' class="span2"' : ''}>
        <h2>${c.title}</h2>
        <p class="note" id="note-${c.id}"></p>
        ${src(c)}
        <div class="chart" id="${c.id}"></div>
      </div>`;
    const heading = (c) => (c.heading ? `<div class="grid-heading"><h3>${c.heading}</h3></div>` : '');
    const grid = (list) => `<div class="chart-grid${cfg.cols === 3 ? ' cols-3' : ''}">${list.map((c) => heading(c) + cell(c)).join('')}</div>`;
    const panel = (p) => `
      <div class="panel">
        <h2>${p.title}</h2>
        <div class="filters"><span class="label">기준</span><div class="seg" data-mode="${p.id}"></div></div>
        <p class="note" id="note-${p.id}"></p>
        <div class="chart" id="chart-${p.id}"></div>
        <div class="table-wrap"><table class="ind-table" id="table-${p.id}"></table></div>
      </div>`;
    const panels = (s) => (cfg.panels || []).filter((p) => !s || p.sub === s).map(panel).join('');
    const nipa = (s) => (cfg.nipa || []).filter((n) => !s || n.sub === s).map((n) => `
      <div class="panel">
        <h2>${n.title}</h2>
        ${n.modes ? `<div class="filters"><span class="label">기준</span><div class="seg" data-nipa-mode="${n.id}"></div></div>` : ''}
        ${n.variants ? `<div class="filters"><span class="label">기준</span><div class="seg" data-nipa-var="${n.id}"></div></div>` : ''}
        <p class="note" id="note-${n.id}"></p>
        ${src(n)}
        <div class="table-wrap"><table class="ind-table nipa-table" id="table-${n.id}"></table></div>
      </div>`).join('');
    const body = cfg.subtabs
      ? cfg.subtabs.map(([s]) => `<div class="subpage" data-subpage="${id}/${s}">${cfg.descs?.[s] ? `<p class="desc">${cfg.descs[s]}</p>` : ''}${grid(cfg.charts.filter((c) => c.sub === s))}${panels(s)}${nipa(s)}</div>`).join('')
      : grid(cfg.charts) + panels() + nipa();
    const groupLabel = GROUPS.find(([g]) => g === cfg.group)[1] + (cfg.parent ? ` · ${PAGES[cfg.parent].title}` : '');

    main.insertAdjacentHTML('beforeend', `
      <section class="page" id="page-${id}">
        <p class="updated" id="updated-${id}"></p>
        <h1><span class="crumb">${groupLabel}</span>${cfg.title}</h1>
        ${cfg.subtabs ? `<nav class="subtabs" data-subtabs="${id}">${cfg.subtabs.map(([s, label]) => `<a href="#${id}/${s}" data-sub="${s}">${label}</a>`).join('')}</nav>` : ''}
        ${cfg.desc ? `<p class="desc">${cfg.desc}</p>` : ''}
        ${cfg.charts.length || cfg.nipa ? `<div class="filters"><span class="label">기간</span><div class="years" data-years="${id}"></div></div>` : ''}
        ${body}
      </section>`);
  }
}

// 주소 형식: #페이지 또는 #페이지/하위탭 (예: #gdp/core)
function showPage(hash) {
  let [page, sub] = hash.split('/');
  if (page === 'kr-card') [page, sub] = ['kr-consume', 'card']; // 옛 주소
  if (page === 'growth' && sub === 'us-gdp') [page, sub] = ['gdp', 'chg'];
  if (!PAGES[page]) page = NAV_ORDER[0]; // 주소가 없거나 틀리면 메뉴 맨 위 페이지
  // 내용 없는 상위 메뉴(산업 등)는 첫 하위 페이지를 보여줌
  const empty = (p) => !PAGES[p].charts.length && !PAGES[p].nipa && !PAGES[p].panels;
  const firstChild = NAV_ORDER.find((p) => PAGES[p]?.parent === page);
  if (empty(page) && firstChild) [page, sub] = [firstChild, undefined];
  state.page = page;
  if (PAGES[page].subtabs) {
    if (PAGES[page].subtabs.some(([s]) => s === sub)) state.sub[page] = sub;
    document.querySelectorAll(`[data-subtabs="${page}"] a`).forEach((a) => a.classList.toggle('active', a.dataset.sub === state.sub[page]));
    document.querySelectorAll(`[data-subpage^="${page}/"]`).forEach((s) => s.classList.toggle('active', s.dataset.subpage === `${page}/${state.sub[page]}`));
  }
  document.querySelectorAll('.page').forEach((s) => s.classList.toggle('active', s.id === `page-${page}`));
  if (PAGES[page].parent && navFolded.has(PAGES[page].parent)) setNavFold(PAGES[page].parent, false); // 하위 페이지로 오면 펼침
  document.querySelectorAll('.sidebar a').forEach((a) => a.classList.toggle('active', a.dataset.page === page));
  loadPage(page);
}

// ===== DB 불러오기 =====
const worker = new Worker(`js/worker.js?v=${VERSION}`);
const pending = {};
worker.onmessage = (e) => {
  const { name } = e.data;
  const p = pending[name];
  delete pending[name];
  if (e.data.ok) { state.data[name] = addDerived(name, e.data.table); p.resolve(); } else p.reject(new Error(e.data.error));
};

function loadTable(name) {
  if (state.data[name]) return Promise.resolve();
  if (!pending[name]) {
    let resolve; let reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    pending[name] = { promise, resolve, reject };
    const src = LONG_DB[name];
    worker.postMessage({ name, obs: src?.obs, series: src ? seriesFor(name) : undefined,
      url: src ? src.url : new URL(`data/${name}.db?v=${Date.now()}`, location.href).href });
  }
  return pending[name].promise;
}

// 페이지에 필요한 DB 이름 (시장금리는 모든 만기)
function tablesOf(page) {
  const fromCharts = PAGES[page].charts.flatMap((spec) => allDefs(spec).flatMap((def) => (def.calc ? def.calc.inputs.map((i) => i.table) : [tableOf(spec, def)])));
  const fromNipa = (PAGES[page].nipa || []).flatMap((n) => nipaRowsAll(n).map((r) => r[2]).filter(Boolean));
  return [...new Set([...fromCharts, ...(PAGES[page].panels || []).map((p) => p.table), ...fromNipa])];
}

// 세로형 DB(LONG_DB)에서 꺼낼 티커: 모든 페이지의 차트·패널 설정에서 그 DB를 쓰는 티커를 모은다
function seriesFor(table) {
  const out = new Set();
  for (const cfg of Object.values(PAGES)) {
    for (const spec of cfg.charts) {
      for (const def of allDefs(spec)) {
        if (def.calc) def.calc.inputs.filter((i) => i.table === table).forEach((i) => out.add(i.col));
        else if (tableOf(spec, def) === table) [def.exact, def.div, def.minus, ...(def.splice || []), ...(def.zavg || [])].filter(Boolean).forEach((c) => out.add(c));
      }
    }
    (cfg.panels || []).filter((p) => p.table === table).forEach((p) => p.rows.forEach(([t]) => out.add(t)));
    (cfg.nipa || []).forEach((n) => nipaRowsAll(n).filter((r) => r[1] && r[2] === table).forEach((r) => out.add(r[1])));
  }
  return [...out];
}

async function loadPage(page) {
  const loading = document.getElementById('loading');
  const need = tablesOf(page).filter((t) => !state.data[t]);
  if (need.length) {
    loading.textContent = '데이터를 불러오는 중이에요…';
    loading.classList.remove('hidden', 'error');
    try {
      await Promise.all(need.map(loadTable));
    } catch (err) {
      loading.textContent = `데이터를 불러오지 못했어요: ${err.message}`;
      loading.classList.add('error');
      return;
    }
    if (state.page !== page) return; // 기다리는 동안 다른 페이지로 옮겼으면 그 페이지가 그린다
  }
  loading.classList.add('hidden');
  if (!state.ready[page]) { setupFilters(page); state.ready[page] = true; }
  renderPage(page);
  Object.values(charts).forEach((c) => c.resize());
}

// ===== 필터 버튼 =====
// groups: 버튼 묶음 배열. 각 항목은 { key, label }. 묶음끼리는 줄을 나눠 표시하고, 선택은 전체에서 하나.
function buttons(container, groups, currentKey, onPick) {
  container.innerHTML = '';
  groups.forEach((items) => {
    const group = document.createElement('div');
    group.className = 'btn-group';
    items.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = item.label;
      b.classList.toggle('active', item.key === currentKey);
      b.onclick = () => {
        container.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        onPick(item);
      };
      group.appendChild(b);
    });
    container.appendChild(group);
  });
}

// 페이지의 모든 차트 정의 (시장금리는 모든 만기)
function allDefs(spec) { return defsOf(spec); }

// 페이지 차트의 시리즈마다 콜백 (가공된 값 기준)
function eachSeries(page, fn, only = () => true) {
  if (!PAGES[page].charts.length) {
    (PAGES[page].nipa || []).flatMap(nipaRowsAll).filter((r) => r[1]).forEach((r) => {
      const v = valuesOf(state.data[r[2]], { exact: r[1] });
      if (v) fn(v, freqOf(r[2]), {});
    });
  }
  PAGES[page].charts.filter(only).forEach((spec) => {
    allDefs(spec).forEach((def) => {
      const v = valuesOf(state.data[tableOf(spec, def)], def);
      if (v) fn(v, def.calc ? 'quarterly' : def.monthly ? 'monthly' : freqOf(tableOf(spec, def)), def);
    });
  });
}

// 페이지 차트 중 하나라도 값이 있는 연도만 버튼으로 만든다.
function yearsWithData(page) {
  const years = new Set();
  eachSeries(page, ({ dates, vals }) => {
    vals.forEach((v, i) => { if (v !== null) years.add(new Date(dates[i]).getUTCFullYear()); });
  });
  return [...years].sort((a, b) => a - b);
}

// 주기별 마지막 데이터 날짜 → '데이터 기준' 문구
function updatedText(page) {
  const last = {};
  eachSeries(page, ({ dates, vals }, freq, def) => {
    // sameMonth: 그 달 안에 발표되는 조사(CCSI)는 이번 달 값도 기준일로 친다
    if (def.shiftYears || def.half) return; // 상반기 값만 있는 연간 자료(half)와 앞으로 옮긴 선행 지표는 기준일에서 뺀다
    // 일별 값을 월·분기로 묶으면 아직 끝나지 않은 달·분기가 들어올 수 있어 기준일에서 뺀다
    const months = { monthly: 1, quarterly: 3 }[freq];
    const done = (t) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1) <= Date.now(); };
    for (let i = vals.length - 1; i >= 0; i--) {
      if (vals[i] !== null && (!months || def.sameMonth || done(dates[i]))) { last[freq] = Math.max(last[freq] ?? -Infinity, dates[i]); break; }
    }
  }, (c) => !PAGES[page].updatedBySub || c.sub === state.sub[page]); // 하위탭마다 출처가 다른 페이지는 보는 탭 기준
  const parts = [['daily', '일별', ymd], ['weekly', '주별', ymd], ['monthly', '월별', ym], ['quarterly', '분기', quarterLabel], ['annual', '연간', (t) => String(new Date(t).getUTCFullYear())]]
    .filter(([f]) => last[f] !== undefined)
    .map(([f, label, fmt]) => `${label} ${fmt(last[f])}`);
  return parts.length ? `데이터 기준: ${parts.join(' · ')}` : '';
}

// 페이지 차트 데이터의 처음·마지막 날짜
function dataSpan(page) {
  let first = Infinity;
  let last = -Infinity;
  eachSeries(page, ({ dates, vals }) => {
    const i = vals.findIndex((v) => v !== null);
    if (i < 0) return;
    let j = vals.length - 1;
    while (vals[j] === null) j--;
    first = Math.min(first, dates[i]);
    last = Math.max(last, dates[j]);
  });
  return { first, last };
}

// 직접 선택: 시작·끝 월 입력. 버튼으로 기간을 고르면 입력칸도 그 기간으로 맞춘다 (끝은 기본 최신).
function customRange(container, page, onPick) {
  const { first, last } = dataSpan(page);
  if (!Number.isFinite(first)) return () => {};
  const month = (t) => new Date(t).toISOString().slice(0, 7);
  const row = document.createElement('div');
  row.className = 'btn-group custom-range';
  row.innerHTML = `<span class="label">직접 선택</span>
    <input type="month" class="from" min="${month(first)}" max="${month(last)}"> <span class="label">~</span>
    <input type="month" class="to" min="${month(first)}" max="${month(last)}">`;
  container.appendChild(row);
  const [from, to] = row.querySelectorAll('input');
  const sync = (p) => {
    from.value = month(Math.max(first, Number.isFinite(p.from) ? p.from : first));
    to.value = month(Math.min(last, Number.isFinite(p.to) ? p.to - 1 : last));
  };
  const apply = () => {
    if (!from.value || !to.value) return;
    const [a, b] = [from.value, to.value].sort();
    const [fy, fm] = a.split('-').map(Number);
    const [ty, tm] = b.split('-').map(Number);
    container.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
    onPick(customPeriod(fy, fm, ty, tm));
  };
  from.onchange = apply;
  to.onchange = apply;
  return sync;
}

function setupFilters(page) {
  document.getElementById(`updated-${page}`).textContent = updatedText(page);
  if (!PAGES[page].charts.length && !PAGES[page].nipa) return;
  // 연간 데이터만 있는 페이지는 한 해만 보면 점 하나라 연도 버튼을 빼고, 데이터 시작 전 '~이후' 버튼도 뺀다
  const years0 = yearsWithData(page);
  const annualOnly = tablesOf(page).every((t) => freqOf(t) === 'annual');
  const singles = annualOnly ? [] : years0.map(yearPeriod);
  const starts = [...RANGE_STARTS, ...(PAGES[page].rangeStarts || [])].filter((y) => !annualOnly || y >= years0[0]);
  const ranges = [MAX_PERIOD, ...starts.map(sincePeriod)];
  // 기본 기간: defaultPeriod(예: 's2000') 가 있으면 그것, 없으면 가장 최근 연도
  state.period[page] = ranges.find((r) => r.key === PAGES[page].defaultPeriod) || singles[singles.length - 1] || MAX_PERIOD;
  const years = document.querySelector(`[data-years="${page}"]`);
  let sync = () => {};
  buttons(years, [ranges, singles], state.period[page].key, (p) => { state.period[page] = p; sync(p); renderPage(page); });
  sync = customRange(years, page, (p) => { state.period[page] = p; renderPage(page); });
  sync(state.period[page]);
  (PAGES[page].panels || []).forEach((p) => {
    const modes = [{ key: 'mom', label: 'MoM (전월비)' }, { key: 'yoy', label: 'YoY (전년비)' }];
    buttons(document.querySelector(`[data-mode="${p.id}"]`), [modes], panelState(p).mode, (m) => { panelState(p).mode = m.key; drawPanel(p, page); });
  });
  (PAGES[page].nipa || []).filter((n) => n.variants).forEach((n) => {
    buttons(document.querySelector(`[data-nipa-var="${n.id}"]`), [n.variants], nipaState(n).variant, (v) => {
      nipaState(n).variant = v.key;
      // 판에 기본 기준(mode)이 있으면 그 버튼을 눌러 맞춤 (원계열 → YoY)
      const k = v.mode && v.mode !== nipaState(n).mode ? nipaModes(n).findIndex((m) => m.key === v.mode) : -1;
      if (k >= 0) document.querySelectorAll(`[data-nipa-mode="${n.id}"] button`)[k].click(); else drawNipa(n, page);
    });
  });
  (PAGES[page].nipa || []).filter((n) => n.modes).forEach((n) => {
    buttons(document.querySelector(`[data-nipa-mode="${n.id}"]`), [nipaModes(n)], nipaState(n).mode, (m) => { nipaState(n).mode = m.key; drawNipa(n, page); });
  });
}

// ===== 시작 =====
buildPages();
window.addEventListener('hashchange', () => showPage(location.hash.slice(1)));
window.addEventListener('resize', () => Object.values(charts).forEach((c) => c.resize()));
showPage(location.hash.slice(1));
