# 用假資料預覽與測試畫面

預覽瀏覽器裡的 `localhost:3000` 可能存有使用者的真實 Token，在那裡按儲存或刪除會改到真實資料。驗證畫面與操作一律用假資料預覽：

1. `preview_start` 啟動 `preview-fake`，開啟 http://localhost:3001/
2. 確認左下角有「假資料預覽」標籤，才開始操作

伺服器在網站程式執行前插入 `tests/preview-fake.js`，所有 Airtable 請求都由它回應，頁面另以 CSP 禁止連到 Airtable，不必自己設定 Token 或改寫 `fetch`。

## 控制假資料

在頁面執行：

- `previewFake.requests`：送出過的請求（方法、網址、內容）
- `previewFake.failNext = 429`：下一個請求回傳該狀態碼
- `previewFake.delay = 2000`：每個請求的延遲毫秒數，用來看讀取中與時序問題
- `previewFake.reset()`：回到初始資料

假資料涵蓋停用分類與找不到分類的紀錄。需要其他情境時，修改 `tests/preview-fake.js`。

## 需要真實資料時

由使用者在 http://localhost:3000/ 操作；要核對寫入結果，用 Airtable 連接器讀取。
