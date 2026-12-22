// Daftar launchpad (platform) RIFT dan logonya. Platform tanpa file logo memakai simbol buatan sendiri.
export const LAUNCHPADS = ['Pump', 'Mayhem', 'HR', 'Bonk', 'Bonkers', 'Moonshot', 'Boop', 'Believe', 'Bags', 'Studio'];
const LOGOS = { Pump: 'pump', Mayhem: 'mayhem', HR: 'hr', Bonk: 'bonk', Bonkers: 'bonkers' };
export const platformLogo = (name) => (LOGOS[name] ? `assets/platforms/${LOGOS[name]}.png` : '');
// Ikon kecil di depan nama platform (chip filter, Cooking, info token).
export const platformIcon = (name, size = 18) => {
  const src = platformLogo(name);
  return src ? `<img src="${src}" width="${size}" height="${size}" alt="" style="object-fit:contain;vertical-align:-3px">` : '';
};
// Warna dan simbol cadangan tiap launchpad. HR dan Bonkers selalu punya file logo.
const PAD = {
  Pump: ['#7ef0a8', '<rect x="3" y="8" width="18" height="8" rx="4" transform="rotate(-45 12 12)" fill="#7ef0a8"/><path d="M14.800 3.600a4 4 0 015.600 5.600L16 13.700 10.300 8z" fill="#e8e8e8"/>'],
  Moonshot: ['#e4ff3b', '<path d="M21 3L3 11l8 2 2 8z" fill="#e4ff3b"/>'],
  Bonk: ['#ff8a3d', '<path d="M5 19L17 5M10 21L21 9M3 13l8-9" stroke="#ff8a3d" stroke-width="2.600" stroke-linecap="round"/>'],
  Boop: ['#ff7ac8', '<circle cx="12" cy="12" r="6" fill="#ff7ac8"/>'],
  Believe: ['#5ee6c4', '<path d="M12 3l9 9-9 9-9-9z" fill="#5ee6c4"/>'],
  Mayhem: ['#ff5d5d', '<path d="M13 2L5 14h6l-1 8 9-13h-6z" fill="#ff5d5d"/>'],
  Bags: ['#8ee04a', '<path d="M6 9h12l1.500 11h-15zM9 9V7a3 3 0 016 0v2" fill="#8ee04a"/>'],
  Studio: ['#4d8dff', '<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9z" fill="none" stroke="#4d8dff" stroke-width="2.400"/>'],
  HR: ['#2ee59d', ''],
  Bonkers: ['#ff5a1f', ''],
};
export const platformColor = (name) => (PAD[name] || PAD.Studio)[0];
// Isi lencana di foto token: hanya ikon platform (tanpa logo chain). '' bila platform tidak diketahui.
export const platformMark = (name) => {
  const src = platformLogo(name);
  if (src) return `<img src="${src}" alt="">`;
  return PAD[name] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${PAD[name][1]}</svg>` : '';
};
