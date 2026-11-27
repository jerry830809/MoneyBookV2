// 明細頁：目前先確認能連到 Airtable 讀取分類
import { renderNavbar, requireSettings, showSpinner, showAlert, showError } from './common.js';
import { listCategories, AirtableError } from './airtable.js';

async function loadCategories(content) {
  showSpinner(content);
  try {
    const categories = await listCategories();
    showAlert(content, `已連線，讀到 ${categories.length} 個分類`);
  } catch (error) {
    // 非預期的錯誤不把原始內容顯示或輸出，避免帶出 Token
    showError(content, error instanceof AirtableError ? error : new Error('讀取資料時發生錯誤'));
  }
}

if (requireSettings()) {
  renderNavbar('index');
  loadCategories(document.querySelector('#content'));
}
