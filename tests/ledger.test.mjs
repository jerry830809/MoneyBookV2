// 記帳邏輯模組的測試
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  monthOf, addMonths, formatMonth, parseMonth, summarize, groupByDate, formatDayTitle, categoryName,
  categoryOptions, dateOf, validateEntry, diffEntry, categoryBreakdown,
} from '../js/ledger.js';

test('由日期取得月份：接受 YYYY-MM-DD 字串與 Date', () => {
  assert.equal(monthOf('2026-11-27'), '2026-11');
  // 以本地時間判斷，月初凌晨不會掉到上個月
  assert.equal(monthOf(new Date(2026, 0, 1, 0, 30)), '2026-01');
});

test('月份加減：含跨年', () => {
  assert.equal(addMonths('2026-11', 1), '2026-12');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
});

test('月份顯示文字', () => {
  assert.equal(formatMonth('2026-11'), '2026 年 11 月');
  assert.equal(formatMonth('2027-01'), '2027 年 1 月');
});

test('解析網址月份參數：正確時照用', () => {
  assert.equal(parseMonth('2026-03', new Date(2026, 10, 27)), '2026-03');
});

test('解析網址月份參數：沒有或格式錯誤時回傳當月', () => {
  const now = new Date(2026, 10, 27);
  for (const value of [null, '', 'abc', '2026-13', '2026-00', '2026-1', '2026-11-27']) {
    assert.equal(parseMonth(value, now), '2026-11', `參數 ${value}`);
  }
});

test('合計：收入、支出與結餘', () => {
  const entries = [
    { type: '收入', amount: 50000 },
    { type: '支出', amount: 120 },
    { type: '支出', amount: 880 },
  ];
  assert.deepEqual(summarize(entries), { income: 50000, expense: 1000, balance: 49000 });
});

test('合計：支出大於收入時結餘為負數', () => {
  const entries = [{ type: '收入', amount: 100 }, { type: '支出', amount: 350 }];
  assert.deepEqual(summarize(entries), { income: 100, expense: 350, balance: -250 });
});

test('合計：沒有收支紀錄時都是 0', () => {
  assert.deepEqual(summarize([]), { income: 0, expense: 0, balance: 0 });
});

test('依日期分組：保留原本的順序', () => {
  const a = { id: 'a', date: '2026-11-27' };
  const b = { id: 'b', date: '2026-11-27' };
  const c = { id: 'c', date: '2026-11-01' };
  assert.deepEqual(groupByDate([a, b, c]), [
    { date: '2026-11-27', entries: [a, b] },
    { date: '2026-11-01', entries: [c] },
  ]);
  assert.deepEqual(groupByDate([]), []);
});

test('日期標題：月/日（週幾）', () => {
  assert.equal(formatDayTitle('2026-11-27'), '11/27（週五）');
  assert.equal(formatDayTitle('2026-11-01'), '11/1（週日）');
});

test('分類名稱：停用的分類照常顯示，找不到時顯示（未分類）', () => {
  const categories = [{ id: 'rec1', name: '舊分類', disabled: true }];
  assert.equal(categoryName(categories, 'rec1'), '舊分類');
  assert.equal(categoryName(categories, 'recGone'), '（未分類）');
  assert.equal(categoryName(categories, undefined), '（未分類）');
});

test('下拉選項：只列所選類型、未停用的分類，依 SortOrder 排序', () => {
  const categories = [
    { id: 'b', name: '交通', type: '支出', sortOrder: 2, disabled: false },
    { id: 'x', name: '舊分類', type: '支出', sortOrder: 0, disabled: true },
    { id: 's', name: '薪資', type: '收入', sortOrder: 1, disabled: false },
    { id: 'a', name: '餐飲', type: '支出', sortOrder: 1, disabled: false },
  ];
  assert.deepEqual(categoryOptions(categories, '支出').map((c) => c.id), ['a', 'b']);
  assert.deepEqual(categoryOptions(categories, '收入').map((c) => c.id), ['s']);
});

