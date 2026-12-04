(() => {
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n || 0).toLocaleString('en-US');
const cpt = (n) => Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n || 0);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const api = async (u) => { const r = await fetch(u); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Request failed'); return d; };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let tt;
const toast = (t) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); };

function anim(from, to, ms, fn) {
  if (reduce) return fn(to);
  const t0 = performance.now();
  (function step(t) { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); fn(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); })(t0);
}
const countUp = (el, to, f = fmt) => { const from = Number(el.dataset.v || 0); el.dataset.v = to; anim(from, to, 1100, (v) => el.textContent = f(Math.round(v))); };

/* ---------- tabs ---------- */
function tab(t) {
  if (!['home', 'games', 'players'].includes(t)) t = 'home';
  document.body.dataset.tab = t;
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (t === 'games' && !$('gamesGrid').children.length) showTop();
  if (t === 'home') loadHome();
}
document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => tab(b.dataset.t));
document.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) tab(g.dataset.go); if (e.target.closest('.brand')) { e.preventDefault(); tab('home'); } });

/* ---------- 3D tilt ---------- */
document.addEventListener('mousemove', (e) => {
  const c = e.target.closest('.hov'); if (!c || reduce) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 9 + 'deg');
  c.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 9 + 'deg');
});
document.addEventListener('mouseout', (e) => { const c = e.target.closest('.hov'); if (c) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); } });

