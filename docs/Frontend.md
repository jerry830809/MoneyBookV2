# 前端開發規範（通用）

## 技術

- HTML5、CSS、原生 JavaScript，使用 ES Modules（script type="module"）
- Bootstrap 5.3 以 jsDelivr CDN 載入；需要圖表時使用 Chart.js，同樣以 CDN 載入
- 不使用 npm 安裝套件、框架與任何建置工具（本機預覽用的靜態伺服器除外），所有檔案都能直接部署為靜態網站

## 檔案結構

- 頁面的 HTML 檔放在專案根目錄，首頁為 index.html
- 共用樣式放在 css/style.css
- 每個頁面的程式放在 js/頁面名稱.js，多個頁面共用的函式放在 js/common.js
- 呼叫外部服務 API 的程式，集中在 js 資料夾中的單一檔案
- 所有路徑一律使用相對路徑（例如 ./css/style.css），不可用 / 開頭

## 畫面

- 所有頁面使用相同的 Bootstrap 導覽列
- 手機優先設計，所有頁面都要支援手機瀏覽
- 優先使用 Bootstrap 內建元件與工具類別，盡量少寫自訂 CSS
- 讀取資料時顯示 Bootstrap 的 spinner
- 操作成功或失敗時，使用 Bootstrap 的 Toast 或 Alert 提示
- 刪除等無法復原的操作，先用 Bootstrap Modal 確認，不使用瀏覽器內建的 confirm
- 表單在送出前檢查必填欄位與格式，錯誤訊息顯示在欄位下方

## 程式寫法

- 使用 const 與 let，不使用 var
- 變數與函式使用 camelCase 命名
- 非同步程式使用 async/await
- 把資料放進畫面時使用 textContent，不使用 innerHTML 插入使用者輸入的內容
- 數字、金額與日期的格式化使用 Intl（語系 zh-TW）
- 自動測試使用 node --test，不安裝套件

## 不寫在這份檔案的內容

- 頁面清單、各頁功能、配色等專案專屬的內容，寫在 docs/PRD.md
