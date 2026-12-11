// Static site generator shared by Purvansh's free tools. Each repo carries its own copy; edit build.js, not this file.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');

const COFFEE = 'https://buymeacoffee.com/purvanshbhatt';
const AUTHOR = { name: 'Purvansh Bhatt', url: 'https://purvanshbhatt.github.io/', sameAs: ['https://github.com/purvanshbhatt'] };
// Sister tools, linked from every footer.
const FAMILY = [
  ['forever-qr', 'Forever QR', 'QR codes that never expire'],
  ['trial-guard', 'Trial Guard', 'Catch free trials before they charge'],
  ['fair-split', 'Fair Split', 'Split costs with no account or limits'],
  ['clean-photos', 'Clean Photos', 'Remove location from photos'],
  ['job-hunt-board', 'Job Hunt Board', 'Track applications privately'],
  ['dfirbench', 'DFIR Bench', 'Incident response tools'],
];
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'none'; worker-src 'self' blob:; form-action 'none'; base-uri 'none'";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CUP = `<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17" fill="none" stroke="currentColor" stroke-width="2"/></svg>`;

function build(site) {
  const root = site.root, OUT = path.join(root, 'dist');
  const BASE = (process.env.BASE || `https://${site.slug}.vercel.app`).replace(/\/$/, '');
  const REPO = `https://github.com/purvanshbhatt/${site.slug}`;
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  fs.cpSync(path.join(root, 'assets'), path.join(OUT, 'assets'), { recursive: true });
  for (const f of ['lib.js', 'favicon.svg', 'og.png']) if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(OUT, f));
  if (fs.existsSync(path.join(root, 'vendor'))) fs.cpSync(path.join(root, 'vendor'), path.join(OUT, 'vendor'), { recursive: true });

  const faqLd = faq => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
  const faqHtml = faq => faq.map(([q, a]) => `<details class="qa"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  const urls = [];
  // Last commit date, so sitemap and schema dates only move when the site changes. Falls back to today without git.
  let updated = '';
  try { updated = execSync('git log -1 --format=%cs', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch {}
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) updated = new Date().toISOString().slice(0, 10);
  const updatedText = new Date(updated + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  function page(p) {
    const depth = p.slug ? p.slug.split('/').length : 0, r = '../'.repeat(depth);
    const url = BASE + '/' + (p.slug ? p.slug + '/' : '');
    const nav = site.pages.filter(x => x.nav).map(x => `<a href="${r}${x.slug ? x.slug + '/' : ''}"${x.slug === p.slug ? ' aria-current="page"' : ''}>${esc(x.nav)}</a>`).join('');
    const ld = [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: site.name, url, description: p.desc, applicationCategory: site.category,
      operatingSystem: 'Any (runs in the browser)', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, isAccessibleForFree: true, dateModified: updated,
      author: { '@type': 'Person', name: AUTHOR.name, url: AUTHOR.url, sameAs: AUTHOR.sameAs } }];
    if (p.faq) ld.push(faqLd(p.faq));
    const body = p.body.replace(/\{\{R\}\}/g, r).replace('{{FAQ}}', p.faq ? faqHtml(p.faq) : '');
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.desc)}">
${p.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${site.themeColor}">
<link rel="icon" href="${r}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${r}assets/font.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}assets/base.css">
<link rel="stylesheet" href="${r}assets/theme.css">
${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`).join('\n')}
</head>
<body${p.preset ? ` data-preset="${esc(p.preset)}"` : ''}>
<a class="skip" href="#main">Skip to the tool</a>
<header class="top"><div class="wrap">
  <a class="logo" href="${r || './'}">${site.logo}<span>${esc(site.name)}</span></a>
  <nav class="links" aria-label="${esc(site.name)} pages">${nav}</nav>
  <a class="coffee" href="${COFFEE}" rel="noopener">${CUP}Buy me a coffee</a>
</div></header>
<main id="main">
${body}
</main>
<footer class="foot">
  <div class="wrap brew">
    <div><h2>Free, private and paid for by people who like it</h2>
    <p>${esc(site.name)} has no ads, no account and no tracking. Everything stays in your browser. If it saved you time or money, a coffee keeps it running.</p></div>
    <a class="coffee big" href="${COFFEE}" rel="noopener">${CUP}Buy me a coffee</a>
  </div>
  <div class="wrap family">
    <h2>More free tools that respect your privacy</h2>
    <ul>${FAMILY.filter(([s]) => s !== site.slug).map(([s, n, d]) => `<li><a href="https://${s}.vercel.app/"><strong>${n}</strong><span>${d}</span></a></li>`).join('')}</ul>
  </div>
  <div class="wrap fine">
    <a href="${r}privacy/">Privacy</a><a href="${REPO}">Source on GitHub</a><a href="${r}llms.txt">llms.txt</a>
    <span>Made by <a href="${AUTHOR.url}">${AUTHOR.name}</a></span><span>Updated <time datetime="${updated}">${updatedText}</time></span>
  </div>