/* ---------- sparkline ---------- */
function spark(svg, pts) {
  if (pts.length < 2) { svg.innerHTML = '<text x="300" y="64" fill="#68738c" font-size="12" text-anchor="middle">Not enough data yet. Keep this tab open.</text>'; return; }
  const xs = pts.map((p) => p.t), ys = pts.map((p) => p.v);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), dy = y1 - y0 || 1;
  const P = pts.map((p) => `${((p.t - x0) / (x1 - x0 || 1) * 600).toFixed(1)},${(105 - (p.v - y0) / dy * 90).toFixed(1)}`);
  svg.innerHTML = `<defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8d6bff" stop-opacity=".5"/><stop offset="1" stop-color="#8d6bff" stop-opacity="0"/></linearGradient></defs><polygon points="0,120 ${P.join(' ')} 600,120" fill="url(#sg)"/><polyline points="${P.join(' ')}" fill="none" stroke="#a18aff" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
}
const record = (key, v, gap = 60000, max = 600) => {
  const h = ls.get(key, []), now = Date.now();
  const keep = h.filter((p) => now - p.t < 8 * 864e5);
  if (!keep.length || now - keep[keep.length - 1].t > gap) keep.push({ t: now, v });
  ls.set(key, keep.slice(-max)); return keep.slice(-max);
};

/* ---------- game cards ---------- */
const approval = (g) => (g.up + g.down ? Math.round(g.up / (g.up + g.down) * 100) : null);
function gameCard(g, i) {
  const c = document.createElement('article');
  c.className = 'game-card hov'; c.tabIndex = 0; c.style.setProperty('--i', i);
  const p = approval(g);
  c.innerHTML = `<img class="game-thumb" loading="lazy" alt="" src="${esc(g.icon || '')}"><div class="game-info"><div class="game-title">${esc(g.name)}</div><div class="game-meta"><b class="live-dot"></b>${fmt(g.playing)} playing  ·  ${cpt(g.visits)} visits${p !== null ? `  ·  ${p}% liked` : ''}</div></div>`;
  c.onclick = () => openGame(g.id);
  c.onkeydown = (e) => { if (e.key === 'Enter') openGame(g.id); };
  return c;
}
const fillGrid = (el, games) => { el.classList.remove('skel'); el.innerHTML = ''; games.forEach((g, i) => el.append(gameCard(g, i))); };
const skeleton = (el, n = 6) => { el.classList.add('skel'); el.innerHTML = '<article class="game-card"></article>'.repeat(n); };

/* ---------- home ---------- */
let top = null, homeTimer;
async function getTop(force) {
  if (!force && top && Date.now() - top.t < 20000) return top.games;
  const d = await api('/api/games?mode=top'); top = { t: Date.now(), games: d.games }; return d.games;
}
async function loadHome() {
  clearInterval(homeTimer); homeTimer = setInterval(() => document.body.dataset.tab === 'home' && loadHome(), 30000);
  if (!$('homeGames').children.length) skeleton($('homeGames'), 6);
  try {
    const games = await getTop(), total = games.reduce((a, g) => a + g.playing, 0), visits = games.reduce((a, g) => a + g.visits, 0);
    const rated = games.map(approval).filter((x) => x !== null), avg = rated.length ? Math.round(rated.reduce((a, b) => a + b, 0) / rated.length) : 0;
    countUp($('kPlay'), total); countUp($('kVis'), visits, cpt); countUp($('kRate'), avg, (v) => v + '%');
    const g1 = games[0]; $('kTop').textContent = g1.name; $('kTopD').textContent = `${fmt(g1.playing)} playing`;
    fillGrid($('homeGames'), games.slice(0, 6));
    $('marq').innerHTML = [...games, ...games].map((g) => `<span>${esc(g.name)} <b>${cpt(g.playing)}</b></span>`).join('');
    const h = record('hist', total), now = Date.now();
    spark($('trend'), h);
    const old = h.find((p) => now - p.t >= 7 * 864e5), first = h[0], ref = old || first;
    const d = total - ref.v, pct = ref.v ? (d / ref.v * 100).toFixed(1) : 0;
    const when = old ? 'vs a week ago' : h.length > 1 ? 'since ' + new Date(first.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
    $('trendInfo').textContent = when ? `${d >= 0 ? '▲' : '▼'} ${Math.abs(pct)}% ${when}` : 'First snapshot saved';
    $('kPlayD').textContent = when ? `${d >= 0 ? '+' : ''}${fmt(d)} ${when}` : 'across the top 24 games';
  } catch (e) { toast(e.message); }
}
const words = ['live player counts', 'trending games', 'follower bot checks', 'friend lists'];
(function type(w = 0, i = 0, del = false) {
  const el = $('typed'); if (!el) return;
  if (reduce) { el.textContent = words[0]; return; }
  el.textContent = words[w].slice(0, i);
  let ms = del ? 35 : 75;
  if (!del && i === words[w].length) { del = true; ms = 1400; } else if (del && i === 0) { del = false; w = (w + 1) % words.length; ms = 300; }
  setTimeout(() => type(w, i + (del ? -1 : 1), del), ms);
})();

/* ---------- games tab ---------- */
async function showTop() {
  $('gKicker').textContent = 'TRENDING'; $('gTitle').textContent = 'Top games'; $('gReset').classList.add('hidden');
  skeleton($('gamesGrid'), 9);
  try { fillGrid($('gamesGrid'), await getTop()); } catch (e) { $('gamesGrid').classList.remove('skel'); $('gamesGrid').innerHTML = `<div class="empty-games">${esc(e.message)}</div>`; }
}
$('gReset').onclick = showTop;
$('gameForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const q = $('gameInput').value.trim(); if (!q) return toast('Type a game name or ID first.');
  if (/^\d+$/.test(q)) return openGame(q);
  $('gKicker').textContent = 'SEARCH'; $('gTitle').textContent = `Results for “${q}”`; $('gReset').classList.remove('hidden');
  skeleton($('gamesGrid'), 9);
  try { fillGrid($('gamesGrid'), (await api('/api/games?mode=search&q=' + encodeURIComponent(q))).games); }
  catch (err) { $('gamesGrid').classList.remove('skel'); $('gamesGrid').innerHTML = `<div class="empty-games">${esc(err.message)}</div>`; }
});

/* ---------- game modal ---------- */
let gTimer;
const closeModal = () => { clearInterval(gTimer); $('modal').classList.add('hidden'); document.body.style.overflow = ''; };
$('modal').addEventListener('click', (e) => { if (e.target === $('modal') || e.target.closest('.x')) closeModal(); });
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeModal());

async function openGame(id) {
  clearInterval(gTimer);
  $('modal').classList.remove('hidden'); document.body.style.overflow = 'hidden';
  $('sheet').innerHTML = '<div class="empty-games">Loading game…</div>';
  try {
    const { game } = await api('/api/games?mode=detail&id=' + encodeURIComponent(id));
    const last = ls.get('glast_' + game.id, null);
    renderGame(game, last);
    ls.set('glast_' + game.id, { t: Date.now(), playing: game.playing, visits: game.visits, favorites: game.favorites });
    gTimer = setInterval(async () => {
      try { const { game: g } = await api('/api/games?mode=detail&id=' + game.id); updateLive(g); } catch {}
    }, 15000);
  } catch (e) { $('sheet').innerHTML = `<div class="empty-games">${esc(e.message)}</div><button class="cta x2" style="margin-top:14px">Close</button>`; $('sheet').querySelector('.x2').onclick = closeModal; }
}
const dlt = (n, o, label = 'since your last visit') => o == null ? '' : `<small class="${n - o < 0 ? 'neg' : ''}">${n - o >= 0 ? '+' : ''}${fmt(n - o)} ${label}</small>`;
function renderGame(g, last) {
  const p = approval(g), when = last ? 'since ' + new Date(last.t).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
  $('sheet').innerHTML = `
  <div class="sheet-head"><img src="${esc(g.icon || '')}" alt=""><div><h3>${esc(g.name)}</h3><div class="handle">by ${esc(g.creator || 'Unknown')}  ·  ${esc(g.genre || 'All genres')}</div></div><button class="x" aria-label="Close">✕</button></div>
  <div class="mgrid">
    <div class="mcell"><span>PLAYING NOW</span><div id="mPlay">${fmt(g.playing)}</div><small id="mPlayD">${last ? dlt(g.playing, last.playing, when).replace(/<\/?small[^>]*>/g, '') : 'live, updates every 15s'}</small></div>
    <div class="mcell"><span>VISITS</span><div>${fmt(g.visits)}</div>${dlt(g.visits, last?.visits, when)}</div>
    <div class="mcell"><span>FAVORITES</span><div>${fmt(g.favorites)}</div>${dlt(g.favorites, last?.favorites, when)}</div>
    <div class="mcell"><span>MAX PLAYERS</span><div>${fmt(g.maxPlayers)}</div></div>
    <div class="mcell"><span>CREATED</span><div style="font-size:14px">${new Date(g.created).toLocaleDateString()}</div></div>
    <div class="mcell"><span>LAST UPDATED</span><div style="font-size:14px">${new Date(g.updated).toLocaleDateString()}</div></div>
  </div>
  <div class="bio-label">APPROVAL ${p === null ? '' : `· ${fmt(g.up)} likes / ${fmt(g.down)} dislikes`}</div>
  <div class="bar"><i style="width:0" data-w="${p ?? 0}"></i></div>
  <div class="bio-label" style="margin-top:16px">LIVE PLAYERS (THIS SESSION + SAVED SNAPSHOTS)</div>
  <svg id="gTrend" viewBox="0 0 600 120" preserveAspectRatio="none" style="width:100%;height:100px"></svg>
  <p class="desc">${esc(g.description || 'No description provided.')}</p>
  <a class="cta" style="display:inline-block;text-decoration:none" target="_blank" rel="noopener" href="https://www.roblox.com/games/${g.placeId}">Open on Roblox ↗</a>`;
  requestAnimationFrame(() => setTimeout(() => $('sheet').querySelector('.bar i').style.width = $('sheet').querySelector('.bar i').dataset.w + '%', 60));
  $('sheet').dataset.gid = g.id;
  spark($('gTrend'), record('gh_' + g.id, g.playing, 15000, 400));
}
function updateLive(g) {
  if ($('sheet').dataset.gid != g.id || !$('mPlay')) return;
  countUp($('mPlay'), g.playing); $('mPlay').dataset.v = g.playing;
  spark($('gTrend'), record('gh_' + g.id, g.playing, 14000, 400));
}
window.openGame = openGame;

/* ---------- players: recent chips ---------- */
const chips = () => { const r = ls.get('recent', []); $('recent').innerHTML = r.map((n) => `<button>${esc(n)}</button>`).join(''); };
$('recent').onclick = (e) => { if (e.target.tagName === 'BUTTON') { $('usernameInput').value = e.target.textContent; $('searchForm').requestSubmit(); } };
$('searchForm').addEventListener('submit', () => {
  const q = $('usernameInput').value.trim(); if (!q) return;
  setTimeout(() => { if (window.currentUser) { ls.set('recent', [window.currentUser.name, ...ls.get('recent', []).filter((x) => x.toLowerCase() !== window.currentUser.name.toLowerCase())].slice(0, 6)); chips(); } }, 1800);
  $('social').innerHTML = '';
});
chips();

/* ---------- follower audit ---------- */
$('auditBtn').onclick = async () => {
  const u = window.currentUser; if (!u) return;
  const b = $('auditBtn'); b.disabled = true; b.textContent = 'Analyzing followers…';
  $('social').innerHTML = '<div class="panel profile-card"><div class="empty-games">Sampling followers and checking account ages, names and bios…</div></div>';
  try {
    const a = await api('/api/social?mode=audit&id=' + u.id);
    if (!a.sampled) { $('social').innerHTML = '<div class="panel profile-card"><div class="empty-games">This account has no visible followers to analyze.</div></div>'; return; }
    const col = a.pct >= 40 ? '#ff7d92' : a.pct >= 20 ? '#ffc46b' : '#59d5a0';
    $('social').innerHTML = `<div class="panel profile-card"><div class="section-top" style="margin-top:0"><div><div class="section-kicker">FOLLOWER BOT CHECK</div><h2>${esc(a.verdict)}</h2></div></div>
      <div class="audit"><div class="gauge" id="gauge" style="--c:${col}"><div><span id="gv">0</span>%<small>SUSPICIOUS</small></div></div>
      <div><p><b>${a.suspicious}</b> of the <b>${a.sampled}</b> newest followers look suspicious. Average risk score: <b>${a.avg}/100</b>.</p>
      <p>${a.analyzed} accounts got a deep check (age, bio, creation-date clustering); the rest were scored on username patterns only.</p>
      <p class="fine">This is a heuristic estimate from a sample of recent followers, not proof. Roblox gives no official bot flag, and real players can trip these signals.</p></div></div>
      ${a.flagged.length ? '<div class="bio-label" style="margin-top:18px">MOST SUSPICIOUS FOLLOWERS</div>' : ''}
      ${a.flagged.map((f) => `<div class="flag" data-name="${esc(f.name)}"><img src="${esc(f.img || '')}" alt=""><div><b>${esc(f.name)}</b><small>${esc(f.reasons.join('  ·  ') || 'username pattern')}</small></div><em>${f.score}</em></div>`).join('')}</div>`;
    anim(0, a.pct, 1200, (v) => { const g = $('gauge'); if (g) { g.style.setProperty('--p', v); $('gv').textContent = Math.round(v); } });
    $('social').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) { $('social').innerHTML = ''; toast(e.message); }
  finally { b.disabled = false; b.textContent = 'Run follower bot check'; }
};

/* ---------- friends ---------- */
let friendList = [];
$('friendsBtn').onclick = async () => {
  const u = window.currentUser; if (!u) return;
  const b = $('friendsBtn'); b.disabled = true; b.textContent = 'Loading friends…';
  try {
    friendList = (await api('/api/social?mode=friends&id=' + u.id)).friends;
    $('social').innerHTML = `<div class="panel profile-card"><div class="friends-head"><div><div class="section-kicker">FRIENDS</div><h2 style="font:600 22px 'Space Grotesk';margin:6px 0 0">${friendList.length} friends</h2></div><input id="fq" placeholder="Filter friends…" aria-label="Filter friends"></div><div id="fg" class="fgrid"></div></div>`;
    const draw = (q = '') => { const l = friendList.filter((f) => (f.name + f.displayName).toLowerCase().includes(q.toLowerCase())); $('fg').innerHTML = l.length ? l.map((f, i) => `<div class="fcard" style="--i:${i}" data-name="${esc(f.name)}"><img loading="lazy" src="${esc(f.img || '')}" alt=""><b>${esc(f.displayName || f.name)}</b><small>@${esc(f.name)}</small></div>`).join('') : '<div class="empty-games" style="grid-column:1/-1">No friends match.</div>'; };
    draw(); $('fq').oninput = (e) => draw(e.target.value);
    $('social').scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) { toast(e.message); }
  finally { b.disabled = false; b.textContent = 'View friends'; }
};
$('social').addEventListener('click', (e) => {
  const t = e.target.closest('[data-name]'); if (!t) return;
  $('usernameInput').value = t.dataset.name; $('searchForm').requestSubmit(); window.scrollTo({ top: 0, behavior: 'smooth' });
});

/* ---------- particles ---------- */
(function fx() {
  const c = $('fx'); if (!c || reduce) return;
  const x = c.getContext('2d'); let w, h; const N = 55;
  const rs = () => { w = c.width = innerWidth; h = c.height = innerHeight; }; rs(); addEventListener('resize', rs);
  const P = Array.from({ length: N }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3 }));
  (function loop() {
    x.clearRect(0, 0, w, h);
    for (const p of P) { p.x = (p.x + p.vx + w) % w; p.y = (p.y + p.vy + h) % h; x.fillStyle = '#a18aff55'; x.beginPath(); x.arc(p.x, p.y, 1.4, 0, 7); x.fill(); }
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const d = Math.hypot(P[i].x - P[j].x, P[i].y - P[j].y); if (d < 120) { x.strokeStyle = `rgba(141,107,255,${.14 * (1 - d / 120)})`; x.beginPath(); x.moveTo(P[i].x, P[i].y); x.lineTo(P[j].x, P[j].y); x.stroke(); } }
    requestAnimationFrame(loop);
  })();
})();

tab(location.hash.slice(1) || 'home');
})();
