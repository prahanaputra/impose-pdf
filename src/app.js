'use strict';
const MM = 72 / 25.4, TOL = 0.1;            // TOL: toleransi pembulatan ukuran PDF, mm
const MARK_OFF = 1, MARK_LEN = 3, HAIR = 0.25; // mm, mm, pt
const $ = id => document.getElementById(id);
const fmt = n => String(Math.round(n * 10) / 10).replace('.', ',');

/* ---------- Perhitungan susunan (semua dalam mm, titik nol di kiri atas) ---------- */
function fit(space, size, gap, max) {
  const n = Math.max(0, Math.floor((space + gap + TOL) / (size + gap)));
  return max > 0 ? Math.min(n, max) : n;
}
function layout(s, page) {
  const short = Math.min(s.pw, s.ph), long = Math.max(s.pw, s.ph), k = s.scale / 100;
  const orients = s.orient === 'best' ? ['tall', 'wide'] : [s.orient];
  const rots = s.rot === 'auto' ? [0, 90] : [+s.rot];
  let best = null;
  for (const rot of rots) for (const o of orients) {
    const W = o === 'tall' ? short : long, H = o === 'tall' ? long : short;
    const w = (rot ? page.h : page.w) * k, h = (rot ? page.w : page.h) * k;
    const cols = fit(W - 2 * s.edge, w, s.gapx, s.mc), rows = fit(H - 2 * s.edge, h, s.gapy, s.mr);
    if (!best || cols * rows > best.n) best = { W, H, w, h, rot, orient: o, cols, rows, n: cols * rows };
  }
  const L = best;
  L.cells = []; L.marks = []; L.marksCut = false;
  if (!L.n) return L;
  const bw = L.cols * L.w + (L.cols - 1) * s.gapx, bh = L.rows * L.h + (L.rows - 1) * s.gapy;
  const x0 = s.edge + (L.W - 2 * s.edge - bw) * (s.pos % 3) / 2;
  const y0 = s.edge + (L.H - 2 * s.edge - bh) * Math.floor(s.pos / 3) / 2;
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++)
    L.cells.push({ x: x0 + c * (L.w + s.gapx), y: y0 + r * (L.h + s.gapy) });
  if (s.marks) {
    const cuts = (start, size, n, gap) => {
      const a = [];
      for (let i = 0; i < n; i++) {
        const p = start + i * (size + gap);
        if (!a.length || p - a[a.length - 1] > 0.01) a.push(p);
        a.push(p + size);
      }
      return a;
    };
    const len = room => { const l = Math.min(MARK_LEN, room - MARK_OFF); if (l < 0.99) { L.marksCut = true; return 0; } return l; };
    const t = len(y0), b = len(L.H - y0 - bh), l = len(x0), r = len(L.W - x0 - bw);
    for (const x of cuts(x0, L.w, L.cols, s.gapx)) {
      if (t) L.marks.push([x, y0 - MARK_OFF - t, x, y0 - MARK_OFF]);
      if (b) L.marks.push([x, y0 + bh + MARK_OFF, x, y0 + bh + MARK_OFF + b]);
    }
    for (const y of cuts(y0, L.h, L.rows, s.gapy)) {
      if (l) L.marks.push([x0 - MARK_OFF - l, y, x0 - MARK_OFF, y]);
      if (r) L.marks.push([x0 + bw + MARK_OFF, y, x0 + bw + MARK_OFF + r, y]);
    }
  }
  return L;
}
const sheetCount = (s, L, pages) => !L.n ? 0 : s.mode === 'step' ? pages : Math.ceil(pages / L.n);
const pageAt = (s, L, pages, sheet, i) => {
  const p = s.mode === 'step' ? sheet : sheet * L.n + i;
  return p < pages ? p : -1;
};

