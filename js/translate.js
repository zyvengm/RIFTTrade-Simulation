// Terjemahan teks callout ke bahasa pemain.
// Semua teks callout RIFT dibuat dari daftar kalimat tetap (js/engine.js, botCall), jadi terjemahannya ditulis di sini.
// Tidak ada layanan penerjemah eksternal: teks yang tidak ada di tabel ditampilkan apa adanya.
import { S, save } from './engine.js';
import { I, openSheet, closeSheet, selectSheet } from './ui.js';
import { esc } from './util.js';

export const LANGS = [['en', 'English'], ['id', 'Bahasa Indonesia'], ['es', 'Español'], ['pt', 'Português'], ['zh', '中文'], ['vi', 'Tiếng Việt'], ['ru', 'Русский'], ['ja', '日本語']];

const T = {
  id: {
    'aped in early, chart looks clean': 'masuk di awal, chart-nya bersih',
    'dev locked, sending it': 'dev dikunci, gas',
    'this one runs, trust me': 'yang ini bakal naik, percaya deh',
    'quick flip incoming': 'flip cepat segera datang',
    'new meta, sized up': 'meta baru, size dinaikkan',
    'holders growing fast, loading': 'holder naik cepat, lagi akumulasi',
    'volume is waking up': 'volume mulai bangun',
    'degen play, small size': 'main degen, size kecil',
  },
  es: {
    'aped in early, chart looks clean': 'entré temprano, el gráfico se ve limpio',
    'dev locked, sending it': 'dev bloqueado, a darle',
    'this one runs, trust me': 'este corre, confía en mí',
    'quick flip incoming': 'flip rápido en camino',
    'new meta, sized up': 'nueva meta, subí el tamaño',
    'holders growing fast, loading': 'los holders crecen rápido, comprando',
    'volume is waking up': 'el volumen se está despertando',
    'degen play, small size': 'jugada degen, tamaño pequeño',
  },
  pt: {
    'aped in early, chart looks clean': 'entrei cedo, o gráfico está limpo',
    'dev locked, sending it': 'dev travado, mandando ver',
    'this one runs, trust me': 'esse aqui sobe, confia',
    'quick flip incoming': 'flip rápido a caminho',
    'new meta, sized up': 'meta nova, aumentei a posição',
    'holders growing fast, loading': 'holders crescendo rápido, comprando',
    'volume is waking up': 'o volume está acordando',
    'degen play, small size': 'jogada degen, posição pequena',
  },
  zh: {
    'aped in early, chart looks clean': '早期入场，K线很干净',
    'dev locked, sending it': '开发者已锁仓，冲了',
    'this one runs, trust me': '这个会涨，相信我',
    'quick flip incoming': '快速短线要来了',
    'new meta, sized up': '新叙事，加大仓位',
    'holders growing fast, loading': '持有者快速增长，正在买入',
    'volume is waking up': '成交量开始放大',
    'degen play, small size': '高风险玩法，小仓位',
  },
  vi: {
    'aped in early, chart looks clean': 'vào sớm, biểu đồ nhìn sạch',
    'dev locked, sending it': 'dev đã khóa, lên thôi',
    'this one runs, trust me': 'con này sẽ chạy, tin tôi đi',
    'quick flip incoming': 'sắp có kèo lướt nhanh',
    'new meta, sized up': 'meta mới, tăng vị thế',
    'holders growing fast, loading': 'holder tăng nhanh, đang gom',
    'volume is waking up': 'khối lượng đang thức dậy',
    'degen play, small size': 'chơi degen, vị thế nhỏ',
  },
  ru: {
    'aped in early, chart looks clean': 'зашёл рано, график выглядит чисто',
    'dev locked, sending it': 'дев залочен, залетаю',
    'this one runs, trust me': 'эта пойдёт, поверьте',
    'quick flip incoming': 'скоро быстрый флип',
    'new meta, sized up': 'новая мета, увеличил позицию',
    'holders growing fast, loading': 'холдеры быстро растут, докупаю',
    'volume is waking up': 'объём просыпается',
    'degen play, small size': 'дегенская ставка, маленький размер',
  },
  ja: {
    'aped in early, chart looks clean': '早めに入った、チャートはきれい',
    'dev locked, sending it': '開発者ロック済み、行くぞ',
    'this one runs, trust me': 'これは走る、信じて',
    'quick flip incoming': '短期フリップが来る',
    'new meta, sized up': '新しいメタ、ポジション増やした',
    'holders growing fast, loading': 'ホルダーが急増中、買い増し中',
    'volume is waking up': 'ボリュームが動き出した',
    'degen play, small size': 'デゲン買い、小さめサイズ',
  },
};

// Ikon tombol terjemah: kotak berhuruf A dengan dua panah.
export const TRANSLATE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10V8a4 4 0 0 1 4-4h11M16.5 1.8 19 4l-2.5 2.2M20 14v2a4 4 0 0 1-4 4H5M7.5 17.8 5 20l2.5 2.2"/><path d="M9.5 15 12 8.5 14.5 15M10.5 12.8h3"/></svg>';

const cfg = () => (S.settings = S.settings || {});
// Bahasa pemain: pilihan di sheet, atau bahasa perangkat bila belum memilih.
export const langCode = () => {
  const c = cfg().trLang || (navigator.language || 'en').slice(0, 2).toLowerCase();
  return LANGS.some((l) => l[0] === c) ? c : 'en';
};
export const langName = () => LANGS.find((l) => l[0] === langCode())[1];
export const showTranslated = () => cfg().trMode !== 'original';
// Terjemahan teks, atau null bila bahasa pemain Inggris / kalimatnya tidak ada di tabel.
export function translate(text) {
  const l = langCode();
  return l === 'en' ? null : (T[l] && T[l][text]) || null;
}

export function translationSheet(onDone) {
  const sh = openSheet('');
  const MODES = [['translation', 'Show translation by default'], ['original', 'Show original by default']];
  const draw = () => {
    const cur = showTranslated() ? 'translation' : 'original';
    sh.innerHTML = '<div class="grab"></div><div class="sh-t">Translation Display</div>'
      + MODES.map(([k, l]) => `<div class="opt ${k === cur ? 'on' : ''}" data-m="${k}"><span>${l}</span><i class="radio"></i></div>`).join('')
      + `<div class="opt" data-lang><span>Translate to<small>${esc(langName())}${cfg().trLang ? '' : ' (device language)'}</small></span><span class="inl">${I.chevR.replace('<svg', '<svg width="18" height="18"')}</span></div>`;
  };
  sh.addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]');
    if (m) { cfg().trMode = m.dataset.m; save(); closeSheet(); if (onDone) onDone(); return; }
    if (e.target.closest('[data-lang]')) {
      selectSheet('Translate to', LANGS.map((l) => l[1]), langName(), (v) => {
        cfg().trLang = LANGS.find((l) => l[1] === v)[0]; save();
        if (onDone) onDone();
        translationSheet(onDone);
      });
    }
  });
  draw();
}
