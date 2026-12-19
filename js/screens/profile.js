// Edit profile: username, display name, bio, foto profil & banner dari galeri.
import { S, save } from '../engine.js';
import { I, DEFAULT_PFP, showToast } from '../ui.js';
import { esc } from '../util.js';

const BIO_MAX = 160;
const NAME_RE = /^[A-Za-z0-9_.]{3,24}$/;

// Baca gambar dari galeri, crop "cover" ke w x h, lalu kompres supaya muat di localStorage.
function readImage(file, w, h) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Please choose an image file'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k;
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
      g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image')); };
    img.src = url;
  });
}

export function mount(root) {
  const draft = { avatar: S.avatar || '', banner: S.banner || '' };
  let target = 'avatar';
  root.innerHTML = `
    <div class="ep">
      <div class="ep-hd"><button class="ib" data-back aria-label="Back">${I.back}</button><h1>Edit profile</h1><span></span></div>
      <div class="ep-bn" id="bn"><div class="ep-bb"><button class="ib" data-pick="banner" aria-label="Change banner">${I.pen}</button><button class="ib dn" data-clear="banner" aria-label="Remove banner">${I.trash}</button></div></div>
      <div class="ep-av"><div class="ep-ph" id="ph"></div><button class="ed" data-pick="avatar" aria-label="Change profile picture">${I.pen}</button></div>
      <label class="ep-l" for="un">Username</label>
      <div class="ep-f"><span>@</span><input id="un" maxlength="24" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(S.handle)}"></div>
      <label class="ep-l" for="dn">Display name</label>
      <div class="ep-f"><input id="dn" maxlength="24" autocomplete="off" placeholder="${esc(S.handle)}" value="${esc(S.displayName || '')}"></div>
      <div class="ep-l ep-bio"><label for="bio">Bio</label><span><b id="bc">0</b> / ${BIO_MAX}</span></div>
      <textarea class="ep-ta" id="bio" maxlength="${BIO_MAX}" placeholder="Describe yourself">${esc(S.bio || '')}</textarea>
      <div class="ep-sp"></div>
      <button class="btn w ep-save" id="save">Save changes</button>
      <input type="file" accept="image/*" id="file" hidden>
    </div>`;
  const $ = (s) => root.querySelector(s);

  function paint() {
    if (draft.banner) $('#bn').style.backgroundImage = `url("${draft.banner}")`; else $('#bn').style.removeProperty('background-image');
    $('#ph').innerHTML = draft.avatar ? `<img src="${draft.avatar}" alt="">` : DEFAULT_PFP;
    $('[data-clear]').hidden = !draft.banner;
  }
  const count = () => { $('#bc').textContent = $('#bio').value.length; };

  root.addEventListener('click', (e) => {
    const p = e.target.closest('[data-pick]');
    if (p) { target = p.dataset.pick; const f = $('#file'); f.value = ''; f.click(); return; }
    if (e.target.closest('[data-clear]')) { draft.banner = ''; paint(); return; }
    if (e.target.closest('#save')) {
      const un = $('#un').value.trim(), dn = $('#dn').value.trim();
      if (!NAME_RE.test(un)) return showToast('Username: 3-24 letters, numbers, _ or .', 'err');
      S.handle = un; S.displayName = dn; S.bio = $('#bio').value.trim().slice(0, BIO_MAX);
      S.avatar = draft.avatar; S.banner = draft.banner;
      save(); showToast('Profile updated');
      location.hash = '#/portfolio';
    }
  });
  $('#file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      if (target === 'avatar') draft.avatar = await readImage(f, 320, 320);
      else draft.banner = await readImage(f, 1080, 400);
      paint();
    } catch (err) { showToast(err.message, 'err'); }
  });
  $('#bio').addEventListener('input', count);
  paint(); count();
  return {};
}
