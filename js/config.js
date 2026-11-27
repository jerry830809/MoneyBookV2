// Airtable 連線設定：只存在這台瀏覽器的 localStorage
const TOKEN_KEY = 'MoneyBookV2.token';
const BASE_ID_KEY = 'MoneyBookV2.baseId';

export function readSettings() {
  return {
    token: localStorage.getItem(TOKEN_KEY) ?? '',
    baseId: localStorage.getItem(BASE_ID_KEY) ?? '',
  };
}

export function hasSettings() {
  const { token, baseId } = readSettings();
  return token !== '' && baseId !== '';
}

export function saveSettings({ token, baseId }) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(BASE_ID_KEY, baseId);
}

export function clearSettings() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(BASE_ID_KEY);
}
