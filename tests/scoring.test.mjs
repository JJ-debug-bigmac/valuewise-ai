import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const app = read('app.js');
const panel = {classList: {add() {}, remove() {}, toggle() {}}, innerHTML: '', textContent: ''};
const context = vm.createContext({document: {addEventListener() {}, getElementById: () => panel}});
vm.runInContext(read('data.js'), context);
vm.runInContext(read('shopee-mall-data.js'), context);
vm.runInContext(read('shopee-links.js'), context);
vm.runInContext(app.slice(0, app.indexOf('// ---- UI wiring')), context);
const run = expression => vm.runInContext(expression, context);
run("var advice = products.filter(p => p.id.startsWith('nb-'))");

assert.equal(run('advice.length'), 100);
assert.equal(run('products.length'), 648);
assert(run('advice.every(p => score(p) >= 0 && score(p) <= 100)'));
assert(run('advice.every(p => deal(p) && deal(p).fair > 0)'));
// Budget, needs and brand are understood from Thai text
assert.equal(run('parseQuery("หาโน้ตบุ๊กไม่เกิน 25,000 บาท สำหรับเขียนโปรแกรม").max_budget'), 25000);
assert.equal(run('parseQuery("งบ 2.5 หมื่น").max_budget'), 25000);
assert.equal(run('parseQuery("budget 30k RAM 16GB").max_budget'), 30000);
assert.deepEqual([...run('parseQuery("เล่นเกม พกพาง่าย").needs')], ['gaming', 'portable']);
assert.equal(run('parseQuery("อยากได้ Lenovo").brand'), 'Lenovo');
// A gaming laptop beats an office laptop for a gaming request
assert(run(`(() => { const prefs = parseQuery("เล่นเกม");
  const gamer = products.find(p => p.gpu_level >= 3), office = products.find(p => p.gpu_level === 0 && p.ram_gb === 8);
  return score(gamer, prefs) > score(office, prefs); })()`));
// Going over budget lowers the score
assert(run('score(products[0], {max_budget: 10000}) < score(products[0], {max_budget: 30000})'));
// Levels match the Python cleaning step
assert(run('advice.every(p => cpuLevel(p.cpu) === p.cpu_level && gpuLevel(p.gpu) === p.gpu_level)'));
assert.equal(run('parseCsv(\'id,name\\n1,"Mouse, wireless"\')[1][1]'), 'Mouse, wireless');
assert.throws(() => run('parseCsv(\'id,name\\n1,"unfinished\')'));
assert.equal(run('escapeHtml("<tag>")'), '&lt;tag&gt;');
assert.doesNotMatch(run('productPhoto({name:"X", brand:"ASUS"})'), /<img/);
run('compared = ["nb-001", "nb-002"]; renderCompare()');
assert.match(panel.innerHTML, /AI ประเมินราคา/);
assert.match(panel.innerHTML, /Best Choice/);
assert(run('advice.every(p => /^https:\\/\\/s\\.shopee\\.co\\.th\\//.test(p.shopee_url))'));
assert.match(run('shopeeButton(products[0])'), /rel="sponsored/);
assert(run('advice.every(p => /^https:\\/\\/img\\.advice\\.co\\.th\\//.test(p.image_url))'));
assert.match(run('productPhoto(products[0])'), /<img src="https:\/\/img\.advice/);
assert.equal(run('advice.reduce((a, p) => a + photoList(p).length, 0)'), 710);
assert.match(run('productPhoto(products[0])'), /data-gal-step/);
assert.match(run('top5Table(products.slice(0, 5), {})'), /class="best"/);
assert.match(run('buyButtons(products[0])'), /ดูที่ Advice/);
assert.match(run('adviceButton(products[0])'), /productdetail\/A0185300/);
console.log('All ValueWise checks passed');

// Shopee Mall products: every category, plain Shopee links (not labelled as affiliate), no score without specs
assert.equal(run('categoryList().length'), 17);
assert.equal(run('categoryList()[0]'), 'โน้ตบุ๊ก');
assert(run("products.filter(p => p.id.startsWith('sp-')).every(p => /^https:\\/\\/shopee\\.co\\.th\\/product\\/\\d+\\/\\d+$/.test(p.shopee_url) && p.price > 0)"));
assert.doesNotMatch(run("shopeeButton(products.find(p => p.id.startsWith('sp-')))"), /sponsored|ลิงก์พันธมิตร/);
assert.equal(run("productScore(products.find(p => p.category === 'เมาส์'))"), null);
assert.equal(run('new Set(products.map(p => p.id)).size'), 648);
// The request picks the right product type
assert.equal(run('parseQuery("หาจอเล่นเกม 27 นิ้ว ไม่เกิน 6000").category'), 'จอมอนิเตอร์');
assert.equal(run('parseQuery("การ์ดจอ RTX 5060").category'), 'การ์ดจอ');
assert.equal(run('parseQuery("โน้ตบุ๊กการ์ดจอแยก เล่นเกม").category'), 'โน้ตบุ๊ก');
assert.equal(run('parseQuery("เล่นเกม การ์ดจอแยก").category'), 'โน้ตบุ๊ก');
assert.equal(run('parseQuery("เมาส์ไร้สาย งบ 500").category'), 'เมาส์');
assert.equal(run('parseQuery("หาโน้ตบุ๊กไม่เกิน 25,000 บาท").category'), 'โน้ตบุ๊ก');
console.log('Shopee Mall checks passed');
// Monitors are scored from refresh rate and resolution in their names
assert(run("products.filter(p => p.category === 'จอมอนิเตอร์').filter(p => monitorSpec(p)).length >= 60"));
assert(run(`(() => { const prefs = parseQuery("หาจอเล่นเกม ไม่เกิน 5000 บาท");
  const fast = products.find(p => monitorSpec(p)?.hz >= 240 && p.price <= 5000), slow = products.find(p => monitorSpec(p)?.hz === 100 && p.price <= 5000);
  return score(fast, prefs) > score(slow, prefs); })()`));
console.log('Monitor checks passed');
assert.equal(run('parseQuery("เมาส์ไร้สาย งบ 500").wireless'), true);
// Every product has a photo
assert(run("products.every(p => photoList(p).length > 0)"));
console.log('Photo checks passed');
