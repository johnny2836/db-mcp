# 環境安裝指南

> 第一次使用才需要，之後不用重做。

---

## 步驟 1 — 安裝 Node.js

前往 https://nodejs.org 下載 **LTS 版本**（建議 v20 以上）。

安裝完後開 PowerShell 確認：

```powershell
node -v   # 應顯示 v20.x.x 以上
npm -v
```

---

## 步驟 2 — 安裝 Git

前往 https://git-scm.com/download/win 下載安裝。

安裝完後確認：

```powershell
git --version
```

---

## 步驟 3 — 安裝 Claude Code

```powershell
npm install -g @anthropic-ai/claude-code
```

安裝完後登入：

```powershell
claude
```

依畫面提示完成 Anthropic 帳號登入。

---

## 步驟 4 — Clone 專案並執行安裝程式

```powershell
git clone https://github.com/johnny2836/wms-db-mcp.git
cd wms-db-mcp
```

**直接雙擊 `setup.bat`**，安裝程式會自動完成：

1. 安裝相依套件（`npm install`）
2. 建立 `.env` 並開啟記事本讓你填入帳號密碼
3. 將 `wms-db` 加入 Claude Code 全域工具
4. 寫入全域 `CLAUDE.md`，讓 Claude 知道工具對應與使用方式

> **不需要手動執行 `npm run build`**，編譯後的檔案已包含在專案內。

---

## 步驟 5 — 設定 DB 連線帳號（`.env`）

`.env` 放在 `db-mcp/` 根目錄（`setup.bat` 執行時會自動開啟記事本）：

```env
SITE1_LABEL=站點名稱
SITE1_SERVER=your.sql.server.ip:1433
SITE1_KEY_PREFIX=業務線/站點名稱
SITE1_ACCOUNTS=帳號1:密碼1,帳號2:密碼2

# SITE2_LABEL=站點名稱2
# SITE2_SERVER=your.sql.server2.ip:1433
# SITE2_KEY_PREFIX=業務線/站點名稱2
# SITE2_ACCOUNTS=帳號1:密碼1
```

> `KEY_PREFIX` 決定本地文件的存放路徑，建議格式為 `業務線/站點`。  
> `ACCOUNTS` 多組帳號用逗號分隔，每組帳號只看得到它有權限的 DB，MCP 會自動合併。  
> 要新增更多站點就往下加 `SITE3_*`、`SITE4_*`⋯

---

## 步驟 6 — 確認 MCP 已連線

**關掉 Claude Code 後重新開啟**，在對話框輸入：

```
/mcp
```

確認 `wms-db` 出現在清單中，且狀態為 **connected**：

```
● wms-db (connected)
  Tools: test_connection, list_databases, search_table, search_sp,
         get_table_columns, query_db, list_modules, get_module_data
```

> 如果顯示 `failed` 或不在清單裡，確認 `setup.bat` 的步驟 3 有成功，再重新開啟 Claude Code。

---

## 步驟 7 — 標準使用流程

確認 `/mcp` 顯示 connected 之後，依序說：

```
測試連線
```

確認連線正常後，直接開始分析：

```
分析模組
```

Claude 會自動：列出所有業務模組 → 逐一取得 SP + 資料表定義 → 分析 → 寫入 `01_流程文件/`。

之後就可以直接 QA：

```
t_ordh 有哪些欄位？
找跟出貨有關的 SP
幫我寫一個查今天出貨完成率的 SQL
```

> **再說「分析模組」** 只會補產生尚未建立的流程文件，已存在的會跳過。
