"""MacroDashboard 매일 데이터 업데이트 루틴.
  - A(웹): GitHub Actions(.github/workflows/data-web.yml)가 하루 세 번 `--skip-ism --force` 로 실행 (PC 불필요)
  - B(ISM) + A 백업: Windows 작업 스케줄러 MacroDashboard_DailyUpdate 가 평일 07:00 + 윈도우 로그온 때 실행.
    A는 최근 12시간 안에 Actions 가 성공했으면 건너뛰고, 아니면 PC 가 직접 한다.
TradingCheckboard 의 daily_update.py 와 같은 방식.

  A. 웹 데이터 (인포맥스 불필요)
     1. FRED: scripts/fred/build_fred_db.py -> data/fred_daily/weekly/monthly/quarterly.db
     2. 리치먼드 연은: scripts/richmond/build_richmond_db.py -> data/fred_monthly.db (RICH_*)
     3. BEA 품목별 PCE 물가: scripts/bea/build_bea_pce_db.py -> data/bea_monthly.db (BEA 파일이 바뀐 때만 = 월 1~2회)
     4. 값이 실제로 바뀐 DB만 커밋해서 push (빌드하면 값이 같아도 파일 바이트가 바뀌어서, market 표 내용으로 비교)
  C. 한국 소비: scripts/korea/build_{card,ccsi,nowcast,sbiz,greenbook}_db.py -> data/kr*.db. 값이 바뀐 때만 커밋.
     ECOS_API_KEY 가 있는 곳에서만 돈다 (Actions 는 Secret, PC 는 ecos/.env). 없으면 Actions 는 실패, PC 는 건너뜀
     Actions 는 data-korea.yml 이 따로 돌린다. GitHub 에서 가끔 접속이 안 되는 사이트가 있어 PC 도 같이 받는다
  B. 인포맥스 엑셀(ISM) - 실패하면 --retry-minutes 간격으로 --max-attempts 번 재시도
     1. data/Infomax_data.xlsx 를 임시 복사본에서 인포맥스로 재조회(scripts/excel/refresh_infomax.ps1)
     2. 확인: 제조업 PMI 최신 월·개수가 기존보다 줄지 않았는지 -> 통과해야 엑셀 교체
     3. build_ism_db.py 로 data/ism.db + data/fred_monthly.db(ISM_*) 갱신, 값이 바뀌었으면 push

- 같은 날 두 번 돌지 않도록 A·B 각각 성공하면 scripts/logs/done_web_YYYYMMDD, done_YYYYMMDD 표식을 남긴다 (--force 면 무시).
  그래서 B만 실패한 날 로그온 트리거로 다시 돌면 A는 건너뛴다.
- B 전에 TradingCheckboard 루틴이 돌고 있으면 끝날 때까지 기다린다 (인포맥스 조회가 겹치지 않게).
  refresh_infomax.ps1 은 자기가 띄운 Excel(PID)만 종료하고, Excel 이 중간에 죽으면 바로 한 번 더 시도한다.
- B는 PC 켜짐(절전 가능)과 윈도우·인포맥스 로그인 필요. B는 시작 전에 origin 을 pull 해서
  Actions 가 올린 최신 fred_monthly.db 위에 ISM_* 칼럼을 합친다 (안 그러면 바이너리 충돌). 실패한 단계의 엑셀·DB 는 그대로.
- 의존성(openpyxl, requests, pymupdf)은 scripts/vendor (pip install --target, 깃 미추적). 작업 스케줄러는 Claude 앱 안에서 --user 로
  설치한 패키지를 못 보기 때문 (TradingCheckboard 와 같은 함정). FRED 키는 .env.

사용: python -X utf8 scripts/daily_update.py [--force] [--skip-web] [--skip-ism] [--skip-excel] [--no-push]
                                             [--max-attempts 12] [--retry-minutes 10]
"""
import argparse
import datetime as dt
import hashlib
import os
import shutil
import sqlite3
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
VENDOR = os.path.join(HERE, 'vendor')
if os.path.isdir(VENDOR):
    sys.path.insert(0, VENDOR)
sys.path[:0] = [os.path.join(HERE, 'excel'), os.path.join(HERE, 'richmond'), os.path.join(HERE, 'bea'), os.path.join(HERE, 'korea')]

import openpyxl  # noqa: E402

