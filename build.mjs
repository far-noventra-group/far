// FAR Noventra Group — static site generator. Run: node build.mjs  (output: ./public)
import fs from 'node:fs';
import path from 'node:path';

const J = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const site = J('site.json'), ventures = J('ventures.json'), areas = J('areas.json'), news = J('news.json'), projects = J('projects.json'), achievements = J('achievements.json'), events = J('events.json');
const SITE_URL = (process.env.SITE_URL || site.siteUrl).replace(/\/$/, '');
const YEAR = new Date().getFullYear();
const OUT = 'public';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const DEFAULTS = {};
const E = (key, text, tag = 'span', attrs = '') => { DEFAULTS[key] = text; return `<${tag} data-edit="${key}"${attrs}>${esc(text)}</${tag}>`; };
// ---- automatic editable text: every plain-text element gets a stable key so the admin panel can edit it
const PAGE_OF = {};
const decode = t => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const hash = t => { let h = 5381; for (const c of t) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
function maskRegions(html, marker, ch) {            // hide balanced elements (dynamic lists, forms) from auto-keying
  const saved = []; let out = '', i = 0;
  const re = new RegExp(marker, 'g'); let m;
  while ((m = re.exec(html))) {
    const start = html.lastIndexOf('<', m.index); if (start < i) continue;
    const tag = /^<([a-z0-9]+)/.exec(html.slice(start, start + 20))[1];
    const rt = new RegExp('<' + tag + '[\\s>]|</' + tag + '>', 'g'); rt.lastIndex = start + 1; let depth = 1, e;
    while (depth && (e = rt.exec(html))) depth += e[0][1] === '/' ? -1 : 1;
    const end = rt.lastIndex;
    out += html.slice(i, start) + ch + saved.length + ch; saved.push(html.slice(start, end)); i = end; re.lastIndex = end;
  }
  return { text: out + html.slice(i), saved };
}
function autoEdit(html, pageId) {
  let { text, saved } = maskRegions(html, 'data-render="', '\u0001');
  const m2 = maskRegions(text, 'class="form-box"', '\u0002'); text = m2.text; const saved2 = m2.saved;
  const counts = {};
  const leaf = /<(h[1-4]|p|li|a|button|span|div|dt|dd|label|strong|em|b|small|th|td|summary)(\s[^>]*)?>([^<>]+)<\/\1>/g;
  const proc = (seg, scope) => seg.replace(leaf, (all, tag, attrs = '', inner) => {
    if (/data-edit/.test(attrs) || !/[A-Za-z\u0980-\u09FF]/.test(inner)) return all;
    const plain = decode(inner.trim()); const base = scope + '|' + hash(plain); counts[base] = (counts[base] || 0) + 1;
    const key = base + (counts[base] > 1 ? '|' + counts[base] : '');
    DEFAULTS[key] = plain; PAGE_OF[key] = scope;
    return `<${tag}${attrs} data-edit="${key}">${inner}</${tag}>`;
  });
  // header + footer are shared: key them globally
  text = text.replace(/<(header|footer)\b[\s\S]*?<\/\1>/g, r => proc(r, 'global'));
  const parts = text.split(/(<(?:header|footer)\b[\s\S]*?<\/(?:header|footer)>)/);
  text = parts.map(p => /^<(header|footer)\b/.test(p) ? p : proc(p, pageId)).join('');
  text = text.replace(/\u0002(\d+)\u0002/g, (_, n) => saved2[n]).replace(/\u0001(\d+)\u0001/g, (_, n) => saved[n]);
  // safety net: fail the build rather than publish a broken page
  const cnt = (t, re) => (t.match(re) || []).length;
  if (/[\u0001\u0002]/.test(text) || cnt(text, /data-render="/g) !== cnt(html, /data-render="/g) || cnt(text, /class="form-box"/g) !== cnt(html, /class="form-box"/g) || /undefined/.test(text) !== /undefined/.test(html)) throw new Error('autoEdit corrupted page: ' + pageId);
  // keys that already existed (E helper) still need a page label
  for (const k of [...html.matchAll(/data-edit="([^"]+)"/g)].map(x => x[1])) if (!PAGE_OF[k]) PAGE_OF[k] = pageId;
  return text;
}
const fmtDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

fs.rmSync(OUT, { recursive: true, force: true });
// Flat repository layout: map files into the public/ structure
const put = (src, dest) => { fs.mkdirSync(path.dirname(path.join(OUT, dest)), { recursive: true }); fs.copyFileSync(src, path.join(OUT, dest)); };
put('style.css', 'assets/css/style.css');
['main.js', 'render.js', 'supabase-config.js'].forEach(f => put(f, 'assets/js/' + f));
['logo-horizontal.png', 'logo-square.png', 'logo-circle.png', 'og-logo.png', 'favicon-32.png', 'apple-touch-icon.png', 'favicon.ico'].forEach(f => put(f, 'assets/img/' + f));

const sitemapEntries = [];
function write(urlPath, html, opts = {}) {
  const file = urlPath === '/' ? 'index.html' : urlPath.replace(/^\//, '') + '.html';
  if (!/^(ventures\/|news\/|venture$|article$|sitemap$)/.test(urlPath.slice(1))) html = autoEdit(html, urlPath === '/' ? 'home' : urlPath.slice(1));
  fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  fs.writeFileSync(path.join(OUT, file), html);
  if (!opts.noindex) sitemapEntries.push(urlPath);
}

// ---------- shared pieces ----------
const NAV = [
  ['/', 'Home'], ['/about', 'About Us'], ['/ventures', 'Our Ventures'], ['/business-areas', 'Business Areas'],
  ['/leadership', 'Leadership'], ['/news', 'News & Insights'], ['/careers', 'Careers'], ['/contact', 'Contact']
];
const logo = `<a class="brand" href="/" aria-label="FAR Noventra Group — home"><img src="/assets/img/logo-horizontal.png" width="900" height="300" alt="FAR Noventra Group — One Vision, Many Ventures"></a>`;
const footLogo = `<a class="brand logo-tile" href="/" aria-label="FAR Noventra Group — home"><img src="/assets/img/logo-horizontal.png" width="900" height="300" alt="FAR Noventra Group" loading="lazy"></a>`;
// Official logo supplied by the client; used unmodified (resized only).

function layout({ title, desc, path: p, key, body, noindex = false, ogType = 'website' }) {
  const full = p === '/' ? `${site.name} — ${site.tagline}` : `${title} | ${site.name}`;
  const url = SITE_URL + (p === '/' ? '' : p);
  const links = NAV.map(([h, l]) => `<a class="link" href="${h}"${key === h ? ' aria-current="page"' : ''}>${l}</a>`).join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#0B1F3A">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${site.name}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}/assets/img/og-logo.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:image" content="${SITE_URL}/assets/img/og-logo.png">
<meta name="twitter:title" content="${esc(full)}">
<meta name="twitter:description" content="${esc(desc)}">
<link rel="icon" href="/assets/img/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/style.css">
<script>try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('intro-on')}catch(e){}</script>
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Organization', name: site.name, slogan: site.tagline, url: SITE_URL, founder: { '@type': 'Person', name: 'Fahad Abdur Rahman' } })}</script>
</head>
<body>
<div class="intro" id="intro" aria-hidden="true"><div class="intro-in"><div class="intro-seal"><svg viewBox="0 0 300 300" fill="none"><circle class="ring r2" cx="150" cy="150" r="136" pathLength="1"/><circle class="ring r1" cx="150" cy="150" r="146" pathLength="1"/><g class="orbit"><circle cx="150" cy="4" r="3.2"/></g></svg><div class="intro-badge"><img src="/assets/img/logo-circle.png" width="640" height="640" alt=""></div></div><i class="intro-tag"></i><span class="intro-bar"></span></div></div>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap header-in">
${logo}
<button class="menu-btn" aria-label="Toggle menu" aria-expanded="false" aria-controls="nav"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>
<nav class="nav" id="nav" aria-label="Main">${links}<a class="btn" href="/partnerships">Partner With Us</a></nav>
</div></header>
<main id="main">
${body}
</main>
${footer()}
<script src="/assets/js/supabase-config.js"></script>
<script src="/assets/js/main.js" defer></script>
<script src="/assets/js/render.js" defer></script>
</body>
</html>`;
}

function footer() {
  return `<footer class="site-footer"><div class="wrap">
<div class="fgrid">
<div>${footLogo}<p style="margin-top:18px"><strong style="color:#fff">${site.name}</strong><br>${site.tagline}</p>${E('footer.description','A multi-venture group bringing diverse initiatives together under one shared vision, while each venture keeps its own identity.','p')}</div>
<div><h4>Group</h4><ul><li><a href="/about">About Us</a></li><li><a href="/ventures">Our Ventures</a></li><li><a href="/business-areas">Business Areas</a></li><li><a href="/leadership">Leadership</a></li></ul></div>
<div><h4>Connect</h4><ul><li><a href="/news">News &amp; Insights</a></li><li><a href="/careers">Careers</a></li><li><a href="/partnerships">Partnerships</a></li><li><a href="/contact">Contact</a></li></ul></div>
<div><h4>Follow &amp; Legal</h4><ul><span data-render="social"><li style="color:#8392AA">Official social media links will be added once accounts are confirmed.</li></span><li><a href="/privacy-policy">Privacy Policy</a></li><li><a href="/terms-and-conditions">Terms &amp; Conditions</a></li><li><a href="/sitemap">Sitemap</a></li></ul></div>
</div>
<div class="fbase"><span>© ${YEAR} ${site.name}. All Rights Reserved.</span><span><a href="/cookie-policy">Cookie Policy</a> · <a href="/disclaimer">Disclaimer</a></span></div>
</div></footer>`;
}

const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const paras = a => (a || []).map(p => `<p>${esc(p)}</p>`).join('');
const imgTag = u => safeUrl(u) ? `<img src="${esc(u)}" alt="" loading="lazy" style="width:100%;max-height:200px;object-fit:cover;margin-bottom:16px">` : '';
const moreLink = (u, t) => safeUrl(u) ? `<a class="more" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${t} →</a>` : '';
const eventCard = e => `<article class="ev"><div class="d"><b>${esc((e.date || '').slice(8, 10))}</b><span>${MON[+(e.date || '').slice(5, 7) - 1] || ''} ${esc((e.date || '').slice(0, 4))}</span></div><div><span class="tag">${esc(e.venture || 'Group Event')}</span><h3>${esc(e.title)}</h3><p class="meta">${esc([e.time, e.location, e.endDate && e.endDate !== e.date ? 'Until ' + e.endDate.slice(8, 10) + ' ' + (MON[+e.endDate.slice(5, 7) - 1] || '') + ' ' + e.endDate.slice(0, 4) : ''].filter(Boolean).join(' · '))}</p>${imgTag(e.image)}<p>${esc(e.description)}</p>${moreLink(e.link, 'Details / Register')}</div></article>`;
const projectCard = p => `<article class="card">${imgTag(p.image)}<span class="tag">${esc([p.status, p.venture].filter(Boolean).join(' · '))}</span><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p>${paras(p.details)}${moreLink(p.link, 'Learn more')}</article>`;
const achievementCard = a => `<article class="card">${imgTag(a.image)}<span class="tag">${esc([a.date, a.venture].filter(Boolean).join(' · '))}</span><h3>${esc(a.title)}</h3><p>${esc(a.description)}</p>${moreLink(a.link, 'Read more')}</article>`;
const emptyBox = t => `<div class="empty">${t}</div>`;
const eventsHtml = (list, today) => {
  const end = e => e.endDate || e.date;
  const up = list.filter(e => end(e) >= today).sort((a, b) => a.date < b.date ? -1 : 1), past = list.filter(e => end(e) < today).sort((a, b) => a.date < b.date ? 1 : -1);
  return `<h2>Upcoming Events</h2>${up.length ? up.map(eventCard).join('') : emptyBox('No upcoming events have been announced yet.')}<h2 style="margin-top:48px">Past Events</h2>${past.length ? past.map(eventCard).join('') : emptyBox('No past events to show yet.')}`;
};
const subnav = cur => `<nav class="subnav" aria-label="Activities">${[['/news', 'News'], ['/events', 'Events'], ['/projects', 'Projects'], ['/achievements', 'Achievements']].map(([h, l]) => `<a href="${h}"${h === cur ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
const hero = (title, desc, crumb) => `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="/">Home</a> / ${esc(crumb || title)}</div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div></section>`;
const head = (eyebrow, title, lead) => `<div class="head rv"><div class="eyebrow">${eyebrow}</div><h2>${title}</h2>${lead ? `<p class="lead">${lead}</p>` : ''}</div>`;
const cta = (title, text, href, label) => `<section class="cta"><div class="wrap"><div><h2>${title}</h2><p>${text}</p></div><a class="btn" href="${href}">${label}</a></div></section>`;

const ventureCard = v => `<article class="card rv"><div class="logo-ph" title="Official logo to be supplied">${esc(v.acronym)}</div><span class="tag">${esc(v.category)}</span><h3>${esc(v.name)}</h3><p>${esc(v.short)}</p><a class="more" href="/venture?s=${v.slug}">Learn More →</a></article>`;
const newsCard = n => `<article class="card rv" data-cat="${esc(n.category)}"><span class="tag">${esc(n.category)}${n.demo ? '<span class="demo">DEMO CONTENT</span>' : ''}</span><h3>${esc(n.title)}</h3><p>${esc(n.excerpt)}</p><p style="font-size:.8rem;color:var(--grey);margin-bottom:6px">${fmtDate(n.date)}</p><a class="more" href="/article?s=${n.slug}">Read more →</a></article>`;

function form(id, kind) {
  const base = `<div class="fr"><label for="${id}-name">Full name *</label><input id="${id}-name" name="name" required autocomplete="name"><div class="err" aria-live="polite"></div></div>
<div class="fr"><label for="${id}-email">Email address *</label><input id="${id}-email" name="email" type="email" required autocomplete="email"><div class="err" aria-live="polite"></div></div>
<div class="fr"><label for="${id}-org">Organization${kind === 'partnership' ? ' *' : ''}</label><input id="${id}-org" name="organization" ${kind === 'partnership' ? 'required' : ''} autocomplete="organization"><div class="err" aria-live="polite"></div></div>`;
  const sel = kind === 'partnership'
    ? `<div class="fr"><label for="${id}-type">Partnership type *</label><select id="${id}-type" name="type" required><option value="">Select…</option><option>Strategic partnership</option><option>Business collaboration</option><option>Organizational partnership</option><option>Other</option></select><div class="err" aria-live="polite"></div></div>`
    : `<div class="fr"><label for="${id}-subject">Subject *</label><input id="${id}-subject" name="subject" required minlength="3"><div class="err" aria-live="polite"></div></div>`;
  return `<div class="form-box"><p class="note" style="margin-bottom:22px"><strong>Frontend prototype.</strong> This form validates input but is not yet connected to a server or database. No message is sent or stored. See the README for the activation plan.</p>
<form class="f" id="${id}" aria-label="${kind === 'partnership' ? 'Partnership' : 'Business'} inquiry form">${base}${sel}
<div class="fr"><label for="${id}-msg">Message *</label><textarea id="${id}-msg" name="message" required minlength="20"></textarea><div class="err" aria-live="polite"></div></div>
<div class="form-status" role="status"></div>
<div><button class="btn" type="submit">Submit ${kind === 'partnership' ? 'Partnership' : 'Business'} Inquiry</button></div></form></div>`;
}

// ---------- HOME ----------
const heroArt = `<svg viewBox="0 0 400 400" fill="none" role="img" aria-label="One central point connecting four ventures">
<g stroke="#D6A63A" stroke-opacity=".55" stroke-width="1"><path d="M200 200L80 80M200 200L320 80M200 200L80 320M200 200L320 320"/></g>
<circle cx="200" cy="200" r="86" stroke="#fff" stroke-opacity=".12"/><circle cx="200" cy="200" r="150" stroke="#fff" stroke-opacity=".08"/>
<circle cx="200" cy="200" r="9" fill="#D6A63A"/>
<g fill="#071426" stroke="#fff" stroke-opacity=".6"><circle cx="80" cy="80" r="14"/><circle cx="320" cy="80" r="14"/><circle cx="80" cy="320" r="14"/><circle cx="320" cy="320" r="14"/></g>
<g fill="#D6A63A"><circle cx="80" cy="80" r="4"/><circle cx="320" cy="80" r="4"/><circle cx="80" cy="320" r="4"/><circle cx="320" cy="320" r="4"/></g></svg>`;

const homeBody = `
<section class="hero"><div class="wrap">
<div><div class="kicker">FAR NOVENTRA GROUP</div><h1>${E('home.hero.title','One Vision, Many Ventures.')}</h1><p class="sub">${E('home.hero.sub','Where Vision Becomes Reality.')}</p>
<div class="btns"><a class="btn" href="/ventures">Explore Our Ventures</a><a class="btn ghost" href="/about">Discover Our Group</a></div></div>
<div class="hero-art">${heroArt}</div></div></section>

<section><div class="wrap split">
<div class="rv"><div class="eyebrow">About the Group</div><h2>A shared direction for independent initiatives.</h2>
${E('home.about.lead','Every great journey begins with a small dream and the courage to create something new. FAR Noventra Group represents a vision of building diverse initiatives, encouraging innovation, creating opportunities and transforming ideas into meaningful ventures.','p',' class="lead"')}
<a class="btn outline" href="/about">Read Our Story</a></div>
<div class="rv"><dl class="dl"><dt>FAR</dt><dd>The founder's name, Fahad Abdur Rahman.</dd><dt>NOVENTRA</dt><dd>Nova (new beginnings, light, possibilities) and Venture (innovation, bold initiatives, entrepreneurship).</dd><dt>GROUP</dt><dd>A unified identity for multiple independent ventures, organizations, digital platforms and business initiatives.</dd></dl></div>
</div></section>

<section class="alt"><div class="wrap">
${head('Vision & Mission', 'What guides the Group.')}
<div class="grid g2"><div class="card rv"><span class="tag">Vision</span><h3>Where Vision Becomes Reality.</h3>${E('vision.text','To bring multiple initiatives together under a shared direction, turning ideas into ventures that create lasting opportunity.','p')}</div>
<div class="card rv"><span class="tag">Mission</span><h3>Build, connect, and enable.</h3>${E('mission.text','To encourage innovation, support new initiatives and create opportunities, while allowing every venture to keep its own identity.','p')}</div></div>
</div></section>

<section><div class="wrap">
${head('Our Ventures', 'Initiatives under one shared vision.', 'Each venture keeps its own identity and direction.')}
<div class="grid g4" data-render="ventures">${ventures.map(ventureCard).join('')}</div>
<p style="margin-top:28px"><a class="btn outline" href="/ventures">View All Ventures</a></p>
</div></section>

<section class="alt"><div class="wrap">
${head('Business Areas', 'Strategic areas of interest.', 'These areas describe where the Group directs its attention. They are not claims that every division is already operational.')}
<div data-render="areas-home">${areas.map((a, i) => `<div class="listrow rv"><div class="num">${String(i + 1).padStart(2, '0')}</div><div><h3>${a.title}</h3><p>${a.text}</p></div></div>`).join('')}</div>
<p style="margin-top:28px"><a class="btn outline" href="/business-areas">Explore Business Areas</a></p>
</div></section>

<section><div class="wrap">
${head('Why FAR Noventra Group', 'A clear structure, built to grow.')}
<div class="grid g3">
<div class="card rv"><h3>One shared direction</h3><p>A common vision connects the Group's initiatives without erasing what makes each one distinct.</p></div>
<div class="card rv"><h3>Independent identities</h3><p>Every venture maintains its own name, audience and character within the wider Group.</p></div>
<div class="card rv"><h3>Open to new ventures</h3><p>The Group is structured so that new ventures can be added over time without redesigning its foundations.</p></div></div>
</div></section>

<section class="alt"><div class="wrap split">
<div class="rv"><div class="ph-photo">Founder photo placeholder<br>(to be supplied)</div></div>
<div class="rv"><div class="eyebrow">Leadership</div><h2>Fahad Abdur Rahman</h2><p class="tag" style="margin-bottom:14px">Founder &amp; Chairman</p>
${E('home.leadership.lead','The Group takes its name and its direction from its founder, whose aim is to bring diverse initiatives together under one vision.','p',' class="lead"')}
<a class="btn outline" href="/leadership">Meet Leadership</a></div>
</div></section>

<section class="dark"><div class="wrap">
${head('Innovation & Future Direction', 'Built for what comes next.', 'The Group is intended to grow by adding new initiatives and digital platforms that share its values. Plans will be announced only when they are confirmed.')}
<a class="btn ghost" href="/about#future">Our Future Direction</a>
</div></section>

<section><div class="wrap">
${head('Latest News & Announcements', 'News from the Group.')}
<p class="note">Items marked DEMO CONTENT show how news will appear. They are not real announcements.</p>
<div class="grid g3" data-render="news" data-limit="3">${news.slice(0, 3).map(newsCard).join('')}</div>
<p style="margin-top:28px"><a class="btn outline" href="/news">All News &amp; Insights</a></p>
</div></section>

<section class="alt"><div class="wrap">
${head('Corporate Activities', 'Events, projects and milestones.')}
<div class="grid g3"><a class="card rv" href="/events"><h3>Events</h3><p>Upcoming and past events of the Group and its ventures.</p><span class="more">View events →</span></a><a class="card rv" href="/projects"><h3>Projects</h3><p>Initiatives and projects across the Group.</p><span class="more">View projects →</span></a><a class="card rv" href="/achievements"><h3>Achievements</h3><p>Confirmed milestones and recognition.</p><span class="more">View achievements →</span></a></div>
</div></section>
${cta('Partner with FAR Noventra Group.', 'We welcome conversations with organizations and individuals who share our interest in building meaningful initiatives.', '/partnerships', 'Explore Partnerships')}
<section><div class="wrap split"><div class="rv"><div class="eyebrow">Contact</div><h2>Get in touch.</h2><p class="lead">For business, partnership or general enquiries, use our contact page.</p></div><div class="rv"><a class="btn" href="/contact">Contact Us</a></div></div></section>`;
write('/', layout({ title: site.name, desc: site.description, path: '/', key: '/', body: homeBody }));

// ---------- ABOUT ----------
const values = [['Innovation', 'Exploring new ideas and approaches.'], ['Integrity', 'Acting honestly and transparently.'], ['Leadership', 'Taking initiative and responsibility.'], ['Excellence', 'Pursuing quality in what we build.'], ['Collaboration', 'Achieving more by working together.'], ['Growth', 'Developing people and initiatives over time.'], ['Opportunity', 'Creating paths for others to progress.']];
write('/about', layout({
  title: 'About Us', desc: 'Learn about FAR Noventra Group: our story, the meaning behind our name, our vision, mission and values.', path: '/about', key: '/about',
  body: `${hero('About FAR Noventra Group', 'A multi-venture group built around one shared vision.', 'About Us')}
<section><div class="wrap split"><div class="rv"><div class="eyebrow">Company Overview</div><h2>One Group, many initiatives.</h2></div><div class="rv">${E('about.overview','FAR Noventra Group is a multi-venture group that aims to bring diverse initiatives, organizations, digital platforms and business ideas together under a unified identity.','p',' class="lead"')}<p>Each venture maintains its own identity while sharing the Group's direction and values.</p></div></div></section>
<section class="alt"><div class="wrap split"><div class="rv"><div class="eyebrow">Our Story</div><h2>It begins with a small dream.</h2></div><div class="rv">${E('about.story1','Every great journey begins with a small dream and the courage to create something new.','p')}${E('about.story2','FAR Noventra Group represents a vision of building diverse initiatives, encouraging innovation, creating opportunities, and transforming ideas into meaningful ventures.','p')}${E('about.story3','Starting from one vision, the Group aims to bring multiple initiatives together under a shared direction while allowing every venture to maintain its own identity.','p')}</div></div></section>
<section><div class="wrap">${head('The Meaning Behind Our Name', 'FAR · NOVENTRA · GROUP')}
<div class="grid g3"><div class="card rv"><span class="tag">FAR</span><p>Represents the founder's name, Fahad Abdur Rahman.</p></div><div class="card rv"><span class="tag">NOVENTRA</span><p>A creative name inspired by Nova (new beginnings, light, possibilities) and Venture (innovation, bold initiatives, entrepreneurship). New Light, Bold Initiatives.</p></div><div class="card rv"><span class="tag">GROUP</span><p>A unified identity for multiple independent ventures, organizations, digital platforms and business initiatives.</p></div></div></div></section>
<section class="dark"><div class="wrap"><div class="split"><div class="rv"><div class="eyebrow">Brand Philosophy</div><h2>Where Vision Becomes Reality.</h2></div><div class="rv">${E('about.philosophy','Our brand philosophy is that a clear vision, pursued with courage and discipline, can be turned into real, useful initiatives. Our tagline, One Vision, Many Ventures, expresses a single direction shared by many ventures.','p',' class="lead"')}</div></div></div></section>
<section><div class="wrap grid g2"><div class="card rv"><span class="tag">Vision</span><p>To bring multiple initiatives together under a shared direction, turning ideas into ventures that create lasting opportunity.</p></div><div class="card rv"><span class="tag">Mission</span><p>To encourage innovation, support new initiatives and create opportunities, while allowing every venture to keep its own identity.</p></div></div></section>
<section class="alt"><div class="wrap">${head('Core Values', 'What we stand for.')}<div class="grid g4">${values.map(v => `<div class="card rv"><h3>${v[0]}</h3><p>${v[1]}</p></div>`).join('')}</div></div></section>
<section><div class="wrap split"><div class="rv"><div class="eyebrow">Our Approach</div><h2>Shared direction, independent identity.</h2></div><div class="rv"><ul class="clean"><li>Bring initiatives together under a common vision.</li><li>Let each venture keep its own name and character.</li><li>Present every venture accurately, according to its real relationship with the Group.</li><li>Grow carefully, adding new ventures only when they are ready.</li></ul></div></div></section>
<section class="alt" id="future"><div class="wrap split"><div class="rv"><div class="eyebrow">Future Direction</div><h2>Open to what comes next.</h2></div><div class="rv">${E('about.future','The Group intends to grow by welcoming new initiatives and digital platforms that share its values. Specific plans will be published only once confirmed.','p',' class="lead"')}<a class="btn outline" href="/business-areas">Business Areas</a></div></div></section>
${cta('Explore our ventures.', 'See the initiatives that make up the Group.', '/ventures', 'Our Ventures')}`
}));

// ---------- VENTURES ----------
write('/ventures', layout({
  title: 'Our Ventures', desc: 'The ventures and initiatives associated with FAR Noventra Group.', path: '/ventures', key: '/ventures',
  body: `${hero('Our Ventures', 'Initiatives and organizations associated with FAR Noventra Group.', 'Our Ventures')}
<section><div class="wrap"><p class="note">Each initiative is described according to its actual relationship with the Group. Association does not imply legal ownership, subsidiary status or formal acquisition unless explicitly stated.</p>
<div class="grid g2" data-render="ventures">${ventures.map(ventureCard).join('')}</div></div></section>
${cta('Have an initiative that shares our vision?', 'Start a conversation with the Group.', '/partnerships', 'Partnership Enquiry')}`
}));
for (const v of ventures) {
  write('/ventures/' + v.slug, layout({
    title: v.name, desc: v.short, path: '/ventures/' + v.slug, key: '/ventures',
    body: `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="/">Home</a> / <a href="/ventures">Our Ventures</a> / ${esc(v.name)}</div><h1>${esc(v.name)}</h1><p>${esc(v.category)}</p></div></section>
<section><div class="wrap split" style="align-items:start"><div><div class="logo-ph" style="width:96px;height:96px" title="Official logo to be supplied">${esc(v.acronym)}</div><p style="font-size:.8rem;color:var(--grey)">Logo placeholder: official logo to be supplied.</p></div>
<div><h2>Overview</h2>${v.overview.map(p => `<p>${esc(p)}</p>`).join('')}
<dl class="dl" style="margin-top:24px"><dt>Category</dt><dd>${esc(v.category)}</dd><dt>Relationship</dt><dd>${esc(v.relationship)}</dd><dt>Website</dt><dd>${v.website ? `<a href="${esc(v.website)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">${esc(v.website)}</a>` : 'Website link to be added.'}</dd></dl>
<p style="margin-top:28px"><a class="btn outline" href="/ventures">← All Ventures</a></p></div></div></section>`
  }));
}

// dynamic detail pages (used by cards; render client-side from admin or default content)
const dyn = (slug, title, kind) => write('/' + slug, layout({ title, desc: title + ' — ' + site.name, path: '/' + slug, key: kind === 'venture' ? '/ventures' : '/news', noindex: true,
  body: `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="/">Home</a> / ${kind === 'venture' ? '<a href="/ventures">Our Ventures</a>' : '<a href="/news">News &amp; Insights</a>'}</div><p style="margin:0">${title}</p></div></section><section><div class="wrap" data-detail="${kind}"><p>Loading…</p></div></section>` }), { noindex: true });
dyn('venture', 'Venture', 'venture'); dyn('article', 'Article', 'news');

// ---------- BUSINESS AREAS ----------
write('/business-areas', layout({
  title: 'Business Areas', desc: 'The strategic areas of interest of FAR Noventra Group.', path: '/business-areas', key: '/business-areas',
  body: `${hero('Business Areas', 'Strategic areas where the Group directs its attention.', 'Business Areas')}
<section><div class="wrap"><p class="note">These are strategic areas of interest, not claims that every division is already operational.</p>
<div data-render="areas-page">${areas.map((a, i) => `<section id="${a.slug}" style="padding:44px 0;border-top:1px solid var(--line)"><div class="split" style="align-items:start"><div class="rv"><div class="num">${String(i + 1).padStart(2, '0')}</div><h2>${a.title}</h2></div><div class="rv"><p class="lead">${a.text}</p></div></div></section>`).join('')}</div>
</div></section>
${cta('Interested in collaborating?', 'Tell us which area you would like to explore with us.', '/partnerships', 'Partnerships')}`
}));

// ---------- LEADERSHIP ----------
write('/leadership', layout({
  title: 'Leadership', desc: 'Meet the founder and chairman of FAR Noventra Group, Fahad Abdur Rahman.', path: '/leadership', key: '/leadership',
  body: `${hero('Leadership', 'The people guiding the direction of the Group.', 'Leadership')}
<section><div class="wrap split" style="align-items:start"><div class="rv"><div class="ph-photo">Profile photo placeholder<br>(to be supplied)</div></div>
<div class="rv"><h2>Fahad Abdur Rahman</h2><p class="tag">Founder &amp; Chairman</p>
<p class="note">Biography, qualifications and experience are to be supplied by Fahad Abdur Rahman. None are stated here until confirmed.</p>
<h3>Introduction</h3>${E('leader.intro','Fahad Abdur Rahman is the founder and chairman of FAR Noventra Group. The "FAR" in the Group\'s name represents him. [Extended professional introduction to be supplied.]','p')}
<h3>Leadership philosophy</h3>${E('leader.philosophy','Leadership, for the Group, means taking initiative, acting with integrity and enabling others to build. [Personal statement to be supplied.]','p')}
<h3>Vision for the Group</h3>${E('leader.vision','To bring diverse initiatives together under one vision, so that ideas become meaningful ventures while each venture keeps its own identity.','p')}</div></div></section>
<section class="alt"><div class="wrap">${head('Directors & Leadership Team', 'Future appointments.', 'Placeholders for future directors and leadership members.')}
<div class="grid g3">${[1, 2, 3].map(() => `<div class="card rv"><div class="ph-photo" style="aspect-ratio:1/1;margin-bottom:16px">Photo</div><h3>Name to be announced</h3><p>Position to be announced</p></div>`).join('')}</div></div></section>
${cta('Work with us.', 'Explore careers or partnership opportunities with the Group.', '/careers', 'Careers')}`
}));

// ---------- NEWS ----------
const cats = [...new Set(news.map(n => n.category))];
write('/news', layout({
  title: 'News & Insights', desc: 'News, announcements, venture updates, events, articles and press releases from FAR Noventra Group.', path: '/news', key: '/news',
  body: `${hero('News & Insights', 'Announcements, updates, events and ideas from the Group.', 'News & Insights')}
<section><div class="wrap">${subnav('/news')}<p class="note"><strong>Demo content.</strong> Items marked DEMO CONTENT are placeholders showing the layout. Replace them from the admin panel.</p>
<div class="filters" role="group" aria-label="Filter by category"><button data-filter="all" aria-pressed="true">All</button>${cats.map(c => `<button data-filter="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}</div>
<div class="grid g3" data-render="news">${news.map(newsCard).join('')}</div></div></section>`
}));
for (const n of news) {
  write('/news/' + n.slug, layout({
    title: n.title, desc: n.excerpt, path: '/news/' + n.slug, key: '/news', ogType: 'article',
    body: `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="/">Home</a> / <a href="/news">News &amp; Insights</a></div><h1>${esc(n.title)}</h1><p>${esc(n.category)} · ${fmtDate(n.date)}</p></div></section>
<section><div class="wrap prose">${n.demo ? '<p class="note"><strong>Demo content.</strong> This is not a real news item.</p>' : ''}${n.body.map(p => `<p>${esc(p)}</p>`).join('')}<p><a class="btn outline" href="/news">← Back to News</a></p></div></section>`
  }));
}

// ---------- EVENTS / PROJECTS / ACHIEVEMENTS ----------
const todayStr = new Date().toISOString().slice(0, 10);
write('/events', layout({ title: 'Events', desc: 'Upcoming and past events of FAR Noventra Group and its ventures.', path: '/events', key: '/news',
  body: `${hero('Events', 'Upcoming and past events across the Group.', 'Events')}<section><div class="wrap">${subnav('/events')}<div data-render="events">${eventsHtml(events, todayStr)}</div></div></section>` }));
write('/projects', layout({ title: 'Projects', desc: 'Projects and initiatives of FAR Noventra Group and its ventures.', path: '/projects', key: '/news',
  body: `${hero('Projects', 'Initiatives and projects across the Group.', 'Projects')}<section><div class="wrap">${subnav('/projects')}<div class="grid g2" data-render="projects">${projects.length ? projects.map(projectCard).join('') : emptyBox('No projects have been published yet.')}</div></div></section>` }));
write('/achievements', layout({ title: 'Achievements', desc: 'Verified achievements of FAR Noventra Group and its ventures.', path: '/achievements', key: '/news',
  body: `${hero('Achievements', 'Milestones and recognition, published only when confirmed.', 'Achievements')}<section><div class="wrap">${subnav('/achievements')}<div class="grid g2" data-render="achievements">${achievements.length ? achievements.map(achievementCard).join('') : emptyBox('No achievements have been published yet. Only confirmed achievements are listed here.')}</div></div></section>` }));

// ---------- CAREERS ----------
write('/careers', layout({
  title: 'Careers', desc: 'Career, internship and collaboration opportunities with FAR Noventra Group.', path: '/careers', key: '/careers',
  body: `${hero('Careers', 'Build something new with us.', 'Careers')}
<section><div class="wrap">${E('careers.notice','There are no open positions listed at this time. Opportunities will be published here when they are available.','p',' class="note"')}
<div class="grid g2">
<div class="card rv"><h3>Career Opportunities</h3><p>Future roles across the Group's ventures and business areas will be listed here.</p></div>
<div class="card rv"><h3>Internship Opportunities</h3><p>Internship programmes, when offered, will be announced here.</p></div>
<div class="card rv"><h3>Work With Us</h3><p>If you share our values (innovation, integrity, leadership, excellence, collaboration, growth and opportunity), you can introduce yourself through our contact page.</p></div>
<div class="card rv"><h3>Recruitment Information</h3><p>[Recruitment process, eligibility and timelines to be supplied by the Group.]</p></div></div></div></section>
${cta('Interested in joining?', 'Send us a message to express your interest.', '/contact', 'Express Interest')}`
}));

// ---------- PARTNERSHIPS ----------
write('/partnerships', layout({
  title: 'Partnerships', desc: 'Partner with FAR Noventra Group: strategic, business and organizational collaboration.', path: '/partnerships', key: '/partnerships',
  body: `${hero('Partnerships', 'Collaborating with organizations that share our vision.', 'Partnerships')}
<section><div class="wrap"><div class="grid g3">
<div class="card rv"><h3>Strategic Partnerships</h3><p>Long-term relationships aligned with the Group's direction.</p></div>
<div class="card rv"><h3>Business Collaboration</h3><p>Joint projects and commercial collaboration on specific initiatives.</p></div>
<div class="card rv"><h3>Organizational Partnerships</h3><p>Working with youth, education, community and other organizations.</p></div></div></div></section>
<section class="alt"><div class="wrap split" style="align-items:start"><div class="rv"><div class="eyebrow">Collaboration Guidelines</div><h2>What we look for.</h2><ul class="clean"><li>Shared values and clear, honest purpose.</li><li>Mutual benefit and transparency.</li><li>Respect for each organization's identity.</li><li>Practical, well-defined scope.</li></ul><p style="margin-top:16px;color:var(--grey);font-size:.9rem">[Formal guidelines to be supplied by the Group.]</p></div>
<div class="rv" id="inquiry"><h2>Partnership Inquiry</h2>${form('partner-form', 'partnership')}</div></div></section>`
}));

// ---------- CONTACT ----------
write('/contact', layout({
  title: 'Contact Us', desc: 'Contact FAR Noventra Group for business or partnership enquiries.', path: '/contact', key: '/contact',
  body: `${hero('Contact Us', 'We would like to hear from you.', 'Contact')}
<section><div class="wrap split" style="align-items:start"><div class="rv"><h2>Contact Information</h2>
<p class="note">Official contact details will be published once confirmed by the Group.</p>
<div data-render="contact"><dl class="dl" data-contact-rows><dt>Official email</dt><dd>[To be supplied]</dd><dt>Phone</dt><dd>[To be supplied]</dd><dt>Office location</dt><dd>[To be supplied if an office address is provided]</dd></dl></div><p style="margin-top:16px;font-size:.9rem;color:var(--grey)">Social media links appear in the footer once added.</p></div>
<div class="rv"><h2>Business Inquiry</h2>${form('business-form', 'business')}</div></div></section>
<section class="alt"><div class="wrap split" style="align-items:start"><div class="rv"><h2>Partnership Inquiry</h2><p class="lead">For partnership proposals, please use the dedicated partnership form.</p><a class="btn outline" href="/partnerships#inquiry">Go to Partnership Form</a></div>
<div class="rv"><div class="ph-photo" style="aspect-ratio:16/9">Location map placeholder<br>(if an office address is provided later)</div></div></div></section>`
}));

// ---------- LEGAL ----------
const legal = (slug, title, sections) => write('/' + slug, layout({
  title, desc: `${title} of ${site.name} (editable draft placeholder).`, path: '/' + slug, key: '',
  body: `${hero(title, 'Editable placeholder content.', title)}
<section><div class="wrap prose"><p class="note"><strong>Draft placeholder.</strong> This text is not legal advice and has not been legally reviewed. It must be reviewed and completed by a qualified professional before the site is published, and no legal compliance is claimed.</p>
${sections.map(([h, t]) => `<h2>${h}</h2><p>${t}</p>`).join('')}<p style="color:var(--grey)">Last updated: [date to be set]</p></div></section>`
}));
legal('privacy-policy', 'Privacy Policy', [['Information we collect', '[To be completed: describe what personal data is collected, for example through contact forms, once forms are connected to a backend.]'], ['How we use information', '[To be completed.]'], ['Sharing and retention', '[To be completed.]'], ['Your rights', '[To be completed according to applicable law.]'], ['Contact', '[Official contact email to be supplied.]']]);
legal('terms-and-conditions', 'Terms & Conditions', [['Use of this website', '[To be completed.]'], ['Intellectual property', '[To be completed.]'], ['Third-party links', 'This site may link to websites of ventures and initiatives that are independently operated. [To be completed.]'], ['Limitation of liability', '[To be completed.]'], ['Governing law', '[To be completed.]']]);
legal('cookie-policy', 'Cookie Policy', [['Current status', 'This website does not currently set analytics or advertising cookies. [Update this policy if analytics or other cookies are added.]'], ['Your choices', '[To be completed.]']]);
legal('disclaimer', 'Disclaimer', [['General information', 'Information on this website is provided for general purposes. [To be completed.]'], ['Ventures and initiatives', 'Ventures and initiatives presented here may be independent organizations. Association with FAR Noventra Group does not imply legal ownership, subsidiary status or formal acquisition unless explicitly stated.'], ['External links', '[To be completed.]']]);

// ---------- SITEMAP + 404 ----------
const pageList = [['Home', '/'], ['About Us', '/about'], ['Our Ventures', '/ventures'], ...ventures.map(v => ['— ' + v.name, '/ventures/' + v.slug]), ['Business Areas', '/business-areas'], ['Leadership', '/leadership'], ['News & Insights', '/news'], ['Events', '/events'], ['Projects', '/projects'], ['Achievements', '/achievements'], ['Careers', '/careers'], ['Partnerships', '/partnerships'], ['Contact', '/contact'], ['Privacy Policy', '/privacy-policy'], ['Terms & Conditions', '/terms-and-conditions'], ['Cookie Policy', '/cookie-policy'], ['Disclaimer', '/disclaimer']];
write('/sitemap', layout({
  title: 'Sitemap', desc: 'All pages of the FAR Noventra Group website.', path: '/sitemap', key: '',
  body: `${hero('Sitemap', 'All pages at a glance.', 'Sitemap')}<section><div class="wrap prose"><ul class="clean">${pageList.map(([l, h]) => `<li><a href="${h}" style="text-decoration:underline">${esc(l)}</a></li>`).join('')}</ul></div></section>`
}));
write('/404', layout({
  title: 'Page not found', desc: 'The page you requested could not be found.', path: '/404', key: '', noindex: true,
  body: `<section style="padding:120px 0"><div class="wrap" style="text-align:center"><div class="eyebrow" style="justify-content:center">Error 404</div><h1>Page not found.</h1><p class="lead" style="margin:0 auto 28px">The page you are looking for may have moved or does not exist.</p><div class="btns" style="justify-content:center"><a class="btn" href="/">Back to Home</a><a class="btn outline" href="/sitemap">View Sitemap</a></div></div></section>`
}), { noindex: true });

// ---------- admin ----------
fs.mkdirSync(path.join(OUT, 'assets/data'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'assets/data/defaults.json'), JSON.stringify({ texts: DEFAULTS, pages: PAGE_OF, ventures, news, areas, projects, achievements, events, contact: { email: '', phone: '', address: '' }, social: [] }));
fs.writeFileSync(path.join(OUT, 'admin.html'), fs.readFileSync('admin.html', 'utf8'));

// ---------- sitemap.xml / robots.txt ----------
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries.map(u => `  <url><loc>${SITE_URL}${u === '/' ? '' : u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`Built ${sitemapEntries.length} indexable pages + 404 into ./${OUT}`);
