// 假的 Airtable：只由 preview-server.mjs 插入頁面，在網站程式執行前攔截所有請求
(() => {
  const API_ROOT = 'https://api.airtable.com/';
  const STORE_KEY = 'previewFake.entries';

  // 讓頁面通過「是否已設定」的檢查；已有值時不覆蓋
  for (const [key, value] of [
    ['MoneyBookV2.token', 'patFake-preview'],
    ['MoneyBookV2.baseId', 'appFake-preview'],
  ]) {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
  }

  const categories = [
    ['recFood', '餐飲', '支出', 1],
    ['recTransport', '交通', '支出', 2],
    ['recHome', '居住', '支出', 3],
    ['recOld', '舊分類', '支出', 4, true],
    ['recSalary', '薪資', '收入', 1],
    ['recOther', '其他', '收入', 2],
  ].map(([id, Name, Type, SortOrder, Disabled]) => ({
    id,
    fields: { Name, Type, SortOrder, ...(Disabled && { Disabled }) },
  }));

  // 以本月與上個月產生資料，任何時候開啟都看得到
  function seed() {
    const day = (monthOffset, date) => {
      const now = new Date();
      const value = new Date(now.getFullYear(), now.getMonth() + monthOffset, date);
      const pad = (number) => String(number).padStart(2, '0');
      return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
    };
    return [
      [day(0, 1), '收入', 50000, 'recSalary', '月薪'],
      [day(0, 3), '支出', 15000, 'recHome', '房租'],
      [day(0, 5), '支出', 120, 'recFood', '午餐'],
      [day(0, 5), '支出', 300, 'recTransport'],
      [day(0, 8), '支出', 2500, 'recOld', '停用分類的紀錄'],
      [day(0, 9), '支出', 80, 'recGone', '找不到分類的紀錄'],
      [day(-1, 10), '收入', 800, 'recOther'],
    ].map(([EntryDate, Type, Amount, category, Note], index) => ({
      id: `recSeed${index}`,
      fields: {
        EntryDate, Type, Amount, Category: [category], ...(Note && { Note }),
        CreatedAt: `${EntryDate}T00:00:0${index}.000Z`,
      },
    }));
  }

  // 存在 sessionStorage，換頁後仍保留新增、修改的結果
  const entries = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? 'null') ?? seed();
  const save = () => sessionStorage.setItem(STORE_KEY, JSON.stringify(entries));

  // 在主控台控制：previewFake.failNext = 429、previewFake.delay = 2000、previewFake.reset()
  const control = {
    requests: [],
    delay: 100,
    failNext: 0,
    reset() {
      sessionStorage.removeItem(STORE_KEY);
      location.reload();
    },
  };
  window.previewFake = control;

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

  function handle(url, method, body) {
    const [, , , table, id] = url.pathname.split('/');
    if (table === 'Categories') return json({ records: categories });

    if (method === 'GET') {
      const month = url.searchParams.get('filterByFormula')?.match(/'(\d{4}-\d{2})'$/)?.[1];
      const records = entries
        .filter(({ fields }) => !month || fields.EntryDate.startsWith(month))
        .sort((a, b) =>
          b.fields.EntryDate.localeCompare(a.fields.EntryDate) ||
          b.fields.CreatedAt.localeCompare(a.fields.CreatedAt));
      return json({ records });
    }
    if (method === 'POST') {
      const record = {
        id: `recNew${Date.now()}`,
        fields: { ...body.fields, CreatedAt: new Date().toISOString() },
      };
      entries.push(record);
      save();
      return json(record);
    }

    const index = entries.findIndex((entry) => entry.id === id);
    if (index < 0) return json({}, 404);
    if (method === 'DELETE') {
      entries.splice(index, 1);
      save();
      return json({ id, deleted: true });
    }
    Object.assign(entries[index].fields, body.fields);
    save();
    return json(entries[index]);
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, options = {}) => {
    const href = String(input?.url ?? input);
    if (!href.startsWith(API_ROOT)) return realFetch(input, options);

    const method = options.method ?? 'GET';
    const body = options.body ? JSON.parse(options.body) : undefined;
    control.requests.push({ method, url: href, body });
    await new Promise((resolve) => setTimeout(resolve, control.delay));
    if (control.failNext) {
      const status = control.failNext;
      control.failNext = 0;
      return json({}, status);
    }
    return handle(new URL(href), method, body);
  };

  // 畫面上標示目前是假資料，避免和正式資料混淆
  document.addEventListener('DOMContentLoaded', () => {
    const badge = document.createElement('div');
    badge.textContent = '假資料預覽';
    badge.className = 'position-fixed bottom-0 start-0 m-2 badge text-bg-warning';
    document.body.append(badge);
  });
})();
