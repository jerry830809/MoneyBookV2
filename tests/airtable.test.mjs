// Airtable 存取模組的測試：以假的 fetch 與設定注入，不連網路
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAirtableClient } from '../js/airtable.js';

// 刻意放入需要編碼的字元，確認網址有經過 encodeURIComponent
const settings = { token: 'patFakeToken123', baseId: 'appFake/Base 1' };

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// 依序回傳預先準備的回應，並記下送出的請求
function fakeFetch(...responses) {
  const requests = [];
  const fetch = async (url, options) => {
    requests.push({ url, options });
    return responses.shift();
  };
  return { fetch, requests };
}

test('讀取分類：依 SortOrder 排序、查詢參數經編碼、帶 Authorization 標頭', async () => {
  const { fetch, requests } = fakeFetch(jsonResponse({ records: [] }));
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  await client.listCategories();

  assert.equal(requests.length, 1);
  assert.equal(
    requests[0].url,
    'https://api.airtable.com/v0/appFake%2FBase%201/Categories' +
      '?sort%5B0%5D%5Bfield%5D=SortOrder&sort%5B0%5D%5Bdirection%5D=asc',
  );
  assert.equal(requests[0].options.headers.Authorization, 'Bearer patFakeToken123');
});

test('讀取分類：轉成程式內物件，未勾選的 Disabled 視為未停用', async () => {
  const { fetch } = fakeFetch(
    jsonResponse({
      records: [
        { id: 'rec1', fields: { Name: '餐飲', Type: '支出', SortOrder: 1 } },
        { id: 'rec2', fields: { Name: '舊分類', Type: '收入', SortOrder: 2, Disabled: true } },
      ],
    }),
  );
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  assert.deepEqual(await client.listCategories(), [
    { id: 'rec1', name: '餐飲', type: '支出', sortOrder: 1, disabled: false },
    { id: 'rec2', name: '舊分類', type: '收入', sortOrder: 2, disabled: true },
  ]);
});

test('讀取分類：回應有 offset 時持續讀取，直到全部讀完', async () => {
  const { fetch, requests } = fakeFetch(
    jsonResponse({ records: [{ id: 'rec1', fields: { Name: '餐飲' } }], offset: 'itr1/rec1' }),
    jsonResponse({ records: [{ id: 'rec2', fields: { Name: '交通' } }] }),
  );
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  const categories = await client.listCategories();

  assert.deepEqual(categories.map((c) => c.name), ['餐飲', '交通']);
  assert.equal(requests.length, 2);
  assert.ok(requests[1].url.endsWith('&offset=itr1%2Frec1'));
});

// 假的 console，收集模組輸出的內容
function fakeLogger() {
  const lines = [];
  const record = (...args) => lines.push(args.map(String).join(' '));
  return { lines, log: record, warn: record, error: record };
}

async function captureError(fetch, { getSettings = () => settings, logger = fakeLogger() } = {}) {
  const client = createAirtableClient({ fetch, getSettings, logger });
  try {
    await client.listCategories();
  } catch (error) {
    return { error, logger };
  }
  assert.fail('預期讀取分類會失敗');
}

function assertNoToken(error, logger) {
  const exposed = [error.message, error.stack, String(error.cause), JSON.stringify(error), ...logger.lines];
  assert.ok(!exposed.join('\n').includes(settings.token), '錯誤訊息與 console 不可含 Token');
}

const httpCases = [
  { status: 401, message: 'Token 無效或權限不足', settingsLink: true },
  { status: 403, message: 'Token 無效或權限不足', settingsLink: true },
  { status: 404, message: '找不到資料表，請確認 Base ID 是否正確', settingsLink: true },
  { status: 422, message: '欄位或資料格式錯誤', settingsLink: false },
  { status: 429, message: '操作太頻繁，請 30 秒後再試', settingsLink: false },
  { status: 500, message: 'Airtable 發生錯誤（HTTP 500），請稍後再試', settingsLink: false },
];

for (const { status, message, settingsLink } of httpCases) {
  test(`HTTP ${status}：顯示「${message}」且不含 Token`, async () => {
    const { fetch } = fakeFetch(
      jsonResponse({ error: { message: `detail ${settings.token}` } }, status),
    );

    const { error, logger } = await captureError(fetch);

    assert.equal(error.message, message);
    assert.equal(error.settingsLink, settingsLink);
    assertNoToken(error, logger);
  });
}

test('HTTP 422：把 Airtable 回應輸出到 console', async () => {
  const { fetch } = fakeFetch(
    jsonResponse({ error: { type: 'UNKNOWN_FIELD_NAME', message: 'Unknown field name: "Nmae"' } }, 422),
  );

  const { logger } = await captureError(fetch);

  assert.ok(logger.lines.join('\n').includes('UNKNOWN_FIELD_NAME'));
});

test('網路失敗：顯示無法連線且不含 Token', async () => {
  const fetch = async () => {
    throw new TypeError(`Failed to fetch: Bearer ${settings.token}`);
  };

  const { error, logger } = await captureError(fetch);

  assert.equal(error.message, '無法連線到 Airtable，請檢查網路後再試');
  assert.equal(error.settingsLink, false);
  assertNoToken(error, logger);
});

test('回應內容無法解析：顯示無法讀取回應', async () => {
  const { fetch } = fakeFetch(new Response('<html>登入頁</html>', { status: 200 }));

  const { error } = await captureError(fetch);

  assert.equal(error.message, '無法讀取 Airtable 的回應，請稍後再試');
});

