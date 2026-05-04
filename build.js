const fs = require('fs');
const path = require('path');
const marked = require('marked');
const fm = require('front-matter');

const POSTS_DIR = path.join(__dirname, 'posts');
const OUTPUT_DIR = path.join(__dirname, 'dist');
const SITE_TITLE = 'Data Science Notebook';

marked.setOptions({ mangle: false, headerIds: true });

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function rmDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

function slugify(filename) {
  return path
    .basename(filename, path.extname(filename))
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

function escapeHtml(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function parseFrontMatter(raw) {
  if (!raw.startsWith('---')) return { attributes: {}, body: raw };
  try {
    const parsed = fm(raw);
    return { attributes: parsed.attributes || {}, body: parsed.body || '' };
  } catch {
    return { attributes: {}, body: raw };
  }
}

function extractTitleFromBody(md) {
  const m = md.match(/^#\s+(.+)\s*$/m);
  return m ? m[1].trim() : '';
}

// used ONLY for cards/listings
function extractFirstImage(md) {
  const m = md.match(/!\[[^\]]*]\(([^)]+)\)/);
  return m?.[1]?.trim() || '';
}

function stripToText(md) {
  let s = md.replace(/```[\s\S]*?```/g, ' ');
  s = s.replace(/`[^`]*`/g, ' ');
  s = s.replace(/^#{1,6}\s+/gm, '');
  s = s.replace(/!\[[^\]]*]\([^)]+\)/g, ' ');
  s = s.replace(/\[[^\]]*]\([^)]+\)/g, ' ');
  s = s.replace(/[*_~>#-]/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function excerpt(md, max = 180) {
  const t = stripToText(md);
  if (t.length <= max) return t;
  return t.slice(0, max - 1).trimEnd() + '…';
}

function layout({ title, content, assetBase }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} | ${escapeHtml(SITE_TITLE)}</title>
  <meta name="color-scheme" content="light dark">
  <link rel="stylesheet" href="${assetBase}/style.css">
</head>
<body>
  <nav class="navbar">
    <a href="${assetBase}/index.html" class="logo">DS Notebook</a>
    <div class="nav-links">
      <a href="${assetBase}/index.html">Home</a>
      <a href="${assetBase}/about.html">About</a>
      <a href="${assetBase}/blogs.html">Blogs</a>
      <button id="darkToggle" aria-label="Toggle dark mode" title="Toggle dark mode">🌓</button>
    </div>
  </nav>

  <main class="container">
    ${content}
  </main>

  <footer class="footer">
    <p>© ${new Date().getFullYear()} Data Science Notebook</p>
  </footer>

  <script src="${assetBase}/script.js" defer></script>
</body>
</html>`;
}

function cardHtml(p, href) {
  const media = p.cardImage
    ? `<div class="card-media"><img src="${escapeHtml(p.cardImage)}" alt="${escapeHtml(p.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>`
    : `<div class="card-media placeholder" aria-hidden="true"></div>`;

  return `<article class="card" data-title="${escapeHtml(p.title.toLowerCase())}">
    ${media}
    <div class="card-body">
      <h3>${escapeHtml(p.title)}</h3>
      <div class="date">${escapeHtml(p.date || '')}</div>
      <p class="excerpt">${escapeHtml(p.excerpt)}</p>
      <a class="read-more" href="${href}">Read →</a>
    </div>
  </article>`;
}

function buildHome(posts) {
  const featured = posts.slice(0, 3).map(p => cardHtml(p, `blog/${p.slug}.html`)).join('');
  const content = `
<section class="hero">
  <h1>Data Science Notebook</h1>
  <p>Exploring patterns, code, and insights from the world of data.</p>
</section>
<section class="section-head">
  <h2>Latest Posts</h2>
  <a class="section-link" href="blogs.html">View all →</a>
</section>
<section class="grid">${featured}</section>
`;
  fs.writeFileSync(path.join(OUTPUT_DIR, 'index.html'), layout({ title: 'Home', content, assetBase: '.' }));
}

function buildAbout() {
  const content = `
<header class="page-head">
  <h1>About</h1>
  <p class="lead">Markdown in <code>posts/</code> → static HTML in <code>dist/</code>.</p>
</header>
<div class="prose">
  <p>Add new <code>.md</code> files to <code>posts/</code> and run <code>npm run build</code>. They appear automatically.</p>
</div>
`;
  fs.writeFileSync(path.join(OUTPUT_DIR, 'about.html'), layout({ title: 'About', content, assetBase: '.' }));
}

function buildBlogs(posts) {
  const cards = posts.map(p => cardHtml(p, `blog/${p.slug}.html`)).join('');
  const content = `
<header class="page-head">
  <h1>All Blog Posts</h1>
  <p class="lead">Search by title.</p>
</header>
<input id="searchInput" type="text" placeholder="Search posts…" autocomplete="off" aria-label="Search posts">
<section class="grid blog-grid">${cards}</section>
`;
  fs.writeFileSync(path.join(OUTPUT_DIR, 'blogs.html'), layout({ title: 'Blogs', content, assetBase: '.' }));
}

function buildPost(p) {
  // IMPORTANT: post page renders ONLY markdown body (no injected hero/title/image)
  // This prevents duplicates, even if markdown already contains title/image.
  const html = marked.parse(p.body);

  // Add a guaranteed working YouTube link under any YouTube iframe (fallback)
  const htmlWithFallback = html.replace(/<iframe[^>]*src=["']([^"']+)["'][\s\S]*?<\/iframe>/gi, (m, src) => {
    const watch = src.includes('/embed/')
      ? `https://www.youtube.com/watch?v=${src.split('/embed/')[1].split(/[?&"]/)[0]}`
      : src;
    return `${m}
<p class="video-link"><a href="${watch}" target="_blank" rel="noopener noreferrer">Watch video on YouTube</a></p>`;
  });

  const content = `<article class="prose post">
${htmlWithFallback}
</article>
<p class="backlink"><a href="../blogs.html">← All Blogs</a></p>`;

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'blog', `${p.slug}.html`),
    layout({ title: p.title, content, assetBase: '..' })
  );
}

