#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadSiteConfig, renderPage, escapeHtml } from './render.mjs';
import { familyPricing, skiPricing, pricingCss } from './photography-pricing.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const cfg = loadSiteConfig();
const dataPath = join(ROOT, 'data', 'family-migration-runtime.json');
if (!existsSync(dataPath)) throw new Error('請先執行 node scripts/migrate-family-from-wix.mjs');
const NON_PHOTO_ASSET_IDS = [
  '9f9316d5b3794fcf8a4fe8c684dafca9', // 8-Ways 72×72 logo
  '78aa2057f0cb42fbbaffcbc36280a64a', // transparent Wix decoration
  '0fdef751204647a3bbd7eaa2827ed4f9', // transparent Wix decoration
];
function isPortfolioPhoto(img) {
  const ref = `${img?.src || ''} ${img?.alt || ''}`;
  return !NON_PHOTO_ASSET_IDS.some((id) => ref.includes(id));
}
const pages = JSON.parse(readFileSync(dataPath, 'utf8')).map((page) => ({
  ...page,
  hasArchivedPricing: (page.paragraphs || []).some(t => /(?:NT\$|台幣|攝影費|機票.*(?:八折|優惠)|半天.*\$|全天.*\$|已含.*機票)/.test(t)),
  paragraphs: (page.paragraphs || []).map(t => String(t).split(/\n|\\n/).filter(line => !/(?:NT\$|台幣|攝影費|機票.*(?:八折|優惠)|住宿.*免費|半天.*\$|全天.*\$|第二日.*\d|第二天.*\d|已含.*機票)/.test(line)).join('\n')).filter(Boolean),
  images: (page.images || []).filter(isPortfolioPhoto),
}));
const pageMap = new Map(pages.map((p) => [p.id, p]));
const siteUrl = cfg.site.url;
const reviewEvidencePath = join(ROOT, 'src', 'pages', 'reviews-evidence.html');

