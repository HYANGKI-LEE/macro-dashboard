"""인포맥스 엑셀(ISM) 매일 업데이트 루틴 (Windows 작업 스케줄러 MacroDashboard_InfomaxUpdate 가 평일 08:00 + 윈도우 로그온 때 실행).
TradingCheckboard 의 daily_update.py 와 같은 방식.

  1. data/Infomax_data.xlsx 를 임시 복사본에서 인포맥스로 재조회(refresh_infomax.ps1)
  2. 확인: ISM 시트를 읽을 수 있고, 제조업 PMI 최신 월·개수가 기존보다 줄지 않았는지 -> 통과해야 엑셀 교체
  3. 값이 바뀐 날만 build_ism_db.py 로 data/ism.db + data/fred_monthly.db(ISM_* 칼럼) 갱신
  4. 바뀐 DB 두 개만 커밋해서 GitHub 에 push (변경 없으면 생략)

- 같은 날 두 번 돌지 않도록 성공하면 scripts/logs/done_YYYYMMDD 표식을 남긴다 (--force 면 무시).
- TradingCheckboard 루틴이 돌고 있으면 끝날 때까지 기다린다. 두 스크립트 모두 끝날 때 "자기가 시작한 뒤 뜬 Excel"을
  강제 종료하므로, 겹치면 서로의 Excel 을 끌 수 있다.
- 조건: PC 켜짐(절전 가능), 윈도우·인포맥스 로그인. 실패하면 엑셀·DB 는 그대로.
- 의존성(openpyxl)은 scripts/vendor (pip install --target, 깃 미추적). 작업 스케줄러는 Claude 앱 안에서 --user 로 설치한
  패키지를 못 보기 때문 (TradingCheckboard 와 같은 함정).

사용: python -X utf8 scripts/excel/daily_update.py [--force] [--skip-excel] [--no-push] [--max-attempts 12] [--retry-minutes 10]
"""
import argparse
import datetime as dt
import os
import shutil
import sqlite3
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
VENDOR = os.path.join(REPO, 'scripts', 'vendor')
if os.path.isdir(VENDOR):
    sys.path.insert(0, VENDOR)
sys.path.insert(0, HERE)

import openpyxl  # noqa: E402

import build_ism_db as ISM  # noqa: E402

LOG_DIR = os.path.join(REPO, 'scripts', 'logs')
LOG_PATH = os.path.join(LOG_DIR, f'infomax_{dt.date.today():%Y%m%d}.log')
DONE_MARK = os.path.join(LOG_DIR, f'done_{dt.date.today():%Y%m%d}')
POWERSHELL = r'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe'
REFRESH_PS1 = os.path.join(HERE, 'refresh_infomax.ps1')
DB_FILES = ['data/ism.db', 'data/fred_monthly.db']


def log(msg):
    line = f'{dt.datetime.now():%Y-%m-%d %H:%M:%S} {msg}'
    print(line, flush=True)
    os.makedirs(LOG_DIR, exist_ok=True)
    with open(LOG_PATH, 'a', encoding='utf-8') as f:
        f.write(line + '\n')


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
    ws = openpyxl.load_workbook(path, data_only=True, read_only=True)['ISM']
    months = [r[0] for r in ws.iter_rows(min_row=4, values_only=True)
              if isinstance(r[0], dt.datetime) and isinstance(r[2], (int, float))]
    ws.parent.close()
    return (max(months).strftime('%Y-%m') if months else None, len(months))


def unchanged():
    """엑셀 값이 data/ism.db 와 같은지. 같으면 DB를 다시 만들지 않는다 (DB 파일은 빌드할 때마다 바이트가 바뀌어 매일 커밋이 생김)."""
    path = os.path.join(os.path.dirname(ISM.XLSX), 'ism.db')
    if not os.path.exists(path):
        return False
    new = ISM.read_excel()
    con = sqlite3.connect(path)
    try:
        cols = {r[1] for r in con.execute('PRAGMA table_info(market)')}
        if set(new) - cols:
            return False
        for name, values in new.items():
            old = dict(con.execute(f'SELECT date, "{name}" FROM market WHERE "{name}" IS NOT NULL'))
            if old != values:
                return False
    finally:
        con.close()
    return True


def run_refresh(out_path):
    cmd = [POWERSHELL, '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', REFRESH_PS1, '-Master', ISM.XLSX, '-Out', out_path]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    for raw in p.stdout:
        line = raw.decode('cp949', errors='replace').rstrip()
        if line:
            log('  ' + line)
    return p.wait()


