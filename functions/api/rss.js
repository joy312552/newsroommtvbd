// Cloudflare Pages: /api/rss?url=...
export async function onRequestGet({ request }) {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return new Response('forbidden', { status: 403 });
  try {
    const url = new URL(new URL(request.url).searchParams.get('url'));
    if (!/^https?:$/.test(url.protocol)) throw 0;
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (news ticker)' } });
    const body = await r.text();
    if (!/<(rss|feed|rdf)[\s:>]/i.test(body.slice(0, 2000))) return new Response('not a feed', { status: 415 });
    return new Response(body.slice(0, 2000000), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 's-maxage=120' } });
  } catch (e) { return new Response('failed', { status: 502 }); }
}
