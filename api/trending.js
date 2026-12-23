// Vercel Function: data Hot Searches dan Trending dari CoinGecko (API key dari Environment Variable COINGECKO_API_KEY).
//   /api/trending?kind=hot   -> koin yang paling dicari di CoinGecko (search/trending)
//   /api/trending?kind=trend -> pool DEX Solana yang sedang trending (onchain/networks/solana/trending_pools)
// Hasil dinormalkan supaya js/trending.js tidak perlu tahu bentuk respons CoinGecko. Di-cache 2 menit di edge Vercel.
const API = 'https://api.coingecko.com/api/v3';

const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
// "$1,361,264,531" atau "$9.5B" -> angka
function money(s) {
  const m = String(s ?? '').replace(/,/g, '').match(/([\d.]+)\s*([KMBT])?/i);
  if (!m) return null;
  const n = parseFloat(m[1]); if (!Number.isFinite(n)) return null;
  return n * ({ K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[(m[2] || '').toUpperCase()] || 1);
}
// perubahan harga: ubah jadi { m5, m15, m30, h1, h6, h24 } hanya yang berupa angka
function pcts(o) {
  const out = {};
  for (const k of ['m5', 'm15', 'm30', 'h1', 'h6', 'h24']) { const v = num(o && o[k]); if (v !== null) out[k] = v; }
  return out;
}

async function cg(path, key) {
  const r = await fetch(API + path, { headers: key ? { 'x-cg-demo-api-key': key } : {} });
  if (!r.ok) throw new Error('CoinGecko ' + r.status);
  return r.json();
}

function hot(j) {
  return (j.coins || []).map((c) => c.item).filter(Boolean).map((it) => {
    const d = it.data || {}, p = d.price_change_percentage_24h;
    return {
      key: it.id, name: it.name, sym: String(it.symbol || '').toUpperCase(), img: it.small || it.thumb || '',
      mc: money(d.market_cap), vol24: money(d.total_volume), pc: pcts({ h24: p && (p.usd ?? p) }),
    };
  }).filter((x) => x.mc > 0);
}

function trend(j) {
  const inc = new Map((j.included || []).map((o) => [o.id, o.attributes || {}]));
  return (j.data || []).map((p) => {
    const a = p.attributes || {}, rel = p.relationships || {};
    const tokId = rel.base_token && rel.base_token.data && rel.base_token.data.id, tok = inc.get(tokId) || {};
    const dexId = rel.dex && rel.dex.data && rel.dex.data.id, dex = inc.get(dexId) || {};
    const tx = a.transactions || {}, t24 = tx.h24 || {}, t1 = tx.h1 || {};
    return {
      key: tok.address || a.address, name: tok.name || String(a.name || '').split(' / ')[0], sym: String(tok.symbol || String(a.name || '').split(' / ')[0]).toUpperCase(),
      img: tok.image_url && tok.image_url !== 'missing.png' ? tok.image_url : '', pad: dex.name || '',
      mc: num(a.market_cap_usd) || num(a.fdv_usd), liq: num(a.reserve_in_usd), vol24: num(a.volume_usd && a.volume_usd.h24), vol1h: num(a.volume_usd && a.volume_usd.h1),
      txs24: (num(t24.buys) || 0) + (num(t24.sells) || 0), txs1h: (num(t1.buys) || 0) + (num(t1.sells) || 0),
      created: a.pool_created_at ? Date.parse(a.pool_created_at) : null, pc: pcts(a.price_change_percentage),
    };
  }).filter((x) => x.key && x.mc > 0);
}

module.exports = async function handler(req, res) {
  const kind = String(req.query.kind || '');
  if (kind !== 'hot' && kind !== 'trend') { res.status(400).json({ error: 'kind harus hot atau trend' }); return; }
  const key = process.env.COINGECKO_API_KEY;
  try {
    const items = kind === 'hot'
      ? hot(await cg('/search/trending', key))
      : trend(await cg('/onchain/networks/solana/trending_pools?include=base_token,dex&page=1', key));
    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=600');
    res.status(200).json({ items });
  } catch (e) {
    res.status(502).json({ error: String(e.message || e) });
  }
};
