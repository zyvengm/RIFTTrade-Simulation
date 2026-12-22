// Daftar launchpad (platform) RIFT dan logonya. Platform tanpa logo tampil sebagai teks saja.
export const LAUNCHPADS = ['Pump', 'Mayhem', 'HR', 'Bonk', 'Bonkers', 'Moonshot', 'Boop', 'Believe', 'Bags', 'Studio'];
const LOGOS = { Pump: 'pump', Mayhem: 'mayhem', HR: 'hr', Bonk: 'bonk', Bonkers: 'bonkers' };
export const platformLogo = (name) => (LOGOS[name] ? `assets/platforms/${LOGOS[name]}.png` : '');
// Ikon kecil di depan nama platform (chip filter, Cooking, info token).
export const platformIcon = (name, size = 18) => {
  const src = platformLogo(name);
  return src ? `<img src="${src}" width="${size}" height="${size}" alt="" style="object-fit:contain;vertical-align:-3px">` : '';
};
