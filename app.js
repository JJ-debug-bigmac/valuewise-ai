// ValueWise AI — app logic. Needs data.js (notebookData, priceModel) loaded first;
// shopee-mall-data.js (shopeeMallData) is optional and adds Shopee Mall products of every category.

// ---------- Data ----------
function cpuLevel(cpu) {
  const c = String(cpu || '').toLowerCase();
  if (!c) return null;
  if (/n100|ryzen 3|core 3|i3/.test(c)) return 1;
  if (/ultra 9|ryzen ai max|ryzen 9|i9/.test(c)) return 5;
  if (/hx$|i7-\d+h|ultra 7 \d+h|ultra x7|core 7 \d+h|ryzen 7 \d+hs/.test(c)) return 4;
  if (/ultra 7|core 7|i7|ryzen ai 7|ryzen 7|ultra 5 \d+h$|i5-\d+h$|core 5 \d+h/.test(c)) return 3;
  return 2;
}
function gpuLevel(gpu) {
  const g = String(gpu || '').toLowerCase();
  if (!g) return null;
  if (g.includes('integrated')) return 0;
  if (g.includes('mx')) return 1;
  if (g.includes('3050')) return 2;
  if (/4050|5050/.test(g)) return 3;
  if (/4060|5060/.test(g)) return 4;
  return 5;
}
function isLaptopSpec(p) {
  return [p.cpu_level, p.gpu_level, p.ram_gb, p.ssd_gb].every(Number.isFinite);
}
function describe(p) {
  if (!isLaptopSpec(p)) return p.desc || 'ไม่มีข้อมูล';
  const uses = [];
  if (p.gpu_level >= 2) uses.push('เล่นเกมและตัดต่อได้');
  else if (p.cpu_level >= 3 && p.ram_gb >= 16) uses.push('เขียนโปรแกรมและทำงานหลายโปรแกรมได้สบาย');
  else if (p.ram_gb >= 16) uses.push('เรียน ทำงาน และเขียนโปรแกรมเบื้องต้น');
  else uses.push('งานเรียนและงานเอกสาร');
  if (p.display_inch && p.display_inch <= 14) uses.push('พกพาง่าย');
  if (p.oled) uses.push('จอ OLED สีสวย');
  return uses.join(' · ');
}
const affiliateLinks = typeof shopeeLinks === 'undefined' ? {} : shopeeLinks;
const mallData = typeof shopeeMallData === 'undefined' ? [] : shopeeMallData;
let products = [
  ...notebookData.map(p => ({...p, desc: describe(p), shopee_url: affiliateLinks[p.id] || ''})),
  ...mallData.map(p => ({...p, desc: `${p.category} จาก ${p.seller}`}))
];
// Category menu order: laptops and PCs first, then screens, parts and accessories.
const CATEGORY_ORDER = ['โน้ตบุ๊ก', 'มินิพีซี', 'แท็บเล็ต', 'จอมอนิเตอร์', 'ซีพียู', 'การ์ดจอ', 'แรม', 'SSD', 'เมนบอร์ด',
  'พาวเวอร์ซัพพลาย', 'เคสคอมพิวเตอร์', 'คีย์บอร์ด', 'เมาส์', 'ชุดคีย์บอร์ดและเมาส์', 'หูฟัง', 'ไมโครโฟน', 'อุปกรณ์เสริม'];
function categoryList() {
  const found = [...new Set(products.map(p => p.category))];
  const rank = c => CATEGORY_ORDER.includes(c) ? CATEGORY_ORDER.indexOf(c) : CATEGORY_ORDER.length;
  return found.sort((a, b) => rank(a) - rank(b));
}
let compared = loadStore('valuewise:compare').filter(id => typeof id === 'string').slice(0, 4), activePreferences = {};
const isShopPage = typeof document !== 'undefined' && !!document.getElementById?.('productGrid');
const $ = id => document.getElementById(id);
const money = n => `฿${Math.round(Number(n)).toLocaleString('th-TH')}`;
const clamp = n => Math.max(0, Math.min(100, n));

// ---------- AI: fair-price model (ridge regression trained in build_data.py) ----------
function fairPrice(p) {
  if (!isLaptopSpec(p)) return null;
  const c = priceModel.coef;
  const logPrice = c.intercept + c.cpu_level * p.cpu_level + c.gpu_level * p.gpu_level +
    c.log2_ram * Math.log2(p.ram_gb) + c.log2_ssd * Math.log2(p.ssd_gb) + c.oled * (p.oled ? 1 : 0);
  return Math.round(Math.exp(logPrice) / 10) * 10;
}
function deal(p) {
  const fair = fairPrice(p);
  if (!fair) return null;
  const ratio = p.price / fair;
  const diff = Math.round(Math.abs(1 - ratio) * 100);
  if (ratio <= 0.9) return {fair, ratio, key: 'good', label: 'คุ้มราคา', note: `ถูกกว่าที่ AI ประเมิน ${diff}%`};
  if (ratio >= 1.1) return {fair, ratio, key: 'over', label: 'แพงกว่าที่ควร', note: `แพงกว่าที่ AI ประเมิน ${diff}%`};
  return {fair, ratio, key: 'fair', label: 'ราคาเหมาะสม', note: `ใกล้เคียงราคาที่ AI ประเมิน (±${diff}%)`};
}

// ---------- AI: understand the request ----------
const NEEDS = {
  study:    {label: 'เรียน/งานเอกสาร', test: /เรียน|เอกสาร|office|ออฟฟิศ|ทำงาน|study|work/i, req: {cpu: 1, ram: 8}},
  coding:   {label: 'เขียนโปรแกรม/Data', test: /โปรแกรม|โค้ด|code|coding|program|\bdata\b|\bai\b|\bml\b/i, req: {cpu: 2, ram: 16}},
  gaming:   {label: 'เล่นเกม', test: /เกม|game|gaming/i, req: {cpu: 3, ram: 16, gpu: 3}},
  creative: {label: 'ตัดต่อ/กราฟิก', test: /ตัดต่อ|กราฟิก|ออกแบบ|design|edit|video|วิดีโอ|3d|render/i, req: {cpu: 3, ram: 16, gpu: 2}},
  portable: {label: 'พกพาง่าย', test: /พกพา|เบา|บาง|portable|light|เล็ก/i, req: {maxInch: 14}}
};
const BRAND_WORDS = {ASUS: /asus|เอซุส|เอสุส/i, Acer: /acer|เอเซอร์/i, Lenovo: /lenovo|เลอโนโว/i,
  DELL: /dell|เดล/i, HP: /\bhp\b|เอชพี/i, MSI: /msi|เอ็มเอสไอ/i};

