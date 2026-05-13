# SP 撰寫規格範本

> **版本：** Ver 1.00
> **適用：** SQL Server 2019 / 2022
> **來源：** AI效期辨識 v3.2 SP 規格（2026-04-25）抽出泛化
> **使用方式：** 新增 SP 時依本範本撰寫；改動 SP 時依「修改規則」章節執行

---

## 一、命名規則

- 格式：`SP_[模組縮寫]_[標準動詞]_[功能描述]`，**全大寫**
  - 範例（AIOCR 模組）：`SP_AIOCR_GET_APP_PENDING`
  - 範例（岡山 WMS 模組）：`SP_GS_GET_RECI_LIST`（依實際模組縮寫調整）
- 標準動詞（限定使用）：

| 動詞 | 用途 |
| --- | --- |
| `GET` | 查詢 / 取得資料 |
| `UPD` | 更新既有資料 |
| `INS` | 新增資料 |
| `DEL` | 刪除資料 |
| `CHK` | 前置檢查（不寫入） |
| `CFM` | 確認 / 提交（含寫入） |
| `SYNC` | 跨系統 / 跨庫同步 |
| `ARCHIVE` | 歸檔 / 歷史搬移 |

---

## 二、檔頭四件套（必填）

每個 `.sql` 檔最上方必須有以下註解：

```sql
-- File:        [檔名].sql
-- Author:      [建立者]
-- Create date: YYYY-MM-DD
-- Description: [一句話描述用途]
-- Last date:   YYYY-MM-DD
```

修改時追加 Alter History（見 §六 修改規則）。

---

## 三、共同參數（必填，順序固定）

所有對外提供的 SP 都必須包含以下五個參數，**順序不可調換**：

| 參數 | 型別 | 用途 |
| --- | --- | --- |
| `@S_empdid` | `char(10)` | 操作員員編 |
| `@S_Computer` | `varchar(50)` | 電腦名稱 |
| `@I_inputtype` | `tinyint = 0` | 輸入來源（0=Web、5=APP，其他依專案定義） |
| `@I_result` | `integer OUTPUT` | 回傳碼（見 §四） |
| `@S_result` | `varchar(1000) OUTPUT` | 回傳訊息 |

業務參數放在這五個之**前**，依用途排序。

---

## 四、回傳碼慣例

| 值 | 意義 |
| --- | --- |
| `0` | 成功 |
| `2` | 二次確認（提示前端是否仍要執行） |
| `8` | 狀態錯誤 / 日期不符 |
| `9` | 資料不存在 / 參數錯誤 |
| `999999` | 子程序失敗哨兵（內層 SP 失敗時上拋） |
| `ERROR_NUMBER()` | SQL 異常（CATCH 區段直接回傳系統錯誤碼） |

`@S_result` 應給出可讀的中文訊息，方便前端直接顯示。

---

## 五、區段標記（強制）

SP 內部以註解明確劃分七大區段，順序固定：

```text
區段 1：初始化           -- SET NOCOUNT ON、預設 @I_result = 0
區段 2：區域變數宣告      -- DECLARE 所有 @變數
區段 3：前置驗證          -- 參數合法性、資料存在性、狀態檢查
區段 4：業務邏輯          -- 主要 INSERT / UPDATE / DELETE / SELECT
區段 5：Resultset 輸出    -- 回傳給呼叫端的查詢結果
區段 6：暫存表清理 / Commit -- DROP #temp、COMMIT TRAN
區段 7：例外處理（CATCH）  -- ROLLBACK、設定 @I_result/@S_result
```

每個區段開頭以 `-- ============= 區段 N：xxx =============` 樣式標示。

---

## 六、修改規則

