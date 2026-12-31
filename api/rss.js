// Vercel: /api/rss?url=...  returns only RSS/Atom feeds, to this site's own pages
module.exports = async (req, res) => {
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return res.status(403).send('forbidden');
  try {
    const url = new URL(req.query.url);
    if (!/^https?:$/.test(url.protocol)) throw 0;
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (news ticker)' } });
    const body = await r.text();
    if (!/<(rss|feed|rdf)[\s:>]/i.test(body.slice(0, 2000))) return res.status(415).send('not a feed');
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.setHeader('cache-control', 's-maxage=120');
    res.send(body.slice(0, 2000000));
  } catch (e) { res.status(502).send('failed'); }
};