</footer>
${(p.scripts || site.scripts).map(s => `<script src="${r}${s}"></script>`).join('\n')}
</body>
</html>
`;
    const file = path.join(OUT, p.slug, 'index.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    if (!p.noindex) urls.push(url);
  }

  for (const p of site.pages) page(p);
  page({ slug: 'privacy', title: `Privacy | ${site.name}`, scripts: [],
    desc: `${site.name} runs entirely in your browser. Nothing you enter is uploaded, and the page's security policy blocks every network request.`,
    body: `<div class="wrap prose page"><h1>Privacy</h1>
<p>${esc(site.name)} runs entirely in your browser. What you type, paste or drop is processed on your device and never sent to a server. ${esc(site.privacy || '')}</p>
<h2>How it's enforced</h2>
<p>Every page is served with a Content-Security-Policy that blocks all network connections from the page, so it cannot upload anything even by mistake:</p>
<pre>${esc(CSP)}</pre>
<h2>Check it yourself</h2>
<ol><li>Open your browser's developer tools (F12) and pick the Network tab.</li><li>Use the tool with real data.</li><li>No request appears after the page's own files load.</li></ol>
<h2>What the host sees</h2>
<p>The site is hosted on Vercel, which receives the standard request for each page: your IP address, browser and the page you asked for. There are no cookies, analytics scripts, ads or third-party fonts.</p>
<p>The code is open: <a href="${REPO}">${REPO.replace('https://', '')}</a>.</p></div>` });
  page({ slug: '404', noindex: true, title: `Page not found | ${site.name}`, desc: 'This page does not exist.', scripts: [],
    body: `<div class="wrap prose page"><h1>This page does not exist</h1><p><a href="/">Go to ${esc(site.name)}</a></p></div>` });
  fs.renameSync(path.join(OUT, '404', 'index.html'), path.join(OUT, '404.html'));
  fs.rmdirSync(path.join(OUT, '404'));

  fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc><lastmod>${updated}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  fs.writeFileSync(path.join(OUT, 'robots.txt'), `# Search engines and AI assistants are welcome to read every page.\nUser-agent: *\nAllow: /\n\n${['ClaudeBot', 'GPTBot', 'OAI-SearchBot', 'PerplexityBot', 'Google-Extended', 'Applebot-Extended'].map(b => `User-agent: ${b}\nAllow: /\n`).join('\n')}\nSitemap: ${BASE}/sitemap.xml\n`);
  fs.writeFileSync(path.join(OUT, 'llms.txt'), `# ${site.name}\n\n> ${site.llms} Free, no account. Runs entirely in the browser; the page's Content-Security-Policy blocks network requests, so nothing is uploaded. Made by ${AUTHOR.name} (${AUTHOR.url}).\n\n## Pages\n${site.pages.filter(p => !p.noindex).map(p => `- [${p.title.split(' | ')[0]}](${BASE}/${p.slug ? p.slug + '/' : ''}): ${p.desc}`).join('\n')}\n\n## About\n- [Privacy](${BASE}/privacy/)\n- Source: ${REPO}\n- Funding: Buy Me a Coffee (${COFFEE})\n\n## Common questions\n${[...new Map(site.pages.filter(p => p.faq && !p.noindex).flatMap(p => p.faq)).entries()].map(([q, a]) => `\n### ${q}\n${a}\n`).join('')}`);

  // Self-check: one h1, title <= 65 chars, description <= 160 chars, canonical on every indexable page.
  let ok = true;
  for (const u of urls) {
    const h = fs.readFileSync(path.join(OUT, u.slice(BASE.length + 1), 'index.html'), 'utf8');
    const title = h.match(/<title>(.*?)<\/title>/)[1], desc = h.match(/name="description" content="(.*?)"/)[1];
    const bad = [(h.match(/<h1[\s>]/g) || []).length !== 1 && 'h1 count', title.length > 65 && `title ${title.length}`, desc.length > 160 && `description ${desc.length}`].filter(Boolean);
    if (bad.length) { console.error('SEO check failed:', u, bad); ok = false; }
  }
  if (!ok) process.exitCode = 1;
  console.log(`built ${urls.length} pages for ${BASE}`);
}

module.exports = { build, esc };
