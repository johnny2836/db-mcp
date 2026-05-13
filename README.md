# wms-db-mcp

WMS / TMS 資料庫 AI 助手 — 讓 Claude Code 直接連上你的 MSSQL，用自然語言 QA、查資料、寫 SQL / SP / View / Function / Trigger。

---

## 使用流程

```
第一次                      日常
──────────────────────      ──────────────────────────────
1. 設定 .env               直接丟問題給 Claude
2. setup.bat               Claude 自動判斷輸出類型：
3. 重開 Claude Code          🔍 QA 回答
4. /mcp 確認 connected       📊 SQL
5. 說「測試連線」             🔧 SP / 👁️ View / ⚙️ Function
6. 開始問問題               說「功能」查看所有選項
```

---

## 文件

| 文件 | 說明 |
|------|------|
| [環境安裝指南](docs/01-install.md) | 第一次安裝：Node.js、Git、Claude Code、clone、.env 設定 |
| [操作流程](docs/02-usage.md) | QA 流程、智慧模式、跨 DB 查詢說明 |
| [可使用指令](docs/03-commands.md) | 所有可用的中文指令與工具對應 |

---

## 快速開始

1. 照 [環境安裝指南](docs/01-install.md) 完成安裝
2. 填好 `.env`（站點 IP + 帳號）
3. 重開 Claude Code，`/mcp` 確認 connected
4. 說：`測試連線`
5. 直接丟問題開始 QA

---

## .env 格式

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

多個帳號用逗號分隔，MCP 對每組帳號各自查 `sys.databases`，自動配對。

---

## 目錄結構

```
wms-db-mcp/
├── rules/                  # Claude 行為規則
│   ├── claude-assistant.md
│   ├── sp-spec.md
│   ├── table-spec.md
│   └── project-map.md
├── docs/
│   ├── 01-install.md
│   ├── 02-usage.md
│   └── 03-commands.md
├── src/index.ts
├── dist/index.js
├── .env                    # 連線設定（不 commit）
├── .env.example
└── package.json
```

> `.site_cache.json` 首次連線後自動產生於專案根目錄（gitignore）。