/* ---------- Membuat PDF hasil ---------- */
function pageBox(p) {
  const norm = b => ({ l: Math.min(b.x, b.x + b.width), b: Math.min(b.y, b.y + b.height), r: Math.max(b.x, b.x + b.width), t: Math.max(b.y, b.y + b.height) });
  const m = norm(p.getMediaBox()), c = norm(p.getCropBox());
  const i = { l: Math.max(m.l, c.l), b: Math.max(m.b, c.b), r: Math.min(m.r, c.r), t: Math.min(m.t, c.t) };
  const z = i.r > i.l && i.t > i.b ? i : m;
  const turn = ((p.getRotation().angle % 360) + 360) % 360, side = turn % 180 !== 0;
  const w = (z.r - z.l) / MM, h = (z.t - z.b) / MM;
  return { box: { left: z.l, bottom: z.b, right: z.r, top: z.t }, turn, w: side ? h : w, h: side ? w : h };
}
async function buildPdf(s, d) {
  const { PDFDocument, PDFName, degrees, cmyk } = PDFLib;
  const L = layout(s, d.pages[0]), out = await PDFDocument.create();
  const src = d.doc.getPages(), used = d.pages.map((_, i) => i).filter(i => !d.pages[i].blank);
  const emb = [];
  if (used.length) (await out.embedPages(used.map(i => src[i]), used.map(i => d.pages[i].box))).forEach((e, j) => emb[used[j]] = e);
  const black = cmyk(0, 0, 0, 1), k = s.scale / 100;
  for (let sh = 0, N = sheetCount(s, L, d.pages.length); sh < N; sh++) {
    const pg = out.addPage([L.W * MM, L.H * MM]), Y = y => (L.H - y) * MM;
    L.cells.forEach((c, i) => {
      const n = pageAt(s, L, d.pages.length, sh, i);
      if (n < 0) return;
      const r = place(L, d.pages[n], c, k), a = (d.pages[n].turn + L.rot) % 360;
      if (emb[n]) pg.drawPage(emb[n], {
        x: (a === 180 || a === 270 ? r.x + r.w : r.x) * MM,
        y: Y(a === 90 || a === 180 ? r.y : r.y + r.h),
        xScale: k, yScale: k, rotate: degrees(-a)
      });
      if (s.frame) pg.drawRectangle({ x: r.x * MM, y: Y(r.y + r.h), width: r.w * MM, height: r.h * MM, borderColor: black, borderWidth: HAIR });
    });
    for (const [x1, y1, x2, y2] of L.marks) pg.drawLine({ start: { x: x1 * MM, y: Y(y1) }, end: { x: x2 * MM, y: Y(y2) }, thickness: HAIR, color: black });
  }
  // Grup transparansi halaman ikut dibawa supaya warna transparansi CMYK tidak berubah.
  await out.flush();
  for (const e of emb) {
    const g = e && e.embedder.page.get(PDFName.of('Group'));
    if (g) out.context.lookup(e.ref).dict.set(PDFName.of('Group'), g);
  }
  return out.save();
}
// Halaman yang ukurannya beda ditaruh di tengah kotaknya.
function place(L, p, c, k) {
  const w = (L.rot ? p.h : p.w) * k, h = (L.rot ? p.w : p.h) * k;
  return { x: c.x + (L.w - w) / 2, y: c.y + (L.h - h) / 2, w, h };
}

/* ---------- Pengaturan ---------- */
$('pos').innerHTML = ['Kiri atas', 'Tengah atas', 'Kanan atas', 'Kiri tengah', 'Tengah', 'Kanan tengah', 'Kiri bawah', 'Tengah bawah', 'Kanan bawah']
  .map((t, i) => `<label title="${t}"><input type="radio" name="pos" value="${i}" aria-label="${t}"${i === 4 ? ' checked' : ''}><i></i></label>`).join('');
