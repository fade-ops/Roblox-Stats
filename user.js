export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }
  try {
    const query = String(req.body?.query || '').trim();
    if (!query) return res.status(400).json({ error: 'Enter a username or user ID.' });

    let user;
    if (/^\d+$/.test(query)) {
      const r = await fetch(`https://users.roblox.com/v1/users/${encodeURIComponent(query)}`);
      if (r.status === 404) return res.status(404).json({ error: 'No Roblox user found with that ID.' });
      if (!r.ok) throw new Error('Roblox could not load that user. Try again in a moment.');
      user = await r.json();
    } else {
      const r = await fetch('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [query], excludeBannedUsers: false })
      });
      if (!r.ok) throw new Error('Roblox username search is temporarily unavailable.');
      const result = await r.json();
      user = result.data?.[0];
      if (!user) return res.status(404).json({ error: 'Username not found. Check the spelling and try again.' });
      const detail = await fetch(`https://users.roblox.com/v1/users/${user.id}`);
      if (detail.ok) user = await detail.json();
    }

    const getCount = async (url) => {
      try {
        const r = await fetch(url);
        if (!r.ok) return null;
        const d = await r.json();
        return typeof d.count === 'number' ? d.count : null;
      } catch { return null; }
    };
    const [friends, followers, following, avatarResult, gamesResult] = await Promise.all([
      getCount(`https://friends.roblox.com/v1/users/${user.id}/friends/count`),
      getCount(`https://friends.roblox.com/v1/users/${user.id}/followers/count`),
      getCount(`https://friends.roblox.com/v1/users/${user.id}/followings/count`),
      fetch(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${user.id}&size= avatar` .replace('size= avatar','size=420x420&format=Png&isCircular=false')).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch(`https://games.roblox.com/v2/users/${user.id}/games?accessFilter=Public&limit=6&sortOrder=Desc`).then(r => r.ok ? r.json() : null).catch(() => null)
    ]);

    const avatar = avatarResult?.data?.[0]?.imageUrl || null;
    const rawGames = gamesResult?.data || [];
    const ids = rawGames.map(g => g.id).filter(Boolean);
    let thumbnails = {};
    if (ids.length) {
      try {
        const tr = await fetch(`https://thumbnails.roblox.com/v1/games/icons?universeIds=${ids.join(',')}&size=256x144&format=Png&isCircular=false`);
        if (tr.ok) {
          const td = await tr.json();
          for (const item of (td.data || [])) thumbnails[item.targetId] = item.imageUrl;
        }
      } catch {}
    }
    const games = rawGames.map(g => ({
      id: g.id, name: g.name, playing: g.placeVisits ? 0 : (g.playing || 0),
      visits: g.placeVisits || g.visits || 0, thumbnail: thumbnails[g.id] || null
    }));
    return res.status(200).json({
      user: {
        id: user.id, name: user.name, displayName: user.displayName,
        description: user.description, created: user.created, isBanned: user.isBanned
      },
      avatar, counts: { friends, followers, following }, games
    });
  } catch (error) {
    return res.status(502).json({ error: error.message || 'Unable to reach Roblox right now.' });
  }
}
