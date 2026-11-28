# 專案說明

本專案要做什麼、有哪些功能與規格，請見 `docs/PRD.md`。

## 技術棧

- HTML5、CSS、原生 JavaScript，不使用任何框架與建置工具
- 介面使用 Bootstrap 5，以 CDN 載入
- 資料儲存使用 Airtable，沒有後端伺服器
- 部署為靜態網站（GitHub Pages 或 Netlify）

## 本機預覽

- 使用 Claude Desktop 的 Browser 面板預覽網站
- 透過 .claude/launch.json 啟動本機靜態伺服器，以 http://localhost 開啟，不可用 file:// 直接開啟 HTML 檔案
- 修改畫面或功能後，在 Browser 面板中確認畫面與操作正常
- 用假資料驗證畫面與操作前，先讀 `docs/agents/preview-testing.md`
- 剛 clone 的儲存庫先執行 `git config core.hooksPath .githooks`，啟用提交前檢查

## 通用規則

- 程式碼註解與使用者介面一律使用繁體中文
- 新增功能前先說明要修改哪些檔案，經確認後再動手
- 專案專屬的決定（頁面、資料欄位、業務規則）寫進 `docs/PRD.md`，不可寫進 docs/ 的通用規範檔

## 文件索引

開始以下工作前，請先閱讀對應的文件：

- 了解專案要做什麼、規劃新功能：閱讀 `docs/PRD.md`
- 新增或修改 HTML、CSS、畫面與互動：閱讀 `docs/Frontend.md`
- 讀取、新增、修改、刪除 Airtable 的資料：閱讀 `docs/Airtable.md`
- 部署到 GitHub Pages 或 Netlify：閱讀 `docs/DEPLOY.md`

## Agent skills

### Issue tracker

議題與規格以 Markdown 檔案記錄在 `.scratch/<feature>/`。詳見 `docs/agents/issue-tracker.md`。

### Triage labels

沿用預設的五個分類標籤。詳見 `docs/agents/triage-labels.md`。

### Domain docs

單一情境（single-context）：根目錄一份 `GLOSSARY.md` 加 `docs/adr/`。詳見 `docs/agents/domain.md`。
