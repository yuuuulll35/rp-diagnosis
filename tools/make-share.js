const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright');

const SITE = 'https://yuuuulll35.github.io/rp-diagnosis/';
const ROOT = path.join(__dirname, '..');
const ctx = {};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js/data.js'), 'utf8') + ';this.TYPES = TYPES;', ctx);
const TYPES = ctx.TYPES;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function page(code, T) {
  const title = `내 채팅 로그에서 「${T.name}」가 부화했대`;
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" type="image/png" href="../../favicon.png">
<meta name="description" content="${esc(T.sub)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="EGG LOG">
<meta property="og:url" content="${SITE}s/${code}/">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(T.sub)}">
<meta property="og:image" content="${SITE}og/${code}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}og/${code}.png">
<script>location.replace('../../' + location.hash);</script>
</head>
<body><a href="../../">EGG LOG 열기</a></body>
</html>
`;
}

(async () => {
  fs.mkdirSync(path.join(ROOT, 'og'), { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  for (const code of ['default', ...Object.keys(TYPES)]) {
    await p.goto(`http://localhost:8765/tools/og.html?t=${code}`);
    await p.waitForSelector('body[data-ready]');
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(ROOT, 'og', `${code}.png`) });
    if (TYPES[code]) {
      fs.mkdirSync(path.join(ROOT, 's', code), { recursive: true });
      fs.writeFileSync(path.join(ROOT, 's', code, 'index.html'), page(code, TYPES[code]));
    }
  }
  await b.close();
  console.log('ok');
})();
