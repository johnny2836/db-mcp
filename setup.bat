@echo off
chcp 65001 > nul
title db-mcp 安裝程式
cd /d "%~dp0"

echo.
echo  ============================================
echo     db-mcp  MCP Server 安裝程式
echo  ============================================
echo.

:: ── 1. 確認 Node.js ──────────────────────────────────────────────────────
node -v > nul 2>&1
if %errorlevel% neq 0 (
    echo  [錯誤] 找不到 Node.js，請先安裝 Node.js LTS 版本
    echo.
    echo    下載網址：https://nodejs.org
    echo.
    start https://nodejs.org
    pause
    exit /b 1
)
for /f "tokens=*" %%i in ('node -v') do set NODE_VER=%%i
echo  [OK] Node.js %NODE_VER%
echo.

:: ── 2. npm install ───────────────────────────────────────────────────────
echo  [1/4] 安裝相依套件（npm install）...
echo.
call npm install
if %errorlevel% neq 0 (
    echo.
    echo  [錯誤] npm install 失敗，請確認網路連線後重試
    pause
    exit /b 1
)
echo.
echo  [OK] 套件安裝完成
echo.

:: ── 3. 建立 .env ─────────────────────────────────────────────────────────
if not exist .env (
    echo  [2/4] 建立 .env 設定檔...
    copy .env.example .env > nul
    echo  [OK] 已從 .env.example 建立 .env
    echo.
    echo  ── 請在下一步開啟的記事本中填入各站點帳號密碼，存檔後關閉 ──
    echo.
    pause
    notepad .env
    echo.
    echo  [OK] .env 設定完成
) else (
    echo  [2/4] .env 已存在，跳過（如需重設請刪除 .env 後重新執行）
)
echo.

:: ── 4. 加入 Claude Code ──────────────────────────────────────────────────
echo  [3/4] 將 db-mcp 加入 Claude Code（全域）...
echo.
claude mcp add -s user db-mcp -- node "%~dp0dist\index.js"
if %errorlevel% neq 0 (
    echo.
    echo  [提示] 自動加入失敗（可能 Claude Code 尚未安裝，或已存在同名設定）
    echo  請手動在終端機執行以下指令：
    echo.
    echo    claude mcp add -s user db-mcp -- node "%~dp0dist\index.js"
    echo.
) else (
    echo.
    echo  [OK] db-mcp 已加入 Claude Code
)
echo.

:: ── 5. 寫入全域 CLAUDE.md ────────────────────────────────────────────────
echo  [4/4] 設定 Claude 助手指令（%USERPROFILE%\.claude\CLAUDE.md）...
echo.

if not exist "%USERPROFILE%\.claude" mkdir "%USERPROFILE%\.claude"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$f = '%USERPROFILE%\.claude\CLAUDE.md';" ^
  "$snippet = '%~dp0rules\claude-assistant.md';" ^
  "$existing = if (Test-Path $f) { Get-Content $f -Raw -Encoding UTF8 } else { '' };" ^
  "if ($existing -notmatch 'db-mcp') {" ^
  "  $add = Get-Content $snippet -Raw -Encoding UTF8;" ^
  "  Add-Content -Path $f -Value $add -Encoding UTF8;" ^
  "  Write-Host '  [OK] CLAUDE.md 已更新';" ^
  "} else {" ^
  "  Write-Host '  [OK] CLAUDE.md 已包含 db-mcp 設定，跳過';" ^
  "}"

echo.

:: ── 完成 ─────────────────────────────────────────────────────────────────
echo  ============================================
echo   安裝完成！標準使用流程：
echo.
echo   1. 重新開啟 Claude Code
echo   2. 輸入 /mcp 確認 db-mcp 顯示 connected
echo   3. 說「測試連線」確認帳號正確
echo   4. 直接丟問題開始 QA
echo  ============================================
echo.
pause
