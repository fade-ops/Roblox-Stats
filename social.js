const J = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error('Roblox returned ' + r.status); return r.json(); };

async function heads(ids) {
  const map = {};
  for (let i = 0; i < ids.length; i += 100) {
    const d = await J(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${ids.slice(i, i + 100).join(',')}&size=150x150&format=Png&isCircular=false`).catch(() => ({ data: [] }));
    (d.data || []).forEach(x => map[x.targetId] = x.imageUrl);
  }
  return map;
}

function score(u, d, batch) {
  let s = 0; const why = [];
  const n = u.name;
  if (/\d{5,}/.test(n)) { s += 25; why.push('long number in username'); }
  if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(n)) { s += 15; why.push('random-looking letters'); }
  if (u.displayName === n) s += 5;
  if (d) {
    const days = (Date.now() - new Date(d.created)) / 864e5;
    if (days < 30) { s += 25; why.push('account under 30 days old'); }
    else if (days < 180) { s += 10; why.push('account under 6 months old'); }
    if (!String(d.description || '').trim()) { s += 10; why.push('empty bio'); }
    if (batch[String(d.created).slice(0, 10)] >= 4) { s += 20; why.push('created same day as several others'); }
  }
  return { s: Math.min(100, s), why };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
  try {
    const { mode, id } = req.query;
    const uid = String(id || '').replace(/\D/g, '');
    if (!uid) return res.status(400).json({ error: 'Missing user ID.' });

    if (mode === 'friends') {
      const f = await J(`https://friends.roblox.com/v1/users/${uid}/friends`);
      const list = (f.data || []).slice(0, 200);
      const img = await heads(list.map(x => x.id));
      return res.status(200).json({
        friends: list.map(x => ({ id: x.id, name: x.name, displayName: x.displayName, verified: !!x.hasVerifiedBadge, img: img[x.id] || null }))
      });
    }

    if (mode === 'audit') {
      const f = await J(`https://friends.roblox.com/v1/users/${uid}/followers?limit=100&sortOrder=Desc`);
      const sample = f.data || [];
      if (!sample.length) return res.status(200).json({ sampled: 0, analyzed: 0 });
      const detail = {};
      const pick = sample.slice(0, 40);
      for (let i = 0; i < pick.length; i += 10) {
        await Promise.all(pick.slice(i, i + 10).map(async u => {
          try { detail[u.id] = await J(`https://users.roblox.com/v1/users/${u.id}`); } catch {}
        }));
      }
      const batch = {};
      Object.values(detail).forEach(d => { const k = String(d.created).slice(0, 10); batch[k] = (batch[k] || 0) + 1; });
      const rows = sample.map(u => ({ u, ...score(u, detail[u.id], batch), deep: !!detail[u.id] }));
      const flagged = rows.filter(r => r.s >= 45).sort((a, b) => b.s - a.s);
      const img = await heads(flagged.slice(0, 12).map(r => r.u.id));
      const pct = Math.round(flagged.length / rows.length * 100);
      const avg = Math.round(rows.reduce((a, r) => a + r.s, 0) / rows.length);
      return res.status(200).json({
        sampled: rows.length, analyzed: Object.keys(detail).length, suspicious: flagged.length, pct, avg,
        verdict: pct >= 40 ? 'High bot risk' : pct >= 20 ? 'Some suspicious accounts' : pct >= 8 ? 'Mostly organic' : 'Looks organic',
        flagged: flagged.slice(0, 12).map(r => ({ id: r.u.id, name: r.u.name, score: r.s, reasons: r.why, img: img[r.u.id] || null }))
      });
    }
    return res.status(400).json({ error: 'Unknown mode.' });
  } catch (e) {
    return res.status(502).json({ error: e.message || 'Unable to reach Roblox right now.' });
  }
}