function parseBudget(q) {
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(k\b|K\b|พัน|หมื่น)?/g;
  for (const m of q.matchAll(re)) {
    let n = Number(m[1].replace(/,/g, ''));
    if (m[2] === 'หมื่น') n *= 10000;
    else if (m[2]) n *= 1000;
    if (n >= 3000) return Math.round(n);
  }
  return null;
}
// Which product type the request is about. A laptop wins whenever it is named, so
// "โน้ตบุ๊กการ์ดจอแยก" (laptop with dedicated graphics) stays a laptop search.
const QUERY_CATEGORIES = [
  ['การ์ดจอ', /การ์ดจอ(?!แยก)|\bvga\b|graphics card/i],
  ['จอมอนิเตอร์', /(?<!การ์ด)จอ(?!\s*\d)|monitor/i],
  ['มินิพีซี', /มินิพีซี|mini ?pc/i],
  ['แท็บเล็ต', /แท็บเล็ต|tablet/i],
  ['เมนบอร์ด', /เมนบอร์ด|mainboard|motherboard/i],
  ['พาวเวอร์ซัพพลาย', /พาวเวอร์ซัพพลาย|power supply|\bpsu\b/i],
  ['เคสคอมพิวเตอร์', /เคสคอม|pc case/i],
  ['ซีพียู', /ซีพียู|\bcpu\b|processor/i],
  ['คีย์บอร์ด', /คีย์บอร์ด|keyboard/i],
  ['เมาส์', /เมาส์|\bmouse\b/i],
  ['หูฟัง', /หูฟัง|headset|headphone/i],
  ['ไมโครโฟน', /ไมค์|ไมโครโฟน|microphone/i]
];
function queryCategory(q) {
  if (/โน้ตบุ๊ก|โน๊ตบุ๊ค|notebook|laptop/i.test(q)) return 'โน้ตบุ๊ก';
  const hit = QUERY_CATEGORIES.find(([, rx]) => rx.test(q));
  return hit ? hit[0] : 'โน้ตบุ๊ก';
}
function parseQuery(q) {
  const needs = Object.keys(NEEDS).filter(key => NEEDS[key].test.test(q));
  const brand = Object.keys(BRAND_WORDS).find(b => BRAND_WORDS[b].test(q)) || null;
  const category = queryCategory(q);
  const wireless = category !== 'โน้ตบุ๊ก' && /ไร้สาย|wireless|บลูทูธ|bluetooth/i.test(q);
  return {category, max_budget: parseBudget(q), needs, brand, wireless,
    preferred_features: needs.map(key => NEEDS[key].label)};
}