const form = $('f'), KEYS = ['mode', 'paper', 'pw', 'ph', 'orient', 'edge', 'gapx', 'gapy', 'marks', 'frame', 'rot', 'scale', 'mc', 'mr', 'pos'];
const getRaw = () => Object.fromEntries(KEYS.map(k => { const e = form.elements[k]; return [k, e.type === 'checkbox' ? e.checked : e.value]; }));
function setRaw(v) {
  // Preset versi lama hanya punya satu jarak antar item.
  if (v && 'gap' in v && !('gapx' in v)) v = { ...v, gapx: v.gap, gapy: v.gap };
  for (const k of KEYS) if (v && k in v) {
    const e = form.elements[k], old = e.value;
    if (e.type === 'checkbox') e.checked = !!v[k];
    else { e.value = v[k]; if (!e.value) e.value = old; }
  }
}
function settings() {
  const s = getRaw(), bad = [];
  const num = (k, ok) => { const n = parseFloat(s[k]), good = Number.isFinite(n) && ok(n); $(k).setAttribute('aria-invalid', !good); if (!good) bad.push(k); s[k] = n; };
  num('edge', n => n >= 0); num('gapx', n => n >= 0); num('gapy', n => n >= 0); num('scale', n => n >= 1 && n <= 1000);
  num('mc', n => n >= 0 && n % 1 === 0); num('mr', n => n >= 0 && n % 1 === 0);
  if (s.paper === 'custom') { num('pw', n => n >= 10 && n <= 5000); num('ph', n => n >= 10 && n <= 5000); }
  else [s.pw, s.ph] = s.paper.split('x').map(Number);
  s.pos = +s.pos;
  s.bad = bad.length > 0;
  return s;
}
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('impose.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('impose.' + k, JSON.stringify(v)); return true; } catch { return false; } }
};

/* ---------- Preset ---------- */
function listPresets(sel = '') {
  const p = store.get('presets', {}), names = Object.keys(p).sort((a, b) => a.localeCompare(b, 'id'));
  $('plist').replaceChildren(new Option(names.length ? 'Pilih preset' : 'Belum ada preset', ''), ...names.map(n => new Option(n, n)));
  $('plist').value = sel; $('pdel').disabled = !sel;
}
function presetNote(t) { $('pmsg').textContent = t; $('pmsg').hidden = !t; }
function savePreset() {
  const n = $('pname').value.trim() || $('plist').value;
  if (!n) { presetNote('Isi nama presetnya dulu.'); $('pname').focus(); return; }
  const p = store.get('presets', {}), had = Object.hasOwn(p, n);
  p[n] = getRaw();
  if (!store.set('presets', p)) { presetNote('Browser ini tidak mengizinkan penyimpanan, jadi preset tidak tersimpan.'); return; }
  $('pname').value = ''; listPresets(n); presetNote(`Preset "${n}" ${had ? 'diperbarui' : 'tersimpan'}.`);
}
$('psave').onclick = savePreset;
$('pname').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); savePreset(); } };
$('plist').onchange = () => {
  const n = $('plist').value, p = store.get('presets', {})[n];
  $('pdel').disabled = !n;
  if (p) { setRaw(p); presetNote(`Preset "${n}" dipakai.`); update(); }
};
$('pdel').onclick = () => {
  const n = $('plist').value, p = store.get('presets', {});
  delete p[n]; store.set('presets', p); listPresets(); presetNote(`Preset "${n}" dihapus.`);
};

