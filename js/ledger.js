// 記帳邏輯模組：純函式，不碰畫面、不連網路、不讀 localStorage
// 月份一律以 'YYYY-MM' 字串表示，日期以 'YYYY-MM-DD' 字串表示

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

const pad = (number) => String(number).padStart(2, '0');

// 以本地時間取得 Date 的 YYYY-MM-DD
export function dateOf(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// 傳入 Date 時以本地時間判斷
export function monthOf(date) {
  return (typeof date === 'string' ? date : dateOf(date)).slice(0, 7);
}

export function addMonths(month, delta) {
  const [year, monthNumber] = month.split('-').map(Number);
  return monthOf(new Date(year, monthNumber - 1 + delta, 1));
}

const monthFormat = new Intl.DateTimeFormat('zh-TW', { year: 'numeric', month: 'long' });

export function formatMonth(month) {
  const [year, monthNumber] = month.split('-').map(Number);
  // Intl 輸出「2026年11月」，在數字前後補上空白
  return monthFormat.format(new Date(year, monthNumber - 1, 1)).replace(/\d+/g, ' $& ').trim();
}

// 解析網址的 month 參數，沒有或格式錯誤時回傳當月
export function parseMonth(value, now = new Date()) {
  return MONTH_PATTERN.test(value ?? '') ? value : monthOf(now);
}

export function summarize(entries) {
  let income = 0;
  let expense = 0;
  for (const { type, amount } of entries) {
    if (type === '收入') income += amount;
    else if (type === '支出') expense += amount;
  }
  return { income, expense, balance: income - expense };
}

// 傳入已排序的收支紀錄，相鄰的同一天併成一組
export function groupByDate(entries) {
  const groups = [];
  for (const entry of entries) {
    const last = groups.at(-1);
    if (last && last.date === entry.date) last.entries.push(entry);
    else groups.push({ date: entry.date, entries: [entry] });
  }
  return groups;
}

const dayTitleFormat = new Intl.DateTimeFormat('zh-TW', {
  month: 'numeric',
  day: 'numeric',
  weekday: 'short',
});

export function formatDayTitle(date) {
  const [year, month, day] = date.split('-').map(Number);
  return dayTitleFormat.format(new Date(year, month - 1, day));
}

export function categoryName(categories, categoryId) {
  return categories.find(({ id }) => id === categoryId)?.name ?? '（未分類）';
}

// 下拉選單要列出的分類；編輯時傳入目前的分類，即使停用也保留並標示
export function categoryOptions(categories, type, currentId) {
  return categories
    .filter((category) => category.type === type && (!category.disabled || category.id === currentId))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((category) => ({
      ...category,
      label: category.disabled ? `${category.name}（已停用）` : category.name,
    }));
}

const MAX_AMOUNT = 9_999_999;
const MAX_NOTE_LENGTH = 100;

// 檢查表單內容（金額為使用者輸入的字串），回傳 { 欄位: 錯誤訊息 }，沒有錯誤時為空物件
export function validateEntry({ type, amount, categoryId, date, note }) {
  const errors = {};
  if (type !== '收入' && type !== '支出') errors.type = '請選擇類型';

  if (amount === '') errors.amount = '請輸入金額';
  else if (!/^\d+$/.test(amount) || Number(amount) < 1 || Number(amount) > MAX_AMOUNT) {
    errors.amount = '金額須為 1～9,999,999 的整數';
  }

  if (!categoryId) errors.categoryId = '請選擇分類';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.date = '請選擇日期';
  // 以字元計算，表情符號算一個字
  if ([...note].length > MAX_NOTE_LENGTH) errors.note = '備註最多 100 字';
  return errors;
}

// 比對原紀錄與表單值（金額為數字、備註已去除前後空白），只回傳有改動的欄位
export function diffEntry(original, values) {
  const before = { ...original, note: original.note.trim() };
  return Object.fromEntries(
    ['date', 'type', 'amount', 'categoryId', 'note']
      .filter((key) => before[key] !== values[key])
      .map((key) => [key, values[key]]),
  );
}

// 支出依分類加總，依金額由大到小；ratio 為佔支出合計的比例（0～1）
export function categoryBreakdown(entries, categories) {
  const known = new Set(categories.map(({ id }) => id));
  const totals = new Map();
  for (const { type, amount, categoryId } of entries) {
    if (type !== '支出') continue;
    // 找不到的分類併在一起
    const key = known.has(categoryId) ? categoryId : null;
    totals.set(key, (totals.get(key) ?? 0) + amount);
  }
  const { expense } = summarize(entries);
  return [...totals]
    .map(([categoryId, amount]) => ({
      categoryId,
      name: categoryName(categories, categoryId),
      amount,
      ratio: amount / expense,
    }))
    .sort((a, b) => b.amount - a.amount);
}
