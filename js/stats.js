// 分析頁：當月收入與支出合計，以及支出依分類的甜甜圈圖與佔比表
import {
  renderNavbar, requireSettings, createMonthSwitcher, createMonthLoader, createElement,
  formatAmount, formatPercent, loadCategories,
} from './common.js';
import { listEntries } from './airtable.js';
import { summarize, categoryBreakdown } from './ledger.js';

// 圖表色盤（見 docs/PRD.md），順序固定（相鄰顏色對色覺異常者仍可分辨）
const PALETTE = [
  '#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948',
];
// 未分類，以及超出色盤的分類
const OTHER_COLOR = '#898781';

const content = document.querySelector('#content');
const summary = document.querySelector('#summary');
let chart;

// 顏色跟著分類走（依下拉選單順序分配，停用的排最後），切換月份不會換色
// categories 讀回時已依 SortOrder 排序，這裡只把停用的移到最後
function categoryColors(categories) {
  const ordered = categories
    .filter(({ type }) => type === '支出')
    .sort((a, b) => a.disabled - b.disabled);
  return new Map(ordered.map(({ id }, index) => [id, PALETTE[index] ?? OTHER_COLOR]));
}

function clearPage() {
  chart?.destroy();
  chart = undefined;
  // 讀取中只隱藏合計卡片、保留位置，版面才不會跳動
  summary.classList.add('invisible');
}

function createChart(canvas, rows, colors) {
  return new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: rows.map(({ name }) => name),
      datasets: [{
        data: rows.map(({ amount }) => amount),
        backgroundColor: colors,
        borderColor: '#fff',
        borderWidth: 2,
      }],
    },
    options: {
      maintainAspectRatio: false,
      // 系統要求減少動態效果時不播放動畫
      ...(matchMedia('(prefers-reduced-motion: reduce)').matches && { animation: false }),
      plugins: {
        // 下方表格有色點，作為圖例
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ({ dataIndex }) => {
              const { amount, ratio } = rows[dataIndex];
              return `${formatAmount(amount)} 元（${formatPercent(ratio)}）`;
            },
          },
        },
      },
    },
  });
}

function createTable(rows, colors) {
  const table = createElement('table', 'table align-middle tabular-nums');
  // 標題只給螢幕報讀軟體
  const caption = createElement('caption', 'visually-hidden', '支出分類的金額與佔比');
  const headRow = createElement('tr');
  const headers = [['分類', ''], ['金額', 'text-end'], ['佔比', 'text-end']].map(([text, className]) => {
    const cell = createElement('th', className, text);
    cell.scope = 'col';
    return cell;
  });
  headRow.append(...headers);
  const head = createElement('thead');
  head.append(headRow);

  const body = createElement('tbody');
  rows.forEach(({ name, amount, ratio }, index) => {
    const dot = createElement('span', 'color-dot me-2');
    dot.style.backgroundColor = colors[index];
    dot.setAttribute('aria-hidden', 'true');
    const nameCell = createElement('th', 'fw-normal text-break');
    nameCell.scope = 'row';
    nameCell.append(dot, name);
    const row = createElement('tr');
    row.append(
      nameCell,
      createElement('td', 'text-end text-nowrap', formatAmount(amount)),
      createElement('td', 'text-end text-nowrap', formatPercent(ratio)),
    );
    body.append(row);
  });

  table.append(caption, head, body);
  return table;
}

function renderMonth([categories, entries]) {
  const { income, expense } = summarize(entries);
  document.querySelector('#income').textContent = formatAmount(income);
  document.querySelector('#expense').textContent = formatAmount(expense);
  summary.classList.remove('invisible');

  const rows = categoryBreakdown(entries, categories);
  if (rows.length === 0) {
    content.replaceChildren(
      createElement('p', 'text-center text-body-secondary py-5', '這個月還沒有支出'),
    );
    return;
  }

  const colorById = categoryColors(categories);
  const colors = rows.map(({ categoryId }) => colorById.get(categoryId) ?? OTHER_COLOR);
  const table = createTable(rows, colors);

  // 圖表與表格放在同一張卡片
  const card = createElement('div', 'card');
  const cardBody = createElement('div', 'card-body');
  card.append(cardBody);

  // Chart.js 從 CDN 載入失敗時仍顯示表格
  if (!window.Chart) {
    cardBody.append(table);
    content.replaceChildren(
      createElement('div', 'alert alert-warning', '圖表元件載入失敗，請重新整理頁面'),
      card,
    );
    return;
  }
  const chartBox = createElement('div', 'chart-box mb-3');
  const canvas = createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '支出分類分布圖，數值列在下方表格');
  chartBox.append(canvas);
  cardBody.append(chartBox, table);
  content.replaceChildren(card);
  chart = createChart(canvas, rows, colors);
}

if (requireSettings()) {
  renderNavbar('stats');
  const loadMonth = createMonthLoader({
    container: content,
    onStart: clearPage,
    load: (month) => Promise.all([loadCategories(), listEntries(month)]),
    render: renderMonth,
  });
  createMonthSwitcher(document.querySelector('#monthSwitcher'), loadMonth);
}
