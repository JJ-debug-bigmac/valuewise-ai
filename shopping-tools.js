const favoriteStorageKey = 'valuewise:favorites';
let favorites = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(favoriteStorageKey) || '[]');
  if (Array.isArray(saved)) favorites = new Set(saved.filter(id => typeof id === 'string'));
} catch {
  // Favorites still work for the current page when storage is unavailable.
}

function shoppingButton(label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'csv-label';
  button.textContent = label;
  button.addEventListener('click', action);
  return button;
}

const productTools = document.createElement('div');
productTools.className = 'shopping-toolbar';
const resultCount = document.createElement('span');
resultCount.setAttribute('role', 'status');
let favoritesOnly = false;

const favoriteFilter = shoppingButton('รายการโปรด', () => {
  favoritesOnly = !favoritesOnly;
  refreshProducts();
});
const resetFilters = shoppingButton('ล้างตัวกรอง', () => {
  for (const id of ['search', 'category', 'minPrice', 'maxPrice', 'dealFilter']) $(id).value = '';
  $('sort').value = 'value';
  favoritesOnly = false;
  activePreferences = {};
  $('preferenceOutput').classList.add('hidden');
  refreshProducts();
});
productTools.append(favoriteFilter, resetFilters, resultCount);
$('productGrid').before(productTools);

const comparisonTools = document.createElement('div');
comparisonTools.className = 'shopping-toolbar';
comparisonTools.setAttribute('aria-label', 'จัดการรายการเปรียบเทียบ');
$('comparePanel')?.before(comparisonTools);

const renderComparisonTable = renderCompare;
$('comparePanel')?.addEventListener('click', event => {
  const removeButton = event.target.closest('[data-remove-product]');
  if (!removeButton) return;
  compared = compared.filter(id => id !== removeButton.dataset.removeProduct);
  refreshProducts();
  ($('comparePanel').querySelector('button, a') || comparisonTools.querySelector('button'))?.focus();
});
renderCompare = function () {
  comparisonTools.replaceChildren();
  for (const id of compared.length === 1 ? compared : []) {
    const product = products.find(item => item.id === id);
    if (!product) continue;
    comparisonTools.append(shoppingButton('นำ ' + product.name + ' ออก', () => {
      compared = compared.filter(selected => selected !== id);
      refreshProducts();
    }));
  }
  if (compared.length > 1) {
    comparisonTools.append(shoppingButton('ล้างรายการเปรียบเทียบ', () => {
      compared = [];
      refreshProducts();
    }));
  }
  renderComparisonTable();
};

const renderProductCards = render;
render = function (list = products, preferences = activePreferences) {
  const visibleProducts = favoritesOnly ? list.filter(product => favorites.has(product.id)) : list;
  renderProductCards(visibleProducts, preferences);
  const favoriteCount = products.filter(product => favorites.has(product.id)).length;
  favoriteFilter.textContent = 'รายการโปรด (' + favoriteCount + ')';
  favoriteFilter.setAttribute('aria-pressed', String(favoritesOnly));
  resultCount.textContent = 'พบ ' + visibleProducts.length + ' รายการ';

  const cards = $('productGrid').querySelectorAll('.product-card');
  for (const [index, product] of visibleProducts.entries()) {
    const card = cards[index];
    if (!card) continue;
    const saved = favorites.has(product.id);
    const button = shoppingButton(saved ? 'บันทึกแล้ว' : 'บันทึก', () => {
      if (favorites.has(product.id)) favorites.delete(product.id);
      else favorites.add(product.id);
      try {
        localStorage.setItem(favoriteStorageKey, JSON.stringify([...favorites]));
      } catch {
        // Keep the in-memory selection if storage fails.
      }
      render(list, preferences);
      const nextButton = [...$('productGrid').querySelectorAll('[data-favorite]')]
        .find(control => control.dataset.favorite === product.id);
      (nextButton || favoriteFilter).focus();
    });
    button.dataset.favorite = product.id;
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', (saved ? 'นำออกจากรายการโปรด ' : 'บันทึกรายการโปรด ') + product.name);
    const actions = card.querySelector('.card-actions');
    if (!actions) continue;
    actions.append(button);
    const compareButton = actions.querySelector('[data-compare]');
    if (compareButton && compared.length >= 4 && !compared.includes(product.id)) {
      compareButton.disabled = true;
      compareButton.textContent = 'เทียบครบ 4 รายการ';
    }
  }
};

function refreshProducts() {
  render(filtered());
}

const brandFilter = document.createElement('select');
brandFilter.className = 'csv-label';
brandFilter.setAttribute('aria-label', 'กรองตามแบรนด์');
brandFilter.addEventListener('change', refreshProducts);
resetFilters.addEventListener('click', () => {
  brandFilter.value = '';
  refreshProducts();
});
productTools.prepend(brandFilter);

