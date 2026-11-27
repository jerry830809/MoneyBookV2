# 01: 建立 Airtable 資料表與預設分類

**What to build:** 使用者確認要用的 Base 後，Claude 用 Airtable 連接器依 `docs/PRD.md` 的「資料結構」建立 `Categories` 與 `Entries` 兩張表，並填入預設**分類**，讓網站之後能讀寫真實資料。這是一次性的準備工作，網站程式不建立、不修改資料表。

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] 動手前先列出可用的 Base，請使用者明確指定要用哪一個；Base 中已有同名資料表時先停下來詢問，不覆蓋既有資料
- [x] `Categories` 欄位：Name（Single line text）、Type（Single select：收入／支出）、SortOrder（Number）、Disabled（Checkbox）
- [x] `Entries` 欄位：EntryDate（Date）、Type（Single select：收入／支出）、Amount（Number，整數）、Category（Link to Categories）、Note（Single line text）、CreatedAt（Created time）
- [x] 預設分類：支出為餐飲、交通、居住、娛樂、購物、醫療、其他；收入為薪資、獎金、投資、其他；兩組的「其他」SortOrder 都排在最後，Disabled 皆未勾選
- [x] 建完後讀回兩張表的欄位定義與分類清單，確認與 PRD 完全一致，並把結果回報給使用者
- [x] 提醒使用者建立只授權此 Base、權限只有 data.records:read 與 data.records:write 的 Token（由使用者自己操作）

## Comments

2026-11-27：已在使用者指定的 Base「MoneyBookV2」建立 `Categories`、`Entries` 與 11 個預設分類，讀回確認與 PRD 一致。Base ID 不記錄在檔案中。

- SortOrder：支出 1～7、收入 1～4，「其他」皆在最後；Disabled 皆未勾選。
- `Categories` 多一個 Airtable 自動產生的反向連結欄位 `Entries`，網站不使用。
- `Entries.Category` 目前允許連結多筆（連接器無法設定單筆限制），可由使用者在 Airtable 欄位設定中關閉「Allow linking to multiple records」。
- 預設的 `Table 1` 保留未動。
- Token 由使用者自行建立（只授權此 Base，data.records:read 與 data.records:write）。
