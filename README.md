# Macro Dashboard

`data/*.db`(SQLite)를 읽어 GitHub Pages에 표시하는 매크로 지표 대시보드.

## 데이터(DB)
| 파일 | 출처 | 만드는 스크립트 |
|---|---|---|
| `data/fred_daily.db` · `fred_weekly.db` · `fred_monthly.db` · `fred_quarterly.db` | FRED (`scripts/fred/mySeriesIds/us_macro.py` 티커 전체) | `python scripts/fred/build_fred_db.py` |

**자동 업데이트**: FRED·리치먼드·BEA는 GitHub Actions `.github/workflows/data-web.yml`(하루 세 번, PC 불필요, 저장소 Secret `FRED_API_KEY` 필요)이 `scripts/daily_update.py --skip-ism` 로 갱신한다. ISM(인포맥스 엑셀)은 PC 작업 스케줄러 `MacroDashboard_DailyUpdate`(평일 07:00 + 로그온 5분 뒤)가 갱신하고, 이 작업은 최근 12시간 안에 Actions 가 성공하지 못했으면 FRED·리치먼드·BEA도 대신 갱신한다(백업). 값이 바뀐 DB만 커밋·push. 로그는 `scripts/logs/daily_YYYYMMDD.log`.
| `data/ism.db` (+ `fred_monthly.db`의 `ISM_*` 칼럼) | ISM 제조업·서비스업 PMI (인포맥스 엑셀 `data/Infomax_data.xlsx` ISM 시트, 로컬 전용) | `python scripts/excel/build_ism_db.py` (평일 07:00 자동, 인포맥스 로그인 필요) |
| `data/korea_annual.db` | 한국 연령별 자영업자 (국가데이터처 경제활동인구조사, MDIS 원자료를 ecos 리포 `mdis_self_employed.py` 로 집계한 연평균 + KOSIS 연령별 인구), 상용근로자·자영업자 가구의 소득·원리금 상환액 (가계금융복지조사, ecos 리포 `hfs_excel.py`; 소득 중앙값은 KOSIS, `kosis_hfs_build.py`) | `python scripts/korea/build_korea_db.py` (수동, 로컬 ecos 집계 DB 필요) |
| `data/korind_annual.db` | 업종별 상용·비임금근로자, 매년 상반기 (국가데이터처 지역별고용조사 KOSIS DT_1ES3B27J, ecos 리포 `kosis_industry_emp.py`) | `python scripts/korea/build_industry_db.py` (수동, 로컬 ecos 집계 DB 필요) |
| `data/krcard_monthly.db` | 신용카드 이용금액·건수·발급장수, 월간 2003~ (한국은행 ECOS 601Y003) | `python scripts/korea/build_card_db.py` (자동, Actions. Secret `ECOS_API_KEY` 필요) |
| `data/krccsi_monthly.db` | 소비자심리지수·세부 CSI, 월간 2008.7~ (한국은행 ECOS 511Y002) | `python scripts/korea/build_ccsi_db.py` (자동, Actions) |
| `data/krnowcast_weekly.db` | 나우캐스트 신용카드 이용금액 전체·성별·연령·업종, 주간 2020~, 2020년 1월=100 (국가데이터처) | `python scripts/korea/build_nowcast_db.py` (자동, Actions + PC 스케줄러. GitHub 에서는 가끔 접속이 안 됨) |
| `data/krsbiz_monthly.db` | 소상공인·전통시장 체감/전망 BSI 2002~, 업종·부문별 2025.3~ (e-나라지표 + 중기부 보고서 PDF) | `python scripts/korea/build_sbiz_db.py` (자동, Actions. pymupdf 필요) |
| `data/krgreenbook_monthly.db` | 그린북 속보 지표(카드 국내승인액·온라인·백화점 등 전년동월비) 2019.5~ (KDI 에 올라온 PDF) | `python scripts/korea/build_greenbook_db.py` (자동, Actions. pymupdf 필요) |
| `data/oecd_annual.db` | OECD 33개국 자영업자 비중·명목 GDP (OECD 공개 API, 키 불필요) | `python scripts/korea/build_oecd_db.py` (수동, 연 1~2회) |
| `data/bea_monthly.db` | 품목별 PCE 물가지수, 월간 1959~ (BEA 세부표 Table 2.4.4U 공개 엑셀, 키 불필요, FRED에 없음). 새 달은 추가, 기존 달은 수정치로 덮어씀. 한글 이름은 `js/pce-items.js` | `python scripts/bea/build_bea_pce_db.py` |
| `fred_monthly.db`의 `RICH_*` 칼럼 | 리치먼드 연은 제조업 서베이 (연은 홈페이지 엑셀, FRED에 없음) | `python scripts/richmond/build_richmond_db.py` |

DB 구조는 모두 같다: `market`(date + 지표별 칼럼), `series`(칼럼 정보), `meta`(업데이트 시각).
FRED 스크립트는 로컬 `.env` 의 `FRED_API_KEY` 를 쓴다(git 제외).

## 데이터 업데이트
1. FRED: `build_fred_db.py` 실행 → 바뀐 `fred_*.db` commit·push
2. 항목별 FRED DB(NIPA·Z.1·H.8 등): HYANGKI-LEE/fred 리포 GitHub Actions가 평일마다 갱신, 대시보드가 바로 읽음

인포맥스(`Macro.xlsx`)는 더 이상 쓰지 않는다 (2026-11 제거). ISM만 `Infomax_data.xlsx`에서 DB로 만들어 커밋한다(엑셀은 git에 안 올림).

## 화면 구성
`js/app.js` 의 `GROUPS`(사이드바 묶음: 미국·한국)와 `PAGES`(페이지·차트) 설정으로 만든다.
