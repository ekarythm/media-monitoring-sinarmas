(() => {
'use strict';
const CFG = window.MM_CONFIG || {};
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c);
  return e;
};
const nf = (n) => Number(n).toLocaleString('id-ID');
const S = { token: null, sesi: null, baris: [], siap: [], jalan: false, tab: 'masuk' };
const SOSIAL_BUTUH_TEKS = ['Threads', 'Instagram', 'Facebook'];
const SEKALI = 4;

/* ---------- Komunikasi ---------- */
const pesan = (t, salah) => { const p = $('#pesan'); p.textContent = t || ''; p.hidden = !t; p.classList.toggle('salah', !!salah); };
class Galat extends Error { constructor(p, k) { super(p); this.kode = k; } }
const kirim = async (aksi, isi) => {
  let d;
  try {
    // Tanpa header khusus, supaya browser tidak mengirim permintaan pendahuluan yang tidak didukung Apps Script.
    const r = await fetch(CFG.api, { method: 'POST', body: JSON.stringify(Object.assign({ aksi, token: S.token }, isi)) });
    d = await r.json();
  } catch (e) { throw new Galat('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.', 'jaringan'); }
  if (!d.ok) { if (d.kode === 'login') keluar(d.pesan); throw new Galat(d.pesan || 'Permintaan gagal.', d.kode); }
  return d;
};

/* ---------- Login ---------- */
const keluar = (p) => { S.token = null; S.sesi = null; tampil(); pesan(p || '', !!p); };
const masuk = async (res) => {
  S.token = res.credential; pesan('Memeriksa akses…');
  try { S.sesi = await kirim('sesi'); pesan(''); tampil(); } catch (e) { const m = e.message; S.token = null; S.sesi = null; tampil(); pesan(m, true); }
};
const tampil = () => {
  const on = !!S.sesi;
  $('#login').hidden = on; $('#tabs').hidden = !on; $('#keluar').hidden = !on;
  $('#akun').textContent = on ? S.sesi.email + ' (' + S.sesi.peran + ')' : '';
  ['masuk', 'tinjau'].forEach((t) => { $('#' + t).hidden = !on || S.tab !== t; const b = $('#t-' + t), p = S.tab === t; b.setAttribute('aria-selected', String(p)); b.tabIndex = p ? 0 : -1; });
  $('#n-tinjau').textContent = on ? '(' + nf(S.sesi.antrean.tinjau) + ')' : '';
  if (on && S.tab === 'tinjau') muat();
};
const siapLogin = () => {
  if (!CFG.api || !CFG.clientId) { $('#login h2').textContent = 'Belum terhubung'; $('#login-ket').textContent = 'Apps Script belum dipasang. Isi alamat web app dan Client ID di config.js sesuai panduan pemasangan.'; return; }
  if (window.MM_MASUK) return window.MM_MASUK(masuk);
  const s = h('script', { src: 'https://accounts.google.com/gsi/client', async: true, onload: () => {
    google.accounts.id.initialize({ client_id: CFG.clientId, callback: masuk });
    google.accounts.id.renderButton($('#gbtn'), { theme: 'outline', size: 'large', shape: 'rectangular', text: 'signin_with', locale: 'id' });
  }, onerror: () => pesan('Layanan masuk Google tidak dapat dimuat.', true) });
  document.head.append(s);
};

