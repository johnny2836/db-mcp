#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListResourcesRequestSchema, ReadResourceRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import mssql from "mssql";
const { ConnectionPool } = mssql;
import { readFileSync, writeFileSync, existsSync, readdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "../.env") });
const PROJECT_ROOT = join(__dirname, "..");
const RULES_DIR = join(PROJECT_ROOT, "rules");
const SITE_CACHE = join(PROJECT_ROOT, ".site_cache.json");
// ── SITE_CONFIGS from .env ─────────────────────────────────────────────────────
const SITE_CONFIGS = [];
for (let i = 1;; i++) {
    const label = process.env[`SITE${i}_LABEL`];
    if (!label)
        break;
    const server = process.env[`SITE${i}_SERVER`] ?? "";
    const keyPrefix = process.env[`SITE${i}_KEY_PREFIX`] ?? label;
    const accts = (process.env[`SITE${i}_ACCOUNTS`] ?? "").split(",")
        .map(a => { const [u, ...r] = a.trim().split(":"); return { user: u, pass: r.join(":") }; })
        .filter(a => a.user);
    if (server && accts.length)
        SITE_CONFIGS.push({ label, server, keyPrefix, accounts: accts });
}
// ── DB_CONFIGS (loaded from cache, discovered lazily) ─────────────────────────
let DB_CONFIGS = [];
function normalizeDbConfig(raw) {
    if (raw.sitePrefix)
        return raw;
    // Migrate old key format: "{sitePrefix}/01_DB分析/{db}"
    const m = (raw.key ?? "").match(/^(.+?)\/01_DB分析\/([^/]+)$/);
    if (m)
        return { ...raw, key: `${m[1]}/${m[2]}`, sitePrefix: m[1] };
    const parts = (raw.key ?? "").split("/");
    return { ...raw, sitePrefix: parts.length > 1 ? parts.slice(0, -1).join("/") : "" };
}
function loadCache() {
    try {
        if (!existsSync(SITE_CACHE))
            return;
        const raw = JSON.parse(readFileSync(SITE_CACHE, "utf-8"));
        DB_CONFIGS = (Array.isArray(raw) ? raw : (raw.configs ?? [])).map(normalizeDbConfig);
    }
    catch { /* ignore */ }
}
function saveCache() {
    writeFileSync(SITE_CACHE, JSON.stringify(DB_CONFIGS, null, 2), "utf-8");
}
loadCache();
// ── Pool management ───────────────────────────────────────────────────────────
const pools = new Map();
function makePoolCfg(server, db, user, pass) {
    const [srv, port] = server.split(":");
    return {
        server: srv, port: port ? Number(port) : 1433, database: db, user, password: pass,
        options: { encrypt: false, trustServerCertificate: true, enableArithAbort: true },
        connectionTimeout: 15000, requestTimeout: 60000,
    };
}
async function getPool(cfg) {
    if (!pools.has(cfg.key)) {
        pools.set(cfg.key, (async () => {
            const pool = new ConnectionPool(makePoolCfg(cfg.server, cfg.db, cfg.user, cfg.pass));
            await pool.connect();
            return pool;
        })());
    }
    return pools.get(cfg.key);
}
// ── Lazy DB discovery ──────────────────────────────────────────────────────────
let discoveryDone = false;
async function ensureDbsLoaded() {
    if (discoveryDone || DB_CONFIGS.length > 0) {
        discoveryDone = true;
        return;
    }
    const found = [];
    const seen = new Set();
    for (const site of SITE_CONFIGS) {
        for (const acct of site.accounts) {
            let tmp = null;
            try {
                tmp = new ConnectionPool(makePoolCfg(site.server, "master", acct.user, acct.pass));
                await tmp.connect();
                const res = await tmp.request().query(`
          SELECT name FROM sys.databases
          WHERE name NOT IN ('master','tempdb','model','msdb','ReportServer','ReportServerTempDB')
            AND state_desc='ONLINE' AND HAS_DBACCESS(name)=1 ORDER BY name`);
                for (const row of res.recordset) {
                    const key = `${site.keyPrefix}/${row.name}`;
                    if (seen.has(key.toLowerCase()))
                        continue;
                    seen.add(key.toLowerCase());
                    found.push({ key, sitePrefix: site.keyPrefix, label: `${site.label} ${row.name}`,
                        server: site.server, db: row.name, user: acct.user, pass: acct.pass });
                }
            }
            catch { /* account may not have access */ }
            finally {
                await tmp?.close().catch(() => { });
            }
        }
    }
    if (found.length > 0) {
        DB_CONFIGS = found;
        saveCache();
    }
    discoveryDone = true;
}
// ── Helpers ───────────────────────────────────────────────────────────────────
function safeRead(p) {
    try {
        return readFileSync(p, "utf-8");
    }
    catch {
        return "";
    }
}
function extractTableRefs(body, knownTables) {
    const found = new Array();
    const seen = new Set();
    const lowerKnown = new Map();
    for (const t of knownTables)
        lowerKnown.set(t.toLowerCase(), t);
    for (const w of (body.match(/\b\w+\b/g) ?? [])) {
        const lower = w.toLowerCase();
        if (lowerKnown.has(lower) && !seen.has(lower)) {
            seen.add(lower);
            found.push(lowerKnown.get(lower));
        }
    }
    return found;
}
// ── MCP Server ────────────────────────────────────────────────────────────────
const server = new Server({ name: "wms-db", version: "2.0.0" }, { capabilities: { resources: {}, tools: {} } });
// ── Resources ─────────────────────────────────────────────────────────────────
server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
        { uri: "wms://databases", name: "已設定的資料庫清單", mimeType: "application/json" },
        { uri: "wms://rules/sp-spec", name: "SP 撰寫規格範本", mimeType: "text/markdown" },
        { uri: "wms://rules/project-map", name: "專案架構地圖", mimeType: "text/markdown" },
    ],
}));
server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
    const { uri } = req.params;
    if (uri === "wms://databases")
        return { contents: [{ uri, mimeType: "application/json",
                    text: JSON.stringify(DB_CONFIGS.map(c => ({ key: c.key, label: c.label, db: c.db, server: c.server })), null, 2) }] };
    if (uri === "wms://rules/sp-spec")
        return { contents: [{ uri, mimeType: "text/markdown", text: safeRead(join(RULES_DIR, "sp-spec.md")) || "（未設定）" }] };
    if (uri === "wms://rules/project-map")
        return { contents: [{ uri, mimeType: "text/markdown", text: safeRead(join(RULES_DIR, "project-map.md")) || "（未設定）" }] };
    throw new Error(`Resource not found: ${uri}`);
});
// ── Tools ─────────────────────────────────────────────────────────────────────
server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: [
        {
            name: "test_connection",
            description: "測試資料庫連線（同時觸發自動發現 DB）。中文指令：「測試連線」、「連線正常嗎」",
            inputSchema: { type: "object",
                properties: { db_key: { type: "string", description: "只測試指定 DB（選填）" } } },
        },
        {
            name: "list_databases",
            description: "列出所有已知資料庫。中文指令：「有哪些資料庫」、「列出所有 DB」",
            inputSchema: { type: "object", properties: {} },
        },
        {
            name: "search_table",
            description: "搜尋資料表名稱（直連 DB）。中文指令：「找包含 order 的資料表」、「搜尋 t_car 開頭的表」",
            inputSchema: { type: "object",
                properties: {
                    keyword: { type: "string", description: "關鍵字（不分大小寫）" },
                    db_key: { type: "string", description: "限定 DB（選填）" },
                }, required: ["keyword"] },
        },
        {
            name: "search_sp",
            description: "搜尋 Stored Procedure（直連 DB）。中文指令：「找跟出貨有關的 SP」、「搜尋 SP_WMS_GET 開頭的程序」",
            inputSchema: { type: "object",
                properties: {
                    keyword: { type: "string", description: "SP 名稱關鍵字" },
                    db_key: { type: "string", description: "限定 DB（選填）" },
                }, required: ["keyword"] },
        },
        {
            name: "get_table_columns",
            description: "查資料表欄位定義（直連 DB）。中文指令：「查 t_ordh 的欄位」、「t_carshdu 有哪些欄位」",
            inputSchema: { type: "object",
                properties: {
                    table_name: { type: "string", description: "資料表名稱" },
                    db_key: { type: "string", description: "限定 DB（選填）" },
                }, required: ["table_name"] },
        },
        {
            name: "query_db",
            description: "對 DB 執行 SELECT 查詢（診斷/QA 用）。⚠️ 安全限制：只允許 SELECT，任何 INSERT/UPDATE/DELETE/DROP/TRUNCATE/ALTER/EXEC/MERGE 均自動拒絕。結果自動加 TOP 500 上限。中文指令：「查一下 4/27 全聯的折讓金額」",
            inputSchema: { type: "object",
                properties: {
                    sql: { type: "string", description: "SELECT 查詢語句（只允許 SELECT，禁止任何寫入操作）" },
                    db_key: { type: "string", description: "指定 DB key（使用 list_databases 取得）" },
                }, required: ["sql", "db_key"] },
        },
        {
            name: "list_modules",
            description: "列出所有 SP 業務模組及流程文件狀態（直連 DB）。中文指令：「分析模組」、「有哪些模組」、「列出業務模組」",
            inputSchema: { type: "object",
                properties: { db_key: { type: "string", description: "限定 DB（選填）" } } },
        },
        {
            name: "get_module_data",
            description: "取得指定業務模組完整 SP 程式碼 + 資料表定義（直連 DB），供 Claude 分析產出流程文件。SP > 10 個時自動分批，每批 10 個。",
            inputSchema: { type: "object",
                properties: {
                    module: { type: "string", description: "模組名稱（如 WMS、TMS、ORD、CAR）" },
                    db_key: { type: "string", description: "限定 DB（選填）" },
                    batch: { type: "number", description: "批次編號（從 1 開始，SP > 10 個時使用）" },
                }, required: ["module"] },
        },
    ],
}));
// ── Tool handlers ─────────────────────────────────────────────────────────────
server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args } = req.params;
    // ── test_connection ────────────────────────────────────────────────────────
    if (name === "test_connection") {
        await ensureDbsLoaded();
        if (DB_CONFIGS.length === 0)
            return { content: [{ type: "text", text: "❌ 未發現任何 DB，請確認 .env 設定後重試。" }] };
        const dbFilter = args?.db_key ? String(args.db_key) : null;
        const targets = dbFilter ? DB_CONFIGS.filter(c => c.key === dbFilter || c.db === dbFilter) : DB_CONFIGS;
        const results = await Promise.allSettled(targets.map(async (cfg) => {
            const start = Date.now();
            const pool = await getPool(cfg);
            const res = await pool.request().query("SELECT @@VERSION AS version");
            const ms = Date.now() - start;
            const ver = (res.recordset[0]?.version ?? "").split("\n")[0];
            return `✅ **${cfg.label}**（${cfg.db}）${ms}ms\n   ${ver}`;
        }));
        const lines = results.map((r, i) => r.status === "fulfilled" ? r.value
            : `❌ **${targets[i].label}**：${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
        return { content: [{ type: "text", text: `## 連線狀態（${DB_CONFIGS.length} 個 DB）\n\n${lines.join("\n\n")}` }] };
    }
    // ── list_databases ─────────────────────────────────────────────────────────
    if (name === "list_databases") {
        await ensureDbsLoaded();
        if (DB_CONFIGS.length === 0)
            return { content: [{ type: "text", text: "尚未發現任何 DB，請先說「測試連線」觸發自動發現。" }] };
        const lines = ["## 已知資料庫\n", "| 站點 | DB | Server |", "|------|-----|--------|",
            ...DB_CONFIGS.map(c => `| ${c.label} | ${c.db} | ${c.server} |`)];
        return { content: [{ type: "text", text: lines.join("\n") }] };
    }
    // ── search_table ───────────────────────────────────────────────────────────
    if (name === "search_table") {
        await ensureDbsLoaded();
        const keyword = String(args?.keyword ?? "");
        const dbFilter = args?.db_key ? String(args.db_key) : null;
        const targets = dbFilter ? DB_CONFIGS.filter(c => c.key === dbFilter || c.db === dbFilter) : DB_CONFIGS;
        const lines = [];
        for (const cfg of targets) {
            try {
                const pool = await getPool(cfg);
                const res = await pool.request()
                    .input("kw", mssql.VarChar, `%${keyword}%`)
                    .query(`
            SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_TYPE='BASE TABLE' AND TABLE_NAME LIKE @kw
            ORDER BY TABLE_NAME`);
                if (res.recordset.length > 0) {
                    lines.push(`\n### ${cfg.label} (${cfg.db}) — ${res.recordset.length} 張`);
                    res.recordset.forEach(r => lines.push(`- \`${r.TABLE_NAME}\``));
                }
            }
            catch (e) {
                lines.push(`\n### ${cfg.label}：❌ ${e instanceof Error ? e.message : e}`);
            }
        }
        return { content: [{ type: "text", text: lines.length ? lines.join("\n") : `找不到包含「${keyword}」的資料表` }] };
    }
    // ── search_sp ──────────────────────────────────────────────────────────────
    if (name === "search_sp") {
        await ensureDbsLoaded();
        const keyword = String(args?.keyword ?? "");
        const dbFilter = args?.db_key ? String(args.db_key) : null;
        const targets = dbFilter ? DB_CONFIGS.filter(c => c.key === dbFilter || c.db === dbFilter) : DB_CONFIGS;
        const lines = [];
        for (const cfg of targets) {
            try {
                const pool = await getPool(cfg);
                const res = await pool.request()
                    .input("kw", mssql.VarChar, `%${keyword}%`)
                    .query(`
            SELECT pr.name AS SP_NAME, pr.modify_date
            FROM sys.procedures pr WHERE pr.name LIKE @kw
            ORDER BY pr.name`);
                if (res.recordset.length > 0) {
                    lines.push(`\n### ${cfg.label} (${cfg.db}) — ${res.recordset.length} 個`);
                    res.recordset.forEach(r => lines.push(`- \`${r.SP_NAME}\`（修改：${String(r.modify_date ?? "").slice(0, 10)}）`));
                }
            }
            catch (e) {
                lines.push(`\n### ${cfg.label}：❌ ${e instanceof Error ? e.message : e}`);
            }
        }
        return { content: [{ type: "text", text: lines.length ? lines.join("\n") : `找不到包含「${keyword}」的 SP` }] };
    }
    // ── get_table_columns ──────────────────────────────────────────────────────
    if (name === "get_table_columns") {
        await ensureDbsLoaded();
        const tableName = String(args?.table_name ?? "");
        const dbFilter = args?.db_key ? String(args.db_key) : null;
        const targets = dbFilter ? DB_CONFIGS.filter(c => c.key === dbFilter || c.db === dbFilter) : DB_CONFIGS;
        const lines = [];
        for (const cfg of targets) {
            try {
                const pool = await getPool(cfg);
                const res = await pool.request()
                    .input("tbl", mssql.VarChar, tableName)
                    .query(`
            SELECT c.COLUMN_NAME, c.DATA_TYPE, c.CHARACTER_MAXIMUM_LENGTH,
              c.IS_NULLABLE, CAST(ep.value AS NVARCHAR(500)) AS DESCRIPTION
            FROM INFORMATION_SCHEMA.COLUMNS c
            LEFT JOIN sys.extended_properties ep
              ON ep.major_id=OBJECT_ID('dbo.'+@tbl)
              AND ep.minor_id=COLUMNPROPERTY(OBJECT_ID('dbo.'+@tbl),c.COLUMN_NAME,'ColumnId')
              AND ep.name='MS_Description'
            WHERE c.TABLE_NAME=@tbl ORDER BY c.ORDINAL_POSITION`);
                if (res.recordset.length > 0) {
                    lines.push(`\n### ${cfg.db}.${tableName}（${res.recordset.length} 欄）\n`);
                    lines.push("| 欄位 | 型別 | 可空 | 說明 |", "|------|------|------|------|");
                    for (const c of res.recordset) {
                        const len = c.CHARACTER_MAXIMUM_LENGTH;
                        const type = len != null ? `${c.DATA_TYPE}(${len === -1 ? "MAX" : len})` : c.DATA_TYPE;
                        lines.push(`| ${c.COLUMN_NAME} | ${type} | ${c.IS_NULLABLE} | ${c.DESCRIPTION ?? ""} |`);
                    }
                }
            }
            catch (e) {
                lines.push(`\n### ${cfg.label}：❌ ${e instanceof Error ? e.message : e}`);
            }
        }
        return { content: [{ type: "text", text: lines.length ? lines.join("\n") : `找不到資料表「${tableName}」` }] };
    }
    // ── query_db ───────────────────────────────────────────────────────────────
    if (name === "query_db") {
        const rawSql = String(args?.sql ?? "").trim();
        const dbFilter = String(args?.db_key ?? "");
        if (!dbFilter)
            return { content: [{ type: "text", text: "❌ 請指定 db_key（先說「有哪些資料庫」取得）" }] };
        // Safety: only SELECT
        if (!/^SELECT\b/i.test(rawSql))
            return { content: [{ type: "text", text: "❌ 只允許 SELECT 查詢，請使用 SELECT 語句開頭。" }] };
        if (/\b(INSERT|UPDATE|DELETE|DROP|TRUNCATE|ALTER|EXEC(?:UTE)?|MERGE|CREATE)\b/i.test(rawSql))
            return { content: [{ type: "text", text: "❌ 偵測到非查詢語句（INSERT/UPDATE/DELETE/DROP 等），拒絕執行。此工具僅供 SELECT 診斷用途。" }] };
        // Add TOP limit if missing
        let finalSql = rawSql;
        if (!/\bTOP\s+\d+\b/i.test(finalSql) && !/\bFETCH\s+NEXT\b/i.test(finalSql))
            finalSql = finalSql.replace(/^SELECT\b/i, "SELECT TOP 500");
        await ensureDbsLoaded();
        const cfg = DB_CONFIGS.find(c => c.key === dbFilter || c.db === dbFilter);
        if (!cfg)
            return { content: [{ type: "text", text: `❌ 找不到 DB「${dbFilter}」，請先說「有哪些資料庫」。` }] };
        try {
            const pool = await getPool(cfg);
            const res = await pool.request().query(finalSql);
            const rows = res.recordset;
            if (!rows || rows.length === 0)
                return { content: [{ type: "text", text: "查詢成功，無結果（0 筆）" }] };
            const cols = Object.keys(rows[0]);
            const header = `| ${cols.join(" | ")} |`;
            const sep = `| ${cols.map(() => "---").join(" | ")} |`;
            const data = rows.map(r => `| ${cols.map(c => String(r[c] ?? "")).join(" | ")} |`);
            const note = rows.length >= 500 ? "\n> ⚠️ 結果達上限 500 筆，可能未顯示全部。" : `\n> 共 ${rows.length} 筆`;
            return { content: [{ type: "text", text: [header, sep, ...data, note].join("\n") }] };
        }
        catch (e) {
            return { content: [{ type: "text", text: `❌ 查詢失敗：${e instanceof Error ? e.message : String(e)}` }] };
        }
    }
    // ── list_modules ───────────────────────────────────────────────────────────
    if (name === "list_modules") {
        await ensureDbsLoaded();
        if (DB_CONFIGS.length === 0)
            return { content: [{ type: "text", text: "尚未發現任何 DB，請先說「測試連線」。" }] };
        const dbFilter = args?.db_key ? String(args.db_key) : null;
        const targets = dbFilter ? DB_CONFIGS.filter(c => c.key === dbFilter || c.db === dbFilter) : DB_CONFIGS;
        const entries = [];
        for (const cfg of targets) {
            try {
                const pool = await getPool(cfg);
                const res = await pool.request().query(`
          SELECT name AS SP_NAME FROM sys.procedures
          WHERE name LIKE 'SP[_]%[_]%' ORDER BY name`);
                const flowDir = join(PROJECT_ROOT, cfg.sitePrefix, "01_流程文件", cfg.db);
                let subDirs = [];
                try {
                    subDirs = readdirSync(flowDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
                }
                catch { /* ok */ }
                const moduleMap = new Map();
                for (const row of res.recordset) {
                    const parts = row.SP_NAME.split("_");
                    if (parts.length >= 3 && parts[0].toUpperCase() === "SP") {
                        const mod = parts[1].toUpperCase();
                        if (!moduleMap.has(mod))
                            moduleMap.set(mod, []);
                        moduleMap.get(mod).push(row.SP_NAME);
                    }
                }
                for (const [mod, spNames] of [...moduleMap.entries()].sort()) {
                    const flowDocExists = spNames.some(sp => subDirs.some(dir => existsSync(join(flowDir, dir, `${sp}.md`))));
                    entries.push({ module: mod, db: cfg.db, spCount: spNames.length, spNames, flowDocExists });
                }
            }
            catch (e) {
                entries.push({ module: `(連線失敗)`, db: cfg.db, spCount: 0, spNames: [], flowDocExists: false });
            }
        }
        if (entries.length === 0)
            return { content: [{ type: "text", text: "找不到任何 SP 模組（SP 命名格式需為 SP_MODULE_VERB_...）" }] };
        const pending = entries.filter(e => !e.flowDocExists);
        const done = entries.filter(e => e.flowDocExists);
        const lines = [
            `## 業務模組清單（${entries.length} 個模組，${pending.length} 個待分析）\n`,
            "| 模組 | DB | SP 數 | 流程文件 |", "|------|-----|------|---------|",
            ...entries.map(e => `| **${e.module}** | ${e.db} | ${e.spCount} | ${e.flowDocExists ? "✓ 已產生" : "⬜ 待產生"} |`),
            "",
        ];
        if (pending.length > 0) {
            lines.push("---");
            lines.push(`**待產生（${pending.length} 個）：** ${pending.map(e => `\`${e.module}\`（${e.db}）`).join("、")}`);
            lines.push("");
            lines.push("**[Claude 指示]** 請依序對每個待產生模組執行：");
            lines.push("1. 呼叫 `get_module_data(module, db_key)` 取得完整 SP + 資料表資料");
            lines.push("2. 每個模組產出三份文件（路徑在 get_module_data 指示中）：");
            lines.push("   - `01_流程文件/{DB}/{主要資料表}/{SP_NAME}.md` — 每個 SP 一份（岡山風格）");
            lines.push("   - `03_規格書/{MODULE}_{DB}_規格.md` — SP 技術規格 + QA 發現（🔴/🟡/🟢）");
            lines.push("   - `QA需求規格書.md`（追加）— 彙總所有❓無法推斷項目");
            lines.push("3. 完成後繼續下一個模組，全部跑完再回報統計");
        }
        if (done.length > 0)
            lines.push(`\n**已完成（${done.length} 個）：** ${done.map(e => `${e.module}（${e.db}）`).join("、")}`);
        return { content: [{ type: "text", text: lines.join("\n") }] };
    }
    // ── get_module_data ────────────────────────────────────────────────────────
    if (name === "get_module_data") {
        await ensureDbsLoaded();
        const moduleName = String(args?.module ?? "").toUpperCase();
        const dbFilter = args?.db_key ? String(args.db_key) : null;
        const batchNum = args?.batch ? Math.max(1, Number(args.batch)) : 1;
        const BATCH_SIZE = 10;
        const targets = dbFilter ? DB_CONFIGS.filter(c => c.key === dbFilter || c.db === dbFilter) : DB_CONFIGS;
        const blocks = [];
        for (const cfg of targets) {
            try {
                const pool = await getPool(cfg);
                // 1. SP params (includes SP list via LEFT JOIN)
                const spParamRes = await pool.request()
                    .input("prefix", mssql.VarChar, `SP_${moduleName}_%`)
                    .query(`
            SELECT pr.name AS SP_NAME, pa.name AS PARAMETER_NAME,
              tp.name AS DATA_TYPE,
              CASE
                WHEN tp.name IN ('nvarchar','nchar') AND pa.max_length=-1 THEN -1
                WHEN tp.name IN ('nvarchar','nchar') THEN pa.max_length/2
                WHEN tp.name IN ('varchar','char','binary','varbinary') AND pa.max_length=-1 THEN -1
                WHEN tp.name IN ('varchar','char','binary','varbinary') THEN pa.max_length
                ELSE NULL
              END AS CHARACTER_MAXIMUM_LENGTH,
              CASE WHEN pa.is_output=1 THEN 'INOUT' ELSE 'IN' END AS PARAMETER_MODE,
              pr.modify_date
            FROM sys.procedures pr
            LEFT JOIN sys.parameters pa ON pa.object_id=pr.object_id AND pa.parameter_id>0
            LEFT JOIN sys.types tp ON pa.user_type_id=tp.user_type_id
            WHERE pr.name LIKE @prefix
            ORDER BY pr.name, pa.parameter_id`);
                if (spParamRes.recordset.length === 0)
                    continue;
                // 2. SP bodies
                const spBodyRes = await pool.request()
                    .input("prefix", mssql.VarChar, `SP_${moduleName}_%`)
                    .query(`
            SELECT o.name AS SP_NAME, m.definition AS BODY, o.modify_date AS MODIFY_DATE
            FROM sys.objects o
            JOIN sys.sql_modules m ON o.object_id=m.object_id
            WHERE o.type='P' AND o.name LIKE @prefix
            ORDER BY o.name`);
                // 3. All table names for extractTableRefs
                const tblNamesRes = await pool.request().query(`
          SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
          WHERE TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME`);
                const knownTbls = new Set(tblNamesRes.recordset.map(r => r.TABLE_NAME));
                const spMap = new Map();
                for (const row of spParamRes.recordset) {
                    if (!spMap.has(row.SP_NAME))
                        spMap.set(row.SP_NAME, { params: [], body: null, modified: row.modify_date ? String(row.modify_date).slice(0, 10) : null });
                    if (row.PARAMETER_NAME) {
                        const len = row.CHARACTER_MAXIMUM_LENGTH;
                        const type = len != null ? `${row.DATA_TYPE}(${len === -1 ? "MAX" : len})` : (row.DATA_TYPE ?? "");
                        spMap.get(row.SP_NAME).params.push({ name: row.PARAMETER_NAME, type, dir: row.PARAMETER_MODE === "INOUT" ? "OUTPUT" : "IN" });
                    }
                }
                for (const d of spBodyRes.recordset) {
                    const body = (d.BODY ?? "-- [encrypted]").trim();
                    const mod = d.MODIFY_DATE ? String(d.MODIFY_DATE).slice(0, 10) : null;
                    if (spMap.has(d.SP_NAME)) {
                        spMap.get(d.SP_NAME).body = body;
                        if (mod)
                            spMap.get(d.SP_NAME).modified = mod;
                    }
                    else
                        spMap.set(d.SP_NAME, { params: [], body, modified: mod }); // safety net
                }
                // Batching
                const allModuleSPs = [...spMap.entries()];
                const totalBatches = Math.ceil(allModuleSPs.length / BATCH_SIZE);
                const useBatch = allModuleSPs.length > BATCH_SIZE;
                const moduleSPs = useBatch ? allModuleSPs.slice((batchNum - 1) * BATCH_SIZE, batchNum * BATCH_SIZE) : allModuleSPs;
                if (moduleSPs.length === 0) {
                    blocks.push(`批次 ${batchNum} 超出範圍，此模組共 ${totalBatches} 批。`);
                    continue;
                }
                // Primary table per SP + collect referenced tables
                const spPrimaryTable = new Map();
                const referencedTables = new Set();
                for (const [spName, detail] of moduleSPs) {
                    const refs = detail.body ? extractTableRefs(detail.body, knownTbls) : [];
                    spPrimaryTable.set(spName, refs[0] ?? `${moduleName.toLowerCase()}_data`);
                    refs.forEach(t => referencedTables.add(t));
                }
                // 4. Column definitions for referenced tables
                const tblColMap = new Map();
                for (const tbl of referencedTables) {
                    try {
                        const colRes = await pool.request()
                            .input("tbl", mssql.VarChar, tbl)
                            .query(`
                SELECT c.COLUMN_NAME, c.DATA_TYPE, c.CHARACTER_MAXIMUM_LENGTH,
                  c.IS_NULLABLE, CAST(ep.value AS NVARCHAR(500)) AS DESCRIPTION
                FROM INFORMATION_SCHEMA.COLUMNS c
                LEFT JOIN sys.extended_properties ep
                  ON ep.major_id=OBJECT_ID('dbo.'+@tbl)
                  AND ep.minor_id=COLUMNPROPERTY(OBJECT_ID('dbo.'+@tbl),c.COLUMN_NAME,'ColumnId')
                  AND ep.name='MS_Description'
                WHERE c.TABLE_NAME=@tbl ORDER BY c.ORDINAL_POSITION`);
                        if (colRes.recordset.length > 0) {
                            const lines = [`## ${tbl}（${colRes.recordset.length} 欄）\n`,
                                "| 欄位 | 型別 | 可空 | 說明 |", "|------|------|------|------|"];
                            for (const c of colRes.recordset) {
                                const len = c.CHARACTER_MAXIMUM_LENGTH;
                                const type = len != null ? `${c.DATA_TYPE}(${len === -1 ? "MAX" : len})` : c.DATA_TYPE;
                                lines.push(`| ${c.COLUMN_NAME} | ${type} | ${c.IS_NULLABLE} | ${c.DESCRIPTION ?? ""} |`);
                            }
                            tblColMap.set(tbl, lines.join("\n"));
                        }
                    }
                    catch { /* ignore */ }
                }
                // Build output blocks
                const flowBaseDir = join(PROJECT_ROOT, cfg.sitePrefix, "01_流程文件", cfg.db);
                const specPath = join(PROJECT_ROOT, cfg.sitePrefix, "03_規格書", `${moduleName}_${cfg.db}_規格.md`);
                const qaPath = join(PROJECT_ROOT, cfg.sitePrefix, "QA需求規格書.md");
                const batchInfo = useBatch
                    ? `（第 ${batchNum}/${totalBatches} 批，本批 ${moduleSPs.length} 個，共 ${allModuleSPs.length} 個）`
                    : `（共 ${moduleSPs.length} 個 SP）`;
                blocks.push(`# 模組分析資料：${moduleName} @ ${cfg.db} ${batchInfo}\n`);
                if (useBatch) {
                    blocks.push(`> ⚠️ **分批模式**：共 ${allModuleSPs.length} 個 SP，分 ${totalBatches} 批，每批 ${BATCH_SIZE} 個。`);
                    if (batchNum < totalBatches)
                        blocks.push(`> 完成本批後立即呼叫 \`get_module_data("${moduleName}", "${cfg.db}", batch=${batchNum + 1})\` 繼續。`);
                    else
                        blocks.push(`> ✅ 最後一批（${batchNum}/${totalBatches}），完成後此模組全部處理完畢。`);
                    blocks.push(">");
                }
                blocks.push(`> **[Claude 指示] 本批 ${moduleSPs.length} 個 SP，每一個都必須產出流程文件，不可遺漏。**`);
                blocks.push(`> 依序產出三份文件：`);
                blocks.push(">");
                blocks.push(`> **1. 01 流程文件（${moduleSPs.length} 份，每個 SP 一份，岡山風格）**`);
                blocks.push(`>    格式：YAML frontmatter + ## 流程概述 + ## 流程圖(Mermaid) + ## 業務步驟 + ## 回傳碼 + ## 例外處理`);
                blocks.push(`>    ⚠️ 完成後核對清單，確認全部已寫入：`);
                for (const [spName] of moduleSPs)
                    blocks.push(`>      [ ] \`${flowBaseDir}/${spPrimaryTable.get(spName)}/${spName}.md\``);
                blocks.push(">");
                blocks.push(`> **2. 03 規格書** → Write \`${specPath}\``);
                blocks.push(`>    每個 SP：參數說明、前後置條件、回傳碼意義 + 靜態 QA（🔴/🟡/🟢）+ 推斷規則（✅/⚠️/❓）`);
                blocks.push(`>    ⚠️ 須涵蓋全部 ${moduleSPs.length} 個 SP`);
                blocks.push(">");
                blocks.push(`> **3. QA 規格書（追加）** → Read \`${qaPath}\` → Edit 追加❓無法推斷項目`);
                blocks.push(`>    若不存在則 Write 建立（含標頭）`);
                blocks.push("---");
                const spSpec = safeRead(join(RULES_DIR, "sp-spec.md"));
                if (spSpec) {
                    blocks.push("\n## SP 命名與撰寫規範\n");
                    blocks.push(spSpec);
                    blocks.push("\n---");
                }
                blocks.push(`\n## SP 清單（${moduleSPs.length} 個）\n`);
                for (const [spName, detail] of moduleSPs) {
                    blocks.push(`### ${spName}${detail.modified ? `（修改：${detail.modified}）` : ""}\n`);
                    if (detail.params.length > 0) {
                        blocks.push("**參數：**");
                        blocks.push("| 參數 | 型別 | 方向 |", "|------|------|------|");
                        detail.params.forEach(p => blocks.push(`| ${p.name} | ${p.type} | ${p.dir} |`));
                        blocks.push("");
                    }
                    else {
                        blocks.push("無參數\n");
                    }
                    if (detail.body) {
                        blocks.push("**程式碼：**");
                        blocks.push("```sql", detail.body, "```");
                    }
                    blocks.push("");
                }
                if (tblColMap.size > 0) {
                    blocks.push(`\n## 資料表定義（${tblColMap.size} 張）\n`);
                    for (const section of tblColMap.values()) {
                        blocks.push(section);
                        blocks.push("");
                    }
                }
            }
            catch (e) {
                blocks.push(`## ❌ ${cfg.label} 查詢失敗\n${e instanceof Error ? e.message : String(e)}`);
            }
        }
        if (blocks.length === 0)
            return { content: [{ type: "text", text: `找不到模組「${moduleName}」的 SP。請先說「有哪些模組」確認名稱。` }] };
        return { content: [{ type: "text", text: blocks.join("\n") }] };
    }
    throw new Error(`Unknown tool: ${name}`);
});
// ── Transport ─────────────────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