for (const [label, missing] of [
  ['Token', { token: '', baseId: 'appFake' }],
  ['Base ID', { token: 'patFake', baseId: '' }],
]) {
  test(`未設定 ${label}：拋出「需要設定」錯誤，不送出請求`, async () => {
    const { fetch, requests } = fakeFetch();

    const { error } = await captureError(fetch, { getSettings: () => missing });

    assert.equal(error.message, '需要設定 Token 與 Base ID');
    assert.equal(error.settingsLink, true);
    assert.equal(requests.length, 0);
  });
}

test('讀取收支紀錄：以 EntryDate 的年月篩選，依日期再依建立時間由新到舊', async () => {
  const { fetch, requests } = fakeFetch(jsonResponse({ records: [] }));
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  await client.listEntries('2026-11');

  const url = new URL(requests[0].url);
  assert.ok(url.pathname.endsWith('/Entries'));
  assert.deepEqual([...url.searchParams], [
    ['filterByFormula', "DATETIME_FORMAT({EntryDate}, 'YYYY-MM') = '2026-11'"],
    ['sort[0][field]', 'EntryDate'],
    ['sort[0][direction]', 'desc'],
    ['sort[1][field]', 'CreatedAt'],
    ['sort[1][direction]', 'desc'],
  ]);
  // 公式要先編碼，網址中不可出現原始的大括號與空白
  assert.ok(requests[0].url.includes('filterByFormula=DATETIME_FORMAT(%7BEntryDate%7D%2C%20'));
});

test('讀取收支紀錄：連結欄位取第一筆、沒有備註或分類時給預設值，讀到所有分頁', async () => {
  const { fetch, requests } = fakeFetch(
    jsonResponse({
      records: [
        {
          id: 'rec1',
          fields: {
            EntryDate: '2026-11-27', Type: '支出', Amount: 120, Category: ['recFood'],
            Note: '午餐', CreatedAt: '2026-11-27T04:00:00.000Z',
          },
        },
      ],
      offset: 'itr1/rec1',
    }),
    jsonResponse({
      records: [{ id: 'rec2', fields: { EntryDate: '2026-11-01', Type: '收入', Amount: 50000 } }],
    }),
  );
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  assert.deepEqual(await client.listEntries('2026-11'), [
    {
      id: 'rec1', date: '2026-11-27', type: '支出', amount: 120, categoryId: 'recFood',
      note: '午餐', createdAt: '2026-11-27T04:00:00.000Z',
    },
    {
      id: 'rec2', date: '2026-11-01', type: '收入', amount: 50000, categoryId: undefined,
      note: '', createdAt: undefined,
    },
  ]);
  assert.equal(requests.length, 2);
});

const newEntry = { date: '2026-11-27', type: '支出', amount: 120, categoryId: 'recFood', note: '午餐' };

test('新增收支紀錄：POST 到 Entries，分類以連結欄位送出、不使用 typecast', async () => {
  const { fetch, requests } = fakeFetch(
    jsonResponse({ id: 'recNew', fields: { EntryDate: '2026-11-27', Type: '支出', Amount: 120 } }),
  );
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  const created = await client.createEntry(newEntry);

  const [{ url, options }] = requests;
  assert.equal(url, 'https://api.airtable.com/v0/appFake%2FBase%201/Entries');
  assert.equal(options.method, 'POST');
  assert.equal(options.headers.Authorization, 'Bearer patFakeToken123');
  assert.equal(options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(options.body), {
    fields: {
      EntryDate: '2026-11-27', Type: '支出', Amount: 120, Category: ['recFood'], Note: '午餐',
    },
  });
  assert.equal(created.id, 'recNew');
});

test('新增收支紀錄：失敗時拋出對應訊息', async () => {
  const { fetch } = fakeFetch(jsonResponse({}, 429));
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  await assert.rejects(client.createEntry(newEntry), { message: '操作太頻繁，請 30 秒後再試' });
});

const recordUrl = 'https://api.airtable.com/v0/appFake%2FBase%201/Entries/rec1';

test('修改收支紀錄：PATCH 只含變更欄位', async () => {
  const { fetch, requests } = fakeFetch(jsonResponse({ id: 'rec1', fields: {} }));
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  await client.updateEntry('rec1', { amount: 150, note: '' });

  const [{ url, options }] = requests;
  assert.equal(url, recordUrl);
  assert.equal(options.method, 'PATCH');
  assert.equal(options.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(options.body), { fields: { Amount: 150, Note: '' } });
});

test('修改收支紀錄：日期、類型、分類轉成 Airtable 欄位', async () => {
  const { fetch, requests } = fakeFetch(jsonResponse({ id: 'rec1', fields: {} }));
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  await client.updateEntry('rec1', { date: '2026-12-01', type: '收入', categoryId: 'recPay' });

  assert.deepEqual(JSON.parse(requests[0].options.body), {
    fields: { EntryDate: '2026-12-01', Type: '收入', Category: ['recPay'] },
  });
});

test('刪除收支紀錄：DELETE，網址加上記錄 ID', async () => {
  const { fetch, requests } = fakeFetch(jsonResponse({ id: 'rec1', deleted: true }));
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  await client.deleteEntry('rec1');

  const [{ url, options }] = requests;
  assert.equal(url, recordUrl);
  assert.equal(options.method, 'DELETE');
  assert.equal(options.body, undefined);
});

test('刪除收支紀錄：失敗時拋出對應訊息', async () => {
  const { fetch } = fakeFetch(jsonResponse({}, 403));
  const client = createAirtableClient({ fetch, getSettings: () => settings });

  await assert.rejects(client.deleteEntry('rec1'), { message: 'Token 無效或權限不足' });
});
