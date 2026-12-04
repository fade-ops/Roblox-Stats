const J = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error('Roblox returned ' + r.status); return r.json(); };
const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => (Math.random() * 16 | 0).toString(16));
const FALLBACK = [383310974, 994732206, 66654135];

async function details(ids) {
  ids = [...new Set(ids)].slice(0, 50);
  if (!ids.length) return [];
  const q = ids.join(',');
  const [g, v, t] = await Promise.all([
    J(`https://games.roblox.com/v1/games?universeIds=${q}`),
    J(`https://games.roblox.com/v1/games/votes?universeIds=${q}`).catch(() => ({ data: [] })),
    J(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${q}&size=256x256&format=Png&isCircular=false`).catch(() => ({ data: [] }))
  ]);
  const votes = {}, icons = {};
  (v.data || []).forEach(x => votes[x.id] = x);
  (t.data || []).forEach(x => icons[x.targetId] = x.imageUrl);
  return (g.data || []).map(x => ({
    id: x.id, placeId: x.rootPlaceId, name: x.name, description: x.description,
    creator: x.creator?.name, playing: x.playing || 0, visits: x.visits || 0,
    favorites: x.favoritedCount || 0, maxPlayers: x.maxPlayers, genre: x.genre,
    created: x.created, updated: x.updated,
    up: votes[x.id]?.upVotes || 0, down: votes[x.id]?.downVotes || 0, icon: icons[x.id] || null
  }));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
  try {
    const { mode = 'top', q = '', id = '' } = req.query;
    let ids = [];
    if (mode === 'top') {
      try {
        const s = await J('https://games.roblox.com/v1/games/sorts?gameSortsContext=GamesDefaultSorts');
        const token = s.sorts?.[0]?.token;
        const l = await J(`https://games.roblox.com/v1/games/list?sortToken=${token}&maxRows=24`);
        ids = (l.games || []).map(g => g.universeId);
      } catch { ids = FALLBACK; }
      if (!ids.length) ids = FALLBACK;
    } else if (mode === 'search') {
      const term = String(q).trim().slice(0, 60);
      if (!term) return res.status(400).json({ error: 'Type a game name to search.' });
      try {
        const o = await J(`https://apis.roblox.com/search-api/omni-search?searchQuery=${encodeURIComponent(term)}&sessionId=${uuid()}&pageType=all`);
        for (const grp of o.searchResults || []) for (const c of grp.contents || []) if (c.universeId) ids.push(c.universeId);
      } catch {
        const l = await J(`https://games.roblox.com/v1/games/list?keyword=${encodeURIComponent(term)}&maxRows=24`).catch(() => ({}));
        ids = (l.games || []).map(g => g.universeId);
      }
      if (!ids.length) return res.status(404).json({ error: 'No games matched that search.' });
    } else if (mode === 'detail') {
      const n = String(id).replace(/\D/g, '');
      if (!n) return res.status(400).json({ error: 'Enter a numeric game ID.' });
      let list = await details([n]).catch(() => []);
      if (!list.length) {
        const u = await J(`https://apis.roblox.com/universes/v1/places/${n}/universe`).catch(() => null);
        if (u?.universeId) list = await details([u.universeId]);
      }
      if (!list.length) return res.status(404).json({ error: 'No game found for that ID.' });
      return res.status(200).json({ game: list[0] });
    }
    const games = await details(ids);
    if (mode === 'top') games.sort((a, b) => b.playing - a.playing);
    return res.status(200).json({ games });
  } catch (e) {
    return res.status(502).json({ error: e.message || 'Unable to reach Roblox right now.' });
  }
}
