// 明細頁：當月合計、依日期分組的收支紀錄清單，以及新增、編輯、刪除收支紀錄
import {
  renderNavbar, requireSettings, createMonthSwitcher, createElement, formatAmount,
  showSpinner, showError, showToast,
} from './common.js';
import {
  listCategories, listEntries, createEntry, updateEntry, deleteEntry, AirtableError,
} from './airtable.js';
import {
  summarize, groupByDate, formatDayTitle, categoryName, categoryOptions, validateEntry, dateOf,
  diffEntry,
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

// 每一列是按鈕，點了開啟編輯
function createRow(entry, categories) {
  const row = createElement(
    'button',
    'list-group-item list-group-item-action d-flex justify-content-between align-items-center gap-3',
  );
  row.type = 'button';
  row.addEventListener('click', () => openForm(entry));
  const description = createElement('span', 'text-break');
  description.append(createElement('span', 'd-block', categoryName(categories, entry.categoryId)));
  if (entry.note) {
    description.append(createElement('span', 'd-block small text-body-secondary', entry.note));
  }

  const isIncome = entry.type === '收入';
  const amount = createElement(
    'span',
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
    const list = createElement('div', 'list-group');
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

// 新增與編輯共用的表單
const addButton = document.querySelector('#addEntry');
const modalElement = document.querySelector('#entryModal');
const form = document.querySelector('#entryForm');
const formError = document.querySelector('#entryError');
const saveButton = document.querySelector('#saveEntry');
const formTitle = document.querySelector('#entryModalTitle');
const deleteButton = document.querySelector('#deleteEntry');
let formCategories = [];
let saving = false;
// 編輯中的收支紀錄；新增時為 null
let editing = null;
// 視窗完全開啟後才能按刪除，開啟動畫中呼叫 hide() 會被 Bootstrap 忽略
let formShown = false;

function renderCategoryOptions() {
  const type = form.elements.type.value;
  const options = categoryOptions(formCategories, type, editing?.categoryId)
    .map(({ id, label }) => new Option(label, id));
  const select = form.elements.categoryId;
  select.replaceChildren(new Option('請選擇分類', ''), ...options);
  // 編輯時選回原本的分類（切換類型後再切回來也一樣）
  if (options.some((option) => option.value === editing?.categoryId)) {
    select.value = editing.categoryId;
  }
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
  deleteButton.disabled = value;
  saveButton.textContent = value ? '儲存中…' : '儲存';
}

// 傳入收支紀錄時為編輯，否則為新增
async function openForm(entry = null) {
  addButton.disabled = true;
  try {
    formCategories = await loadCategories();
  } catch (error) {
    showToast(displayable(error, '讀取分類時發生錯誤').message, 'danger');
    return;
  } finally {
    addButton.disabled = false;
  }
  editing = entry;
  setSaving(false);
  // reset 後類型回到預設的支出
  form.reset();
  if (entry) {
    form.elements.type.value = entry.type;
    form.elements.amount.value = entry.amount;
    form.elements.date.value = entry.date;
    form.elements.note.value = entry.note;
  } else {
    form.elements.date.value = dateOf(new Date());
  }
  formTitle.textContent = entry ? '編輯收支紀錄' : '新增收支紀錄';
  deleteButton.classList.toggle('d-none', !entry);
  renderCategoryOptions();
  showFieldErrors({});
  formError.replaceChildren();
  bootstrap.Modal.getOrCreateInstance(modalElement).show();
}

async function saveForm(event) {
  event.preventDefault();
  // 等待刪除確認時（視窗淡出中）不可再儲存
  if (saving || pendingDelete) return;
  const values = readForm();
  const errors = validateEntry(values);
  showFieldErrors(errors);
  formError.replaceChildren();
  if (Object.keys(errors).length > 0) return;

  const entry = { ...values, amount: Number(values.amount) };
  const changes = editing && diffEntry(editing, entry);
  // 沒有任何改動就直接關閉，不送出請求
  if (changes && Object.keys(changes).length === 0) {
    bootstrap.Modal.getOrCreateInstance(modalElement).hide();
    return;
  }

  setSaving(true);
  try {
    if (editing) await updateEntry(editing.id, changes);
    else await createEntry(entry);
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
  showToast(editing ? '已儲存變更' : '已新增收支紀錄');
  loadMonth(currentMonth);
}

// 刪除確認
const deleteModal = document.querySelector('#deleteModal');
const deleteError = document.querySelector('#deleteError');
const confirmDeleteButton = document.querySelector('#confirmDelete');
let pendingDelete = null;
let deleting = false;
// 確認視窗同樣要完全開啟後才能送出，否則完成時 hide() 會被忽略而關不掉
let deleteShown = false;

// 先關閉編輯視窗，等它完全關閉後再開確認視窗，避免遮罩重疊殘留
function requestDelete() {
  if (!formShown || saving) return;
  pendingDelete = editing;
  bootstrap.Modal.getOrCreateInstance(modalElement).hide();
}

function showDeleteConfirm() {
  const { date, categoryId, amount } = pendingDelete;
  document.querySelector('#deleteSummary').textContent =
    `${formatDayTitle(date)}　${categoryName(formCategories, categoryId)}　${formatAmount(amount)} 元`;
  deleteError.replaceChildren();
  setDeleting(false);
  bootstrap.Modal.getOrCreateInstance(deleteModal).show();
}

function setDeleting(value) {
  deleting = value;
  confirmDeleteButton.disabled = value;
  confirmDeleteButton.textContent = value ? '刪除中…' : '確定刪除';
}

async function confirmDelete() {
  if (!deleteShown || confirmDeleteButton.disabled) return;
  setDeleting(true);
  deleteError.replaceChildren();
  try {
    await deleteEntry(pendingDelete.id);
  } catch (error) {
    setDeleting(false);
    showError(deleteError, displayable(error, '刪除時發生錯誤'));
    return;
  }
  // 按鈕維持停用到下次開啟，避免淡出時又送出一次
  deleting = false;
  bootstrap.Modal.getOrCreateInstance(deleteModal).hide();
  showToast('已刪除收支紀錄');
  loadMonth(currentMonth);
}

addButton.addEventListener('click', () => openForm());
deleteButton.addEventListener('click', requestDelete);
confirmDeleteButton.addEventListener('click', confirmDelete);
form.addEventListener('submit', saveForm);
for (const radio of form.elements.type) radio.addEventListener('change', renderCategoryOptions);
modalElement.addEventListener('shown.bs.modal', () => {
  formShown = true;
  if (!editing) form.elements.amount.focus();
});
// 儲存中不可關閉視窗，避免結果回來時對不上表單
modalElement.addEventListener('hide.bs.modal', (event) => {
  if (saving) event.preventDefault();
  else formShown = false;
});
modalElement.addEventListener('hidden.bs.modal', () => {
  if (pendingDelete) showDeleteConfirm();
});
deleteModal.addEventListener('shown.bs.modal', () => {
  deleteShown = true;
});
deleteModal.addEventListener('hide.bs.modal', (event) => {
  if (deleting) event.preventDefault();
  else deleteShown = false;
});
deleteModal.addEventListener('hidden.bs.modal', () => {
  pendingDelete = null;
});

if (requireSettings()) {
  renderNavbar('index');
  createMonthSwitcher(document.querySelector('#monthSwitcher'), loadMonth);
}
