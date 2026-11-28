// 假資料預覽伺服器：提供網站檔案，並在每個頁面的程式之前插入 preview-fake.js
// 用法見 docs/agents/preview-testing.md；正式網站不會用到這個檔案
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = 3001;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = normalize(join(ROOT, pathname === '/' ? 'index.html' : decodeURIComponent(pathname)));
  const type = TYPES[extname(file)];
  if (!file.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep) || !type) {
    response.writeHead(404).end('找不到檔案');
    return;
  }

  let body;
  try {
    body = await readFile(file, 'utf8');
  } catch {
    response.writeHead(404).end('找不到檔案');
    return;
  }

  const headers = { 'Content-Type': type, 'Cache-Control': 'no-store' };
  if (extname(file) === '.html') {
    // 第二道防線：即使攔截腳本沒有生效，瀏覽器也不允許連到 Airtable
    headers['Content-Security-Policy'] = "connect-src 'self'";
    if (!/<head[^>]*>/i.test(body)) {
      response.writeHead(500).end('頁面沒有 <head>，無法插入假資料腳本');
      return;
    }
    body = body.replace(/<head[^>]*>/i, '$&\n  <script src="/tests/preview-fake.js"></script>');
  }
  response.writeHead(200, headers).end(body);
}).listen(PORT, '127.0.0.1', () => {
  console.log(`假資料預覽：http://localhost:${PORT}/`);
});