def swap_in(src, dst, backup):
    shutil.copyfile(dst, backup)
    for _ in range(5):
        try:
            os.replace(src, dst)
            return True
        except PermissionError:
            time.sleep(3)
    return False


def git(*cmd):
    p = subprocess.run(['git', '-C', REPO, *cmd], capture_output=True)
    return p.returncode, (p.stdout + p.stderr).decode('utf-8', errors='replace').strip()


def publish(today):
    git('add', *DB_FILES)
    _, out = git('status', '--porcelain', '--', *DB_FILES)
    if not out.strip():
        log('  [git] 변경 없음 - 커밋/푸시 생략')
        return
    rc, out = git('commit', '-m', f'ISM 데이터 업데이트 ({today}, 인포맥스 자동)', '--', *DB_FILES)
    if rc != 0:
        raise RuntimeError('git commit 실패: ' + out[:200])
    rc, out = git('pull', '--rebase', '--autostash', 'origin', 'main')
    if rc != 0:
        git('rebase', '--abort')
        raise RuntimeError('git pull 실패 (로컬 커밋은 남아 있음): ' + out[:300])
    rc, out = git('push', 'origin', 'main')
    if rc != 0:
        raise RuntimeError('git push 실패 (로컬 커밋은 남아 있음): ' + out[:300])
    log('  [git] push 완료')


def attempt(args, today):
    work = os.path.join(os.environ.get('TEMP', os.path.dirname(ISM.XLSX)), 'Infomax_data_daily.xlsx')
    before = summary(ISM.XLSX)
    log(f'기존 엑셀: 제조업 PMI 최신 {before[0]}, {before[1]}개월')
    if args.skip_excel:
        log('엑셀 재조회 생략(--skip-excel): 현재 엑셀로 DB만 갱신')
    else:
        if not infomax_running():
            log('인포맥스(infomaxmain)가 실행 중이 아님 - 로그인 필요')
            return False
        rc = run_refresh(work)
        if rc != 0:
            log(f'엑셀 재조회 실패 (exit {rc})')
            return False
        after = summary(work)
        log(f'재조회 결과: 제조업 PMI 최신 {after[0]}, {after[1]}개월')
        if not after[0] or after[0] < before[0] or after[1] < before[1]:
            log('재조회 결과가 기존보다 적음 (조회 미완료로 보임) - 엑셀 교체 안 함')
            return False
        if not swap_in(work, ISM.XLSX, ISM.XLSX.replace('.xlsx', '.prev.xlsx')):
            log('Infomax_data.xlsx 가 다른 프로그램(Excel)에서 열려 있어 교체 못함')
            return False
        log('Infomax_data.xlsx 교체 완료')
    if unchanged():
        log('엑셀 값이 DB와 같음 (새 발표 없음) - DB 갱신·push 생략')
        return True
    ISM.main()
    if not args.no_push:
        publish(today)
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--skip-excel', action='store_true')
    ap.add_argument('--no-push', action='store_true')
    ap.add_argument('--max-attempts', type=int, default=12)
    ap.add_argument('--retry-minutes', type=int, default=10)
    args = ap.parse_args()

    today = dt.date.today()
    if today.weekday() >= 5 and not args.force:
        log('주말이라 건너뜁니다')
        return 0
    if os.path.exists(DONE_MARK) and not args.force:
        log('오늘은 이미 업데이트 완료 - 건너뜁니다')
        return 0
    log(f'=== 인포맥스(ISM) 업데이트 시작 ({today}) ===')
    for _ in range(120):  # 최대 2시간
        if not other_routine_running():
            break
        log('TradingCheckboard 업데이트가 돌고 있어 1분 대기')
        time.sleep(60)
    for n in range(1, args.max_attempts + 1):
        log(f'--- 시도 {n}/{args.max_attempts} ---')
        try:
            if attempt(args, today):
                with open(DONE_MARK, 'w', encoding='utf-8') as f:
                    f.write(f'{dt.datetime.now():%Y-%m-%d %H:%M:%S}')
                log('=== 완료 ===')
                return 0
        except Exception as e:  # noqa: BLE001
            log(f'ERROR: {type(e).__name__}: {e}')
        if n < args.max_attempts:
            log(f'{args.retry_minutes}분 후 재시도')
            time.sleep(args.retry_minutes * 60)
    log('=== 실패: 엑셀/DB 미변경 ===')
    return 1


if __name__ == '__main__':
    sys.exit(main())
