// 記帳邏輯模組：純函式，不碰畫面、不連網路、不讀 localStorage
// 月份一律以 'YYYY-MM' 字串表示，日期以 'YYYY-MM-DD' 字串表示

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

// 傳入 Date 時以本地時間判斷
export function monthOf(date) {
  if (typeof date === 'string') return date.slice(0, 7);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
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
