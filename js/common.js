// 多個頁面共用的畫面函式
import { hasSettings } from './config.js';
import { listCategories, AirtableError } from './airtable.js';
import { parseMonth, addMonths, formatMonth } from './ledger.js';

const NAV_LINKS = [
  { page: 'index', href: './index.html', label: '明細', keepsMonth: true },
  { page: 'stats', href: './stats.html', label: '分析', keepsMonth: true },
  { page: 'settings', href: './settings.html', label: '設定' },
];

export function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// 在 #navbar 放入所有頁面相同的導覽列，並標示目前頁面
export function renderNavbar(currentPage) {
  const nav = createElement('nav', 'navbar navbar-expand-sm navbar-dark bg-primary');
  const container = createElement('div', 'container');

  const brand = createElement('a', 'navbar-brand', 'MoneyBook');
  brand.href = './index.html';

  const toggler = createElement('button', 'navbar-toggler');
  toggler.type = 'button';
  toggler.dataset.bsToggle = 'collapse';
  toggler.dataset.bsTarget = '#mainNav';
  toggler.setAttribute('aria-controls', 'mainNav');
  toggler.setAttribute('aria-expanded', 'false');
  toggler.setAttribute('aria-label', '展開選單');
  toggler.append(createElement('span', 'navbar-toggler-icon'));

  const collapse = createElement('div', 'collapse navbar-collapse');
  collapse.id = 'mainNav';
  const list = createElement('ul', 'navbar-nav ms-auto');
  for (const { page, href, label, keepsMonth } of NAV_LINKS) {
    const link = createElement('a', 'nav-link', label);
    link.href = href;
    if (keepsMonth) link.dataset.monthHref = href;
    if (page === currentPage) {
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    }
    const item = createElement('li', 'nav-item');
    item.append(link);
    list.append(item);
  }
  collapse.append(list);

  container.append(brand, toggler, collapse);
  nav.append(container);
  document.querySelector('#navbar').replaceChildren(nav);
  // 提示訊息的容器要先存在，螢幕報讀軟體才讀得到之後加入的訊息
  getToastContainer();

  if (monthParam() !== null) setNavMonth(parseMonth(monthParam()));
}

function monthParam() {
  return new URLSearchParams(location.search).get('month');
}

// 讓導覽列的明細、分析連結帶著目前的月份
function setNavMonth(month) {
  for (const link of document.querySelectorAll('[data-month-href]')) {
    link.href = `${link.dataset.monthHref}?month=${month}`;
  }
}

// 月份切換：月份記在網址 ?month=，載入時與每次切換都呼叫 onChange(month)
export function createMonthSwitcher(container, onChange) {
  let month = parseMonth(monthParam());

  const wrapper = createElement('div', 'd-flex justify-content-between align-items-center mb-3');
  const label = createElement('h2', 'h5 mb-0');
  label.setAttribute('aria-live', 'polite');

  function update() {
    const url = new URL(location.href);
    url.searchParams.set('month', month);
    history.replaceState(null, '', url);
    label.textContent = formatMonth(month);
    setNavMonth(month);
    onChange(month);
  }

  function stepButton(text, delta) {
    const button = createElement('button', 'btn btn-outline-primary', text);
    button.type = 'button';
    button.addEventListener('click', () => {
      month = addMonths(month, delta);
      update();
    });
    return button;
  }

  wrapper.append(stepButton('‹ 上一月', -1), label, stepButton('下一月 ›', 1));
  container.replaceChildren(wrapper);
  update();
}

const amountFormat = new Intl.NumberFormat('zh-TW');

export function formatAmount(amount) {
  return amountFormat.format(amount);
}

const percentFormat = new Intl.NumberFormat('zh-TW', {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatPercent(ratio) {
  return percentFormat.format(ratio);
}

// 非預期的錯誤不把原始內容顯示或輸出，避免帶出 Token
export function toDisplayError(error, fallback) {
  return error instanceof AirtableError ? error : new Error(fallback);
}

// 分類只需讀一次；讀取失敗時下次再試
let categoriesPromise;
export function loadCategories() {
  categoriesPromise ??= listCategories().catch((error) => {
    categoriesPromise = undefined;
    throw error;
  });
  return categoriesPromise;
}

// 連按切換月份時，停下來這麼久才送出請求，避免超過 Airtable 每秒 5 次的限制
const SWITCH_DELAY_MS = 250;

// 回傳載入某月資料的函式：onStart 清掉舊畫面、load 讀取資料、render 畫出結果
export function createMonthLoader({ container, onStart, load, render }) {
  // 每次讀取給一個序號，較慢回來的舊回應直接丟棄
  let latestRequest = 0;
  return async (month) => {
    const requestId = ++latestRequest;
    onStart();
    showSpinner(container);
    await new Promise((resolve) => setTimeout(resolve, SWITCH_DELAY_MS));
    if (requestId !== latestRequest) return;
    try {
      const data = await load(month);
      if (requestId !== latestRequest) return;
      render(data);
    } catch (error) {
      if (requestId !== latestRequest) return;
      showError(container, toDisplayError(error, '讀取資料時發生錯誤'));
    }
  };
}

// 尚未設定 Token 或 Base ID 時導向設定頁；回傳 false 表示頁面不用繼續執行
export function requireSettings() {
  // 按「上一頁」從快取還原頁面時不會重新執行程式，需要再檢查一次
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && !hasSettings()) location.replace('./settings.html');
  });
  if (hasSettings()) return true;
  location.replace('./settings.html');
  return false;
}

// 容器沒有訊息時不佔空間（間距加在訊息上），才不會擋住下方的按鈕
function getToastContainer() {
  let container = document.querySelector('#toastContainer');
  if (!container) {
    container = createElement('div', 'toast-container position-fixed bottom-0 end-0');
    container.id = 'toastContainer';
    container.setAttribute('aria-live', 'polite');
    document.body.append(container);
  }
  return container;
}

export function showToast(message, variant = 'success') {
  const container = getToastContainer();
  const toast = createElement('div', `toast align-items-center text-bg-${variant} border-0 me-3 mb-3`);
  // 錯誤訊息要立即讀出
  if (variant === 'danger') toast.setAttribute('role', 'alert');
  const row = createElement('div', 'd-flex');
  const close = createElement('button', 'btn-close btn-close-white me-2 m-auto');
  close.type = 'button';
  close.dataset.bsDismiss = 'toast';
  close.setAttribute('aria-label', '關閉');
  row.append(createElement('div', 'toast-body', message), close);
  toast.append(row);
  container.append(toast);

  toast.addEventListener('hidden.bs.toast', () => toast.remove());
  bootstrap.Toast.getOrCreateInstance(toast).show();
}

export function showSpinner(container) {
  const wrapper = createElement('div', 'text-center py-5');
  const spinner = createElement('div', 'spinner-border text-primary');
  spinner.setAttribute('role', 'status');
  spinner.append(createElement('span', 'visually-hidden', '讀取中'));
  wrapper.append(spinner);
  container.replaceChildren(wrapper);
}

export function showAlert(container, message, variant = 'success') {
  const alert = createElement('div', `alert alert-${variant}`, message);
  alert.setAttribute('role', 'alert');
  container.replaceChildren(alert);
  return alert;
}

// 顯示讀取資料的錯誤；需要修改設定時附上前往設定頁的連結
export function showError(container, error) {
  const alert = showAlert(container, error.message, 'danger');
  if (error.settingsLink) {
    const link = createElement('a', 'alert-link ms-2', '前往設定頁');
    link.href = './settings.html';
    alert.append(link);
  }
}
