// 明細頁：當月合計與依日期分組的收支紀錄清單
import {
  renderNavbar, requireSettings, createMonthSwitcher, createElement, formatAmount,
  showSpinner, showError,
} from './common.js';
import { listCategories, listEntries, AirtableError } from './airtable.js';
import { summarize, groupByDate, formatDayTitle, categoryName } from './ledger.js';

const content = document.querySelector('#content');
const summary = document.querySelector('#summary');

// 分類只需讀一次；讀取失敗時下次再試
let categoriesPromise;
function loadCategories() {
  categoriesPromise ??= listCategories().catch((error) => {
    categoriesPromise = undefined;
    throw error;
  });
  return categoriesPromise;
}

function renderSummary(entries) {
  const { income, expense, balance } = summarize(entries);
  document.querySelector('#income').textContent = formatAmount(income);
  document.querySelector('#expense').textContent = formatAmount(expense);
  const balanceElement = document.querySelector('#balance');
  balanceElement.textContent = formatAmount(balance);
  balanceElement.classList.toggle('text-danger', balance < 0);
  summary.classList.remove('d-none');
}

function createRow(entry, categories) {
  const row = createElement('li', 'list-group-item d-flex justify-content-between align-items-center gap-3');
  const description = createElement('div', 'text-break');
  description.append(createElement('div', '', categoryName(categories, entry.categoryId)));
  if (entry.note) description.append(createElement('div', 'small text-body-secondary', entry.note));

  const isIncome = entry.type === '收入';
  const amount = createElement(
    'div',
    `text-nowrap fw-semibold${isIncome ? ' text-success' : ''}`,
    `${isIncome ? '+' : '−'}${formatAmount(entry.amount)}`,
  );
  row.append(description, amount);
  return row;
}

function renderEntries(entries, categories) {
  if (entries.length === 0) {
    content.replaceChildren(
      createElement('p', 'text-center text-body-secondary py-5', '這個月還沒有收支紀錄'),
    );
    return;
  }
  const sections = groupByDate(entries).map((group) => {
    const section = createElement('section', 'mb-3');
    const list = createElement('ul', 'list-group');
    list.append(...group.entries.map((entry) => createRow(entry, categories)));
    section.append(createElement('h3', 'h6 text-body-secondary', formatDayTitle(group.date)), list);
    return section;
  });
  content.replaceChildren(...sections);
}

// 連按切換月份時，停下來這麼久才送出請求，避免超過 Airtable 每秒 5 次的限制
const SWITCH_DELAY_MS = 250;

// 每次讀取給一個序號，較慢回來的舊回應直接丟棄
let latestRequest = 0;
async function loadMonth(month) {
  const requestId = ++latestRequest;
  summary.classList.add('d-none');
  showSpinner(content);
  await new Promise((resolve) => setTimeout(resolve, SWITCH_DELAY_MS));
  if (requestId !== latestRequest) return;
  try {
    const [categories, entries] = await Promise.all([loadCategories(), listEntries(month)]);
    if (requestId !== latestRequest) return;
    renderSummary(entries);
    renderEntries(entries, categories);
  } catch (error) {
    if (requestId !== latestRequest) return;
    // 非預期的錯誤不把原始內容顯示或輸出，避免帶出 Token
    showError(content, error instanceof AirtableError ? error : new Error('讀取資料時發生錯誤'));
  }
}

if (requireSettings()) {
  renderNavbar('index');
  createMonthSwitcher(document.querySelector('#monthSwitcher'), loadMonth);
}