import build_bea_pce_db as BEA  # noqa: E402
import build_card_db as CARD  # noqa: E402
import build_ccsi_db  # noqa: E402
import build_greenbook_db  # noqa: E402
import build_nowcast_db  # noqa: E402
import build_sbiz_db  # noqa: E402
import build_ism_db as ISM  # noqa: E402
import build_richmond_db as RICH  # noqa: E402

LOG_DIR = os.path.join(HERE, 'logs')
TODAY = dt.date.today()
LOG_PATH = os.path.join(LOG_DIR, f'daily_{TODAY:%Y%m%d}.log')
DONE_WEB = os.path.join(LOG_DIR, f'done_web_{TODAY:%Y%m%d}')
DONE_ISM = os.path.join(LOG_DIR, f'done_{TODAY:%Y%m%d}')
POWERSHELL = r'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'
REFRESH_PS1 = os.path.join(HERE, 'excel', 'refresh_infomax.ps1')
BUILD_FRED = os.path.join(HERE, 'fred', 'build_fred_db.py')
WEB_DBS = [f'data/fred_{f}.db' for f in ('daily', 'weekly', 'monthly', 'quarterly')] + ['data/bea_monthly.db']
KR_STEPS = [  # (이름, 모듈, DB)
    ('카드', CARD, 'data/krcard_monthly.db'),
    ('소비자심리', build_ccsi_db, 'data/krccsi_monthly.db'),
    ('나우캐스트', build_nowcast_db, 'data/krnowcast_weekly.db'),
    ('소상공인', build_sbiz_db, 'data/krsbiz_monthly.db'),
    ('그린북', build_greenbook_db, 'data/krgreenbook_monthly.db'),
]
KR_DBS = [db for _, _, db in KR_STEPS]
# 국내 사이트가 GitHub 서버의 접속을 안 받아줄 때가 있다(서버마다 다름). 접속 실패는 경고로만 남기고,
# DB 의 마지막 날짜가 이 일수보다 오래되면 그때 실패로 알린다. PC 스케줄러(평일 07:00)도 같은 자료를 받는다.
MAX_AGE = {'카드': 150, '소비자심리': 70, '나우캐스트': 35, '소상공인': 75, '그린북': 95}
ISM_DBS = ['data/ism.db', 'data/fred_monthly.db']


def log(msg):
    line = f'{dt.datetime.now():%Y-%m-%d %H:%M:%S} {msg}'
    print(line, flush=True)
    os.makedirs(LOG_DIR, exist_ok=True)
    with open(LOG_PATH, 'a', encoding='utf-8') as f:
        f.write(line + '\n')


def mark(path):
    with open(path, 'w', encoding='utf-8') as f:
        f.write(f'{dt.datetime.now():%Y-%m-%d %H:%M:%S}')


def git(*cmd):
    p = subprocess.run(['git', '-C', REPO, *cmd], capture_output=True)
    return p.returncode, (p.stdout + p.stderr).decode('utf-8', errors='replace').strip()


def digest(rel):
    """DB 의 market 표 내용 해시 (파일 바이트가 아니라 값 기준)."""
    path = os.path.join(REPO, rel)
    if not os.path.exists(path):
        return None
    h = hashlib.sha256()
    con = sqlite3.connect(path)
    try:
        h.update(repr([r[1] for r in con.execute('PRAGMA table_info(market)')]).encode())
        for row in con.execute('SELECT * FROM market ORDER BY date'):
            h.update(repr(row).encode())
        # 원본 파일 시각(BEA)도 비교: 값이 같아도 저장해 둬야 다음 실행이 다시 내려받지 않는다
        h.update(repr(con.execute("SELECT value FROM meta WHERE key='source_last_modified'").fetchall()).encode())
    finally:
        con.close()
    return h.hexdigest()


def snapshot(files):
    """{파일: (값 해시, git 상 깨끗한지)}"""
    _, dirty = git('status', '--porcelain', '--', *files)
    return {f: (digest(f), f not in dirty) for f in files}