function ensureDir(p) { mkdirSync(p, { recursive: true }); }
function writeRoute(route, html) {
  const clean = route.replace(/^\/+/, '');
  if (!clean) return writeFileSync(join(ROOT, 'index.html'), html, 'utf8');
  const dir = join(ROOT, clean);
  ensureDir(dir);
  writeFileSync(join(dir, 'index.html'), html, 'utf8');
}
function bread(route, title) {
  const bits = route.split('/').filter(Boolean);
  let acc = '';
  const links = ['<a href="/">首頁</a>'].concat(bits.map((b) => { acc += `/${b}`; return `<a href="${acc}/">${escapeHtml(b)}</a>`; }));
  return `<nav class="container section breadcrumb"><div class="muted">${links.join(' / ')} / <span>${escapeHtml(title)}</span></div></nav>`;
}
function statsRow(p) {
  return `<p class="container section section--flush-top muted">本頁作品照片：${p.images.length} 張｜影片：${p.videos.length} 支</p>`;
}
function gallery(p) {
  if (!p.images.length) return '<p class="muted">目前未抓到圖片，已標記待補件。</p>';
  return `<div class="gallery">${p.images.map((img, i) => `<figure class="gallery__item"><img loading="lazy" src="${img.src}" alt="${escapeHtml(p.newTitle)}｜親子寫真｜家庭攝影｜小巴老師｜第 ${i + 1} 張" width="1200" height="800"/></figure>`).join('')}</div>`;
}
function videoBlock(p) {
  if (!p.videos.length) return '<p class="muted">本頁暫無影片，請參考首頁精選影片。</p>';
  return `<div class="grid-2">${p.videos.map((v) => `<div class="embed-video"><iframe loading="lazy" src="${escapeHtml(v.embedUrl)}" title="YouTube video" allowfullscreen></iframe></div>`).join('')}</div>`;
}
function hashtags(p) { return `<p class="container section section--flush-top muted">${p.hashtags.map((h) => `# ${escapeHtml(h)}`).join(' ')}</p>`; }
function cta() {
  return `<section class="container section card card--flat cta-block"><h2 class="h2">想預約親子寫真或家庭攝影嗎？</h2><p class="muted">如果你正在規劃台灣親子旅拍、海外家庭寫真、露營團拍、生日派對或特定主題拍攝，歡迎先告訴我們拍攝地點、日期、家庭成員與想拍的風格，我們可以一起安排最適合的拍攝方式。</p><div class="hero__actions"><a class="btn btn--primary" href="${cfg.site.lineUrl}" target="_blank" rel="noopener noreferrer">LINE 預約諮詢</a><a class="btn btn--secondary" href="/pages/service-flow/">查看服務說明</a><a class="btn btn--secondary" href="/pages/faq/">查看常見問題</a></div></section>`;
}
function showcaseCards() {
  const picks = [
    'taipei', 'taichung', 'yilan', 'penghu',
    'okinawa', 'kansai', 'tokyo', 'korea',
    'grass', 'sunset', 'beach', 'underwater',
    'rain', 'generation', 'baby', 'maternity',
  ]
    .map((id) => pageMap.get(id))
    .filter(Boolean)
    .map((p) => {
      const cover = p.images[0]?.src || '/public/og-default.svg';
      const desc = (p.paragraphs?.[0] || p.newTitle).slice(0, 55);
      return `<a class="showcase-card" href="${p.newUrl}/">
  <div class="showcase-card__media"><img src="${cover}" alt="${escapeHtml(p.newTitle)}" loading="lazy" width="900" height="620"/></div>
  <div class="showcase-card__body">
    <p class="showcase-card__type">${escapeHtml(p.pageType === 'theme' ? '攝影主題/場景' : p.pageType === 'overseas' ? '海外地區' : '台灣地區')}</p>
    <h3 class="showcase-card__title">${escapeHtml(p.newTitle.split('｜')[0])}</h3>
    <p class="showcase-card__desc">${escapeHtml(desc)}…</p>
  </div>
</a>`;
    })
    .join('');
  return `<section class="container section">
  <h2 class="h2">熱門地區與主題</h2>
  <p class="muted">直接看照片風格，選你最想拍的城市或主題。</p>
  <div class="showcase-grid">${picks}</div>
</section>`;
}
function reviewsPreview() {
  const cover = '/assets/images/reviews/evidence/family-photography-testimonial-family-001-01.webp';
  return `<section class="container section">
  <div class="story-block">
    <a class="story-block__media" href="/pages/reviews/" aria-label="查看親子寫真真實客戶推薦">
      <img src="${cover}" alt="三代同堂親子旅拍客戶原始推薦與家庭合照" title="三代同堂親子旅拍真實客戶推薦" loading="lazy" decoding="async" width="1016" height="1412" style="object-position:center bottom;" />
    </a>
    <div class="story-block__body">
      <p class="showcase-card__type">21 組客人分享・4 則 Google 五星</p>
      <h2 class="h2">爸媽、親友與家庭客戶的真實推薦</h2>
      <p class="muted">拍攝好不好，不只看作品，也可以直接看客人留下的原始訊息、親子旅拍分享與公開 Google 評價。每一段回饋都有真實截圖與可閱讀文字。</p>
      <p><a class="btn btn--primary" href="/pages/reviews/">看真實客戶推薦</a></p>
    </div>
  </div>
</section>`;
}
function related(p) {
  const pool = pages.filter((x) => x.id !== p.id && x.pageType === p.pageType).slice(0, 3);
  return `<section class="container section card card--flat"><h2 class="h2">相關頁面</h2><ul class="prose">${pool.map((x) => `<li><a href="${x.newUrl}/">${escapeHtml(x.newTitle)}</a></li>`).join('')}</ul></section>`;
}
function splitParagraphs(paragraphs = []) {
  return paragraphs
    .map((t) => String(t || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .filter((t) => !/^(Facebook|Twitter|Pinterest|Tumblr|複製連結)/i.test(t))
    .filter((t) => !/商業攝影參考作品|婚禮婚紗|親子寫真旅拍爸媽推薦文方案|常見問題Q&A/.test(t))
    .filter((t) => !/旅遊業宣傳攝影|活動會議攝影|餐飲業廣告/.test(t))
    .filter((t) => (t.match(/-/g) || []).length < 8);
}
function renderContentSections(p) {
  const paras = splitParagraphs(p.paragraphs).slice(0, 18);
  if (!paras.length) {
    return `<section class="container section"><div class="card card--flat"><p class="muted">此頁面正在整理更完整內容，歡迎先看作品圖庫與影片。</p></div></section>`;
  }

  const blocks = [];
  for (let i = 0; i < paras.length; i += 3) {
    const chunk = paras.slice(i, i + 3);
    const img = p.images[(i + 1) % Math.max(1, p.images.length)]?.src;
    const title = `${p.newTitle.split('｜')[0]}重點 ${Math.floor(i / 3) + 1}`;
    const prose = chunk.map((t) => `<p>${escapeHtml(t)}</p>`).join('');

    if (img && i % 2 === 0) {
      blocks.push(`<section class="container section section--tight"><div class="story-block">
  <div class="story-block__media"><img src="${img}" alt="${escapeHtml(p.newTitle)}｜小巴老師親子寫真" loading="lazy" width="1200" height="800" /></div>
  <div class="story-block__body"><h2 class="h2">${escapeHtml(title)}</h2><div class="prose">${prose}</div></div>
</div></section>`);
    } else {
      blocks.push(`<section class="container section section--tight"><div class="card card--flat">
  <h2 class="h2">${escapeHtml(title)}</h2>
  <div class="prose">${prose}</div>
</div></section>`);
    }
  }

  const highlights = p.hashtags?.slice(0, 6) || [];
  const highlightCard = highlights.length
    ? `<section class="container section section--tight"><div class="feature-chips">
      ${highlights.map((h) => `<span class="tag"># ${escapeHtml(h)}</span>`).join('')}
    </div></section>`
    : '';
  return `${highlightCard}${blocks.join('\n')}`;
}
function conciseSummary(paragraphs = [], fallback = '') {
  const cleaned = paragraphs
    .map((t) => String(t || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    // 濾掉很像舊站導覽串接文字的內容
    .filter((t) => !/方案.*方案.*方案/.test(t))
    .filter((t) => (t.match(/\//g) || []).length < 6)
    .filter((t) => !/商業攝影參考作品|婚禮婚紗|親子寫真旅拍爸媽推薦文方案|常見問題Q&A/.test(t))
    .filter((t) => !/旅遊業宣傳攝影|活動會議攝影|餐飲業廣告/.test(t))
    .filter((t) => t.length >= 22);
  const picked = cleaned.find((t) => t.length <= 90) || cleaned.find((t) => t.length <= 130) || fallback;
  if (!picked) return '';
  return picked.length > 100 ? `${picked.slice(0, 100).trim()}...` : picked;
}

function buildStandardPage(p) {
  const desc = conciseSummary(p.paragraphs, `${p.newTitle.split('｜')[0]}，精選親子寫真與家庭攝影內容。`);
  const hero = p.images[0]?.src || '/public/og-default.svg';
  const body = `${bread(p.newUrl, p.newTitle)}
<section class="hero hero--medium hero--edge"><div class="hero__bg" style="background-image:url('${hero}')"></div><div class="hero__overlay"></div><div class="hero__inner"><h1 class="hero__title">${escapeHtml(p.newTitle)}</h1><p class="hero__sub">${escapeHtml(desc)}</p><div class="hero__actions"><a class="btn btn--primary" href="${cfg.site.lineUrl}" target="_blank" rel="noopener noreferrer">LINE 預約</a><a class="btn btn--secondary" href="/pages/service-flow/">查看服務流程</a></div></div></section>
${statsRow(p)}
${p.hasArchivedPricing?`<div class="container"><style>${pricingCss}</style>${p.pageType==='overseas'?familyPricing('overseas'):familyPricing()}${/雪|滑雪/.test(p.newTitle)?skiPricing():''}</div>`:''}
${renderContentSections(p)}
<section class="container section"><h2 class="h2">作品圖庫</h2>${gallery(p)}</section>
<section class="container section"><h2 class="h2">影片</h2>${videoBlock(p)}</section>
${related(p)}
${cta()}
${hashtags(p)}`;
  const html = renderPage(cfg, { title: `${p.newTitle}｜小巴老師親子寫真`, description: desc.slice(0, 140), canonical: `${siteUrl}${p.newUrl}/`, body, ogImage: hero });
  return p.id === 'faq'
    ? html.replace('</head>', `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.paragraphs.slice(0, 12).map((q, i) => ({ '@type': 'Question', name: `常見問題 ${i + 1}`, acceptedAnswer: { '@type': 'Answer', text: q } })) })}</script>\n</head>`)
    : html;
}

function buildHome() {
  const p = pageMap.get('home');
  let hubHomeInject = '';
  try {
    const hp = join(ROOT, 'data', 'hub-home-inject.html');
    if (existsSync(hp)) hubHomeInject = readFileSync(hp, 'utf8');
  } catch {
    hubHomeInject = '';
  }
  const body = `<section class="hero hero--feature hero--edge"><div class="hero__bg" style="background-image:url('${p.images[0]?.src || '/public/og-default.svg'}')"></div><div class="hero__overlay"></div><div class="hero__inner"><h1 class="hero__title">親子寫真｜台灣包車、海外旅拍、家庭攝影作品集</h1><p class="hero__sub">小巴老師以全外拍自然互動風格，陪家庭邊玩邊拍。從台灣包車旅拍到日本、韓國、新加坡、澳洲等海外親子寫真，讓家庭照像風景明信片一樣自然、有故事。</p><div class="hero__actions"><a class="btn btn--primary" href="/services/">查看服務方案與價格</a><a class="btn btn--secondary" href="/taiwan/">看台灣拍攝作品</a><a class="btn btn--secondary" href="/overseas/">看海外旅拍作品</a><a class="btn btn--secondary" href="${cfg.site.lineUrl}" target="_blank" rel="noopener noreferrer">LINE 預約諮詢</a></div></div></section>
${statsRow(p)}
<section class="container section"><h2 class="h2">核心賣點</h2><div class="grid-2"><div class="card card--flat"><h3 class="h3">全外拍自然互動風格</h3></div><div class="card card--flat"><h3 class="h3">台灣包車親子旅拍</h3></div><div class="card card--flat"><h3 class="h3">50 趟以上海外旅拍</h3></div><div class="card card--flat"><h3 class="h3">照片全給 / 微電影 MV</h3></div></div></section>
<section class="container section"><h2 class="h2">精選影片</h2>${videoBlock(p)}<p><a href="https://www.youtube.com/playlist?list=PLlcWeCGlTvTTEDlFy5fNEjOKzUt5gBzVM" target="_blank" rel="noopener noreferrer">查看更多親子旅拍影片</a></p></section>
<section class="container section"><h2 class="h2">價格與方案摘要</h2><div class="prose"><p>台灣旅拍：半天 NT$6,800、NT$8,800、NT$9,800；全天 NT$14,800。海外旅拍：每日 NT$14,800，機票、住宿等拍攝相關費用另計、實報實銷。成品照片檔案全給，可搭配微電影 MV。</p></div></section>
${showcaseCards()}
${hubHomeInject}
${reviewsPreview()}
<section class="container section card card--flat"><h2 class="h2">入口導覽</h2><ul class="prose"><li><a href="/services/">服務方案（Hub）</a></li><li><a href="/taiwan/">台灣拍攝地區</a></li><li><a href="/overseas/">海外旅拍地區</a></li><li><a href="/themes/">主題分類</a></li><li><a href="/works/">作品案例</a></li><li><a href="/articles/">拍攝文章</a></li><li><a href="/pages/reviews/">爸媽推薦</a></li><li><a href="/faq/">常見問題</a></li><li><a href="/pages/about-ba-wei/">關於小巴老師（完整）</a></li></ul></section>
${cta()}
${hashtags(p)}`;
  return renderPage(cfg, {
    title: '親子寫真｜台灣包車、海外旅拍、家庭攝影作品集｜小巴老師',
    description: '小巴老師以全外拍自然互動風格，提供台灣包車親子旅拍與海外家庭攝影。照片全給，可搭配微電影 MV。',
    canonical: `${siteUrl}/`,
    body,
    ogImage: p.images[0]?.src || '/public/og-default.svg',
  });
}

function buildIndexPage(id, title, intro, filterFn) {
  const rows = pages.filter(filterFn);
  const cards = rows.map((p) => `<a class="pcard" href="${p.newUrl}/"><div class="pcard__media"><img src="${p.images[0]?.src || '/public/og-default.svg'}" alt="${escapeHtml(p.newTitle)}" loading="lazy" width="640" height="420"></div><div class="pcard__body"><h3 class="pcard__title">${escapeHtml(p.newTitle)}</h3><p class="muted">照片 ${p.images.length} 張｜影片 ${p.videos.length} 支</p></div></a>`).join('');
  const itemList = `<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: title,
    description: intro,
    numberOfItems: rows.length,
    itemListElement: rows.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: p.newTitle,
      url: `${siteUrl}${p.newUrl}/`,
    })),
  })}</script>`;
  const body = `${itemList}${bread(id, title)}<section class="container section"><h1 class="h1">${escapeHtml(title)}</h1><p class="muted">${escapeHtml(intro)}</p></section><p class="container section section--flush-top muted">本頁收錄 ${rows.length} 個拍攝地點或主題，共 ${rows.reduce((a,b)=>a+b.images.length,0)} 張作品照片、${rows.reduce((a,b)=>a+b.videos.length,0)} 支影片。</p><section class="container section section--flush-top"><div class="grid-2">${cards}</div></section>${cta()}${hashtags({ hashtags: ['親子寫真', '家庭攝影', '小巴老師'] })}`;
  return renderPage(cfg, { title: `${title}｜小巴老師親子寫真`, description: intro, canonical: `${siteUrl}${id}/`, body, ogImage: rows[0]?.images[0]?.src || '/public/og-default.svg' });
}

const rendered = [];
for (const p of pages) {
  if (p.id === 'home') continue;
  if (p.id === 'works' || p.id === 'client' || p.id === 'overseas-index' || p.id === 'themes-index') continue;
  if (p.newUrl === '/pages/reviews') continue;
  writeRoute(p.newUrl, buildStandardPage(p));
  rendered.push(p.newUrl);
}
if (existsSync(reviewEvidencePath)) {
  writeRoute('/pages/reviews', readFileSync(reviewEvidencePath, 'utf8'));
  rendered.push('/pages/reviews');
}
writeRoute('/', buildHome());
writeRoute('/taiwan', buildIndexPage('/taiwan', '台灣親子旅拍地點', '整理台北、桃園、新竹、台中、宜蘭、花蓮、澎湖與南台灣等親子寫真拍攝地點，直接比較不同場景的家庭攝影作品。', (p) => p.pageType === 'taiwan'));
writeRoute('/overseas', buildIndexPage('/overseas', '海外旅拍', '日本、韓國、新加坡、澳洲等地區的親子旅拍作品整理。', (p) => p.pageType === 'overseas' && p.id !== 'overseas-index'));
writeRoute('/themes', buildIndexPage('/themes', '主題分類', '依拍攝風格與情境瀏覽完整親子寫真作品。', (p) => p.pageType === 'theme' && p.id !== 'themes-index'));
writeRoute('/client', renderPage(cfg, { title: '客戶分享頁說明｜小巴老師', description: '此頁不提供公開查詢，請使用攝影師提供的專屬連結。', canonical: `${siteUrl}/client/`, body: `<section class="container section"><h1 class="h1">客戶分享頁說明</h1><p class="muted">此頁不提供公開查詢。已預約客戶請使用攝影師提供的專屬連結進入合約確認與作品交件頁。</p><p class="muted">如找不到連結，請直接聯絡小巴老師補發。</p></section>`, ogImage: '/public/og-default.svg' }));

const redirects = [
  '/about-ba-wei /about/ 301', '/about-ba-wei/ /about/ 301',
  '/family-taipei /taiwan/taipei 301', '/family-studio /taiwan/studio 301', '/family-tamsui /taiwan/tamsui 301',
  '/family-taoyuan /taiwan/taoyuan 301', '/family-hsinchu /taiwan/hsinchu 301', '/family-taichung /taiwan/taichung 301',
  '/family-yilan /taiwan/yilan 301', '/family-penghu /taiwan/penghu 301', '/family-camping /taiwan/camping 301',
  '/family-birthday /taiwan/birthday 301', '/family-railway /taiwan/railway 301', '/family-farm /taiwan/farm 301',
  '/family-japan-winter /overseas/japan-winter 301', '/family-hokkaido /overseas/hokkaido 301', '/family-okinawa /overseas/okinawa 301',
  '/family-tokyo /overseas/tokyo 301', '/family-kansai /overseas/kansai 301', '/family-southeast-asia /overseas/cebu-bali 301',
  '/family-australia /overseas/australia 301', '/family-korea /overseas/korea 301', '/family-generation /themes/generation 301',
  '/maternity /themes/maternity 301', '/family-faq /pages/faq 301', '/family-reviews /pages/reviews 301',
  '/reviews /pages/reviews/ 301', '/reviews/ /pages/reviews/ 301',
];
ensureDir(join(ROOT, 'public'));
writeFileSync(join(ROOT, 'public', '_redirects'), redirects.join('\n') + '\n', 'utf8');
writeFileSync(join(ROOT, '_redirects'), redirects.join('\n') + '\n', 'utf8');

const urls = new Set(['/', '/taiwan', '/overseas', '/themes', '/client', ...rendered]);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...urls].map((u) => `<url><loc>${escapeHtml(`${siteUrl}${u}/`.replace(/\/+$/, '/'))}</loc><changefreq>weekly</changefreq></url>`).join('\n')}\n</urlset>`;
writeFileSync(join(ROOT, 'sitemap.xml'), sitemap, 'utf8');
console.log(`family migration pages rendered: ${urls.size}`);
