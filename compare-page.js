// Compare page (compare.html). Uses the shared functions in app.js.

function bestBy(list, key, better = 'max') {
  return list.reduce((a, b) => (better === 'max' ? key(b) > key(a) : key(b) < key(a)) ? b : a);
}
function renderSummary(picked) {
  const box = $('compareSummary');
  if (picked.length < 2 || !picked.every(isLaptopSpec)) { box.innerHTML = ''; return; }
  const cards = [
    ['ดีที่สุดโดยรวม', bestBy(picked, p => score(p, {})), p => `คะแนน ValueWise ${score(p, {})}/100`],
    ['คุ้มราคาที่สุด', bestBy(picked, p => deal(p).ratio, 'min'), p => deal(p).note],
    ['ราคาถูกที่สุด', bestBy(picked, p => p.price, 'min'), p => money(p.price)],
    ['สเปกแรงที่สุด', bestBy(picked, performance), p => `${p.cpu} · ${p.gpu_level ? p.gpu.replace('NVIDIA GeForce ', '') : 'การ์ดจอออนบอร์ด'}`]
  ];
  box.innerHTML = `<h3>สรุปผลการเปรียบเทียบ</h3><div class="sum-grid">${cards.map(([label, p, note], k) => `
    <article class="sum-card${k === 0 ? ' main' : ''}">
      <span class="sum-label">${label}</span>
      ${photoList(p)[0] ? `<img src="${escapeHtml(photoList(p)[0])}" alt="">` : ''}
      <b>${escapeHtml(p.name)}</b>
      <small>${escapeHtml(note(p))}</small>
    </article>`).join('')}</div>`;
  animateIn(box, '.sum-card');
}
function fillPicker() {
  $('pickList').innerHTML = products.filter(p => !compared.includes(p.id))
    .map(p => `<option value="${escapeHtml(p.name)}">${escapeHtml(specLine(p))} · ${money(p.price)}</option>`).join('');
  $('pickCount').textContent = `${compared.length}/4`;
  $('pickInput').disabled = compared.length >= 4;
  $('pickAdd').disabled = compared.length >= 4;
  $('pickInput').placeholder = compared.length >= 4 ? 'ครบ 4 รุ่นแล้ว นำออกก่อนเพื่อเพิ่มรุ่นอื่น' : 'พิมพ์ชื่อรุ่น แบรนด์ หรือ CPU เช่น Victus, Lenovo, RTX 4050';
}
function renderComparePage() {
  const picked = compared.map(id => products.find(p => p.id === id)).filter(Boolean);
  renderCompare();
  renderSummary(picked);
  fillPicker();
  $('clearCompare').disabled = !picked.length;
  $('exportCompare').disabled = picked.length < 2;
  watchGalleries($('comparePanel'));
  watchGalleries($('compareSummary'));
}
function say(text) {
  $('pickMsg').textContent = text;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => { $('pickMsg').textContent = ''; }, 3500);
}
function addByText(text) {
  const q = text.trim().toLowerCase();
  if (!q) return;
  const match = products.find(p => p.name.toLowerCase() === q) ||
    products.find(p => !compared.includes(p.id) && `${p.name} ${p.brand} ${p.cpu} ${p.gpu} ${p.model_code}`.toLowerCase().includes(q));
  if (!match) { say('ไม่พบรุ่นนี้ ลองพิมพ์ชื่อสั้นลง เช่น ชื่อแบรนด์หรือรุ่น'); return; }
  if (compared.includes(match.id)) { say(`${match.name} อยู่ในตารางแล้ว`); return; }
  if (compared.length >= 4) { say('เลือกได้สูงสุด 4 รุ่น'); return; }
  compared = [...compared, match.id];
  $('pickInput').value = '';
  say(`เพิ่ม ${match.name} แล้ว`);
  renderComparePage();
}
function exportCsv() {
  const picked = compared.map(id => products.find(p => p.id === id)).filter(Boolean);
  const rows = [['สินค้า', 'แบรนด์', 'ราคา (บาท)', 'AI ประเมินราคา (บาท)', 'ความคุ้มราคา', 'CPU', 'การ์ดจอ', 'RAM (GB)', 'SSD (GB)', 'จอ (นิ้ว)', 'ประกัน', 'ValueWise', 'Advice', 'Shopee'],
    ...picked.map(p => [p.name, p.brand, p.price, deal(p)?.fair ?? '', deal(p)?.label ?? '', p.cpu, p.gpu, p.ram_gb, p.ssd_gb, p.display_inch ?? '',
      p.warranty, productScore(p, {}) ?? '', p.product_url || '', p.shopee_url || ''])];
  const csv = rows.map(r => r.map(v => {
    const cell = String(v ?? '');
    const safe = /^\s*[=+@-]/.test(cell) ? "'" + cell : cell;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿', csv], {type: 'text/csv;charset=utf-8'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'valuewise-comparison.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

$('pickAdd').addEventListener('click', () => addByText($('pickInput').value));
$('pickInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addByText(e.target.value); } });
$('pickInput').addEventListener('change', e => { if (products.some(p => p.name === e.target.value)) addByText(e.target.value); });
document.querySelector('.quick-fill').addEventListener('click', e => {
  const kind = e.target.dataset.quick;
  if (!kind) return;
  const laptops = products.filter(isLaptopSpec);
  const key = {value: p => -score(p, {}), deal: p => deal(p).ratio, power: p => -performance(p), cheap: p => p.price}[kind];
  compared = [...laptops].sort((a, b) => key(a) - key(b)).slice(0, 3).map(p => p.id);
  say(`เทียบ${e.target.textContent}`);
  renderComparePage();
  $('compareSummary').scrollIntoView({behavior: reduceMotion ? 'auto' : 'smooth', block: 'start'});
});
$('comparePanel').addEventListener('click', e => {
  const x = e.target.closest('[data-remove-product]');
  if (!x) return;
  compared = compared.filter(id => id !== x.dataset.removeProduct);
  renderComparePage();
});
$('clearCompare').addEventListener('click', () => { compared = []; renderComparePage(); });
$('exportCompare').addEventListener('click', exportCsv);

// A shared link like compare.html?ids=nb-001,nb-002 opens with those laptops.
const sharedIds = (new URLSearchParams(location.search).get('ids') || '').split(',').filter(id => products.some(p => p.id === id));
if (sharedIds.length) compared = [...new Set(sharedIds)].slice(0, 4);
renderComparePage();
animateIn(document, '.compare-picker');
