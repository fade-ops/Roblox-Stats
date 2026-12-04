const $ = (id) => document.getElementById(id);
const form = $('searchForm');
const input = $('usernameInput');
const button = $('searchButton');
const results = $('results');
const message = $('message');

const number = (n) => Number(n || 0).toLocaleString('en-US');
const date = (value) => new Date(value).toLocaleDateString(undefined, {year:'numeric', month:'long', day:'numeric'});
const yearsOld = (value) => {
  const ms = Date.now() - new Date(value).getTime();
  const days = Math.floor(ms / 86400000);
  if (days >= 365) return `${(days / 365.2425).toFixed(1)} yrs`;
  if (days >= 30) return `${Math.floor(days / 30.44)} mos`;
  return `${days} days`;
};
function showMessage(text, loading=false) {
  message.textContent = text;
  message.className = `message${loading ? ' loading' : ''}`;
}
function hideMessage(){ message.className = 'message hidden'; }
function safeText(value, fallback='—'){ return value && String(value).trim() ? value : fallback; }

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const query = input.value.trim();
  if (!query) { showMessage('Enter a Roblox username or user ID to search.'); return; }
  button.disabled = true;
  button.querySelector('span').textContent = 'Searching...';
  results.classList.add('hidden');
  showMessage('Looking up the Roblox profile...', true);
  try {
    const response = await fetch('/api/user', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({query})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not find that Roblox user.');
    render(data);
    hideMessage();
    results.classList.remove('hidden');
    results.scrollIntoView({behavior:'smooth', block:'start'});
  } catch (error) {
    showMessage(error.message || 'Something went wrong. Please try again.');
  } finally {
    button.disabled = false;
    button.querySelector('span').textContent = 'Search';
  }
});

function render(data) {
  const {user, avatar, counts, games} = data; window.currentUser = user;
  $('avatar').src = avatar || '';
  $('avatar').alt = `${user.name}'s Roblox avatar`;
  $('displayName').textContent = safeText(user.displayName, user.name);
  $('handle').textContent = `@${user.name}`;
  $('userId').textContent = `USER ID: ${number(user.id)}`;
  $('description').textContent = safeText(user.description, 'No description provided.');
  $('joined').textContent = date(user.created);
  $('createdAgo').textContent = `${yearsOld(user.created)} ago`;
  $('friends').textContent = counts.friends === null ? 'Private' : number(counts.friends);
  $('followers').textContent = counts.followers === null ? 'Private' : number(counts.followers);
  $('following').textContent = counts.following === null ? 'Private' : number(counts.following);
  $('age').textContent = yearsOld(user.created);
  $('profileLink').href = `https://www.roblox.com/users/${user.id}/profile`;
  $('bannedBadge').classList.toggle('hidden', !user.isBanned);
  // Roblox's verified badge is not exposed consistently by the public user endpoint.
  $('verified').classList.add('hidden');
  const gamesEl = $('games');
  gamesEl.innerHTML = '';
  $('gameCount').textContent = `${games.length} shown`;
  if (!games.length) {
    gamesEl.innerHTML = '<div class="empty-games">No public experiences found for this account.</div>';
    return;
  }
  for (const game of games) {
    const card = document.createElement('article');
    card.className = 'game-card hov'; card.style.cursor = 'pointer'; card.onclick = () => window.openGame && openGame(game.id);
    const img = document.createElement('img');
    img.className = 'game-thumb';
    img.alt = '';
    img.loading = 'lazy';
    img.src = game.thumbnail || '';
    const info = document.createElement('div');
    info.className = 'game-info';
    const title = document.createElement('div');
    title.className = 'game-title';
    title.textContent = game.name || 'Untitled experience';
    const meta = document.createElement('div');
    meta.className = 'game-meta';
    meta.textContent = `${number(game.playing)} playing  ·  ${number(game.visits)} visits`;
    info.append(title, meta);
    card.append(img, info);
    gamesEl.append(card);
  }
}
