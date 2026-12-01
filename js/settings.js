// 設定頁：儲存與清除 Airtable 連線設定
import { renderNavbar, showToast } from './common.js';
import { readSettings, saveSettings, clearSettings } from './config.js';

const form = document.querySelector('#settingsForm');
const tokenField = { input: document.querySelector('#token'), label: 'Token', prefix: 'pat' };
const baseIdField = { input: document.querySelector('#baseId'), label: 'Base ID', prefix: 'app' };
const fields = [tokenField, baseIdField];
const clearModal = document.querySelector('#clearModal');

// 回傳欄位是否通過檢查，錯誤訊息顯示在欄位下方
function validateField({ input, label, prefix }) {
  input.value = input.value.trim();
  let message = '';
  if (input.value === '') message = `請輸入 ${label}`;
  else if (!input.value.startsWith(prefix)) message = `${label} 應以 ${prefix} 開頭`;
  // 全形等字元無法放進請求標頭，會被誤判成網路問題，所以先擋下
  else if (!/^[!-~]+$/.test(input.value)) message = `${label} 含有空白或全形字元`;

  input.classList.toggle('is-invalid', message !== '');
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  input.nextElementSibling.textContent = message;
  return message === '';
}

function fillForm() {
  const { token, baseId } = readSettings();
  tokenField.input.value = token;
  baseIdField.input.value = baseId;
  for (const { input } of fields) {
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  // 每個欄位都要檢查，讓所有錯誤一次顯示
  const results = fields.map(validateField);
  if (results.includes(false)) {
    // 焦點移到第一個有錯的欄位
    fields[results.indexOf(false)].input.focus();
    return;
  }

  try {
    saveSettings({ token: tokenField.input.value, baseId: baseIdField.input.value });
    showToast('設定已儲存');
  } catch {
    showToast('儲存失敗，請確認瀏覽器允許儲存資料', 'danger');
  }
});

document.querySelector('#confirmClear').addEventListener('click', () => {
  bootstrap.Modal.getOrCreateInstance(clearModal).hide();
  try {
    clearSettings();
    fillForm();
    showToast('設定已清除');
  } catch {
    showToast('清除失敗，請確認瀏覽器允許儲存資料', 'danger');
  }
});

renderNavbar('settings');
fillForm();