/* ---------- Membaca masukan ---------- */
const SAL = (u) => {
  const m = /^https?:\/\/([^\/?#]+)/i.exec(u); const x = m ? m[1].toLowerCase() : '';
  return /(^|\.)threads\.(com|net)$/.test(x) ? 'Threads' : /(^|\.)(x|twitter)\.com$/.test(x) ? 'X' : /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/.test(x) ? 'Facebook' : /(^|\.)instagram\.com$/.test(x) ? 'Instagram' : /(^|\.)tiktok\.com$/.test(x) ? 'TikTok' : 'Media Online';
};
// CSV/TSV dengan tanda kutip, termasuk baris baru di dalam kutip.
const urai = (t, sep) => {
  const out = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"' && c === '') q = true;
    else if (ch === sep) { r.push(c); c = ''; }
    else if (ch === '\n') { r.push(c); out.push(r); r = []; c = ''; }
    else if (ch !== '\r') c += ch;
  }
  r.push(c); out.push(r);
  return out.filter((x) => x.some((y) => y.trim()));
};
const NAMA = { link: /^(link|url|tautan)/, teks: /^(teks|isi|text|caption|content|konten)$/, judul: /^(judul|title|headline)/, sumber: /^(akun|penulis|sumber|media|platform|author|username|source)/, tgl: /^(tanggal|tgl|date)/, jam: /^(jam|waktu|time)/, keyword: /^(keyword|kata kunci)/, views: /^(views?|tayangan|dilihat)$/, likes: /^(likes?|suka)$/, reposts: /^(reposts?|retweets?|shares?|unggah ulang|bagikan)$/, replies: /^(repl(y|ies)|comments?|balasan|komentar)$/, eng: /^engagement/ };
const BLN = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const tglIso = (t) => {
  t = String(t || '').trim(); let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t))) return m[0];
  if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(t))) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  if ((m = /^(\d{1,2})\s+([A-Za-z]{3})[A-Za-z]*\s+(\d{4})/.exec(t)) && BLN[m[2].toLowerCase()]) return m[3] + '-' + String(BLN[m[2].toLowerCase()]).padStart(2, '0') + '-' + m[1].padStart(2, '0');
  return '';
};
const jamIso = (t) => { const m = /(\d{1,2})[.:](\d{2})/.exec(String(t || '')); return m && +m[1] < 24 && +m[2] < 60 ? m[1].padStart(2, '0') + '.' + m[2] : ''; };
// Angka gaya Indonesia: 20.700 = 20700; 1,2 rb = 1200.
const angka = (t) => {
  const m = /([\d.,]+)\s*(rb|ribu|k|jt|juta|m)?\b/i.exec(String(t || '')); if (!m) return null;
  const kali = m[2] ? (/^(rb|ribu|k)$/i.test(m[2]) ? 1e3 : 1e6) : 1;
  const s = kali > 1 ? m[1].replace(',', '.') : m[1].replace(/[.,](?=\d{3}(\D|$))/g, '');
  const n = parseFloat(s); return isFinite(n) ? Math.round(n * kali) : null;
};
const daftarEng = (t) => {
  const o = {}, s = String(t || '');
  [['views', /([\d.,]+\s*(?:rb|ribu|k|jt|juta)?)\s*(?:tayangan|views?|dilihat)/i], ['likes', /([\d.,]+\s*(?:rb|ribu|k|jt|juta)?)\s*(?:tanda suka|suka|likes?)/i], ['reposts', /([\d.,]+\s*(?:rb|ribu|k|jt|juta)?)\s*(?:repost|retweet|unggah ulang|share)/i], ['replies', /([\d.,]+\s*(?:rb|ribu|k|jt|juta)?)\s*(?:balasan|komentar|repl|comment)/i]].forEach(([k, re]) => { const m = re.exec(s); if (m) o[k] = angka(m[1]); });
  return o;
};
const bacaMasukan = (t) => {
  t = t.replace(/^﻿/, ''); if (!t.trim()) return [];
  const brs1 = t.split('\n').find((x) => x.trim()) || '';
  // Berjudul kolom bila baris pertama memuat kolom link tetapi bukan alamat.
  if (!/https?:\/\//i.test(brs1)) {
    const sep = [['\t', brs1.split('\t').length], [';', brs1.split(';').length], [',', brs1.split(',').length]].sort((a, b) => b[1] - a[1])[0][0];
    const tb = urai(t, sep), kep = tb[0].map((x) => x.trim().toLowerCase()), idx = {};
    for (const k in NAMA) { const i = kep.findIndex((x) => NAMA[k].test(x)); if (i >= 0) idx[k] = i; }
    // Akun lebih tepat sebagai sumber daripada nama platform, kecuali di media online.
    const iAkun = kep.findIndex((x) => /^(akun|penulis|author|username)/.test(x)), iMedia = kep.findIndex((x) => /^(platform|media|sumber|source)/.test(x));
    if (idx.link != null) return tb.slice(1).map((r) => {
      const g = (k) => (idx[k] == null ? '' : (r[idx[k]] || '').trim()), link = g('link'), med = SAL(link) === 'Media Online';
      const smb = med ? (r[iMedia] || r[iAkun] || '') : (r[iAkun] || ''), judul = g('judul'), teks = g('teks') || (med ? '' : judul);
      return Object.assign({ link, teks: teks.trim(), judul: med ? judul : '', sumber: smb.trim(), tgl: tglIso(g('tgl')), jam: jamIso(g('jam') || (/\d{4}.*\d{1,2}[.:]\d{2}/.test(g('tgl')) ? g('tgl').slice(10) : '')), keyword: g('keyword') }, daftarEng(g('eng')), Object.fromEntries(['views', 'likes', 'reposts', 'replies'].filter((k) => idx[k] != null && angka(g(k)) != null).map((k) => [k, angka(g(k))])));
    });
  }
  return t.split('\n').map((b) => b.trim()).filter(Boolean).map((b) => { const m = /^(https?:\/\/[^\s|]+)\s*(?:[\t|]\s*|\s+)?([\s\S]*)$/i.exec(b); return m ? { link: m[1], teks: m[2].trim() } : { link: b, teks: '' }; });
};

