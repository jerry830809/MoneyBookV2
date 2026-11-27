// Airtable 存取模組：全站唯一呼叫 Airtable 的地方
import { readSettings } from './config.js';

const API_ROOT = 'https://api.airtable.com/v0';

// 給畫面顯示用的錯誤；settingsLink 表示應附上前往設定頁的連結
export class AirtableError extends Error {
  constructor(message, { settingsLink = false } = {}) {
    super(message);
    this.name = 'AirtableError';
    this.settingsLink = settingsLink;
  }
}

function httpError(status) {
  switch (status) {
    case 401:
    case 403:
      return new AirtableError('Token 無效或權限不足', { settingsLink: true });
    case 404:
      return new AirtableError('找不到資料表，請確認 Base ID 是否正確', { settingsLink: true });
    case 422:
      return new AirtableError('欄位或資料格式錯誤');
    case 429:
      return new AirtableError('操作太頻繁，請 30 秒後再試');
    default:
      return new AirtableError(`Airtable 發生錯誤（HTTP ${status}），請稍後再試`);
  }
}

function buildQuery(params) {
  return params
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join('&');
}

function toCategory({ id, fields }) {
  return {
    id,
    name: fields.Name,
    type: fields.Type,
    sortOrder: fields.SortOrder,
    // 未勾選的 Checkbox 欄位 Airtable 不會回傳
    disabled: Boolean(fields.Disabled),
  };
}

function toEntry({ id, fields }) {
  return {
    id,
    date: fields.EntryDate,
    type: fields.Type,
    amount: fields.Amount,
    // 連結欄位是陣列，只取第一筆
    categoryId: fields.Category?.[0],
    note: fields.Note ?? '',
    createdAt: fields.CreatedAt,
  };
}

// 只轉換有提供的欄位，供新增與修改共用
function toFields({ date, type, amount, categoryId, note }) {
  const fields = {};
  if (date !== undefined) fields.EntryDate = date;
  if (type !== undefined) fields.Type = type;
  if (amount !== undefined) fields.Amount = amount;
  if (categoryId !== undefined) fields.Category = [categoryId];
  if (note !== undefined) fields.Note = note;
  return fields;
}

// 網路請求函式、設定與 console 由外部注入，測試時換成假的
export function createAirtableClient({
  fetch: fetchFn = (url, options) => globalThis.fetch(url, options),
  getSettings = readSettings,
  logger = console,
} = {}) {
  // 預設為 GET；傳入 body 時以 JSON 送出
  async function request(url, token, { method, body } = {}) {
    const options = { headers: { Authorization: `Bearer ${token}` } };
    if (method) options.method = method;
    if (body) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetchFn(url, options);
    } catch {
      // 原始錯誤可能含有請求標頭，不往外傳也不輸出
      throw new AirtableError('無法連線到 Airtable，請檢查網路後再試');
    }

    if (!response.ok) {
      if (response.status === 422) {
        const detail = await response.text().catch(() => '（無法讀取回應內容）');
        logger.error('Airtable 422：', detail.replaceAll(token, '***'));
      }
      throw httpError(response.status);
    }

    try {
      return await response.json();
    } catch {
      throw new AirtableError('無法讀取 Airtable 的回應，請稍後再試');
    }
  }

  // 取得某張表的網址與 Token
  function openTable(tableName) {
    const { token, baseId } = getSettings();
    if (!token || !baseId) {
      throw new AirtableError('需要設定 Token 與 Base ID', { settingsLink: true });
    }

    const tableUrl = `${API_ROOT}/${encodeURIComponent(baseId)}/${encodeURIComponent(tableName)}`;
    return { tableUrl, token };
  }

  // 讀取整張表：回應有 offset 時持續讀取，直到全部讀完
  async function listRecords(tableName, params) {
    const { tableUrl, token } = openTable(tableName);
    const records = [];
    let offset;
    do {
      const query = buildQuery(offset ? [...params, ['offset', offset]] : params);
      const body = await request(`${tableUrl}?${query}`, token);
      records.push(...body.records);
      offset = body.offset;
    } while (offset);
    return records;
  }

  async function listCategories() {
    const records = await listRecords('Categories', [
      ['sort[0][field]', 'SortOrder'],
      ['sort[0][direction]', 'asc'],
    ]);
    return records.map(toCategory);
  }

  // month 格式為 YYYY-MM
  async function listEntries(month) {
    const records = await listRecords('Entries', [
      ['filterByFormula', `DATETIME_FORMAT({EntryDate}, 'YYYY-MM') = '${month}'`],
      ['sort[0][field]', 'EntryDate'],
      ['sort[0][direction]', 'desc'],
      ['sort[1][field]', 'CreatedAt'],
      ['sort[1][direction]', 'desc'],
    ]);
    return records.map(toEntry);
  }

  async function createEntry(entry) {
    const { tableUrl, token } = openTable('Entries');
    // 沒有備註時不送出 Note 欄位
    const fields = toFields({ ...entry, note: entry.note || undefined });
    return toEntry(await request(tableUrl, token, { method: 'POST', body: { fields } }));
  }

  // changes 只放有改動的欄位
  async function updateEntry(id, changes) {
    const { tableUrl, token } = openTable('Entries');
    const url = `${tableUrl}/${encodeURIComponent(id)}`;
    const body = { fields: toFields(changes) };
    return toEntry(await request(url, token, { method: 'PATCH', body }));
  }

  async function deleteEntry(id) {
    const { tableUrl, token } = openTable('Entries');
    await request(`${tableUrl}/${encodeURIComponent(id)}`, token, { method: 'DELETE' });
  }

  return { listCategories, listEntries, createEntry, updateEntry, deleteEntry };
}

export const { listCategories, listEntries, createEntry, updateEntry, deleteEntry } =
  createAirtableClient();
