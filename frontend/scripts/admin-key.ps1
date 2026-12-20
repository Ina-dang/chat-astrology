# Retrieve only on the Windows account that enrolled the key.
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'Windows and PowerShell 7 are required.' }
$path = Join-Path $env:LOCALAPPDATA 'Nadapseo\feedback-admin.dpapi'
$secret = Get-Content -LiteralPath $path -Raw | ConvertTo-SecureString
$key = ConvertFrom-SecureString -SecureString $secret -AsPlainText
if ($key -cnotmatch '^[a-f0-9]{64}$') { throw 'Invalid local admin key.' }
Set-Clipboard -Value $key
Write-Host '관리자 키를 복사했습니다. 나답서 관리자 로그인 화면에 붙여넣고, 사용 후 클립보드 기록을 지워 주세요.'