/* ---------- Build ---------- */
rmDir(OUTPUT_DIR);
ensureDir(OUTPUT_DIR);
ensureDir(path.join(OUTPUT_DIR, 'blog'));

if (!fs.existsSync(POSTS_DIR)) {
  console.error(`❌ Missing posts folder: ${POSTS_DIR}`);
  process.exit(1);
}

const files = fs.readdirSync(POSTS_DIR).filter(f => f.toLowerCase().endsWith('.md'));
if (files.length === 0) {
  console.error(`❌ No .md files found in ${POSTS_DIR}`);
  process.exit(1);
}

const posts = files.map((file) => {
  const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf-8');
  const { attributes, body } = parseFrontMatter(raw);

  const title = String(attributes.title || '').trim() || extractTitleFromBody(body) || slugify(file);
  const dateRaw = attributes.date || '';
  const date = formatDate(dateRaw);

  // Used ONLY on cards
  const cardImage = (typeof attributes.image === 'string' && attributes.image.trim())
    ? attributes.image.trim()
    : extractFirstImage(body);

  return {
    slug: slugify(file),
    title,
    dateRaw,
    date,
    excerpt: excerpt(body),
    cardImage,
    body
  };
});

posts.sort((a, b) => {
  const da = a.dateRaw ? new Date(a.dateRaw).getTime() : 0;
  const db = b.dateRaw ? new Date(b.dateRaw).getTime() : 0;
  return (db - da) || a.title.localeCompare(b.title);
});

buildHome(posts);
buildAbout();
buildBlogs(posts);
posts.forEach(buildPost);

// Copy assets
fs.copyFileSync(path.join(__dirname, 'style.css'), path.join(OUTPUT_DIR, 'style.css'));
fs.copyFileSync(path.join(__dirname, 'script.js'), path.join(OUTPUT_DIR, 'script.js'));

console.log(`✅ Built successfully: ${posts.length} post(s).`);