/* ---------- Pratinjau dan kirim ---------- */
const pratinjau = () => {
  const el = $('#pratinjau'); let rs;
  try { rs = bacaMasukan($('#tempel').value); } catch (e) { rs = []; }
  const lihat = new Set();
  S.baris = rs.map((r) => {
    const sah = /^https?:\/\/[^\s\/]+\.[^\s\/]+/i.test(r.link), k = r.link.replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase() + (SAL(r.link) === 'Media Online' || SAL(r.link) === 'Facebook' ? (r.link.split('?')[1] || '') : '');
    const ganda = sah && lihat.has(k); lihat.add(k);
    return Object.assign(r, { saluran: sah ? SAL(r.link) : '', ket: !sah ? 'Bukan alamat web' : ganda ? 'Ganda dalam daftar ini' : r.teks ? 'Teks disertakan' : SOSIAL_BUTUH_TEKS.includes(SAL(r.link)) ? 'Perlu teks, akan ditandai' : 'Isi dibaca otomatis', kirim: sah && !ganda, awas: !sah || ganda || (!r.teks && SOSIAL_BUTUH_TEKS.includes(SAL(r.link))) });
  });
  const n = S.baris.filter((r) => r.kirim).length;
  $('#kirim').disabled = !n || S.jalan; $('#kirim').textContent = n ? 'Simpan dan analisis ' + nf(n) + ' link' : 'Simpan dan analisis';
  if (!S.baris.length) return el.replaceChildren();
  el.replaceChildren(h('p', { class: 'in-hit' }, nf(n) + ' link siap dikirim' + (S.baris.length > n ? ', ' + nf(S.baris.length - n) + ' dilewati' : '')),
    h('table', { class: 'in-tab' }, h('tbody', null, S.baris.slice(0, 100).map((r) => h('tr', null, h('td', null, r.saluran || '–'), h('td', null, r.link), h('td', { class: r.awas ? 'awas' : null }, r.ket))))),
    S.baris.length > 100 ? h('p', { class: 'in-ket' }, 'Menampilkan 100 dari ' + nf(S.baris.length) + ' baris. Semuanya tetap dikirim.') : null);
};
const kirimSemua = async () => {
  if (S.jalan) return; S.jalan = true; $('#kirim').disabled = true; pesan('');
  const daftar = S.baris.filter((r) => r.kirim), lap = $('#lap').value, ids = []; let ganda = 0, tolak = 0, simpan = 0;
  try {
    for (let i = 0; i < daftar.length; i += 100) {
      maju('Menyimpan ke spreadsheet…', i, daftar.length);
      const d = await kirim('tambah', { baris: daftar.slice(i, i + 100).map(({ link, teks, judul, sumber, tgl, jam, keyword, views, likes, reposts, replies }) => ({ link, teks, judul, sumber, tgl, jam, keyword, views, likes, reposts, replies, lap })) });
      d.hasil.forEach((x) => { if (x.status === 'masuk') ids.push(x.id); else if (x.status === 'ganda') ganda++; else tolak++; });
      simpan = i + 100;
    }
    $('#tempel').value = ''; $('#berkas').value = ''; pratinjau();
    const r = await analisis(ids);
    maju(nf(ids.length) + ' konten tersimpan. ' + [r.siap && nf(r.siap) + ' siap ditinjau', r.teks && nf(r.teks) + ' perlu teks', r.gagal && nf(r.gagal) + ' gagal dianalisis', ganda && nf(ganda) + ' sudah pernah masuk', tolak && nf(tolak) + ' ditolak'].filter(Boolean).join(', ') + '.', 1, 1, ids.length > 0);
  } catch (e) { pesan(e.message + (ids.length ? ' Konten yang sudah tersimpan aman dan bisa dilanjutkan di tab Tinjau.' : ''), true); $('#proses').replaceChildren(); }
  finally { S.jalan = false; pratinjau(); segar(); }
};
const maju = (t, a, n, tombol) => $('#proses').replaceChildren(h('p', null, t), h('div', { class: 'in-maju' }, h('i', { style: 'width:' + Math.round(n ? a / n * 100 : 0) + '%' })), tombol ? h('button', { type: 'button', class: 'btn', onclick: () => buka('tinjau') }, 'Buka tab Tinjau') : '');
const analisis = async (ids, lapor) => {
  const r = { siap: 0, teks: 0, gagal: 0 };
  for (let i = 0; i < ids.length; i += SEKALI) {
    (lapor || maju)('Menganalisis ' + nf(Math.min(i + SEKALI, ids.length)) + ' dari ' + nf(ids.length) + ' konten…', i, ids.length);
    const grup = ids.slice(i, i + SEKALI);
    try { const d = await kirim('analisis', { ids: grup }); d.baris.forEach((b) => { if (b.proses === 'siap ditinjau') r.siap++; else if (b.proses === 'perlu teks') r.teks++; else r.gagal++; }); }
    catch (e) { if (e.kode === 'login' || e.kode === 'akses' || e.kode === 'salah') throw e; r.gagal += grup.length; }
  }
  return r;
};
const segar = async () => { if (!S.token) return; try { S.sesi = Object.assign(S.sesi, await kirim('sesi')); $('#n-tinjau').textContent = '(' + nf(S.sesi.antrean.tinjau) + ')'; } catch (e) { /* ditangani kirim() */ } };

