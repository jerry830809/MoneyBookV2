# 07: 部署到 GitHub Pages 並整體驗收

**What to build:** 網站發布到 GitHub Pages，使用者在手機與電腦上用自己的 Airtable 實際記帳，確認所有功能可用。

**Blocked by:** 01（建立 Airtable 資料表與預設分類）、05（編輯與刪除收支紀錄）、06（分析頁）

**Status:** ready-for-human

- [x] 依 `docs/DEPLOY.md` 設定 GitHub Pages；push 或變更 Pages 設定前先取得使用者同意
- [x] 所有路徑為相對路徑，在 Pages 網址下各頁面、CSS、JS 都能載入
- [x] 測試檔不影響網站運作
- [x] 全部 `node --test` 通過
- [ ] 使用者在設定頁輸入自己的 Token（Claude 不代填），完成一輪實際操作：新增支出與收入、編輯、刪除、切換月份、看分析頁
- [ ] 在 Airtable 把一個**分類**設為**停用**，確認新增時不出現、舊紀錄與分析頁仍顯示名稱
- [ ] 驗收時只操作新建的測試紀錄，不刪除使用者既有資料；驗收後詢問使用者是否刪除這些測試紀錄

## Comments

2026-11-27：使用者同意後推送 main 並啟用 GitHub Pages（main 分支根目錄），網址 https://jerry830809.github.io/MoneyBookV2/ 。線上各頁面、CSS、JS 皆回應 200，未設定時正確導向設定頁，console 無錯誤；`node --test` 47 個全部通過。其餘三項驗收需使用者以自己的 Token 操作。
