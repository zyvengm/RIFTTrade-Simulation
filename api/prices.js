// Vercel Function: proxy harga CoinGecko. API key disimpan di Environment Variable COINGECKO_API_KEY (sisi server),
// jadi tidak pernah dikirim ke browser. Browser memanggil /api/prices?ids=solana,ethereum,... (lihat js/price.js).
// Respons di-cache di edge Vercel selama 60 detik, jadi semua pemain berbagi satu permintaan ke CoinGecko per menit.

// Hanya koin yang dipakai game ini yang boleh diminta, supaya endpoint ini tidak bisa dipakai sebagai proxy bebas.
const ALLOWED = new Set(['solana', 'binancecoin', 'ethereum', 'hyperliquid', 'okb', 'avalanche-2', 'tether', 'usd-coin', 'monad']);

module.exports = async function handler(req, res) {
  const ids = [...new Set(String(req.query.ids || '').split(',').map((s) => s.trim()).filter((c) => ALLOWED.has(c)))].sort();
  if (!ids.length) { res.status(400).json({ error: 'ids tidak valid' }); return; }
  const key = process.env.COINGECKO_API_KEY;
  try {
    const r = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd&include_24hr_change=true`, {
      headers: key ? { 'x-cg-demo-api-key': key } : {},
    });
    if (!r.ok) { res.status(502).json({ error: 'CoinGecko ' + r.status }); return; }
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
    res.status(200).json(await r.json());
  } catch (e) {
    res.status(502).json({ error: 'CoinGecko tidak terjangkau' });
  }
};
