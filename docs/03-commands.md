# 可使用指令

直接用中文說，Claude 會自動呼叫對應工具。

---

## 日常 QA

直接丟問題，Claude 自動判斷輸出類型。

```
某商品在小時達無法下單
訂單 77CCC 的揀貨狀態
PDA 庫存與店內庫存不符的原因
```

---

## 查詢工具

### 測試連線

```
測試連線
連線正常嗎？
```

---

### 查看資料庫清單

```
有哪些資料庫？
列出所有 DB
```

---

### 搜尋資料表

```
找包含 order 的資料表
deliverbill 相關的表有哪些？
```

---

### 查資料表欄位

```
t_ordh 有哪些欄位？
查一下 deliverbill_data 的結構
```

---

### 搜尋 Stored Procedure

```
找跟出貨有關的 SP
搜尋 SP_WMS_GET 開頭的程序
```

---

### 執行 SQL 查詢

```
幫我查今天的出貨單數
SELECT TOP 10 * FROM t_ordh WHERE D_date = CAST(GETDATE() AS DATE)
```

> ⚠️ **只允許 SELECT**，INSERT / UPDATE / DELETE / DROP / EXEC 一律拒絕。
> 結果自動加上 `TOP 500` 限制。

---

## 產出物

### 寫 SQL

```
幫我寫一個查今天出貨完成率的 SQL
統計本月各門市的揀貨量
```

### 寫 SP

```
幫我寫一個新增揀貨單的 SP
依照規範建立 SP_WMS_CHK_STOCK
```

### 寫 View / Function / Trigger

```
建立一個彙總出貨狀態的 View
寫一個計算商品庫存天數的 Function
建立庫存異動的 Trigger
```

### 產報表說明（給非技術人員）

```
把這個查詢結果整理成給主管看的報表
用非技術語言說明這個流程
```

---

## 分析 SP（選用）

```
分析 SP_WMS_CFM_SHIPOUT
這個 SP 做什麼？
分析模組
```

---

## 功能選單

```
功能
```

顯示所有可用功能與 DB 清單，直接選擇操作項目。