/* ---------- Tinjau ---------- */
let urut = 0;
const muat = async () => {
  const el = $('#daftar'), ke = ++urut; el.replaceChildren(h('p', { class: 'in-ket' }, 'Memuat…'));
  try {
    const d = await kirim('antrean'); if (ke !== urut || !S.sesi) return;
    S.sesi.opsi.kluster = d.opsi.kluster; S.sesi.antrean = d.antrean; $('#n-tinjau').textContent = '(' + nf(d.antrean.tinjau) + ')';
    const sisa = d.antrean.antri;
    $('#lanjut').replaceChildren(...(sisa.length ? [h('p', { class: 'in-ket' }, nf(sisa.length) + ' konten belum dianalisis.'), h('button', { type: 'button', class: 'btn', onclick: async (ev) => { ev.currentTarget.disabled = true; const p = $('#lanjut p'); try { await analisis(sisa, (t) => { p.textContent = t; }); muat(); } catch (e) { pesan(e.message, true); } } }, 'Lanjutkan analisis')] : []));
    el.replaceChildren(...(d.baris.length ? d.baris.map(kartu) : [h('p', { class: 'in-ket' }, 'Tidak ada konten yang menunggu ditinjau.')]));
    if (d.antrean.tinjau > d.baris.length) el.append(h('p', { class: 'in-ket' }, 'Menampilkan ' + nf(d.baris.length) + ' dari ' + nf(d.antrean.tinjau) + ' konten.'));
  } catch (e) { el.replaceChildren(h('p', { class: 'in-ket' }, e.message)); }
};
const pilihan = (daftar, v, kosong) => { const s = h('select', null, kosong ? new Option('Pilih', '') : null, daftar.map((x) => new Option(x, x))); s.value = daftar.includes(v) ? v : ''; return s; };
const kartu = (r) => {
  const o = S.sesi.opsi, peninjau = S.sesi.peran === 'Peninjau', siap = r.proses === 'siap ditinjau', tunggu = r.proses === 'antri' || r.proses === 'diproses';
  const f = {};
  const bid = (k, label, el, penuh) => { f[k] = el; return h('label', { class: penuh ? 'penuh' : null }, label, el); };
  const kl = o.kluster.includes(r.kluster) ? o.kluster : o.kluster.concat(r.kluster || []);
  const dl = 'kl-' + r.id, klEl = h('input', { list: dl, value: r.kluster === 'Belum dikategorikan' && r.kluster_usulan ? r.kluster_usulan : r.kluster });
  const galat = h('p', { class: 'tj-galat', role: 'alert' });
  const el = h('article', { class: 'tj', 'aria-label': r.judul || r.link });
  const jalankan = async (fn) => { galat.textContent = ''; el.classList.add('sibuk'); try { await fn(); } catch (e) { galat.textContent = e.message; if (e.kode === 'bentrok') { el.remove(); pesan(e.message, true); segar(); } } finally { el.classList.remove('sibuk'); } };
  const ganti = (b) => { const n = kartu(b); el.replaceWith(n); n.querySelector('textarea, button').focus({ preventScroll: true }); };
  const putus = (status) => jalankan(async () => {
    const p = {}; for (const k in f) { const v = f[k].value.trim(); if (v !== String(r[k] == null ? '' : r[k])) p[k] = v; }
    if (p.jam) p.jam = p.jam.replace(':', '.');
    await kirim('tinjau', { id: r.id, status, perubahan: p });
    const lanjut = el.nextElementSibling; el.remove(); S.sesi.antrean.tinjau--; $('#n-tinjau').textContent = '(' + nf(S.sesi.antrean.tinjau) + ')';
    pesan('Tersimpan: ' + status + '. Dashboard diperbarui saat dimuat ulang.');
    if (lanjut && lanjut.matches('.tj')) lanjut.querySelector('textarea, input, button').focus({ preventScroll: true }); else if (!$('#daftar .tj')) muat();
  });
  const isiTeks = h('textarea', { rows: 5, 'aria-label': 'Teks konten' });
  const ulang = (denganTeks) => jalankan(async () => {
    if (denganTeks) await kirim('isi', { id: r.id, teks: isiTeks.value });
    const d = await kirim('analisis', { ids: [r.id] });
    if (d.baris[0]) ganti(d.baris[0]); else { galat.textContent = 'Konten sedang dianalisis orang lain. Muat ulang sebentar lagi.'; }
  });
  el.append(
    h('div', null,
      h('p', { class: 'tj-meta' }, [r.saluran, r.sumber, r.ditambah_oleh && 'dari ' + r.ditambah_oleh].filter(Boolean).join(' · ')),
      h('p', { class: 'tj-saran' + (r.sentimen === 'Negatif' ? ' neg' : '') }, siap ? 'Saran: ' + r.sentimen + (r.keyakinan ? ', keyakinan ' + r.keyakinan : '') : r.proses === 'perlu teks' ? 'Perlu teks' : tunggu ? 'Belum dianalisis' : 'Analisis gagal'),
      r.alasan ? h('p', { class: 'tj-alasan' }, r.alasan) : null,
      r.kutipan ? h('blockquote', null, r.kutipan) : null,
      r.teks ? h('details', null, h('summary', null, 'Isi konten'), h('p', null, r.teks + (r.teks_panjang > r.teks.length ? '…' : ''))) : null,
      !siap && !tunggu ? h('div', null, h('label', { class: 'in-lab' }, 'Tempel isi konten', isiTeks), h('button', { type: 'button', class: 'btn', onclick: () => ulang(true) }, 'Simpan teks dan analisis')) : null,
      h('p', null, h('a', { class: 'btn', href: r.link, target: '_blank', rel: 'noopener noreferrer' }, 'Buka sumber'))),
    h('div', { class: 'tj-form' },
      bid('judul', 'Judul atau ringkasan', h('textarea', { rows: 3, value: r.judul }), true),
      bid('sumber', 'Sumber', h('input', { value: r.sumber })), bid('sentimen', 'Sentimen', pilihan(o.sentimen, r.sentimen, true)),
      bid('lini', 'Lini bisnis', pilihan(o.lini, r.lini)), bid('kluster', 'Kelompok isu', klEl),
      bid('isu', 'Isu', h('input', { value: r.isu }), true),
      bid('tgl', 'Tanggal unggah', h('input', { type: 'date', value: r.tgl })), bid('jam', 'Jam unggah (WIB)', h('input', { value: r.jam, placeholder: '14.05', inputmode: 'decimal' })),
      bid('lap', 'Hari laporan', h('input', { type: 'date', value: r.lap })), bid('catatan', 'Catatan (tampil di dashboard)', h('input', { value: r.catatan })),
      h('datalist', { id: dl }, kl.map((x) => h('option', { value: x })))),
    h('div', { class: 'tj-aksi' },
      peninjau ? [h('button', { type: 'button', class: 'btn btn-primary', onclick: () => putus('Masuk alert') }, 'Masuk alert'), h('button', { type: 'button', class: 'btn', onclick: () => putus('Dibuang') }, 'Buang')] : h('p', { class: 'in-ket' }, 'Keputusan diambil oleh Peninjau.'),
      r.teks || r.saluran === 'Media Online' || r.saluran === 'X' ? h('button', { type: 'button', class: 'btn', onclick: () => ulang(false) }, 'Analisis ulang') : null, galat));
  return el;
};

/* ---------- Peristiwa ---------- */
const buka = (t) => { S.tab = t; pesan(''); tampil(); };
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) buka(b.dataset.tab); });
$('#tabs').addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { buka(S.tab === 'masuk' ? 'tinjau' : 'masuk'); $('#t-' + S.tab).focus(); } });
$('#tempel').addEventListener('input', pratinjau);
$('#berkas').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; if (f.size > 5e6) return pesan('Ukuran file melebihi 5 MB.', true); $('#tempel').value = await f.text(); pratinjau(); if (!S.baris.length) pesan('Tidak ada link yang terbaca dari file ini.', true); });
$('#kirim').addEventListener('click', kirimSemua);
$('#muat').addEventListener('click', muat);
$('#keluar').addEventListener('click', () => { if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); keluar(); });
window.addEventListener('beforeunload', (e) => { if (S.jalan) e.preventDefault(); });
window.MM_UJI = { bacaMasukan, angka, tglIso };
tampil(); siapLogin();
})();
