// Cloudflare Pages: set GEMINI_API_KEY in Settings > Variables and Secrets. APP_PASS is optional.
export async function onRequestPost({ request, env }) {
  let code = 200, out = '';
  const res = { status(c) { code = c; return this; }, send(b) { out = b; return this; }, setHeader() {} };
  const req = { method: 'POST', headers: Object.fromEntries(request.headers), body: await request.json().catch(() => ({})) };
  const process = { env };
  await (async () => {
  if (req.method !== 'POST') return res.status(405).send('POST only');
  const { GEMINI_API_KEY: key, APP_PASS: pass, GEMINI_MODEL: model = 'gemini-flash-latest' } = process.env;
  if (!key) return res.status(500).send('সার্ভারে GEMINI_API_KEY দেওয়া নেই।');
  const site = req.headers['sec-fetch-site'];
  if ((site && site !== 'same-origin') || (pass && req.headers['x-pass'] !== pass)) return res.status(403).send('পাসকোড সঠিক নয়।');
  const { text = '', style = '' } = req.body || {};
  if (!text.trim() || text.length > 12000) return res.status(400).send('১ থেকে ১২০০০ অক্ষরের খবর দিন।');
  const prompt = `তুমি একজন অভিজ্ঞ বাংলা বার্তা সম্পাদক। নিচের খবরটি সম্পূর্ণ নিজের বাক্যগঠনে, সহজ ও স্বাভাবিক সংবাদভাষায় নতুন করে লেখো। ধরন: ${style}। কোনো তথ্য বানাবে না। নাম, সংখ্যা, তারিখ ও সরাসরি উদ্ধৃতি অপরিবর্তিত রাখবে এবং কে বলেছে তা উল্লেখ করবে। প্রথমে একটি নতুন শিরোনাম, তারপর মূল খবর। আর কিছু লিখবে না।\n\n${text}`;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
  const j = await r.json().catch(() => ({}));
  const out = j.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('');
  if (!r.ok || !out) return res.status(502).send(j.error?.message || 'AI থেকে উত্তর আসেনি।');
  res.setHeader('content-type', 'text/plain; charset=utf-8');
  res.send(out);
  })();
  return new Response(out, { status: code, headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