/* ---------- Membuka PDF ---------- */
let D = null, S, L, sheet = 0, loading = 0, busy = false, fail = '';
const lib = window.pdfjsLib;
let workerReady = false;
function startWorker() {
  if (workerReady) return;
  workerReady = true;
  const code = $('worker').textContent;
  try { lib.GlobalWorkerOptions.workerPort = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))); }
  catch { const e = document.createElement('script'); e.textContent = code; document.head.append(e); }
}
async function open(file) {
  if (!file || busy) return;
  const id = ++loading;
  fail = ''; say([['', `Membuka ${file.name}…`]]); $('go').disabled = true;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let doc;
    try { doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false }); }
    catch (e) { throw /encrypt/i.test(e.message) ? 'PDF ini dikunci. Simpan ulang tanpa password, lalu buka lagi.' : 'File ini tidak bisa dibaca sebagai PDF.'; }
    const N = PDFLib.PDFName.of;
    const src = doc.getPages();
    if (!src.length) throw 'PDF ini tidak punya halaman.';
    const pages = src.map(p => ({ ...pageBox(p), blank: !p.node.Contents() }));
    const notes = [];
    const odd = pages.findIndex(p => Math.abs(p.w - pages[0].w) > 0.5 || Math.abs(p.h - pages[0].h) > 0.5);
    if (odd > 0) notes.push(`Ukuran halaman ${odd + 1} berbeda dari halaman 1. Susunan mengikuti ukuran halaman 1.`);
    if (src.some(p => { const a = p.node.Annots(); return a && a.asArray().some(r => { const o = doc.context.lookup(r); return o && o.get && String(o.get(N('Subtype'))) !== '/Link'; }); }))
      notes.push('PDF ini punya komentar atau isian form. Bagian itu tidak ikut ke hasil.');
    if (doc.catalog.get(N('OCProperties'))) notes.push('PDF ini punya layer. Layer yang disembunyikan bisa ikut tercetak, jadi cek hasilnya.');
    startWorker();
    const view = await lib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
    if (id !== loading) { view.destroy(); return; }
    if (D) D.view.destroy();
    D = { name: file.name, doc, pages, notes, view, cache: new Map() };
    sheet = 0;
    $('file').hidden = false; $('fname').textContent = $('fname').title = file.name;
    $('finfo').textContent = `${pages.length} halaman, ${fmt(pages[0].w)} x ${fmt(pages[0].h)} mm`;
  } catch (e) {
    if (id !== loading) return;
    fail = typeof e === 'string' ? e : 'PDF ini gagal dibuka.'; console.error(e);
  }
  update();
}
$('pick').onclick = $('change').onclick = () => $('inp').click();
$('inp').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); open(e.dataTransfer.files[0]); });

