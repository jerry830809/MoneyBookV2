# Airtable 資料存取規範（通用，適用純前端靜態網站）

## 1. 基本設定

- 網站是純前端靜態網站，以 Airtable 作為資料儲存，沒有後端伺服器
- API 網址格式：https://api.airtable.com/v0/{BaseId}/{TableName}
- 驗證方式：HTTP 標頭 Authorization: Bearer {Token}
- Token 與 Base ID 由使用者在 settings.html 設定頁輸入，存入瀏覽器的 localStorage
- localStorage 的鍵名為「專案代號.token」與「專案代號.baseId」，專案代號寫在 docs/PRD.md
- 絕對不可把 Token 或 Base ID 寫進任何 .js、.html 或文件，因為網站與程式碼都是公開的
- 尚未設定 Token 時，任何頁面都要自動導向 settings.html

## 2. 程式結構

- 所有 Airtable 呼叫集中在 js/airtable.js，其他檔案只能呼叫它匯出的函式
- 使用瀏覽器內建的 fetch 與 async/await，不使用 airtable.js 套件
- 依每張資料表匯出讀取、新增、修改、刪除函式，命名為「動詞 + 資料表名稱」，例如 listOrders、createOrder
- 每筆資料的 id 使用 Airtable 的記錄 ID（rec 開頭）

## 3. 資料表設計原則

- 資料表與欄位的定義寫在 docs/PRD.md 的「資料結構」段落，程式必須和它完全一致
- 資料表與欄位名稱使用英文 PascalCase，例如 OrderDate；中文說明寫在 PRD
- 固定選項的欄位使用 Single select，選項清單寫在 PRD，程式中做成下拉選單
- 日期使用 Date 型別，以 YYYY-MM-DD 格式傳送；金額使用 Currency 或 Number 型別
- 建立時間使用 Created time 欄位，由 Airtable 自動產生，程式不可寫入
- 不使用 typecast 參數，避免寫入時自動新增不存在的選項

## 4. API 使用規則

- 讀取：GET，每次最多回傳 100 筆；回應中有 offset 時，要帶著 offset 繼續讀取，直到沒有 offset 為止
- 篩選：使用 filterByFormula，公式要先用 encodeURIComponent 編碼
- 依月份篩選日期欄位的公式範例：DATETIME_FORMAT({欄位名稱}, 'YYYY-MM') = '2026-11'
- 排序：使用 sort[0][field] 與 sort[0][direction] 參數，不要讀回來再自己排序
- 新增：POST；更新：PATCH，只傳送有變更的欄位；刪除：DELETE，網址加上記錄 ID
- 新增、更新、刪除一次最多 10 筆，超過時要分批送出

## 5. 速率限制與錯誤處理

- 每個 Base 每秒最多 5 次請求，不可對每一筆資料各呼叫一次 API
- 429（請求太頻繁）：顯示「操作太頻繁，請 30 秒後再試」
- 401、403（Token 錯誤或權限不足）：顯示「Token 無效或權限不足」，並提供前往 settings.html 的連結
- 422（欄位名稱或資料格式錯誤）：把 Airtable 回傳的錯誤訊息輸出到 console
- 畫面、錯誤訊息與 console 中都不可出現 Token

## 6. 安全與注意事項

- 此架構只適合個人使用的網站；Token 只授權該專案的 Base，權限只開 data.records:read 與 data.records:write
- settings.html 的 Token 輸入欄位使用 type="password"，畫面上不顯示明碼
- settings.html 要提供「清除設定」按鈕，可以刪除 localStorage 中的 Token
- 不可自行新增、修改或刪除 Airtable 的資料表與欄位；需要調整時，先更新 docs/PRD.md 並詢問使用者
- 測試時不可刪除使用者既有的資料
