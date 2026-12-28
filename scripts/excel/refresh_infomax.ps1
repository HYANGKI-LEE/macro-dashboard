<#
Infomax_data.xlsx 를 인포맥스 IMDH 로 재조회해서 저장한다 (daily_update.py 가 호출).
TradingCheckboard 의 refresh_master.ps1 과 같은 방식.

원본은 건드리지 않는다: -Master 를 -Out(임시 복사본)으로 복사해서 거기서만 작업.
  1. 복사본을 Excel(COM, 숨김)로 열고 인포맥스 XLL 등록 + IMxl_OnRefreshData(재조회) 실행
  2. 모든 시트의 "마지막 3행 값" 서명이 -StableSec 동안 변하지 않을 때까지 대기 (최대 -MaxWaitSec)
  3. 저장하고 Excel 종료.  성공 0 / 실패 1
#>
param(
    [Parameter(Mandatory = $true)][string]$Master,
    [Parameter(Mandatory = $true)][string]$Out,
    [int]$MinWaitSec = 60,
    [int]$StableSec = 60,
    [int]$MaxWaitSec = 900
)

$ErrorActionPreference = "Stop"
$XllPath = "C:\Infomax\bin\excel64\imxlexcelai64.xll"

function Log($m) { Write-Output "$(Get-Date -Format 'HH:mm:ss') [excel] $m" }

# 우리가 띄운 Excel 의 PID 만 기억했다가 그것만 종료한다 (다른 업데이트나 사용자의 Excel 은 건드리지 않음)
Add-Type -Namespace Native -Name User32 -MemberDefinition '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr hWnd, out uint processId);'
function Get-ExcelPid($app) {
    $id = [uint32]0
    [void][Native.User32]::GetWindowThreadProcessId([IntPtr]$app.Hwnd, [ref]$id)
    return [int]$id
}
function Test-ExcelAlive { return [bool](Get-Process -Id $ownPid -ErrorAction SilentlyContinue) }
function Assert-ExcelAlive { if ($ownPid -gt 0 -and -not (Test-ExcelAlive)) { throw "Excel 프로세스가 사라짐 - 이번 시도 중단" } }

function Get-Signature($wb) {
    $parts = @()
    foreach ($ws in $wb.Sheets) {
        $lastRow = $ws.Cells(1, 1).End(4).Row
        $cols = $ws.UsedRange.Columns.Count
        $vals = @()
        foreach ($r in [math]::Max(1, $lastRow - 2)..$lastRow) {
            foreach ($c in 1..$cols) { $vals += "$($ws.Cells($r, $c).Value2)" }
        }
        $parts += "$($ws.Name)=$lastRow/" + ($vals -join ",")
    }
    return ($parts -join "|")
}

Copy-Item -Path $Master -Destination $Out -Force
$ownPid = 0
$died = $false
$excel = $null
$wb = $null
$ok = $false
try {
    $excel = New-Object -ComObject Excel.Application
    try { $ownPid = Get-ExcelPid $excel; Log "Excel PID $ownPid" } catch { Log "Excel PID 확인 실패: $($_.Exception.Message)" }
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $wb = $excel.Workbooks.Open($Out)
    Start-Sleep -Seconds 5
    if ($wb.ReadOnly) { throw "읽기 전용으로 열림" }
    $reg = $excel.RegisterXLL($XllPath)
    Log "RegisterXLL => $reg"

    $excel.Run("IMxl_OnRefreshData")
    Log "재조회 매크로 실행, 완료 대기"
    $start = Get-Date
    $lastSig = ""
    $lastChange = Get-Date
    while ($true) {
        Start-Sleep -Seconds 15
        Assert-ExcelAlive
        $elapsed = ((Get-Date) - $start).TotalSeconds
        $sig = $null
        try { $sig = Get-Signature $wb } catch { }
        if ($null -eq $sig) {
            $lastChange = Get-Date     # Excel 이 처리 중이라 호출 거부 - 아직 진행 중으로 본다
        } elseif ($sig -ne $lastSig) {
            $lastSig = $sig
            $lastChange = Get-Date
        }
        $stable = ((Get-Date) - $lastChange).TotalSeconds
        if ($elapsed -ge $MinWaitSec -and $stable -ge $StableSec -and $null -ne $sig) { Log "변화 없음 ${StableSec}초 - 완료 (경과 $([int]$elapsed)초)"; break }
        if ($elapsed -ge $MaxWaitSec) { Log "최대 대기시간 초과 (${MaxWaitSec}초)"; break }
    }

    $saved = $false
    for ($t = 1; $t -le 20 -and -not $saved; $t++) {
        Assert-ExcelAlive
        try { $wb.Save(); $saved = $true } catch {
            # 0x800706BA(RPC 서버 없음)·0x80010108(연결 끊김)은 Excel 이 죽은 것이라 재시도해도 소용없다
            if ($_.Exception.Message -match "0x800706BA|0x80010108") { throw }
            Log "저장 재시도 $t/20: $($_.Exception.Message)"; Start-Sleep -Seconds 15
        }
    }
    if (-not $saved) { throw "저장 실패" }
    Log "저장 완료"
    $ok = $true
} catch {
    Log "ERROR: $($_.Exception.Message)"
    $died = ($ownPid -gt 0 -and -not (Test-ExcelAlive)) -or ($_.Exception.Message -match "0x800706BA|0x80010108")
} finally {
    try { if ($wb) { $wb.Close($false) } } catch { }
    try { if ($excel) { $excel.Quit() } } catch { }
    Start-Sleep -Seconds 2
    # 우리가 띄운 Excel 만 정리 (PID 로 지정)
    if ($ownPid -gt 0) {
        Get-Process -Id $ownPid -ErrorAction SilentlyContinue | Where-Object { $_.ProcessName -eq "EXCEL" } |
            Stop-Process -Force -ErrorAction SilentlyContinue
    }
}
# 종료 코드: 0 성공 / 2 Excel 이 중간에 죽음(호출한 쪽이 바로 한 번 더 시도) / 1 그 밖의 실패
if ($ok) { exit 0 } elseif ($died) { exit 2 } else { exit 1 }