def publish(files, before, message, no_push):
    """값이 바뀐 DB만 커밋·push. 값이 같은 DB는 (빌드 전에 깨끗했으면) git 버전으로 되돌린다."""
    changed = []
    for f in files:
        if digest(f) != before[f][0]:
            changed.append(f)
        elif before[f][1]:
            git('checkout', '--', f)
    if not changed:
        log('  [git] 값 변경 없음 - 커밋/푸시 생략')
        return
    log(f'  [git] 값이 바뀐 DB: {", ".join(changed)}')
    if no_push:
        return
    git('add', *changed)
    rc, out = git('commit', '-m', message, '--', *changed)
    if rc != 0:
        raise RuntimeError('git commit 실패: ' + out[:200])
    rc, out = git('pull', '--rebase', '--autostash', 'origin', 'main')
    if rc != 0:
        # 같은 DB를 다른 쪽(Actions/PC)이 먼저 올림 = 바이너리 충돌. 내 커밋을 버리고 원격 것을 받는다 (같은 원천 데이터라 손실 없음)
        git('rebase', '--abort')
        git('reset', '-q', 'HEAD~1')
        git('checkout', '--', *changed)
        rc, out = git('pull', '--rebase', '--autostash', 'origin', 'main')
        log('  [git] 다른 쪽이 같은 DB를 먼저 올려서 내 커밋은 버리고 원격 것을 받음' + ('' if rc == 0 else ' - pull 도 실패: ' + out[:200]))
        return
    rc, out = git('push', 'origin', 'main')
    if rc != 0:
        raise RuntimeError('git push 실패 (로컬 커밋은 남아 있음): ' + out[:300])
    log('  [git] push 완료')


# ---------- A. 웹 데이터 (FRED, 리치먼드, BEA) ----------

ACTIONS_RUNS = 'https://api.github.com/repos/HYANGKI-LEE/macro-dashboard/actions/workflows/data-web.yml/runs?status=success&per_page=1'


def actions_done_recently(hours=12):
    """GitHub Actions(data-web.yml)가 최근 hours 시간 안에 성공했으면 True. PC 는 그때만 웹 단계를 건너뛴다(백업 역할)."""
    import requests
    try:
        runs = requests.get(ACTIONS_RUNS, timeout=20).json().get('workflow_runs', [])
    except Exception as e:  # noqa: BLE001 - 확인 못 하면 PC 가 직접 돈다
        log(f'[웹] Actions 기록 확인 실패({type(e).__name__}) - PC 에서 직접 갱신')
        return False
    if not runs:
        return False
    done = dt.datetime.fromisoformat(runs[0]['updated_at'].replace('Z', '+00:00'))
    age = dt.datetime.now(dt.timezone.utc) - done
    if age < dt.timedelta(hours=hours):
        log(f'[웹] GitHub Actions 가 {done.astimezone():%m-%d %H:%M} 에 이미 갱신 - PC 는 건너뜀')
        return True
    return False


def update_web(args):
    on_actions = os.environ.get('GITHUB_ACTIONS') == 'true'
    if not on_actions and not args.force and actions_done_recently():
        return True
    if not on_actions and not args.no_push:  # 최신 DB 위에서 빌드해야 push 때 바이너리 충돌이 안 난다
        rc, out = git('pull', '--rebase', '--autostash', 'origin', 'main')
        if rc != 0:
            git('rebase', '--abort')
            raise RuntimeError('git pull 실패: ' + out[:300])
    before = snapshot(WEB_DBS)
    ok = True
    log('[FRED] build_fred_db.py 시작')
    env = dict(os.environ, PYTHONPATH=VENDOR + os.pathsep + os.environ.get('PYTHONPATH', ''))
    p = subprocess.run([sys.executable, '-X', 'utf8', BUILD_FRED], capture_output=True, cwd=REPO, env=env)
    for line in (p.stdout + p.stderr).decode('utf-8', errors='replace').splitlines():
        if line.startswith(('fred_', '실패', '  ', '티커', 'Traceback')) or 'Error' in line:
            log('  ' + line)
    if p.returncode != 0:
        log(f'[FRED] 실패 (exit {p.returncode})')
        ok = False
    try:
        log('[리치먼드] build_richmond_db 시작')
        RICH.main()
    except (Exception, SystemExit) as e:  # noqa: BLE001 - 리치먼드 실패로 FRED 반영을 막지 않는다
        log(f'[리치먼드] 실패: {type(e).__name__}: {e}')
        ok = False
    try:
        log('[BEA] build_bea_pce_db 시작')
        BEA.main()
    except (Exception, SystemExit) as e:  # noqa: BLE001 - BEA 실패로 FRED 반영을 막지 않는다
        log(f'[BEA] 실패: {type(e).__name__}: {e}')
        ok = False
    publish(WEB_DBS, before, f'FRED·리치먼드·BEA 데이터 업데이트 ({TODAY}, 자동)', args.no_push)
    return ok


