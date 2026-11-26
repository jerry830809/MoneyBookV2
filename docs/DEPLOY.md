# 部署步驟（通用）

## 部署前檢查

1. 搜尋所有檔案，確認沒有 pat 開頭的 Token 與 app 開頭的 Base ID
2. 確認所有 css 與 js 的路徑都是相對路徑
3. 在 Claude Desktop 的 Browser 面板中逐頁開啟，確認畫面與功能正常

## GitHub Pages

- 儲存庫必須設為 Public
- Settings → Pages → Source 選 Deploy from a branch，Branch 選 main，資料夾選 / (root)
- 不可選擇 /docs 資料夾，docs 中放的是提示詞，不是網站

## Netlify

- 使用 Import from Git 連結 GitHub 儲存庫時，Build command 留空，Publish directory 填 .
- 也可以使用 Netlify Drop，直接把整個專案資料夾拖曳上傳

## 注意事項

- 不可自行執行 git push，要先列出將提交的檔案，由使用者確認後再推送
