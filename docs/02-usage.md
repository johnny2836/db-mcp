# 操作流程

---

## 第一次使用（兩步驟）

### 步驟 1：設定 .env

複製 `.env.example` 為 `.env`，填入站點資訊：

```env
SITE1_LABEL=站點名稱
SITE1_SERVER=your.sql.server.ip:1433
SITE1_KEY_PREFIX=業務線/站點名稱
SITE1_ACCOUNTS=帳號1:密碼1,帳號2:密碼2
```

多個帳號用逗號分隔——MCP 會用每組帳號各自連線，找出它看得到的 DB。

---

### 步驟 2：測試連線

```
測試連線
```

確認回傳連線成功後，**直接開始問問題**，不需要任何初始化步驟。

---

## QA 流程

Claude 收到問題後自動判斷輸出類型，並在回答第一行標示：

| 模式 | 觸發情境 |
|------|---------|
| 🔍 QA 回答 | 業務問題、確認原因、為什麼 |
| 📊 SQL | 「幫我查」「統計」「列出所有」 |
| 🔧 SP | 「幫我寫 SP」「建立程序」 |
| 👁️ View | 「建立 View」「幫我寫 View」 |
| ⚙️ Function | 「寫 Function」「建立 UDF」 |
| ⚡ Trigger | 「建立 Trigger」「寫觸發器」 |
| 📄 報表說明 | 「產報表」「給主管看」 |
| 📋 分析 SP | 「分析 SP_XXX」「這個 SP 做什麼」 |

判斷不確定時 Claude 才會問一次，使用者隨時可說「改成 SQL」切換模式。

每題結束後固定顯示：
```
✅ 本題結束｜有新問題請繼續說，或說「功能」查看所有選項
```

---

## 問你答

複雜的 QA，Claude 會先問幾個問題釐清情境，再給結論。

```
使用者：某商品在小時達無法下單
Claude：請問商品目前在提品系統的狀態是？
使用者：已上架
Claude：上架設定的通路是全通路還是有指定小時達？
...（幾個問題後）→ 根因 + 處理建議
```

這樣比直接掃 DB 更快、更省 token。

---

## 跨 DB 查詢

需要跨多個 DB JOIN 時，Claude 會產出完整 SQL 請使用者到 SSMS 執行：

```
需要跨 DB 確認資料，請在 SSMS 執行以下 SQL 並將結果貼回來：

SELECT o.S_ord_no, c.S_car_no
FROM DB1.dbo.your_table o
LEFT JOIN DB2.dbo.your_table2 c ON o.S_key = c.S_key
WHERE o.S_ord_no = 'XXXX'
```

使用者貼回結果後，Claude 接著分析。

> `query_db` 工具**只允許 SELECT**，INSERT / UPDATE / DELETE / DROP / EXEC 等操作一律拒絕。
> 查詢結果自動加上 `TOP 500` 限制。

---

## 說「功能」查看所有選項

```
功能
```

Claude 自動查詢可用 DB 與模組，顯示完整選單供使用者選擇。
