# 02: 設定頁與連線骨架

**What to build:** 使用者第一次打開網站時被帶到設定頁，輸入 Token 與 Base ID 後儲存在這台瀏覽器；之後打開明細頁能成功連到 Airtable 讀取**分類**（先以簡單的「已連線，讀到 N 個分類」確認），連線失敗時看到對應的錯誤提示。同時建立第一批自動測試，讓後續工作票都能測試先行。

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] 所有頁面有相同的導覽列（MoneyBook、明細、分析、設定），標示目前頁面；手機上正常顯示
- [x] 尚未設定 Token 或 Base ID 時，打開任何頁面都自動導向設定頁
- [x] 設定頁：Token 使用密碼欄位；Token 不是 pat 開頭、Base ID 不是 app 開頭時，欄位下方顯示錯誤；儲存成功顯示提示
- [x] 「清除設定」先跳出 Modal 確認，確認後才清除
- [x] 設定存在 localStorage，鍵名 `MoneyBookV2.token`、`MoneyBookV2.baseId`；程式碼與文件中沒有任何 Token 或 Base ID
- [x] Airtable 存取模組可注入網路請求與設定，讀取分類依 SortOrder 排序、讀到所有分頁、查詢參數以 encodeURIComponent 編碼；未勾選的 Disabled 視為未停用
- [x] 錯誤對應：401／403 顯示「Token 無效或權限不足」並附前往設定頁連結；404 提示找不到資料表；422 把 Airtable 回應輸出到 console；429 顯示「操作太頻繁，請 30 秒後再試」；網路失敗顯示無法連線；訊息與 console 都不含 Token
- [x] 用 `node --test` 測試 Airtable 存取模組（假 fetch）：網址與編碼、分頁、各錯誤訊息、錯誤不含 Token；全部通過
- [x] `docs/Frontend.md` 補上「自動測試使用 node --test，不安裝套件」
- [x] 在 Browser 面板確認：未設定時導向、欄位檢查、清除前確認

## Comments

2026-11-27：實作完成，`node --test` 14 個測試通過。Browser 面板以假資料確認導向、欄位檢查、清除前確認、手機尺寸；分類讀取與 401 提示以假 fetch 確認。使用者已在設定頁輸入自己的 Token 與 Base ID，確認實際連線成功。

- 供 03：本機的 `serve` 會把 `stats.html?month=2026-10` 轉址到 `/stats` 並丟掉查詢參數，做月份網址參數前需處理（例如加 `serve.json` 設定 `cleanUrls: false`）。