test('日期字串：以本地時間取得 YYYY-MM-DD', () => {
  assert.equal(dateOf(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});

const validEntry = { type: '支出', amount: '120', categoryId: 'recA', date: '2026-11-27', note: '' };
const errorFields = (changes) => Object.keys(validateEntry({ ...validEntry, ...changes }));

test('表單檢查：正確的內容沒有錯誤', () => {
  assert.deepEqual(validateEntry(validEntry), {});
});

test('表單檢查：日期、類型、金額、分類必填', () => {
  assert.deepEqual(validateEntry({ type: '', amount: '', categoryId: '', date: '', note: '' }), {
    type: '請選擇類型',
    amount: '請輸入金額',
    categoryId: '請選擇分類',
    date: '請選擇日期',
  });
});

test('表單檢查：金額為 1～9,999,999 的整數', () => {
  for (const amount of ['1', '9999999']) assert.deepEqual(errorFields({ amount }), [], amount);
  for (const amount of ['0', '10000000', '1.5', '-1', '1e3', 'abc']) {
    assert.deepEqual(errorFields({ amount }), ['amount'], amount);
  }
});

test('表單檢查：備註最多 100 字', () => {
  assert.deepEqual(errorFields({ note: '字'.repeat(100) }), []);
  assert.deepEqual(errorFields({ note: '字'.repeat(101) }), ['note']);
});

test('表單檢查：今天之後的日期合法', () => {
  assert.deepEqual(errorFields({ date: '2099-12-31' }), []);
});

const editCategories = [
  { id: 'a', name: '餐飲', type: '支出', sortOrder: 1, disabled: false },
  { id: 'x', name: '舊分類', type: '支出', sortOrder: 0, disabled: true },
  { id: 'y', name: '另一個停用', type: '支出', sortOrder: 2, disabled: true },
];

test('下拉選項（編輯）：目前的分類已停用時仍列出並標示', () => {
  assert.deepEqual(
    categoryOptions(editCategories, '支出', 'x').map(({ id, label }) => [id, label]),
    [['x', '舊分類（已停用）'], ['a', '餐飲']],
  );
});

test('下拉選項（編輯）：改成另一個類型時不列出原分類', () => {
  assert.deepEqual(categoryOptions(editCategories, '收入', 'x'), []);
});

const original = {
  id: 'rec1', date: '2026-11-27', type: '支出', amount: 120, categoryId: 'a', note: '午餐',
  createdAt: '2026-11-27T04:00:00.000Z',
};
const formValues = { date: '2026-11-27', type: '支出', amount: 120, categoryId: 'a', note: '午餐' };

test('變更比對：沒有改動時回傳空物件', () => {
  assert.deepEqual(diffEntry(original, formValues), {});
  // Airtable 中手動輸入的前後空白不算改動
  assert.deepEqual(diffEntry({ ...original, note: ' 午餐 ' }, formValues), {});
});

test('變更比對：只回傳改動的欄位，清空備註也算改動', () => {
  assert.deepEqual(diffEntry(original, { ...formValues, amount: 150, note: '' }), {
    amount: 150, note: '',
  });
  assert.deepEqual(diffEntry(original, { ...formValues, date: '2026-12-01' }), {
    date: '2026-12-01',
  });
});

const statCategories = [
  { id: 'food', name: '餐飲', type: '支出', disabled: false },
  { id: 'old', name: '舊分類', type: '支出', disabled: true },
  { id: 'pay', name: '薪資', type: '收入', disabled: false },
];

test('分類統計：只計支出、依分類加總、依金額由大到小並算出佔比', () => {
  const entries = [
    { type: '支出', amount: 100, categoryId: 'food' },
    { type: '收入', amount: 9999, categoryId: 'pay' },
    { type: '支出', amount: 600, categoryId: 'old' },
    { type: '支出', amount: 300, categoryId: 'food' },
  ];
  assert.deepEqual(categoryBreakdown(entries, statCategories), [
    { categoryId: 'old', name: '舊分類', amount: 600, ratio: 0.6 },
    { categoryId: 'food', name: '餐飲', amount: 400, ratio: 0.4 },
  ]);
});

test('分類統計：找不到的分類合併為（未分類）', () => {
  const entries = [
    { type: '支出', amount: 1, categoryId: 'gone' },
    { type: '支出', amount: 3, categoryId: undefined },
  ];
  assert.deepEqual(categoryBreakdown(entries, statCategories), [
    { categoryId: null, name: '（未分類）', amount: 4, ratio: 1 },
  ]);
});

test('分類統計：沒有支出時為空陣列', () => {
  assert.deepEqual(categoryBreakdown([{ type: '收入', amount: 5, categoryId: 'pay' }], statCategories), []);
});