const promptExamples = document.createElement('div');
promptExamples.className = 'shopping-toolbar';
promptExamples.setAttribute('aria-label', 'ตัวอย่างคำค้น');
for (const [label, prompt, promptEn] of [
  ['เรียน งบ 20,000', 'หาโน้ตบุ๊กสำหรับเรียนและทำงานเอกสาร งบไม่เกิน 20,000 บาท', 'Laptop for study and office work, budget 20,000 baht'],
  ['เขียนโปรแกรม', 'หาโน้ตบุ๊กเขียนโปรแกรม ไม่เกิน 30,000 บาท พกพาง่าย', 'Laptop for coding under 30,000 baht, portable and light'],
  ['เล่นเกม', 'หาโน้ตบุ๊กเล่นเกม งบ 35,000 บาท', 'Gaming laptop, budget 35,000 baht'],
  ['ตัดต่อวิดีโอ', 'หาโน้ตบุ๊กตัดต่อวิดีโอ ไม่เกิน 45,000 บาท', 'Laptop for video editing under 45,000 baht']
]) {
  promptExamples.append(shoppingButton(label, () => {
    resetFilters.click();
    $('query').value = document.documentElement.lang === 'en' ? promptEn : prompt;
    $('recommendBtn').click();
  }));
}
$('preferenceOutput').before(promptExamples);

const shareStatus = document.createElement('p');
shareStatus.setAttribute('role', 'status');
shareStatus.hidden = true;
comparisonTools.after(shareStatus);

function exportComparison(items) {
  const rows = [
    ['สินค้า', 'แบรนด์', 'ราคา (บาท)', 'AI ประเมินราคา (บาท)', 'ความคุ้มราคา', 'สเปก', 'ValueWise', 'แหล่งข้อมูล'],
    ...items.map(item => [
      item.name, item.brand, item.price, deal(item)?.fair ?? '', deal(item)?.label ?? '', item.spec,
      items.every(product => product.category === items[0].category) ? productScore(item) ?? '' : '',
      item.product_url || 'นำเข้า CSV'
    ])
  ];
  const csv = rows.map(row => row.map(value => {
    const cell = String(value ?? '');
    const safe = /^\s*[=+@-]|^[\t\r\n]/.test(cell) ? "'" + cell : cell;
    return '"' + safe.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], {type: 'text/csv;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'valuewise-comparison.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const renderComparisonTools = renderCompare;
renderCompare = function () {
  renderComparisonTools();
  shareStatus.hidden = true;
  const items = products.filter(product => compared.includes(product.id));
  if (items.length < 2) return;
  comparisonTools.append(shoppingButton('ดาวน์โหลด CSV', () => exportComparison(items)));
  if (!items.every(item => products.some(product => product.id === item.id))) return;

  comparisonTools.append(shoppingButton('แชร์รายการเปรียบเทียบ', async () => {
    const url = new URL(location.href);
    url.searchParams.set('compare', JSON.stringify(items.map(item => item.id)));
    url.hash = 'compare';
    shareStatus.hidden = false;
    if (location.protocol === 'file:') {
      shareStatus.textContent = 'เปิดเว็บผ่าน HTTP หรือ HTTPS เพื่อสร้างลิงก์สำหรับแชร์';
      return;
    }
    try {
      await navigator.clipboard.writeText(url.href);
      shareStatus.textContent = 'คัดลอกลิงก์แล้ว';
    } catch {
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = url.href;
      field.setAttribute('aria-label', 'ลิงก์รายการเปรียบเทียบ');
      shareStatus.replaceChildren(field);
      field.select();
    }
  }));
};

const renderShoppingCards = render;
render = function (list = products, preferences = activePreferences) {
  // Only brands that sell something in the chosen category, so a pick never leads to an empty page.
  const category = $('category').value;
  const brands = [...new Set(products.filter(product => !category || product.category === category)
    .map(product => product.brand))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'en', {sensitivity: 'base'}));
  const selected = brandFilter.value;
  if (brandFilter.options.length !== brands.length + 1 ||
      brands.some((brand, index) => brandFilter.options[index + 1]?.value !== brand)) {
    brandFilter.replaceChildren(new Option('ทุกแบรนด์', ''), ...brands.map(brand => new Option(brand, brand)));
    brandFilter.value = brands.includes(selected) ? selected : '';
  }
  const matching = brandFilter.value ? list.filter(product => product.brand === brandFilter.value) : list;
  renderShoppingCards(matching, preferences);
};

try {
  const shared = JSON.parse(new URLSearchParams(location.search).get('compare') || '[]');
  if (Array.isArray(shared) && shared.length) {
    compared = [...new Set(shared.filter(id => products.some(product => product.id === id)))].slice(0, 4);
  }
} catch {
  // Ignore malformed comparison links.
}
refreshProducts();
