# MSSQL 資料表結構文檔 — 撰寫規範與模板

> **版本：** Ver 1.00  
> **用途：** 統一所有專案的資料表結構文檔格式，確保命名、文件結構、代碼管理一致  
> **適用：** SQL Server 2019 / 2022  
> **使用方式：** 新專案建立時複製本模板，將 `[專案名稱]` 替換為實際名稱，依各章節指引填入內容

---

## 目錄

1. [文件版本控管](#一文件版本控管)
2. [命名規範](#二命名規範)
3. [資料表文件格式](#三資料表文件格式)
4. [代碼管理規範](#四代碼管理規範)
5. [流程狀態碼管理](#五流程狀態碼管理)
6. [索引與外來鍵文件格式](#六索引與外來鍵文件格式)
7. [異動記錄表規範](#七異動記錄表規範)
8. [建表 SQL 撰寫規範](#八建表-sql-撰寫規範)
9. [常用查詢 SQL 範例格式](#九常用查詢-sql-範例格式)
10. [附錄：空白模板](#十附錄空白模板)

---

## 一、文件版本控管

> 每份資料表結構文檔最上方必須包含文件層級的版本記錄。

### 1.1 文件封面格式

```
# [專案名稱] 資料表結構文檔

> 版本：Ver X.XX
> 公司：[公司名稱]
> 最後更新：YYYY/MM/DD
```

### 1.2 文件版本記錄格式

每次修訂須在文件最上方追加記錄，格式如下：

| 版本 | 修訂人 | 修訂日期 | 說明 |
|------|--------|----------|------|
| Ver 1.00 | 張三 | 2025/01/01 | 初版 |
| Ver 1.01 | 李四 | 2025/02/15 | 新增 order_head 欄位 I_ordh_type |
| Ver 1.02 | 王五 | 2025/03/10 | 調整 prod_data 外來鍵 |

**規則：**
- 小版號（1.01→1.02）：單一表格欄位新增/修改/刪除
- 大版號（1.00→2.00）：多模組結構性調整或重大異動

---

## 二、命名規範

### 2.1 欄位前綴命名規則

> 所有欄位名稱必須以型別前綴開頭，確保看到欄位名即可判斷資料型別。

| 前綴 | 資料型別 | 範例 | 使用說明 |
|------|----------|------|----------|
| `S_` | CHAR / VARCHAR | `S_prod_id` | 一般英數字串 |
| `N_` | NVARCHAR / NCHAR | `N_prod_name` | 含中文的字串（必須用 N 前綴） |
| `I_` | TINYINT / SMALLINT / INT | `I_prod_flag` | 整數、狀態碼、旗標 |
| `L_` | BIGINT | `L_prod_sysno` | 長整數、系統流水號、識別碼 |
| `F_` | NUMERIC / DECIMAL | `F_prod_weight` | 小數、金額、重量、體積 |
| `T_` | DATETIME | `T_prod_creatdate` | 日期 + 時間 |
| `D_` | DATE | `D_prod_date` | 僅日期（無時間） |
| `B_` | IMAGE / VARBINARY | `B_prod_photo` | 二進位、圖片、檔案 |

### 2.2 表名命名結構

> 表名由 `模組縮寫` + `資料性質` 組成，後綴表示表的用途。

| 後綴 | 說明 | 範例 |
|------|------|------|
| `_data` | 主檔 | `prod_data`（商品主檔）、`slot_data`（儲位主檔） |
| `_head` | 單據表頭 | `order_head`（訂單表頭） |
| `_item` | 單據明細 | `order_item`（訂單明細） |
| `_record` | 驗收/作業記錄 | `reci_record`（驗收記錄） |
| `_list` | 扣帳/清單 | `deliver_list`（扣帳明細） |
| `_log` | 系統異動記錄 | `order_head_log`（觸發器記錄） |
| `_alterlog` | 欄位修改歷史 | `proddata_alterlog`（商品修改歷史） |
| `_errlog` | 錯誤記錄 | `slotdata_errlog`（儲位匯入錯誤） |
| `_tmp` / `tmp_` | 暫存表 | `tmp_calc`（運算暫存） |

### 2.3 欄位命名結構

```
前綴_模組縮寫_欄位用途
```

| 範例 | 拆解 | 說明 |
|------|------|------|
| `L_prod_sysno` | L（BIGINT）+ prod（商品）+ sysno（系統碼） | 商品識別碼 |
| `S_ordh_erpid` | S（VARCHAR）+ ordh（訂單表頭）+ erpid（ERP 單號） | 訂單的 ERP 單號 |
| `I_rech_flag` | I（INT）+ rech（進貨表頭）+ flag（狀態） | 進貨單流程狀態 |
| `T_prod_creatdate` | T（DATETIME）+ prod（商品）+ creatdate（建立日期） | 建檔日期時間 |
| `N_prod_memo` | N（NVARCHAR）+ prod（商品）+ memo（備註） | 商品備註 |

### 2.4 PK / 標記欄說明

> 每張表的欄位清單中，需使用標記欄標示特殊屬性。

| 標記 | 說明 | 使用位置 |
|------|------|----------|
| PK = Y | 主鍵欄位 | 欄位清單第一欄 |
| 冷鏈 = V | 專案專用欄位（非通用欄位） | 欄位清單第二欄（選用） |
| FK | 外來鍵 | 備註欄標示 |
| IDX | 建議建索引 | 備註欄標示 |

### 2.5 共用型態對照表

> 專案中重複出現的欄位型態統一定義，確保所有表使用一致的型別與長度。

| 型態名稱 | 說明 | 資料型別 | 引用場景 |
|----------|------|----------|----------|
| owndid | 業主編號 | CHAR(10) | 所有與業主關聯的表 |
| cusdid | 客戶編號 | VARCHAR(20) | 客戶相關表 |
| supdid | 供應商編號 | VARCHAR(20) | 供應商相關表 |
| prodid | 商品編號 | VARCHAR(20) | 商品相關表 |
| categid | 類別編號 | CHAR(10) | 分類相關表 |
| slodid | 儲位編號 | VARCHAR(12) | 倉儲相關表 |
| unit | 單位 | CHAR(5) | 計量單位 |
| memo | 備註 | NVARCHAR(200) | 所有備註欄 |
| empdid | 員工編號 | CHAR(10) | 人員相關欄位 |
| bulk | 體積 | NUMERIC(15,2) | 體積欄位 |
| weight | 重量 | NUMERIC(10,2) | 重量欄位 |
| amount | 金額 | NUMERIC(18,2) | 金額欄位 |
| basdseq | 代碼值 | SMALLINT | 代碼表參照 |
| statusid | 商品狀態 | SMALLINT | 狀態欄位 |

**使用方式：** 在欄位清單的備註欄標註 `共用型態 xxxxx`，表示此欄位遵循共用定義。

---

## 三、資料表文件格式

> 每張資料表的文件必須包含以下區塊，依序撰寫。

### 3.1 完整格式範例

---

#### [編號]. [中文名稱] `[英文表名]`

| 版本 | 修訂人 | 修訂日期 | 說明 |
|------|--------|----------|------|
| Ver 1.00 | 張三 | 2025/01/01 | 初版 |
| Ver 1.01 | 李四 | 2025/03/15 | 新增 I_xxxx_flag 欄位 |

> ※ 功能描述或商業邏輯備註寫在這裡（選用）

| PK | 專案 | 欄位名稱 | 中文說明 | 資料型別 | 可空 | 預設值 | 備註 |
|----|------|----------|----------|----------|------|--------|------|
| Y | | L_xxxx_sysno | 識別碼 | BIGINT | | | IDENTITY(1,1) |
| | | S_xxxx_id | 編號 | VARCHAR(20) | | | 共用型態 prodid |
| | | N_xxxx_name | 名稱 | NVARCHAR(120) | Y | | |
| | | I_xxxx_flag | 流程狀態 | SMALLINT | | 1 | 見下方代碼表 |
| | | I_xxxx_type | 類別 | TINYINT | | 0 | sys_code.xxxx_type |
| | V | L_xxxx_special | 專案專用欄位 | INT | Y | 0 | 僅此專案使用 |
| | | T_xxxx_creatdate | 建立日期 | DATETIME | | getdate() | |
| | | S_xxxx_empdid | 建立人員 | CHAR(10) | Y | | |
| | | T_xxxx_update | 修改日期 | DATETIME | Y | | |
| | | S_xxxx_updempdid | 修改人員 | VARCHAR(10) | Y | | |

**欄位說明**（當代碼需要展開時使用）

| 代碼欄位 | 代碼值 | 名稱 | 備註 |
|----------|--------|------|------|
| I_xxxx_flag | 0 | 取消 | |
| I_xxxx_flag | 5 | 通知 | 初始狀態 |
| I_xxxx_flag | 10 | 處理中 | |
| I_xxxx_flag | 15 | 完成 | 終態 |

**外來鍵**

| 欄位 | 參考資料表 | 參考欄位 |
|------|-----------|----------|
| S_xxxx_owndid | owner_data | S_ownd_id |
| S_xxxx_categid | prod_categ | S_categ_id |

---

### 3.2 各區塊撰寫規則

| 區塊 | 是否必填 | 說明 |
|------|----------|------|
| 編號 + 中文名稱 + 英文表名 | ✅ 必填 | 編號按模組分段連續編號 |
| 表級版本記錄 | ✅ 必填 | 每次修改此表結構時追加一筆 |
| 功能描述 | ⬜ 選填 | 說明此表的產生時機、資料來源等 |
| 欄位清單 | ✅ 必填 | 完整列出所有欄位 |
| 欄位說明（代碼展開） | ⬜ 條件必填 | 當欄位有代碼值時必須展開 |
| 外來鍵 | ⬜ 條件必填 | 當表有 FK 時必須列出 |

### 3.3 模組分段編號規則

> 每個模組的資料表使用獨立的段落，表編號在段落內連續。

```
第一部分：[模組名稱A]
  1. 表A-1
  2. 表A-2
  3. 表A-3

第二部分：[模組名稱B]
  4. 表B-1
  5. 表B-2
```

**建議模組劃分：**

| 部分 | 模組名稱 | 涵蓋內容 |
|------|----------|----------|
| 第一部分 | 商品 | 商品主檔、類別、包裝、合約 |
| 第二部分 | 儲位 | 儲位、分區、碼頭、流道、區段 |
| 第三部分 | 進貨 | 進貨通知、驗收、上架、播種 |
| 第四部分 | 出貨 | 出貨通知、截單、揀貨、補貨、裝箱、配送 |
| 第五部分 | 退貨 | 退倉、退廠、調撥 |
| 第六部分 | 調整 | 儲位調整、屬性調整、錯帳調整 |
| 第七部分 | 盤點 | 盤點單、盤點人員指派、盤點結果 |
| 第八部分 | 庫存/帳務 | 商品儲位庫存、儲位異動、庫存日結 |
| 第九部分 | 資產 | 資產主檔、出入庫、調撥、盤點 |
| 第十部分 | 主檔 | 業主、客戶、供應商、員工、權限 |
| 第十一部分 | 車輛 | 車輛司機、進場管理 |
| 第十二部分 | 列印 | 報表定義、印表機設定 |
| 第十三部分 | 系統 | 基本參數、流程狀態、系統公告、版本控管 |
| 第十四部分 | 異動記錄 | 各主檔的 alterlog 表 |
| 第十五部分 | 暫存/其他 | tmp 表、匯入表、分析表 |

---

## 四、代碼管理規範

### 4.1 集中式代碼表 `sys_code`

> 所有狀態碼、類型碼統一存放在一張代碼表中，由 `S_sysc_column`（代碼群組）+ `I_sysc_seq`（代碼值）組成複合主鍵。

**建表 SQL：**

```sql
CREATE TABLE sys_code (
    I_sysc_sysno    SMALLINT       IDENTITY(1,1),
    S_sysc_column   VARCHAR(30)    NOT NULL,   -- 代碼群組（對應欄位名稱）
    I_sysc_seq      SMALLINT       NOT NULL,   -- 代碼值
    N_sysc_name     NVARCHAR(30)   NOT NULL,   -- 代碼中文名稱
    N_sysc_memo     NVARCHAR(100)  NULL  DEFAULT '',
    S_sysc_disable  CHAR(1)        NOT NULL DEFAULT 'N',  -- Y:隱藏 N:顯示
    CONSTRAINT PK_sys_code PRIMARY KEY (S_sysc_column, I_sysc_seq)
);
```

### 4.2 代碼表文件格式

> 在文件中，代碼內容以完整對照表方式列出。

| S_sysc_column | I_sysc_seq | N_sysc_name | S_sysc_disable | 備註 |
|---------------|------------|-------------|----------------|------|
| prod_flag | 1 | 正常 | N | 商品使用狀態 |
| prod_flag | 2 | 停用 | N | |
| prod_flag | 3 | 註銷 | N | |
| temperature | 1 | 常溫 | N | 溫層代碼 |
| temperature | 2 | 空調 | N | |
| ... | ... | ... | ... | ... |

### 4.3 代碼引用方式

在各資料表的欄位清單中，備註欄以 `sys_code.[代碼群組]` 格式引用：

```
| I_prod_flag | 使用狀態 | SMALLINT | | 1 | sys_code.prod_flag |
```

---

## 五、流程狀態碼管理

### 5.1 流程狀態表 `sys_option`

> 獨立於代碼表，專門管理各模組的流程狀態轉換。

**建表 SQL：**

```sql
CREATE TABLE sys_option (
    I_opto_sysno      SMALLINT      IDENTITY(1,1),
    I_opto_formname   SMALLINT      NOT NULL,   -- 模組代碼
    I_opto_flag       SMALLINT      NOT NULL,   -- 狀態碼
    S_opto_name       VARCHAR(20)   NOT NULL,   -- 狀態名稱
    S_opto_fieldname  VARCHAR(20)   NOT NULL,   -- 對應欄位名稱
    CONSTRAINT PK_sys_option PRIMARY KEY (I_opto_formname, I_opto_flag, S_opto_fieldname)
);
```

### 5.2 流程狀態文件格式

| 模組中文名 | I_opto_formname | I_opto_flag | S_opto_name | S_opto_fieldname |
|-----------|-----------------|-------------|-------------|------------------|
| 進貨 | 3 | 0 | 取消 | rech_flag |
| 進貨 | 3 | 5 | 通知 | rech_flag |
| 進貨 | 3 | 10 | 部分到貨 | rech_flag |
| 進貨 | 3 | 15 | 截止收貨 | rech_flag |
| 進貨 | 3 | 20 | 日結取消 | rech_flag |
| 進貨 | 3 | 25 | 完成 | rech_flag |
| 出貨 | 4 | 0 | 取消 | ordh_flag |
| 出貨 | 4 | 5 | 通知 | ordh_flag |
| ... | ... | ... | ... | ... |

### 5.3 狀態碼分段原則

> 不同模組的狀態碼使用不同數值區段，避免混淆。

| 模組 | 狀態碼區段 | 說明 |
|------|-----------|------|
| 進貨 | 0 ~ 60 | 進貨表頭/明細/驗收/上架 |
| 進貨-播種 | 100 ~ 190 | 預分表/播種表頭/播種明細 |
| 出貨 | 0 ~ 55（表頭）、60 ~ 105（明細） | 出貨通知/截單 |
| 出貨-揀貨 | 110 ~ 145 | 揀貨/補貨 |
| 出貨-彙總 | 149 ~ 162 | 彙總單 |
| 出貨-裝箱 | 165 ~ 195 | 裝箱/裝籠 |
| 出貨-交付 | 200 ~ 255 | 托運/配送/交付 |
| 退貨 | 0 ~ 60（退倉）、100 ~ 145（退廠） | 退倉/退廠 |
| 調整 | 0 ~ 30（儲調）、50 ~ 60（錯帳） | 調整作業 |
| 盤點 | 5 ~ 55（庫存盤）、0 ~ 20（退貨盤） | 盤點作業 |
| 資產 | 0 ~ 140 | 資產出入庫/調撥/盤點 |
| 車輛 | 5 ~ 25 | 車輛進出場 |

---

## 六、索引與外來鍵文件格式

### 6.1 外來鍵文件格式

> 每張表若有外來鍵，在欄位清單下方以獨立表格列出。

```markdown
**外來鍵**

| FK 名稱 | 本表欄位 | 參考資料表 | 參考欄位 | 刪除規則 |
|---------|---------|-----------|----------|---------|
| FK_prod_ownd | S_prod_owndid | owner_data | S_ownd_id | NO ACTION |
| FK_prod_categ | S_prod_categid | prod_categ | S_categ_id | NO ACTION |
```

### 6.2 索引文件格式

> 建議為查詢頻繁的欄位建立索引，在表文件中以獨立表格列出。

```markdown
**索引**

| 索引名稱 | 欄位 | 類型 | 說明 |
|----------|------|------|------|
| IDX_prod_owndid | S_prod_owndid | NONCLUSTERED | 依業主查商品 |
| IDX_prod_categid | S_prod_categid | NONCLUSTERED | 依類別查商品 |
| UQ_prod_id | S_prod_owndid, S_prod_id | UNIQUE | 業主+商品編號唯一 |
```

### 6.3 建立 SQL 範例

```sql
-- 外來鍵
ALTER TABLE prod_data
    ADD CONSTRAINT FK_prod_ownd
    FOREIGN KEY (S_prod_owndid)
    REFERENCES owner_data (S_ownd_id);

ALTER TABLE prod_data
    ADD CONSTRAINT FK_prod_categ
    FOREIGN KEY (S_prod_categid)
    REFERENCES prod_categ (S_categ_id);

-- 索引
CREATE NONCLUSTERED INDEX IDX_prod_owndid
    ON prod_data (S_prod_owndid);

CREATE UNIQUE INDEX UQ_prod_id
    ON prod_data (S_prod_owndid, S_prod_id);
```

---

## 七、異動記錄表規範

### 7.1 兩種異動記錄方式

| 方式 | 表名後綴 | 觸發機制 | 記錄內容 | 適用場景 |
|------|---------|---------|---------|---------|
| 欄位級記錄 | `_alterlog` | 程式寫入 | 每個被修改的欄位一筆 | 主檔修改歷史 |
| 整列級記錄 | `_log` | Trigger 寫入 | Insert/Delete 前後整列快照 | 單據狀態變化 |

### 7.2 欄位級異動記錄表 `_alterlog` 標準結構

```markdown
| PK | 欄位名稱 | 中文說明 | 資料型別 | 可空 | 預設值 | 備註 |
|----|----------|----------|----------|------|--------|------|
| Y | L_xxxa_sysno | 識別碼 | BIGINT | | | IDENTITY 流水號 |
| | S_xxxa_field | 欄位名稱 | VARCHAR(50) | | | 被修改的欄位英文名 |
| | N_xxxa_fieldDesc | 欄位說明 | NVARCHAR(50) | | | 被修改的欄位中文名 |
| | N_xxxa_beforeValue | 修改前數值 | NVARCHAR(50) | Y | | |
| | N_xxxa_afterValue | 修改後數值 | NVARCHAR(50) | Y | | |
| | T_xxxa_createdate | 異動日期 | DATETIME | | getdate() | |
| | S_xxxa_empdid | 異動人員 | CHAR(10) | | | |
| | S_xxxa_computer | 異動電腦 | VARCHAR(20) | | | |
| | [原表主鍵欄位] | 關聯主鍵 | [與原表一致] | | | 關聯回原表 |
```

### 7.3 整列級異動記錄表 `_log` 標準結構

> 欄位與原表完全相同，額外加上以下欄位：

```markdown
| 額外欄位 | 中文說明 | 資料型別 | 備註 |
|----------|----------|----------|------|
| L_xxxx_logsysno | Log 系統流水碼 | BIGINT | IDENTITY，作為 PK |
| S_xxxx_username | 異動電腦 | VARCHAR(50) | |
| D_xxxx_changetime | 異動時間 | DATETIME | getdate() |
| S_xxxx_changetype | 異動類型 | VARCHAR(10) | Inserted / Deleted |
```

---

## 八、建表 SQL 撰寫規範

### 8.1 標準建表格式

```sql
/*==============================================================
  表名：prod_data（商品主檔）
  模組：第一部分 商品
  版本：Ver 1.00
  說明：存放商品基礎資料
==============================================================*/
CREATE TABLE prod_data (
    -- === 主鍵 ===
    L_prod_sysno        BIGINT         IDENTITY(1,1)  NOT NULL,

    -- === 業務欄位 ===
    S_prod_owndid       CHAR(10)       NOT NULL,               -- 業主編號
    S_prod_id           VARCHAR(20)    NOT NULL,               -- 商品編號
    N_prod_name         NVARCHAR(120)  NULL,                   -- 商品名稱
    S_prod_categid      CHAR(10)       NOT NULL,               -- 類別編號
    I_prod_flag         SMALLINT       NOT NULL DEFAULT 1,     -- 使用狀態 (sys_code.prod_flag)
    I_prod_temperature  SMALLINT       NOT NULL DEFAULT 1,     -- 溫層 (sys_code.temperature)
    I_prod_safeqty      INT            NULL     DEFAULT 0,     -- 安全庫存量
    N_prod_memo         NVARCHAR(200)  NULL     DEFAULT '',    -- 備註

    -- === 系統欄位 ===
    S_prod_empdid       CHAR(10)       NULL,                   -- 建立人員
    T_prod_creatdate    DATETIME       NULL     DEFAULT GETDATE(),  -- 建檔日期
    S_prod_updempdid    VARCHAR(10)    NULL,                   -- 修改人員
    T_prod_update       DATETIME       NULL,                   -- 修改日期

    -- === 主鍵約束 ===
    CONSTRAINT PK_prod_data PRIMARY KEY (L_prod_sysno)
);
GO

-- === 外來鍵 ===
ALTER TABLE prod_data
    ADD CONSTRAINT FK_prod_ownd
    FOREIGN KEY (S_prod_owndid) REFERENCES owner_data (S_ownd_id);

ALTER TABLE prod_data
    ADD CONSTRAINT FK_prod_categ
    FOREIGN KEY (S_prod_categid) REFERENCES prod_categ (S_categ_id);
GO

-- === 索引 ===
CREATE NONCLUSTERED INDEX IDX_prod_owndid
    ON prod_data (S_prod_owndid);

CREATE UNIQUE NONCLUSTERED INDEX UQ_prod_ownd_id
    ON prod_data (S_prod_owndid, S_prod_id);
GO
```

### 8.2 撰寫規則

| 規則 | 說明 |
|------|------|
| 欄位順序 | 主鍵 → 業務欄位 → 系統欄位（建立/修改人員日期） |
| 註解 | 每個欄位右側加 `--` 簡短中文說明 |
| 分區註解 | 用 `-- === 區塊名 ===` 分隔不同性質的欄位 |
| 表頭註解 | 用 `/* */` 區塊寫入表名、模組、版本、說明 |
| IDENTITY | 系統流水號一律使用 `IDENTITY(1,1)` |
| DEFAULT | `DATETIME` 預設 `GETDATE()`、狀態碼預設初始值、備註預設 `''` |
| NOT NULL | 主鍵和業務必要欄位設 `NOT NULL`，可選欄位設 `NULL` |
| FK / INDEX | 建表後獨立以 `ALTER TABLE` / `CREATE INDEX` 語句建立 |

---

## 九、常用查詢 SQL 範例格式

> 在文件中為每張核心表提供 2~3 個常用查詢範例，方便開發人員參考。

### 9.1 範例文件格式

---

**查詢一：依條件查詢商品主檔**

```sql
-- 查詢特定業主的有效商品（含類別名稱）
SELECT
    p.S_prod_id           AS 商品編號,
    p.N_prod_name         AS 商品名稱,
    c.N_categ_name        AS 類別名稱,
    p.I_prod_flag         AS 使用狀態,
    sc.N_sysc_name        AS 狀態名稱,
    p.I_prod_temperature  AS 溫層代碼,
    p.T_prod_creatdate    AS 建檔日期
FROM prod_data p
    LEFT JOIN prod_categ c    ON p.S_prod_categid = c.S_categ_id
    LEFT JOIN sys_code sc     ON sc.S_sysc_column = 'prod_flag'
                              AND sc.I_sysc_seq = p.I_prod_flag
WHERE p.S_prod_owndid = @owndid
  AND p.I_prod_flag = 1       -- 正常
ORDER BY p.S_prod_id;
```

**查詢二：查詢特定商品的庫存分布**

```sql
-- 查詢指定商品在各儲位的庫存量
SELECT
    sm.S_slom_slodid    AS 儲位編號,
    sm.L_slom_1qty      AS 庫存量,
    sm.L_slom_reserqty  AS 已分配量,
    sm.L_slom_replqty   AS 在途量,
    (sm.L_slom_1qty - sm.L_slom_reserqty) AS 可用量,
    sm.T_slom_recidate  AS 最後進貨日
FROM slot_mer sm
WHERE sm.L_slom_merdsysno = @merdsysno
  AND sm.L_slom_1qty > 0
ORDER BY sm.T_slom_recidate;
```

**查詢三：統計今日進貨狀態**

```sql
-- 統計今日各狀態的進貨單數量
SELECT
    so.S_opto_name       AS 狀態名稱,
    COUNT(*)             AS 單據數量
FROM reci_head rh
    JOIN sys_option so   ON so.S_opto_fieldname = 'rech_flag'
                         AND so.I_opto_flag = rh.I_rech_flag
WHERE CAST(rh.T_rech_creatdate AS DATE) = CAST(GETDATE() AS DATE)
GROUP BY so.S_opto_name, rh.I_rech_flag
ORDER BY rh.I_rech_flag;
```

---

### 9.2 範例撰寫規則

| 規則 | 說明 |
|------|------|
| 每張核心表 2~3 個範例 | 涵蓋單表查詢、JOIN 查詢、統計查詢 |
| 使用中文別名 | `SELECT ... AS 商品編號` 方便閱讀 |
| 參數化 | 使用 `@參數名` 表示輸入條件 |
| 加註解 | 每個查詢上方加 `--` 說明用途 |
| 關聯代碼表 | 範例中展示如何 JOIN `sys_code` / `sys_option` 取得代碼名稱 |

---

## 十、附錄：空白模板

> 以下為可直接複製使用的空白模板。

### 10.1 資料表空白模板

```markdown
### [編號]. [中文表名] `[英文表名]`

| 版本 | 修訂人 | 修訂日期 | 說明 |
|------|--------|----------|------|
| Ver 1.00 | ______ | ____/____/____ | 初版 |

> ※ [功能描述]

| PK | 欄位名稱 | 中文說明 | 資料型別 | 可空 | 預設值 | 備註 |
|----|----------|----------|----------|------|--------|------|
| Y | L_xxxx_sysno | 識別碼 | BIGINT | | | IDENTITY(1,1) |
| | | | | | | |
| | | | | | | |
| | T_xxxx_creatdate | 建立日期 | DATETIME | | getdate() | |
| | S_xxxx_empdid | 建立人員 | CHAR(10) | Y | | |
| | T_xxxx_update | 修改日期 | DATETIME | Y | | |
| | S_xxxx_updempdid | 修改人員 | VARCHAR(10) | Y | | |

**外來鍵**

| 欄位 | 參考資料表 | 參考欄位 |
|------|-----------|----------|
| | | |

**索引**

| 索引名稱 | 欄位 | 類型 | 說明 |
|----------|------|------|------|
| | | | |
```

### 10.2 代碼對照空白模板

```markdown
| S_sysc_column | I_sysc_seq | N_sysc_name | S_sysc_disable | 備註 |
|---------------|------------|-------------|----------------|------|
| [代碼群組] | [值] | [名稱] | N | [說明] |
| | | | | |
```

### 10.3 流程狀態碼空白模板

```markdown
**流程狀態代碼 `[欄位名]`**

| 代碼 | 名稱 | 說明 |
|------|------|------|
| 0 | 取消 | |
| 5 | 通知 | 初始狀態 |
| 10 | 處理中 | |
| 15 | 完成 | |
```

### 10.4 異動記錄表空白模板

```markdown
### [編號]. [原表中文名]修改歷史紀錄 `[原表名]_alterlog`

| PK | 欄位名稱 | 中文說明 | 資料型別 | 可空 | 預設值 | 備註 |
|----|----------|----------|----------|------|--------|------|
| Y | L_xxxa_sysno | 識別碼 | BIGINT | | | 流水號 |
| | S_xxxa_field | 欄位名稱 | VARCHAR(50) | | | |
| | N_xxxa_fieldDesc | 欄位說明 | NVARCHAR(50) | | | |
| | N_xxxa_beforeValue | 修改前數值 | NVARCHAR(50) | Y | | |
| | N_xxxa_afterValue | 修改後數值 | NVARCHAR(50) | Y | | |
| | T_xxxa_createdate | 異動日期 | DATETIME | | getdate() | |
| | S_xxxa_empdid | 異動人員 | CHAR(10) | | | |
| | S_xxxa_computer | 異動電腦 | VARCHAR(20) | | | |
| | [原表PK] | [原表主鍵說明] | [與原表一致] | | | 關聯回原表 |
```

### 10.5 建表 SQL 空白模板

```sql
/*==============================================================
  表名：[英文表名]（[中文表名]）
  模組：第__部分 [模組名稱]
  版本：Ver 1.00
  說明：[功能描述]
==============================================================*/
CREATE TABLE [英文表名] (
    -- === 主鍵 ===
    L_xxxx_sysno       BIGINT         IDENTITY(1,1)  NOT NULL,

    -- === 業務欄位 ===
    -- [依需求填入]

    -- === 系統欄位 ===
    S_xxxx_empdid      CHAR(10)       NULL,
    T_xxxx_creatdate   DATETIME       NULL     DEFAULT GETDATE(),
    S_xxxx_updempdid   VARCHAR(10)    NULL,
    T_xxxx_update      DATETIME       NULL,

    -- === 主鍵約束 ===
    CONSTRAINT PK_[表名] PRIMARY KEY (L_xxxx_sysno)
);
GO

-- === 外來鍵 ===
-- ALTER TABLE [表名] ADD CONSTRAINT FK_[名稱]
--     FOREIGN KEY ([欄位]) REFERENCES [參考表] ([參考欄位]);

-- === 索引 ===
-- CREATE NONCLUSTERED INDEX IDX_[名稱] ON [表名] ([欄位]);
GO
```

### 10.6 查詢 SQL 空白模板

```sql
/*--------------------------------------------------------------
  查詢名稱：[查詢用途說明]
  對應表：[主要資料表]
  參數：@param1 = [說明], @param2 = [說明]
--------------------------------------------------------------*/
SELECT
    t.欄位1    AS [中文別名1],
    t.欄位2    AS [中文別名2]
FROM [主表] t
    LEFT JOIN [關聯表] j ON t.關聯欄 = j.主鍵欄
WHERE t.條件欄 = @param1
ORDER BY t.排序欄;
```

---

## 文件結束

> **使用步驟：**
> 1. 複製本模板到新專案目錄
> 2. 替換 `[專案名稱]` 等佔位符
> 3. 依 **第三章** 格式逐表填入欄位
> 4. 依 **第四章** 建立代碼對照表
> 5. 依 **第五章** 建立流程狀態碼
> 6. 依 **第八章** 撰寫建表 SQL
> 7. 依 **第九章** 補充常用查詢
> 8. 每次修改結構，更新表級版本記錄與文件版本記錄