# ---------- C. 한국 소비 (ECOS·나우캐스트·소상공인 BSI·그린북) ----------

def days_old(rel):
    """DB 마지막 날짜가 며칠 전인지. 파일이 없으면 아주 큰 값."""
    path = os.path.join(REPO, rel)
    if not os.path.exists(path):
        return 10 ** 6
    con = sqlite3.connect(path)
    try:
        last = con.execute('SELECT MAX(date) FROM market').fetchone()[0]
    except sqlite3.Error:
        last = None
    finally:
        con.close()
    return (TODAY - dt.date.fromisoformat(last)).days if last else 10 ** 6


def update_korea(args):
    if not CARD.api_key():
        if os.environ.get('GITHUB_ACTIONS') == 'true':  # Secret 이 지워지거나 이름이 바뀌면 바로 알 수 있게 실패로 둔다
            raise RuntimeError('Secret ECOS_API_KEY 가 없습니다')
        log('[한국] ECOS_API_KEY 가 없어 건너뜀')
        return True
    if os.environ.get('GITHUB_ACTIONS') != 'true' and not args.no_push:
        rc, out = git('pull', '--rebase', '--autostash', 'origin', 'main')
        if rc != 0:
            git('rebase', '--abort')
            raise RuntimeError('git pull 실패: ' + out[:300])
    before = snapshot(KR_DBS)
    ok = True
    for name, mod, db in KR_STEPS:  # 한 곳이 막혀도 나머지는 반영한다
        try:
            log(f'[{name}] {mod.__name__} 시작')
            mod.main()
        except (Exception, SystemExit) as e:  # noqa: BLE001
            stale = days_old(db) > MAX_AGE[name]
            soft = isinstance(e, SystemExit) and '요청 실패' in str(e) and not stale
            log(f'[{name}] {"접속이 안 돼 다음 실행에 다시 시도" if soft else "실패"}: {type(e).__name__}: {e}')
            if os.environ.get('GITHUB_ACTIONS') == 'true':  # 실행 화면 맨 위에 이유가 바로 보이게
                why = str(e)[:200] if isinstance(e, (SystemExit, RuntimeError)) else ''
                print(f'::{"warning" if soft else "error"} title={name}::{type(e).__name__}: {why}', flush=True)
            if soft:
                continue
            ok = False
    publish(KR_DBS, before, f'한국 소비 데이터 업데이트 ({TODAY}, 자동)', args.no_push)
    return ok


# ---------- B. 인포맥스 엑셀 (ISM) ----------

def infomax_running():
    out = subprocess.run(['tasklist', '/FI', 'IMAGENAME eq infomaxmain.exe'], capture_output=True).stdout
    return b'infomaxmain.exe' in out.lower()


def other_routine_running():
    """TradingCheckboard daily_update.py 가 돌고 있는지 (명령줄로 확인)."""
    ps = ("Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | "
          "Where-Object { $_.CommandLine -like '*TradingCheckboard*daily_update.py*' } | Measure-Object | % Count")
    out = subprocess.run([POWERSHELL, '-NoProfile', '-Command', ps], capture_output=True).stdout
    return out.strip() not in (b'', b'0')


def summary(path):
    """(제조업 PMI 최신 월, 값 개수)"""
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    months = [r[0] for r in wb['ISM'].iter_rows(min_row=4, values_only=True)
              if isinstance(r[0], dt.datetime) and isinstance(r[2], (int, float))]
    wb.close()
    return (max(months).strftime('%Y-%m') if months else None, len(months))


def run_refresh(out_path):
    cmd = [POWERSHELL, '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', REFRESH_PS1, '-Master', ISM.XLSX, '-Out', out_path]
    for turn in (1, 2):
        p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        for raw in p.stdout:
            line = raw.decode('cp949', errors='replace').rstrip()
            if line:
                log('  ' + line)
        rc = p.wait()
        if rc != 2 or turn == 2:   # 2 = Excel 이 중간에 죽음
            return rc
        log('  Excel 이 중간에 사라져 바로 한 번 더 시도')


def swap_in(src, dst, backup):
    shutil.copyfile(dst, backup)
    for _ in range(5):
        try:
            os.replace(src, dst)
            return True
        except PermissionError:
            time.sleep(3)
    return False