/* ---------- Tampilan ---------- */
function say(list) {
  $('msg').replaceChildren(...list.map(([c, t]) => { const p = document.createElement('p'); p.className = c; p.textContent = t; return p; }));
}
function facts(list) {
  $('facts').replaceChildren(...list.map(([a, b]) => { const d = document.createElement('div'), t = document.createElement('dt'), v = document.createElement('dd'); t.textContent = a; v.textContent = b; d.append(t, v); return d; }));
}
function update() {
  S = settings(); store.set('last', getRaw());
  $('custom').hidden = S.paper !== 'custom';
  $('modehint').textContent = S.mode === 'nup' ? 'Halaman 1, 2, 3 dan seterusnya mengisi lembar berurutan.' : 'Satu halaman diulang sampai memenuhi satu lembar.';
  const m = fail ? [['bad', fail]] : [];
  L = D && !S.bad ? layout(S, D.pages[0]) : null;
  const ok = !!(L && L.n), total = ok ? sheetCount(S, L, D.pages.length) : 0;
  if (S.bad) m.push(['bad', 'Ada angka yang belum benar. Cek kotak yang berwarna merah.']);
  else if (L && !L.n) m.push(['bad', `Item ${fmt(L.w)} x ${fmt(L.h)} mm tidak muat di kertas ini. Kecilkan skala atau jarak tepi, atau pilih kertas yang lebih besar.`]);
  if (ok && L.marksCut) m.push(['', 'Sebagian crop mark tidak dicetak karena susunannya terlalu mepet ke tepi kertas. Perlu ruang minimal 2 mm.']);
  if (D) for (const n of D.notes) m.push(['', n]);
  say(m);
  facts(ok ? [['Kolom', L.cols], ['Baris', L.rows], ['Isi per lembar', L.n], ['Jumlah lembar', total], ['Kertas', L.orient === 'tall' ? 'Tall' : 'Wide'], ['Item', L.rot ? 'Diputar 90°' : 'Tidak diputar']]
    : [[D ? 'Belum ada susunan' : 'Belum ada PDF', '']]);
  sheet = Math.max(0, Math.min(sheet, total - 1));
  $('go').disabled = !ok || busy;
  $('drop').hidden = !!D; $('view').hidden = !ok; $('nav').hidden = !ok;
  $('where').textContent = `Lembar ${sheet + 1} dari ${total}`;
  $('prev').disabled = sheet <= 0; $('next').disabled = sheet >= total - 1;
  draw();
}
let turn = 0;
async function bitmap(d, n, scale) {
  const hit = d.cache.get(n);
  if (hit && hit.scale >= scale * 0.99) return hit.c;
  const p = await d.view.getPage(n + 1), base = p.getViewport({ scale: 1 });
  const vp = p.getViewport({ scale: Math.min(scale, 4000 / Math.max(base.width, base.height)) });
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height)); // dibulatkan ke bawah supaya tepinya tidak putih
  await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  d.cache.delete(n); d.cache.set(n, { c, scale });
  if (d.cache.size > 60) d.cache.delete(d.cache.keys().next().value);
  return c;
}
async function draw() {
  const id = ++turn, d = D, l = L, s = S, sh = sheet;
  if (!d || !l || !l.n) return;
  const st = $('stage'), z = Math.min((st.clientWidth - 6) / l.W, (st.clientHeight - 7) / l.H);
  if (z <= 0) return;
  const cv = $('view'), dpr = devicePixelRatio || 1, q = z * dpr;
  cv.width = Math.round(l.W * q); cv.height = Math.round(l.H * q);
  Object.assign(cv.style, { width: l.W * z + 'px', height: l.H * z + 'px', left: (st.clientWidth - l.W * z) / 2 + 'px', top: (st.clientHeight - l.H * z) / 2 + 'px' });
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
  g.lineWidth = Math.max(1, HAIR / MM * q);
  g.strokeStyle = '#000'; g.beginPath();
  for (const [a, b, c, e] of l.marks) { g.moveTo(a * q, b * q); g.lineTo(c * q, e * q); }
  g.stroke();
  const k = s.scale / 100, jobs = new Map();
  l.cells.forEach((c, i) => {
    const n = pageAt(s, l, d.pages.length, sh, i);
    if (n < 0) return;
    const m = place(l, d.pages[n], c, k), x = Math.round(m.x * q), y = Math.round(m.y * q);
    const r = { x, y, w: Math.round((m.x + m.w) * q) - x, h: Math.round((m.y + m.h) * q) - y }; // piksel bulat, tanpa celah
    g.fillStyle = '#eef1f0'; g.fillRect(r.x, r.y, r.w, r.h);
    (jobs.get(n) || jobs.set(n, []).get(n)).push(r);
  });
  for (const [n, list] of jobs) {
    let b;
    try { b = await bitmap(d, n, Math.max(q * k / MM, 1)); } catch (e) { if (id === turn) console.error(e); continue; }
    if (id !== turn) return;
    for (const r of list) {
      g.save();
      if (l.rot) { g.translate(r.x + r.w, r.y); g.rotate(Math.PI / 2); g.drawImage(b, 0, 0, r.h, r.w); }
      else g.drawImage(b, r.x, r.y, r.w, r.h);
      g.restore();
      // Garis tipis pembatas hanya di preview, kecuali Frame aktif.
      g.strokeStyle = s.frame ? '#000' : '#00000026'; g.strokeRect(r.x, r.y, r.w, r.h);
    }
  }
  cv.dataset.done = id;
}
$('prev').onclick = () => { sheet--; update(); };
$('next').onclick = () => { sheet++; update(); };
form.addEventListener('input', e => {
  if (!KEYS.includes(e.target.name)) return;
  if ($('plist').value) { $('plist').value = ''; $('pdel').disabled = true; }
  presetNote(''); fail = ''; update();
});
form.onsubmit = async e => {
  e.preventDefault();
  if ($('go').disabled) return;
  busy = true; $('go').disabled = true; $('go').textContent = 'Menyusun PDF…';
  await new Promise(r => setTimeout(r, 30));
  fail = '';
  try {
    const url = URL.createObjectURL(new Blob([await buildPdf(S, D)], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url; a.download = D.name.replace(/\.pdf$/i, '') + (S.mode === 'nup' ? ' - n-up.pdf' : ' - step repeat.pdf');
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (x) { console.error(x); fail = 'PDF hasil gagal dibuat. Coba simpan ulang PDF aslinya, lalu buka lagi.'; }
  busy = false; $('go').textContent = 'Download PDF'; update();
};
const watchSize = new ResizeObserver(() => draw());
watchSize.observe($('stage'));
setRaw(store.get('last', null)); listPresets(); update();
