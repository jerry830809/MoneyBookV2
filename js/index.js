// 明細頁：當月合計、依日期分組的收支紀錄清單，以及新增收支紀錄
import {
  renderNavbar, requireSettings, createMonthSwitcher, createElement, formatAmount,
  showSpinner, showError, showToast,
} from './common.js';
import { listCategories, listEntries, createEntry, AirtableError } from './airtable.js';
import {
  summarize, groupByDate, formatDayTitle, categoryName, categoryOptions, validateEntry, dateOf,
} from './ledger.js';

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

// 非預期的錯誤不把原始內容顯示或輸出，避免帶出 Token
function displayable(error, fallback) {
  return error instanceof AirtableError ? error : new Error(fallback);
}

// 連按切換月份時，停下來這麼久才送出請求，避免超過 Airtable 每秒 5 次的限制
const SWITCH_DELAY_MS = 250;

// 每次讀取給一個序號，較慢回來的舊回應直接丟棄
let latestRequest = 0;
let currentMonth;
async function loadMonth(month) {
  currentMonth = month;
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
    showError(content, displayable(error, '讀取資料時發生錯誤'));
  }
}

// 新增收支紀錄的表單
const addButton = document.querySelector('#addEntry');
const modalElement = document.querySelector('#entryModal');
const form = document.querySelector('#entryForm');
const formError = document.querySelector('#entryError');
const saveButton = document.querySelector('#saveEntry');
let formCategories = [];
let saving = false;

function renderCategoryOptions() {
  const options = categoryOptions(formCategories, form.elements.type.value)
    .map(({ id, name }) => new Option(name, id));
  form.elements.categoryId.replaceChildren(new Option('請選擇分類', ''), ...options);
}

function showFieldErrors(errors) {
  for (const feedback of form.querySelectorAll('[data-error]')) {
    const name = feedback.dataset.error;
    const message = errors[name] ?? '';
    feedback.textContent = message;
    // 類型是一組按鈕，Bootstrap 無法自動顯示訊息，所以直接控制 d-block
    feedback.classList.toggle('d-block', message !== '');
    if (name !== 'type') form.elements[name].classList.toggle('is-invalid', message !== '');
  }
}

function readForm() {
  const { type, amount, categoryId, date, note } = form.elements;
  return {
    type: type.value,
    amount: amount.value.trim(),
    categoryId: categoryId.value,
    date: date.value,
    note: note.value.trim(),
  };
}

function setSaving(value) {
  saving = value;
  saveButton.disabled = value;
  saveButton.textContent = value ? '儲存中…' : '儲存';
}

async function openForm() {
  addButton.disabled = true;
  try {
    formCategories = await loadCategories();
  } catch (error) {
    showToast(displayable(error, '讀取分類時發生錯誤').message, 'danger');
    return;
  } finally {
    addButton.disabled = false;
  }
  setSaving(false);
  // reset 後類型回到預設的支出
  form.reset();
  form.elements.date.value = dateOf(new Date());
  renderCategoryOptions();
  showFieldErrors({});
  formError.replaceChildren();
  bootstrap.Modal.getOrCreateInstance(modalElement).show();
}

async function saveForm(event) {
  event.preventDefault();
  if (saving) return;
  const values = readForm();
  const errors = validateEntry(values);
  showFieldErrors(errors);
  formError.replaceChildren();
  if (Object.keys(errors).length > 0) return;

  setSaving(true);
  try {
    await createEntry({ ...values, amount: Number(values.amount) });
  } catch (error) {
    // 表單內容保留，使用者可以直接再試一次
    setSaving(false);
    showError(formError, displayable(error, '儲存時發生錯誤'));
    formError.scrollIntoView({ block: 'nearest' });
    return;
  }
  // 儲存鈕維持停用到下次開啟表單，避免視窗淡出時又送出一次
  saving = false;
  bootstrap.Modal.getOrCreateInstance(modalElement).hide();
  showToast('已新增收支紀錄');
  loadMonth(currentMonth);
}

addButton.addEventListener('click', openForm);
form.addEventListener('submit', saveForm);
for (const radio of form.elements.type) radio.addEventListener('change', renderCategoryOptions);
modalElement.addEventListener('shown.bs.modal', () => form.elements.amount.focus());
// 儲存中不可關閉視窗，避免結果回來時對不上表單
modalElement.addEventListener('hide.bs.modal', (event) => {
  if (saving) event.preventDefault();
});

if (requireSettings()) {
  renderNavbar('index');
  createMonthSwitcher(document.querySelector('#monthSwitcher'), loadMonth);
}