def update_ism(args):
    work = os.path.join(os.environ.get('TEMP', os.path.dirname(ISM.XLSX)), 'Infomax_data_daily.xlsx')
    before = summary(ISM.XLSX)
    log(f'[ISM] 기존 엑셀: 제조업 PMI 최신 {before[0]}, {before[1]}개월')
    if args.skip_excel:
        log('[ISM] 엑셀 재조회 생략(--skip-excel): 현재 엑셀로 DB만 갱신')
    else:
        if not infomax_running():
            log('[ISM] 인포맥스(infomaxmain)가 실행 중이 아님 - 로그인 필요')
            return False
        rc = run_refresh(work)
        if rc != 0:
            log(f'[ISM] 엑셀 재조회 실패 (exit {rc})')
            return False
        after = summary(work)
        log(f'[ISM] 재조회 결과: 제조업 PMI 최신 {after[0]}, {after[1]}개월')
        if not after[0] or after[0] < before[0] or after[1] < before[1]:
            log('[ISM] 재조회 결과가 기존보다 적음 (조회 미완료로 보임) - 엑셀 교체 안 함')
            return False
        if not swap_in(work, ISM.XLSX, ISM.XLSX.replace('.xlsx', '.prev.xlsx')):
            log('[ISM] Infomax_data.xlsx 가 다른 프로그램(Excel)에서 열려 있어 교체 못함')
            return False
        log('[ISM] Infomax_data.xlsx 교체 완료')
    if not args.no_push:  # Actions 가 올린 최신 fred_monthly.db 위에 합치도록 먼저 받아 온다
        rc, out = git('pull', '--rebase', '--autostash', 'origin', 'main')
        if rc != 0:
            git('rebase', '--abort')
            raise RuntimeError('git pull 실패: ' + out[:300])
    snap = snapshot(ISM_DBS)
    ISM.main()
    publish(ISM_DBS, snap, f'ISM 데이터 업데이트 ({TODAY}, 인포맥스 자동)', args.no_push)
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--skip-web', action='store_true')
    ap.add_argument('--skip-ism', action='store_true')
    ap.add_argument('--skip-korea', action='store_true')
    ap.add_argument('--skip-excel', action='store_true')
    ap.add_argument('--no-push', action='store_true')
    ap.add_argument('--max-attempts', type=int, default=12)
    ap.add_argument('--retry-minutes', type=int, default=10)
    args = ap.parse_args()

    if TODAY.weekday() >= 5 and not args.force:
        log('주말이라 건너뜁니다')
        return 0
    log(f'=== MacroDashboard 일일 업데이트 시작 ({TODAY}) ===')
    web_ok = True
    if args.skip_web:
        pass
    elif os.path.exists(DONE_WEB) and not args.force:
        log('[웹] 오늘은 이미 완료 - 건너뜁니다')
    else:
        try:
            web_ok = update_web(args)
            if web_ok:
                mark(DONE_WEB)
        except Exception as e:  # noqa: BLE001
            log(f'[웹] ERROR: {type(e).__name__}: {e}')
            web_ok = False

    try:
        if not args.skip_korea:
            web_ok = update_korea(args) and web_ok
    except (Exception, SystemExit) as e:  # noqa: BLE001 - 한국 자료 실패로 ISM 을 막지 않는다
        log(f'[한국] 실패: {type(e).__name__}: {e}')
        web_ok = False

    if args.skip_ism:
        log('=== 완료 ===' if web_ok else '=== 웹·한국 단계 실패 ===')
        return 0 if web_ok else 1  # Actions 에서 실패로 보이게
    if os.path.exists(DONE_ISM) and not args.force:
        log('[ISM] 오늘은 이미 완료 - 건너뜁니다')
        return 0
    for _ in range(120):  # 최대 2시간
        if not other_routine_running():
            break
        log('TradingCheckboard 업데이트가 돌고 있어 1분 대기')
        time.sleep(60)
    for n in range(1, args.max_attempts + 1):
        log(f'--- ISM 시도 {n}/{args.max_attempts} ---')
        try:
            if update_ism(args):
                mark(DONE_ISM)
                log('=== 완료 ===')
                return 0
        except Exception as e:  # noqa: BLE001
            log(f'[ISM] ERROR: {type(e).__name__}: {e}')
        if n < args.max_attempts:
            log(f'{args.retry_minutes}분 후 재시도')
            time.sleep(args.retry_minutes * 60)
    log('=== ISM 실패: 엑셀/DB 미변경 ===')
    return 1


if __name__ == '__main__':
    sys.exit(main())