// ---------- Monitors: refresh rate and resolution read from the product name ----------
function monitorSpec(p) {
  if (p.category !== 'จอมอนิเตอร์') return null;
  const name = p.name || '', hz = Number((name.match(/(\d{2,3})\s*Hz/i) || [])[1]);
  if (!hz) return null;
  const res = /\b(4K|UHD)\b/i.test(name) ? '4K' : /\b(2K|QHD|WQHD|2\.5K)\b/i.test(name) ? '2K' : 'FHD';
  const inch = Number((name.match(/(\d{2}(?:\.\d)?)\s*(?:"|''|'|inch|นิ้ว)/i) || [])[1]) || null;
  return {hz, res, inch, panel: (name.match(/\b(OLED|QD-OLED|IPS|VA|TN)\b/i) || [])[1]?.toUpperCase() || null};
}
function monitorMatch(m, needs) {
  const hzScore = clamp((m.hz - 60) / (240 - 60) * 100), resScore = {'4K': 100, '2K': 75, FHD: 45}[m.res];
  const w = needs.includes('gaming') ? 0.75 : needs.includes('creative') ? 0.25 : 0.5;
  return w * hzScore + (1 - w) * resScore;
}

// ---------- Scoring ----------
function performance(p) {
  return clamp(100 * (0.5 * p.cpu_level / 5 + 0.2 * Math.min(p.gpu_level, 4) / 4 +
    0.2 * Math.min(p.ram_gb, 32) / 32 + 0.1 * Math.min(p.ssd_gb, 1024) / 1024));
}
function needScore(p, key) {
  const r = NEEDS[key].req, parts = [];
  if (r.cpu) parts.push(Math.min(1, p.cpu_level / r.cpu));
  if (r.ram) parts.push(Math.min(1, p.ram_gb / r.ram));
  if (r.gpu) parts.push(Math.min(1, p.gpu_level / r.gpu));
  if (r.maxInch) parts.push(p.display_inch == null ? 0.5 : p.display_inch <= r.maxInch ? 1 : p.display_inch <= 15.6 ? 0.4 : 0.2);
  return 100 * parts.reduce((a, b) => a + b, 0) / parts.length;
}
// Returns {total, parts:[[label, value, weight]]} so the score can always be explained.
function scoreBreakdown(p, prefs = activePreferences) {
  const budget = prefs.max_budget;
  const budgetPart = budget ? (p.price <= budget ? 100 : clamp(100 - (p.price / budget - 1) * 500)) : null;
  let parts;
  if (isLaptopSpec(p)) {
    const needs = prefs.needs || [];
    const match = needs.length
      ? 0.85 * needs.reduce((a, k) => a + needScore(p, k), 0) / needs.length + 0.15 * performance(p)
      : performance(p);
    const d = deal(p);
    parts = [[needs.length ? 'ตรงกับการใช้งาน' : 'ประสิทธิภาพ', match, 40],
      ['ความคุ้มราคา (AI)', clamp((1.25 - d.ratio) / 0.5 * 100), 35], ['อยู่ในงบ', budgetPart, 25]];
  } else if (monitorSpec(p) && p.rating == null) {
    const m = monitorSpec(p), needs = prefs.needs || [];
    parts = [[needs.length ? 'ตรงกับการใช้งาน' : 'สเปกจอ', monitorMatch(m, needs), 55],
      ['ราคาประหยัด', clamp(100 * (1 - p.price / 20000)), 20], ['อยู่ในงบ', budgetPart ?? 100, 25]];
  } else {
    const rating = p.rating == null ? null : ((p.rating * (p.reviews ?? 0) + 4 * 20) / ((p.reviews ?? 0) + 20)) * 20;
    const confidence = p.reviews == null ? null : Math.min(100, Math.log10(p.reviews + 1) * 25);
    parts = [['อยู่ในงบ', budgetPart ?? 100, 25], ['คะแนนลูกค้า', rating, 45], ['ความน่าเชื่อถือรีวิว', confidence, 30]];
  }
  parts = parts.filter(([, value]) => value !== null);
  const weight = parts.reduce((a, [, , w]) => a + w, 0);
  const total = Math.round(parts.reduce((a, [, v, w]) => a + v * w, 0) / weight);
  return {total, parts: parts.map(([l, v, w]) => [l, Math.round(v), Math.round(w / weight * 100)])};
}
function score(p, prefs = activePreferences) { return scoreBreakdown(p, prefs).total; }
function productScore(p, prefs = activePreferences) {
  if (!isLaptopSpec(p) && p.rating == null && !monitorSpec(p)) return null;
  return score(p, prefs);
}
function reasons(p, prefs = activePreferences) {
  const m = monitorSpec(p);
  if (m) {
    const pros = [], cons = [], gaming = (prefs.needs || []).includes('gaming');
    if (m.hz >= 165) pros.push(`รีเฟรชเรต ${m.hz}Hz ภาพลื่น เหมาะเล่นเกม`);
    else if (gaming) cons.push(`รีเฟรชเรต ${m.hz}Hz ไม่ค่อยเหมาะเล่นเกม`);
    if (m.res !== 'FHD') pros.push(`ความละเอียด ${m.res} ภาพคมชัด`);
    if (/OLED/.test(m.panel || '')) pros.push('จอ OLED สีสวย คอนทราสต์สูง');
    return {pros, cons};
  }
  if (!isLaptopSpec(p)) return {pros: [], cons: []};
  const pros = [], cons = [], needs = prefs.needs || [], d = deal(p);
  if (d.key === 'good') pros.push(d.note); if (d.key === 'over') cons.push(d.note);
  if (p.cpu_level >= 4) pros.push(`CPU แรงระดับ ${p.cpu_level}/5`);
  if (p.ram_gb >= 16) pros.push(`RAM ${p.ram_gb}GB ทำหลายงานพร้อมกันได้`); else cons.push(`RAM ${p.ram_gb}GB อาจไม่พอสำหรับงานหนัก`);
  if (p.gpu_level >= 2) pros.push(`มีการ์ดจอแยก ${p.gpu.replace('NVIDIA GeForce ', '')}`);
  else if (needs.some(k => k === 'gaming' || k === 'creative')) cons.push('ไม่มีการ์ดจอแยก ไม่เหมาะกับเกมหรือตัดต่อหนัก');
  if (p.ssd_gb >= 1024) pros.push('SSD 1TB เก็บไฟล์ได้เยอะ'); if (p.ssd_gb < 512) cons.push(`SSD ${p.ssd_gb}GB พื้นที่น้อย`);
  if (p.display_inch && p.display_inch <= 14) pros.push(`จอ ${p.display_inch} นิ้ว พกพาง่าย`);
  else if (needs.includes('portable') && p.display_inch) cons.push(`จอ ${p.display_inch} นิ้ว ค่อนข้างใหญ่`);
  if (p.oled) pros.push('จอ OLED สีสวย');
  if (/^3/.test(p.warranty || '')) pros.push('ประกัน 3 ปี');
  if (/DOS/i.test(p.os || '')) cons.push('ไม่มี Windows ต้องลงระบบเอง');
  return {pros: pros.slice(0, 4), cons: cons.slice(0, 2)};
}

// ---------- Rendering ----------
function escapeHtml(value) {
  const entities = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
  return String(value ?? '').replace(/[&<>"']/g, ch => entities[ch]);
}
function photoList(p) {
  return (p.images && p.images.length ? p.images : p.image_url ? [p.image_url] : []).filter(u => /^https?:\/\//i.test(u));
}
// Product photo with previous/next buttons; clicking the photo opens the large viewer.
function productPhoto(p) {
  const fallback = `<span class="product-image-fallback"><i class="laptop-icon" aria-hidden="true"></i>${escapeHtml(p.brand || 'ไม่มีรูปสินค้า')}</span>`;
  const list = photoList(p);
  if (!list.length) return fallback;
  const img = `<img src="${escapeHtml(list[0])}" alt="${escapeHtml(p.name)} รูปที่ 1" loading="lazy" decoding="async" data-gal-open="${escapeHtml(p.id)}" data-gal-index="0" title="คลิกเพื่อดูรูปใหญ่">`;
  if (list.length < 2) return fallback + img;
  return fallback + img +
    `<button type="button" class="gal-nav gal-prev" data-gal-step="-1" aria-label="รูปก่อนหน้า">‹</button>` +
    `<button type="button" class="gal-nav gal-next" data-gal-step="1" aria-label="รูปถัดไป">›</button>` +
    `<span class="gal-count">1/${list.length} · คลิกดูรูปใหญ่</span>`;
}
function openLightbox(id, index = 0) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  let box = $('lightbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'lightbox';
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'รายละเอียดสินค้า');
    document.body.append(box);
  }
  box.dataset.id = id;
  box.dataset.index = index;
  box.hidden = false;
  document.body.classList.add('no-scroll');
  renderLightbox();
  box.querySelector('.lb-close').focus();
}
function renderLightbox() {
  const box = $('lightbox'), p = products.find(x => x.id === box.dataset.id), list = photoList(p);
  const i = list.length ? (Number(box.dataset.index) + list.length) % list.length : 0;
  box.dataset.index = i;
  const d = deal(p), s = productScore(p, activePreferences);
  const inCompare = compared.includes(p.id);
  const canFav = typeof favorites !== 'undefined';
  const saved = canFav && favorites.has(p.id);
  const rows = isLaptopSpec(p) ? [
    ['CPU', `${p.cpu} (ระดับ ${p.cpu_level}/5)`], ['การ์ดจอ', p.gpu], ['RAM', `${p.ram_gb} GB`], ['SSD', `${p.ssd_gb} GB`],
    ['จอ', p.display_inch ? `${p.display_inch} นิ้ว${p.oled ? ' OLED' : ''}` : 'ไม่ระบุ'], ['ระบบ', p.os], ['ประกัน', p.warranty], ['อัปเดตราคา', p.updated_at]
  ] : [['สเปก', p.spec], ['ร้านค้า', p.seller], ['อัปเดตราคา', p.updated_at]];
  box.innerHTML = `<div class="lb-panel detail">
    <button type="button" class="lb-close" data-lb-close aria-label="ปิด">×</button>
    <div class="detail-media">
      <div class="lb-stage">
        ${list.length > 1 ? '<button type="button" class="gal-nav gal-prev" data-lb-step="-1" aria-label="รูปก่อนหน้า">‹</button>' : ''}
        ${list.length ? `<img src="${escapeHtml(list[i])}" alt="${escapeHtml(p.name)} รูปที่ ${i + 1}">` : '<span class="product-image-fallback"><i class="laptop-icon"></i></span>'}
        ${list.length > 1 ? '<button type="button" class="gal-nav gal-next" data-lb-step="1" aria-label="รูปถัดไป">›</button>' : ''}
        ${list.length > 1 ? `<span class="gal-count">${i + 1}/${list.length}</span>` : ''}
      </div>
      ${list.length > 1 ? `<div class="lb-thumbs">${list.map((u, k) => `<button type="button" data-lb-go="${k}" class="${k === i ? 'active' : ''}" aria-label="รูปที่ ${k + 1}"><img src="${escapeHtml(u)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
    </div>
    <div class="detail-info">
      <small class="detail-brand">${escapeHtml(p.brand)} · ${escapeHtml(p.category)}</small>
      <h3>${escapeHtml(p.name)}</h3>
      <p class="tile-model">${escapeHtml(p.model_code || '')}</p>
      <div class="detail-price">${money(p.price)} ${dealBadge(p)}</div>
      ${d ? `<p class="detail-fair">AI ประเมินราคาที่ควรเป็น ${money(d.fair)} · ${escapeHtml(d.note)}</p>` : ''}
      <p class="detail-desc">${escapeHtml(p.desc)}</p>
      ${s === null ? '' : `<div class="score"><span>คะแนน ValueWise</span><strong>${s}<small>/100</small></strong></div><div class="detail-why">${whyHtml(p, activePreferences)}</div>`}
      <dl class="detail-specs">${rows.filter(([, v]) => v).map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join('')}</dl>
      ${buyButtons(p)}
      <div class="detail-actions">
        <button type="button" data-lb-compare class="${inCompare ? 'on' : ''}" ${!inCompare && compared.length >= 4 ? 'disabled' : ''}>${inCompare ? 'นำออกจากการเทียบ' : compared.length >= 4 ? 'เทียบครบ 4 รุ่นแล้ว' : 'เพิ่มเพื่อเทียบ'}</button>
        ${canFav ? `<button type="button" data-lb-fav class="${saved ? 'on' : ''}">${saved ? 'บันทึกแล้ว' : 'บันทึก'}</button>` : ''}
      </div>
    </div>
  </div>`;
}
function closeLightbox() {
  const box = $('lightbox');
  if (!box || box.hidden) return;
  box.hidden = true;
  document.body.classList.remove('no-scroll');
}
function dealBadge(p) {
  const d = deal(p);
  return d ? `<span class="deal-badge deal-${d.key}" title="${escapeHtml(d.note)}">${d.label}</span>` : '';
}
function specLine(p) {
  if (!isLaptopSpec(p)) return p.spec || '';
  return [p.cpu, `RAM ${p.ram_gb}GB`, `SSD ${p.ssd_gb >= 1024 ? p.ssd_gb / 1024 + 'TB' : p.ssd_gb + 'GB'}`,
    p.gpu_level ? p.gpu.replace('NVIDIA GeForce ', '') : 'การ์ดจอออนบอร์ด',
    p.display_inch ? `${p.display_inch} นิ้ว` : null].filter(Boolean).join(' · ');
}
function whyHtml(p, prefs) {
  const b = scoreBreakdown(p, prefs), r = reasons(p, prefs);
  const bars = b.parts.map(([label, value, weight]) =>
    `<div class="why-row"><span>${label} <small>(${weight}%)</small></span><i style="--w:${value}%"></i><b>${value}</b></div>`).join('');
  const list = (items, cls) => items.length ? `<ul class="${cls}">${items.map(t => `<li>${escapeHtml(t)}</li>`).join('')}</ul>` : '';
  return bars + list(r.pros, 'pros') + list(r.cons, 'cons');
}
function shopeeButton(p, cls = 'shopee-btn') {
  if (!/^https:\/\/(s\.)?shopee\.co\.th\//.test(p.shopee_url || '')) return '';
  // Only s.shopee.co.th short links are affiliate links; Shopee Mall product links are plain links.
  const affiliate = /^https:\/\/s\.shopee\.co\.th\//.test(p.shopee_url);
  return `<a class="${cls}" href="${escapeHtml(p.shopee_url)}" target="_blank" rel="${affiliate ? 'sponsored ' : ''}noopener noreferrer">ดูใน Shopee <small>${affiliate ? 'ลิงก์พันธมิตร' : 'Shopee Mall'}</small></a>`;
}
function adviceButton(p) {
  if (!/^https:\/\/www\.advice\.co\.th\/.+productdetail/.test(p.product_url || '')) return '';
  return `<a class="advice-btn" href="${escapeHtml(p.product_url)}" target="_blank" rel="noopener noreferrer">ดูที่ Advice</a>`;
}
function buyButtons(p) {
  const shop = shopeeButton(p), adv = adviceButton(p);
  return shop || adv ? `<div class="buy-row">${shop}${adv}</div>` : '';
}
function productDetails(p) {
  const rows = p.details || (isLaptopSpec(p) ? [
    ['รุ่น', p.model_code], ['CPU', `${p.cpu} (ระดับ ${p.cpu_level}/5)`], ['การ์ดจอ', p.gpu],
    ['RAM / SSD', `${p.ram_gb}GB / ${p.ssd_gb}GB`], ['จอ', p.display_inch ? `${p.display_inch} นิ้ว${p.oled ? ' OLED' : ''}` : 'ไม่ระบุ'],
    ['ระบบ', p.os], ['ประกัน', p.warranty], ['อัปเดตราคา', p.updated_at]] : null);
  if (!rows) return '';
  const dl = rows.filter(([, v]) => v).map(([k, v]) => `<dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd>`).join('');
  const link = p.product_url ? `<a href="${escapeHtml(p.product_url)}" target="_blank" rel="noopener noreferrer">ดูราคาที่ ${escapeHtml(p.seller || 'ร้านค้า')}</a>` : '';
  return `<details class="product-details"><summary>สเปกเต็มและแหล่งข้อมูล</summary><dl>${dl}</dl>${link}</details>`;
}
function tileModel(p) {
  if (!p.model_code) return `${p.brand} · ${(p.seller || '').replace(' (Shopee Mall)', '')}`;
  return !p.name.includes(p.model_code) ? p.model_code : `${p.brand} · รุ่น ${p.model_code}`;
}
// The grid shows products a page at a time ("ดูเพิ่ม"), so a phone never has to draw all 648 tiles.
const PAGE_SIZE = 24;
let gridList = [], gridPrefs = {}, gridShown = PAGE_SIZE, gridKey = '';
function render(list = products, prefs = activePreferences) {
  const key = list.map(p => p.id).join(',');
  if (key !== gridKey) { gridKey = key; gridShown = PAGE_SIZE; }   // new results start from the top page
  gridList = list; gridPrefs = prefs;
  drawGrid();
  $('empty').classList.toggle('hidden', !!list.length);
  $('compareCount').textContent = compared.length;
  renderCompare();
  if (typeof watchGalleries === 'function') watchGalleries($('comparePanel'));
}
function drawGrid() {
  const list = gridList;
  $('productGrid').innerHTML = list.slice(0, gridShown).map(p => {
    const d = deal(p);
    return `<article class="product-card tile" data-open="${escapeHtml(p.id)}" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(p.name)}">
      <div class="product-visual">${productPhoto(p)}</div>
      <div class="tile-body">
        <h3>${escapeHtml(p.name)}</h3>
        <p class="tile-model">${escapeHtml(tileModel(p))}</p>
        <p class="tile-price">${money(p.price)}</p>
        ${d ? `<p class="tile-deal deal-text-${d.key}">${d.label}</p>` : ''}
        <span class="tile-more">ดูรายละเอียด ›</span>
      </div>
    </article>`;
  }).join('');
  let more = $('moreProducts');
  if (!more) {
    more = document.createElement('button');
    more.id = 'moreProducts';
    more.type = 'button';
    more.className = 'more-products';
    // Through render() so the save buttons that shopping-tools.js adds reach the new tiles too.
    more.addEventListener('click', () => { gridShown += PAGE_SIZE; render(gridList, gridPrefs); });
    $('productGrid').after(more);
  }
  const left = list.length - gridShown;
  more.hidden = left <= 0;
  more.textContent = `ดูเพิ่มอีก ${Math.min(PAGE_SIZE, left)} รายการ (แสดงแล้ว ${Math.min(gridShown, list.length)} จาก ${list.length})`;
  if (typeof watchGalleries === 'function') watchGalleries($('productGrid'));
}
function filtered(prefs = activePreferences) {
  const q = $('search').value.toLowerCase(), cat = $('category').value;
  const min = Number($('minPrice').value) || 0, max = Number($('maxPrice').value) || Infinity, dealOnly = $('dealFilter').value;
  const list = products.filter(p => (!q || `${p.name} ${p.brand} ${p.category} ${p.cpu || ''} ${p.gpu || ''} ${p.seller || ''}`.toLowerCase().includes(q)) &&
    (!cat || p.category === cat) && p.price >= min && p.price <= max && (!prefs.brand || p.brand === prefs.brand) &&
    (!prefs.wireless || /wireless|bluetooth|ไร้สาย|tri-mode|3-mode|lightspeed/i.test(p.name)) &&
    (!dealOnly || (dealOnly === 'good' ? deal(p)?.key === 'good' : deal(p)?.key !== 'over')));
  const sort = $('sort').value;
  const key = {
    priceAsc: p => p.price,
    deal: p => deal(p)?.ratio ?? 9,
    power: p => -(isLaptopSpec(p) ? performance(p) : -1),
    value: p => -(productScore(p, prefs) ?? -1)
  }[sort] || (p => -(productScore(p, prefs) ?? -1));
  return list.sort((a, b) => key(a) - key(b));
}
// Bottom bar on the main page: shows what is picked and links to the compare page.
function updateCompareBar() {
  if (typeof document === 'undefined' || !document.body) return;
  const count = $('compareCount');
  if (count) count.textContent = compared.length;
  if (!isShopPage) return;
  let bar = $('compareBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'compareBar';
    bar.className = 'compare-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'รายการที่เลือกเปรียบเทียบ');
    document.body.append(bar);
    bar.addEventListener('click', e => {
      const x = e.target.closest('[data-bar-remove]');
      if (x) { compared = compared.filter(id => id !== x.dataset.barRemove); render(filtered()); }
      if (e.target.closest('[data-bar-clear]')) { compared = []; render(filtered()); }
    });
  }
  const picked = compared.map(id => products.find(p => p.id === id)).filter(Boolean);
  bar.classList.toggle('show', picked.length > 0);
  bar.innerHTML = `<div class="bar-items">${picked.map(p => `<span class="bar-chip">${photoList(p)[0] ? `<img src="${escapeHtml(photoList(p)[0])}" alt="">` : ''}<b>${escapeHtml(p.name)}</b><button type="button" data-bar-remove="${escapeHtml(p.id)}" aria-label="นำ ${escapeHtml(p.name)} ออก">×</button></span>`).join('')}
      ${Array.from({length: Math.max(0, 4 - picked.length)}, () => '<span class="bar-chip empty">ว่าง</span>').join('')}</div>
    <div class="bar-actions"><span>เลือกแล้ว ${picked.length}/4</span><button type="button" data-bar-clear class="bar-clear">ล้าง</button>
      <a class="bar-go ${picked.length < 2 ? 'disabled' : ''}" href="compare.html">${picked.length < 2 ? 'เลือกอีก ' + (2 - picked.length) + ' รุ่น' : 'ไปหน้าเปรียบเทียบ'}</a></div>`;
}
function renderCompare() {
  saveStore('valuewise:compare', compared);
  updateCompareBar();
  const panel = $('comparePanel');
  if (!panel) return;
  const picked = compared.map(id => products.find(p => p.id === id)).filter(Boolean);
  if (picked.length < 2) {
    panel.classList.add('empty-state');
    panel.innerHTML = `<p>${picked.length ? 'เลือกอีก 1 รายการเพื่อเริ่มเปรียบเทียบ' : 'เลือกสินค้าอย่างน้อย 2 รายการเพื่อดูสเปกและราคาเคียงกัน'}</p><a href="index.html#products">เลือกสินค้า</a>`;
    return;
  }
  panel.classList.remove('empty-state');
  const sameCategory = picked.every(p => p.category === picked[0].category);
  const laptops = picked.every(isLaptopSpec);
  const best = sameCategory ? picked.reduce((a, b) => (productScore(b) ?? -1) > (productScore(a) ?? -1) ? b : a) : null;
  const rows = [
    ['ราคา', p => `<strong>${money(p.price)}</strong>${p.original > p.price ? ` <del>${money(p.original)}</del>` : ''}`],
    ...(laptops ? [
      ['AI ประเมินราคา', p => `${money(deal(p).fair)}<br>${dealBadge(p)}`],
      ['CPU', p => `${escapeHtml(p.cpu)}<br><small>ระดับ ${p.cpu_level}/5</small>`],
      ['การ์ดจอ', p => escapeHtml(p.gpu)],
      ['RAM', p => `${p.ram_gb} GB`], ['SSD', p => `${p.ssd_gb} GB`],
      ['จอ', p => p.display_inch ? `${p.display_inch} นิ้ว${p.oled ? ' OLED' : ''}` : 'ไม่ระบุ'],
      ['ประกัน', p => escapeHtml(p.warranty)]
    ] : [
      ['คะแนนลูกค้า', p => p.rating == null ? 'ไม่มีข้อมูล' : `★ ${p.rating}<br><small>${p.reviews == null ? 'ไม่มีข้อมูลจำนวนรีวิว' : p.reviews.toLocaleString('th-TH') + ' รีวิว'}</small>`],
      ['สเปก', p => escapeHtml(p.spec)]
    ]),
    ['เหมาะกับ', p => escapeHtml(p.desc)],
    ...(picked.some(p => p.shopee_url) ? [['ซื้อ', p => buyButtons(p) || 'ไม่มีลิงก์']] : []),
    ...(sameCategory ? [['คะแนน ValueWise', p => `<strong class="compare-value">${productScore(p) === null ? 'ข้อมูลไม่พอ' : productScore(p) + '/100'}</strong>${p === best ? ' <span class="best-badge">Best Choice</span>' : ''}`]] : [])
  ];
  panel.innerHTML = `
    ${sameCategory ? '' : '<p class="compare-note">คุณเลือกสินค้าคนละประเภท จึงแสดงราคาและสเปกให้ดูเคียงกัน เลือกรุ่นในหมวดเดียวกันเพื่อเทียบคะแนน ValueWise</p>'}
    <div class="compare-scroll" tabindex="0" role="region" aria-label="ตารางเปรียบเทียบสินค้า">
      <table class="compare-table">
        <thead><tr><th scope="col">รายการ</th>${picked.map(p => `
          <th scope="col">
            <div class="product-visual compare-photo">${productPhoto(p)}</div>
            <small>${escapeHtml(p.brand)} · ${escapeHtml(p.category)}</small>
            <div class="compare-name">${escapeHtml(p.name)}</div>
            <button type="button" class="compare-remove" data-remove-product="${escapeHtml(p.id)}" aria-label="นำ ${escapeHtml(p.name)} ออกจากการเปรียบเทียบ">นำออก</button>
          </th>`).join('')}</tr></thead>
        <tbody>${rows.map(([label, cell]) => `<tr><th scope="row">${label}</th>${picked.map(p => `<td>${cell(p)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>`;
}

// ---------- Feedback & usage (saved in this browser) ----------
function loadStore(key) {
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function saveStore(key, list) {
  try { localStorage.setItem(key, JSON.stringify(list.slice(-500))); } catch { /* storage off: keep going */ }
}
const memory = {feedback: loadStore('valuewise:feedback'), searches: loadStore('valuewise:searches')};

function bars(rows, format = v => v) {
  const max = Math.max(...rows.map(([, v]) => v), 1);
  return rows.map(([label, v, cls = '']) => `<div class="bar-row"><span>${escapeHtml(label)}</span><div class="bar ${cls}" style="width:${Math.max(3, v / max * 100)}%"></div><b>${format(v)}</b></div>`).join('');
}
function dashboard() {
  const laptops = products.filter(isLaptopSpec);
  const notebooks = products.filter(p => p.category === 'โน้ตบุ๊ก');
  const avg = notebooks.reduce((a, p) => a + p.price, 0) / (notebooks.length || 1);
  const deals = {good: 0, fair: 0, over: 0};
  laptops.forEach(p => deals[deal(p).key]++);
  $('statProducts').textContent = products.length;
  $('statPrice').textContent = money(avg);
  $('statDeals').textContent = deals.good;
  $('statAccuracy').textContent = `±${priceModel.mape}%`;

  // Laptops only: an average across mice and laptops would mean nothing. Brands with 3+ laptops.
  const brands = [...new Set(notebooks.map(p => p.brand))].filter(b => notebooks.filter(p => p.brand === b).length >= 3);
  $('priceChart').innerHTML = bars(brands.map(b => {
    const list = notebooks.filter(p => p.brand === b);
    return [b, list.reduce((a, p) => a + p.price, 0) / list.length];
  }).sort((a, b) => b[1] - a[1]), money);
  $('dealChart').innerHTML = bars([['คุ้มราคา', deals.good, 'deal-good'], ['ราคาเหมาะสม', deals.fair, 'deal-fair'], ['แพงกว่าที่ควร', deals.over, 'deal-over']], v => `${v} รุ่น`) +
    `<p class="model-note">โมเดล: Ridge Regression · ฝึกจาก ${priceModel.rows} รุ่น · ทดสอบ 5-fold CV<br>คลาดเคลื่อนเฉลี่ย ${money(priceModel.mae)} (±${priceModel.mape}%) · R² = ${priceModel.r2}</p>`;
  $('topList').innerHTML = [...products].filter(p => productScore(p, {}) !== null)
    .sort((a, b) => score(b, {}) - score(a, {})).slice(0, 5)
    .map(p => `<div class="top-item"><b>${escapeHtml(p.name)}</b><span>${money(p.price)} · ${score(p, {})}/100</span></div>`).join('');

  const up = memory.feedback.filter(f => f.helpful).length, total = memory.feedback.length;
  const needCount = {};
  memory.searches.forEach(s => (s.needs || []).forEach(k => { needCount[k] = (needCount[k] || 0) + 1; }));
  $('feedbackBox').innerHTML = `<div class="feedback-stats">
      <div><strong>${total ? Math.round(up / total * 100) + '%' : '–'}</strong><span>ผู้ใช้บอกว่าคำแนะนำมีประโยชน์</span></div>
      <div><strong>${memory.searches.length}</strong><span>ครั้งที่ใช้ AI แนะนำ</span></div>
      <div><strong>${up} / ${total - up}</strong><span>มีประโยชน์ / ไม่มีประโยชน์</span></div></div>
    <h4>การใช้งานที่ค้นหาบ่อย</h4>${Object.keys(needCount).length
      ? bars(Object.entries(needCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => [NEEDS[k].label, v]), v => `${v} ครั้ง`)
      : '<p class="model-note">ยังไม่มีข้อมูล ลองใช้ AI แนะนำด้านบน</p>'}`;
}
// Top 5 card: same tile as the product grid, plus rank and match score. Reasons, buy links and compare are in the detail window.
function pickCard(p, i, prefs) {
  const d = deal(p);
  return `<article class="product-card tile pick rank-${i + 1}" data-open="${escapeHtml(p.id)}" tabindex="0" aria-label="ดูรายละเอียด ${escapeHtml(p.name)}">
      <div class="product-visual">${productPhoto(p)}</div>
      <div class="tile-body">
        <span class="pick-rank">${i === 0 ? 'อันดับ 1 · Best Choice' : 'อันดับ ' + (i + 1)}</span>
        <h3>${escapeHtml(p.name)}</h3>
        <p class="tile-model">${escapeHtml(tileModel(p))}</p>
        <p class="tile-price">${money(p.price)}</p>
        ${d ? `<p class="tile-deal deal-text-${d.key}">${d.label}</p>` : ''}
        ${productScore(p, prefs) === null ? '' : `<p class="tile-match"><span>ตรงกับคุณ</span> <strong>${score(p, prefs)}/100</strong></p>`}
        <span class="tile-more">ดูรายละเอียด ›</span>
      </div>
    </article>`;
}
// Side-by-side table of the Top 5; the best value in each row is highlighted.
function top5Table(top, prefs) {
  if (top.length < 2 || !top.every(isLaptopSpec)) return '';
  const size = gb => gb >= 1024 ? gb / 1024 + ' TB' : gb + ' GB';
  const rows = [
    ['คะแนนตรงกับคุณ', p => score(p, prefs), 'max', v => `<span class="cell-bar" style="--w:${v}%"></span>${v}/100`],
    ['ราคา', p => p.price, 'min', money],
    ['ราคาที่ AI ประเมิน', p => deal(p).fair, null, money],
    ['ความคุ้มราคา', p => Math.round((1 - deal(p).ratio) * 100), 'max', v => v >= 0 ? `ถูกกว่าที่ควร ${v}%` : `แพงกว่าที่ควร ${-v}%`],
    ['CPU', p => p.cpu_level, 'max', (v, p) => `${escapeHtml(p.cpu)}<br><small>ระดับ ${v}/5</small>`],
    ['การ์ดจอ', p => p.gpu_level, 'max', (v, p) => `${escapeHtml(p.gpu.replace('NVIDIA GeForce ', ''))}<br><small>ระดับ ${v}/5</small>`],
    ['RAM', p => p.ram_gb, 'max', v => v + ' GB'],
    ['SSD', p => p.ssd_gb, 'max', size],
    ['จอ', p => p.display_inch ?? 0, null, (v, p) => v ? `${v} นิ้ว${p.oled ? ' OLED' : ''}` : 'ไม่ระบุ'],
    ['ประกัน', p => p.warranty, null, v => escapeHtml(v)]
  ];
  const body = rows.map(([label, get, better, show]) => {
    const vals = top.map(get);
    const best = better === 'max' ? Math.max(...vals) : better === 'min' ? Math.min(...vals) : null;
    const many = best !== null && vals.filter(v => v === best).length < vals.length;
    return `<tr><th scope="row">${label}</th>${top.map((p, k) => `<td class="${many && vals[k] === best ? 'best' : ''}">${show(vals[k], p)}</td>`).join('')}</tr>`;
  }).join('');
  return `<div class="top5"><div class="top5-head"><h3>เทียบ Top ${top.length} แบบละเอียด</h3><span><i class="best-dot"></i>ดีที่สุดในแถว</span></div>
    <div class="compare-scroll" tabindex="0" role="region" aria-label="ตารางเทียบ Top ${top.length}"><table class="compare-table top5-table">
      <thead><tr><th scope="col">อันดับ</th>${top.map((p, k) => `<th scope="col"><span class="pick-rank">${k + 1}</span><div class="compare-name">${escapeHtml(p.name)}</div></th>`).join('')}</tr></thead>
      <tbody>${body}</tbody></table></div></div>`;
}
function showRecommendations(query, prefs) {
  const all = filtered(prefs), top = all.slice(0, 5);
  const cards = top.map((p, i) => pickCard(p, i, prefs));
  const pyramid = `<div class="pyramid">
      <div class="pyr-row pyr-1">${cards.slice(0, 1).join('')}</div>
      ${cards.length > 1 ? `<div class="pyr-row pyr-2">${cards.slice(1, 3).join('')}</div>` : ''}
      ${cards.length > 3 ? `<div class="pyr-row pyr-3">${cards.slice(3, 5).join('')}</div>` : ''}
    </div>`;
  $('preferenceOutput').classList.remove('hidden');
  $('preferenceOutput').innerHTML = `<b>AI เข้าใจว่าคุณต้องการ</b><div class="chips">
      <span>งบ: ${prefs.max_budget ? 'ไม่เกิน ' + money(prefs.max_budget) : 'ไม่ระบุ'}</span>
      <span>ประเภท: ${escapeHtml(prefs.category)}</span>${prefs.wireless ? '<span>ไร้สาย</span>' : ''}
      ${prefs.preferred_features.map(f => `<span>${escapeHtml(f)}</span>`).join('') || '<span>การใช้งาน: ทั่วไป</span>'}
      ${prefs.brand ? `<span>แบรนด์: ${escapeHtml(prefs.brand)}</span>` : ''}</div>
    ${top.length ? `<h3 class="pyr-title">Top ${top.length} ที่ AI แนะนำสำหรับคุณ</h3>${pyramid}${top5Table(top, prefs)}
      <a class="see-all" href="#products">ดูทั้งหมด ${all.length} รุ่นที่ตรงเงื่อนไข</a>`
      : '<p>ไม่พบรุ่นที่ตรงเงื่อนไข ลองเพิ่มงบหรือเอาชื่อแบรนด์ออก</p>'}
    <div class="feedback" data-query="${escapeHtml(query)}">คำแนะนำนี้ช่วยคุณได้ไหม?
      <button type="button" data-feedback="1">มีประโยชน์</button><button type="button" data-feedback="0">ไม่มีประโยชน์</button></div>`;
  if (typeof watchGalleries === 'function') {
    const out = $('preferenceOutput');
    out.classList.remove('pop'); void out.offsetWidth; out.classList.add('pop');
    watchGalleries(out);
    countUp(out);
  }
}

// ---------- CSV import ----------
function parseCsv(text) {
  const input = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trimEnd();
  if (!input) throw new Error('ไฟล์ CSV ว่าง');
  const field = /(?:"((?:[^"]|"")*)"|([^",\n]*))([,\n]|$)/y;
  const rows = [];
  let row = [];
  while (field.lastIndex < input.length) {
    const match = field.exec(input);
    if (!match) throw new Error('รูปแบบ CSV ไม่ถูกต้อง ใกล้แถว ' + (rows.length + 1));
    row.push((match[1]?.replaceAll('""', '"') ?? match[2]).trim());
    if (match[3] !== ',') { rows.push(row); row = []; }
  }
  if (row.length) rows.push([...row, '']);
  return rows;
}
function csvImport(text) {
  try {
    const [headers, ...rows] = parseCsv(text);
    const required = ['product_id', 'product_name', 'category', 'price'];
    if (new Set(headers).size !== headers.length || required.some(key => !headers.includes(key))) {
      throw new Error('ต้องมีหัวคอลัมน์ product_id, product_name, category และ price โดยชื่อคอลัมน์ต้องไม่ซ้ำ');
    }
    const ids = new Set(products.map(p => p.id));
    const imported = [], errors = [];
    const num = v => v === '' || v == null ? null : Number(v);
    for (const [index, fields] of rows.entries()) {
      if (fields.every(v => !v)) continue;
      const row = Object.fromEntries(headers.map((key, col) => [key, fields[col] || '']));
      const price = Number(row.price), rating = num(row.rating), reviews = num(row.review_count), original = num(row.original_price);
      const image = row.image_url || '';
      if (fields.length !== headers.length || required.some(key => !row[key]) || ids.has(row.product_id) ||
          !Number.isFinite(price) || price <= 0 ||
          (rating !== null && (!Number.isFinite(rating) || rating < 0 || rating > 5)) ||
          (reviews !== null && (!Number.isSafeInteger(reviews) || reviews < 0)) ||
          (original !== null && (!Number.isFinite(original) || original < 0)) ||
          (image && !/^https?:\/\/[^\s]+$/i.test(image))) { errors.push(index + 2); continue; }
      ids.add(row.product_id);
      const item = {id: row.product_id, name: row.product_name, category: row.category, price,
        brand: row.brand || 'ไม่มีข้อมูล', rating, reviews, original, spec: row.specifications || 'ไม่มีข้อมูล',
        image_url: image, seller: row.seller, product_url: row.product_url, updated_at: row.updated_at,
        cpu: row.cpu || '', gpu: row.gpu || '', ram_gb: num(row.ram_gb), ssd_gb: num(row.ssd_gb),
        display_inch: num(row.display_inch), oled: Number(row.oled) || 0, os: row.os, warranty: row.warranty, model_code: row.model_code, shopee_url: row.shopee_link || ''};
      item.cpu_level = num(row.cpu_level) ?? cpuLevel(item.cpu);
      item.gpu_level = num(row.gpu_level) ?? gpuLevel(item.gpu);
      item.desc = row.description || describe(item);
      imported.push(item);
    }
    if (errors.length) throw new Error('พบข้อมูลไม่ถูกต้องหรือรหัสซ้ำที่แถว ' + errors.slice(0, 12).join(', '));
    if (!imported.length) throw new Error('ไม่พบรายการสินค้าในไฟล์');
    products.push(...imported);
    const categories = new Set([...$('category').options].map(o => o.value));
    for (const c of new Set(imported.map(p => p.category))) if (!categories.has(c)) $('category').add(new Option(c, c));
    render(filtered());
    dashboard();
    alert('นำเข้าสำเร็จ ' + imported.length + ' รายการ');
  } catch (error) {
    alert(error.message);
  }
}

// ---------- Motion ----------
const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Slide to the next/previous photo: the old photo slides out while the new one slides in.
function galleryStep(box, step) {
  const img = box.querySelector('img[data-gal-open]'), count = box.querySelector('.gal-count');
  if (!img || !count || box.dataset.busy) return;
  const list = photoList(products.find(x => x.id === img.dataset.galOpen));
  const i = (Number(img.dataset.galIndex) + step + list.length) % list.length;
  const dir = step > 0 ? 1 : -1;
  box.dataset.busy = '1';
  const next = new Image();
  next.onload = () => {
    const incoming = img.cloneNode(false);
    incoming.src = list[i];
    incoming.hidden = false;
    incoming.dataset.galIndex = i;
    incoming.alt = img.alt.replace(/\d+$/, i + 1);
    incoming.style.transition = 'none';
    incoming.style.transform = `translateX(${dir * 100}%)`;
    img.after(incoming);
    void incoming.offsetWidth;                 // apply the start position before animating
    const move = 'transform .65s cubic-bezier(.65,0,.35,1)';
    incoming.style.transition = move;
    img.style.transition = move;
    incoming.style.transform = 'translateX(0)';
    img.style.transform = `translateX(${-dir * 100}%)`;
    count.textContent = `${i + 1}/${list.length} · คลิกดูรูปใหญ่`;
    setTimeout(() => {
      img.remove();
      incoming.style.transition = '';
      incoming.style.transform = '';
      delete box.dataset.busy;
    }, 680);
  };
  next.onerror = () => { delete box.dataset.busy; };
  next.src = list[i];
}
// Auto-slide photos that are on screen; each card waits a slightly different time so they don't all move together.
const onScreen = new Set();
const galleryWatcher = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver(entries => entries.forEach(en => en.isIntersecting ? onScreen.add(en.target) : onScreen.delete(en.target)), {threshold: .3})
  : null;
function watchGalleries(root = document) {
  if (!root || !galleryWatcher) return;
  root.querySelectorAll('.product-visual').forEach((box, k) => {
    if (!box.querySelector('.gal-count') || box.dataset.watched) return;
    box.dataset.watched = '1';
    box.dataset.wait = 2800 + (k % 5) * 350;
    box.dataset.last = Date.now();
    galleryWatcher.observe(box);
  });
}
function autoSlide() {
  if (document.hidden || ($('lightbox') && !$('lightbox').hidden)) return;
  const now = Date.now();
  onScreen.forEach(box => {
    if (!box.isConnected) { onScreen.delete(box); return; }
    if (now - Number(box.dataset.userAt || 0) < 6000) { box.dataset.last = now; return; }
    if (now - Number(box.dataset.last) >= Number(box.dataset.wait)) { box.dataset.last = now; galleryStep(box, 1); }
  });
}
// Fade cards in one after another, and count scores up from 0.
function animateIn(root, selector) {
  if (reduceMotion) return;
  root.querySelectorAll(selector).forEach((el, k) => {
    el.style.setProperty('--d', `${Math.min(k, 9) * 60}ms`);
    el.classList.add('enter');
  });
}
function countUp(root) {
  if (reduceMotion) return;
  root.querySelectorAll('.score strong').forEach(el => {
    const node = el.firstChild, target = Number(node && node.nodeValue);
    if (!Number.isFinite(target)) return;
    let start = null;   // note: app.js has its own performance() function, so use the frame time instead
    const tick = t => {
      if (start === null) start = t;
      const k = Math.min(1, (t - start) / 800);
      node.nodeValue = Math.round(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    node.nodeValue = 0;
    requestAnimationFrame(tick);
  });
}

// ---- UI wiring (browser only) ----
if (isShopPage) {
$('category').replaceChildren(new Option('อุปกรณ์ทั้งหมด', ''), ...categoryList().map(c => new Option(c, c)));
document.querySelectorAll('#search,#category,#minPrice,#maxPrice,#dealFilter,#sort').forEach(el => el.addEventListener('input', () => render(filtered())));
$('recommendBtn').addEventListener('click', () => {
  const query = $('query').value.trim();
  if (!query) { $('query').focus(); return; }
  const prefs = parseQuery(query);
  activePreferences = prefs;
  $('category').value = [...$('category').options].some(o => o.value === prefs.category) ? prefs.category : '';
  $('maxPrice').value = prefs.max_budget ?? '';
  memory.searches.push({t: Date.now(), needs: prefs.needs, budget: prefs.max_budget});
  saveStore('valuewise:searches', memory.searches);
  render(filtered(prefs), prefs);
  showRecommendations(query, prefs);
  dashboard();
  $('preferenceOutput').scrollIntoView({behavior: 'smooth', block: 'nearest'});
});
$('query').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('recommendBtn').click(); } });
$('preferenceOutput').addEventListener('click', e => {
  const fb = e.target.closest('[data-feedback]');
  if (fb) {
    const box = fb.closest('.feedback');
    memory.feedback.push({t: Date.now(), helpful: fb.dataset.feedback === '1', query: box.dataset.query, needs: activePreferences.needs});
    saveStore('valuewise:feedback', memory.feedback);
    box.textContent = fb.dataset.feedback === '1' ? 'ขอบคุณ ระบบบันทึกความเห็นของคุณแล้ว' : 'ขอบคุณ! เราจะใช้ความเห็นนี้ปรับปรุงคำแนะนำ';
    dashboard();
    return;
  }
});
$('productGrid').addEventListener('click', e => {
  const id = e.target.dataset.compare;
  if (!id) return;
  compared = compared.includes(id) ? compared.filter(x => x !== id) : compared.length < 4 ? [...compared, id] : compared;
  render(filtered());
});
}
document.addEventListener('click', e => {
  const step = e.target.closest('[data-gal-step]');
  if (step) {
    e.preventDefault();
    const box = step.closest('.product-visual');
    box.dataset.userAt = Date.now();          // pause autoplay for a while after a manual click
    galleryStep(box, Number(step.dataset.galStep));
    return;
  }
  const open = e.target.closest('img[data-gal-open]');
  const tile = e.target.closest('[data-open]');
  if (tile && !e.target.closest('a, button')) {
    const img = tile.querySelector('img[data-gal-open]');
    openLightbox(tile.dataset.open, img ? Number(img.dataset.galIndex) : 0);
    return;
  }
  if (open) { openLightbox(open.dataset.galOpen, Number(open.dataset.galIndex)); return; }
  const lb = $('lightbox');
  if (!lb || lb.hidden || !lb.contains(e.target)) return;
  const lbStep = e.target.closest('[data-lb-step]'), go = e.target.closest('[data-lb-go]');
  if (lbStep) { lb.dataset.index = Number(lb.dataset.index) + Number(lbStep.dataset.lbStep); renderLightbox(); }
  else if (go) { lb.dataset.index = go.dataset.lbGo; renderLightbox(); }
  else if (e.target.closest('[data-lb-compare]')) {
    const id = lb.dataset.id;
    compared = compared.includes(id) ? compared.filter(x => x !== id) : compared.length < 4 ? [...compared, id] : compared;
    if (isShopPage) render(filtered()); else if (typeof renderComparePage === 'function') renderComparePage();
    renderLightbox();
  }
  else if (e.target.closest('[data-lb-fav]') && typeof favorites !== 'undefined') {
    const id = lb.dataset.id;
    if (favorites.has(id)) favorites.delete(id); else favorites.add(id);
    try { localStorage.setItem('valuewise:favorites', JSON.stringify([...favorites])); } catch { /* keep in memory */ }
    render(filtered());
    renderLightbox();
  }
  else if (e.target.closest('[data-lb-close]') || e.target === lb) closeLightbox();
});
document.addEventListener('keydown', e => {
  const tile = e.target.closest?.('[data-open]');
  if (tile && e.target === tile && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openLightbox(tile.dataset.open, 0); return; }
  const lb = $('lightbox');
  if (!lb || lb.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { lb.dataset.index = Number(lb.dataset.index) + (e.key === 'ArrowRight' ? 1 : -1); renderLightbox(); }
});
document.addEventListener('error', e => { if (e.target.matches?.('.product-visual img')) e.target.hidden = true; }, true);

if (isShopPage) {
$('csvInput').addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => csvImport(reader.result);
  reader.onerror = () => alert('อ่านไฟล์ CSV ไม่สำเร็จ');
  reader.readAsText(f);
  e.target.value = '';
});
}
$('themeBtn').addEventListener('click', () => document.body.classList.toggle('dark'));
if (isShopPage) {
  render();
  dashboard();
  animateIn($('productGrid'), '.product-card');
  document.querySelectorAll('#search,#category,#minPrice,#maxPrice,#dealFilter,#sort').forEach(el => el.addEventListener('change', () => animateIn($('productGrid'), '.product-card')));
}
setInterval(autoSlide, 400);
// Keep both pages in step when the compare list changes in another tab.
window.addEventListener('storage', e => {
  if (e.key !== 'valuewise:compare') return;
  compared = loadStore('valuewise:compare').slice(0, 4);
  if (isShopPage) render(filtered());
  else if (typeof renderComparePage === 'function') renderComparePage();
});
const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) {
    entry.target.style.animationDelay = `${Math.min(4, entry.target.dataset.revealIndex || 0) * .06}s`;
    entry.target.classList.add('revealed');
    revealObserver.unobserve(entry.target);
  }
}), {threshold: .12});
document.querySelectorAll('.dash-card,.data-note,.stats>div').forEach((el, i) => {
  el.dataset.revealIndex = i; el.classList.add('reveal'); revealObserver.observe(el);
});