| 規則 | 說明 |
| --- | --- |
| **禁止 DROP + CREATE** | 一律使用 `CREATE OR ALTER PROCEDURE`，避免權限消失與部署中斷 |
| **只增不減** | 欄位 / 參數 / 結果集只能新增，**不能刪**或改順序（保護既有 caller） |
| **Alter History** | 每次修改在檔頭追加一筆版本紀錄 |
| **新增參數需有預設值** | 後加的參數一律 `= NULL` 或合理預設值，舊 caller 不需改動 |
| **結果集新增欄位放最後** | 不可改動既有欄位順序，新欄位一律加在最後一欄 |

### Alter History 格式範例

```sql
-- File:        16_SP_AIOCR_GET_APP_PENDING.sql
-- Author:      Benson
-- Create date: 2026-04-24
-- Description: 依 PO 查詢該 PO 待補效期的品項清單
-- Last date:   2026-04-25
--
-- Alter History:
-- 2026-04-24  Benson  v1.0  初版
-- 2026-04-25  Benson  v1.1  新增 @D_pofrom 參數（預設 NULL）
-- 2026-04-25  Benson  v1.2  Resultset 新增 N_prod_unit 欄位
```

---

## 七、骨架範本

新建 SP 時可直接複製以下骨架：

```sql
-- File:        XX_SP_XXX_XXX.sql
-- Author:      [作者]
-- Create date: YYYY-MM-DD
-- Description: [用途說明]
-- Last date:   YYYY-MM-DD
--
-- Alter History:
-- YYYY-MM-DD  [作者]  v1.0  初版

CREATE OR ALTER PROCEDURE dbo.SP_XXX_XXX
    -- === 業務參數 ===
    @S_xxx_id        VARCHAR(20),
    @D_date          DATE         = NULL,
    -- === 共同參數（順序固定）===
    @S_empdid        CHAR(10),
    @S_Computer      VARCHAR(50),
    @I_inputtype     TINYINT      = 0,
    @I_result        INT          OUTPUT,
    @S_result        VARCHAR(1000) OUTPUT
AS
BEGIN
    -- ============= 區段 1：初始化 =============
    SET NOCOUNT ON;
    SET @I_result = 0;
    SET @S_result = '';

    BEGIN TRY
        -- ============= 區段 2：區域變數宣告 =============
        DECLARE @L_xxx_sysno BIGINT;

        -- ============= 區段 3：前置驗證 =============
        IF @S_xxx_id IS NULL OR LTRIM(RTRIM(@S_xxx_id)) = ''
        BEGIN
            SET @I_result = 9;
            SET @S_result = N'參數錯誤：@S_xxx_id 不可為空';
            RETURN;
        END

        -- ============= 區段 4：業務邏輯 =============
        BEGIN TRAN;

        -- INSERT / UPDATE / DELETE / SELECT INTO

        COMMIT TRAN;

        -- ============= 區段 5：Resultset 輸出 =============
        SELECT
            t.欄位1   AS [中文別名1],
            t.欄位2   AS [中文別名2]
        FROM xxx_data t
        WHERE t.S_xxx_id = @S_xxx_id;

        -- ============= 區段 6：暫存表清理 / Commit =============
        -- IF OBJECT_ID('tempdb..#temp') IS NOT NULL DROP TABLE #temp;

        SET @I_result = 0;
        SET @S_result = N'執行成功';
    END TRY
    BEGIN CATCH
        -- ============= 區段 7：例外處理 =============
        IF @@TRANCOUNT > 0 ROLLBACK TRAN;
        SET @I_result = ERROR_NUMBER();
        SET @S_result = ERROR_MESSAGE();
    END CATCH
END
GO
```

---

## 八、相關規範

- 資料表結構與欄位命名（`S_/N_/I_/L_/F_/T_/D_/B_` 前綴）→ 見同目錄 `00.MSSQL 資料表結構文檔撰寫規範 - 通用專案範本.md`
- AIOCR 專案完整實作範例 → `AI效期辨識/.../v3_2026-04-25_正式上線/01_DBA交付包/SQL/`

---

## 文件結束
