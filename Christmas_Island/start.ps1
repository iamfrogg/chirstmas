$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'Cần Node.js 22.13 trở lên để chạy web. Cài từ https://nodejs.org rồi mở lại.'
    exit 1
}
Write-Host 'Mở http://127.0.0.1:4173 trong trình duyệt. Nhấn Ctrl+C để dừng.'
node server.mjs
