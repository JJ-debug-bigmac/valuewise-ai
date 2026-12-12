"""Clean the Advice notebook list, add CPU/GPU levels, train a fair-price model,
and write: clean CSV, clean Excel, and data.js for the website."""
import json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
import numpy as np, pandas as pd

src, out = sys.argv[1], sys.argv[2]
d = pd.read_excel(src, sheet_name='Notebook_Data')
for col in ['Image_URL', 'Advice_Product_URL']:
    if col not in d: d[col] = ''
d[['Image_URL', 'Advice_Product_URL']] = d[['Image_URL', 'Advice_Product_URL']].fillna('')
# 2 photo links in the team file use another file type on Advice's server (checked 2026-12-12)
for code, ext in {'A0185900': 'jpeg', 'A0187568': 'png'}.items():
    d['Image_URL'] = d.Image_URL.str.replace(f'{code}OK_BIG_1.jpg', f'{code}OK_BIG_1.{ext}', regex=False)

# --- 1. Clean ---------------------------------------------------------------
d = d.drop(columns=['Display_Type', 'Refresh_Rate_Hz', 'Image_URL_Status'], errors='ignore')          # 99-100% empty
d['OLED'] = d.Product_Name.str.contains('OLED', case=False).astype(int)
fix_inch = {'Nitro V15': 15.6, 'Nitro V16': 16.0}
for key, inch in fix_inch.items():
    d.loc[d.Display_Inch.isna() & d.Product_Name.str.contains(key), 'Display_Inch'] = inch
d['Operating_System'] = d.Operating_System.fillna('ไม่ระบุ')
d['Product_Name'] = d.Product_Name.str.replace(r'^Notebook\s+', '', regex=True).str.strip()

def cpu_level(cpu: str) -> int:
    c = cpu.lower()
    if re.search(r'n100|ryzen 3|core 3|i3', c): return 1
    if re.search(r'ultra 9|ryzen ai max|ryzen 9|i9', c): return 5
    if re.search(r'hx$|i7-\d+h|ultra 7 \d+h|ultra x7|core 7 \d+h|ryzen 7 \d+hs', c): return 4
    if re.search(r'ultra 7|core 7|i7|ryzen ai 7|ryzen 7|ultra 5 \d+h$|i5-\d+h$|core 5 \d+h', c): return 3
    return 2   # Core 5 / i5 U / Ultra 5 U,V / Ryzen 5 / Ryzen AI 5 / Snapdragon X
def gpu_level(gpu: str) -> int:
    g = gpu.lower()
    if 'integrated' in g: return 0
    if 'mx' in g: return 1
    if '3050' in g: return 2
    if '4050' in g or '5050' in g: return 3
    if '4060' in g or '5060' in g: return 4
    return 5
d['CPU_Level'] = d.CPU.map(cpu_level)
d['GPU_Level'] = d.GPU.map(gpu_level)

# --- 2. Fair-price model (linear regression on log price) -------------------
def features(df):
    return np.column_stack([np.ones(len(df)), df.CPU_Level, df.GPU_Level,
                            np.log2(df.RAM_GB), np.log2(df.SSD_GB), df.OLED])
names = ['intercept', 'cpu_level', 'gpu_level', 'log2_ram', 'log2_ssd', 'oled']
X, y = features(d), np.log(d.Price_THB.values)
lam = 0.5                                      # small ridge penalty, not on intercept
def fit(X, y):
    P = lam * np.eye(X.shape[1]); P[0, 0] = 0
    return np.linalg.solve(X.T @ X + P, X.T @ y)

# 5-fold cross-validation so the accuracy we report is honest
rng = np.random.default_rng(42); idx = rng.permutation(len(d)); folds = np.array_split(idx, 5)
pred_cv = np.empty(len(d))
for f in folds:
    train = np.setdiff1d(idx, f)
    pred_cv[f] = np.exp(X[f] @ fit(X[train], y[train]))
coef = fit(X, y)
price = d.Price_THB.values
mae = float(np.mean(np.abs(pred_cv - price)))
mape = float(np.mean(np.abs(pred_cv - price) / price) * 100)
r2 = float(1 - np.sum((price - pred_cv) ** 2) / np.sum((price - price.mean()) ** 2))
d['AI_Fair_Price'] = (np.round(np.exp(X @ coef) / 10) * 10).astype(int)
ratio = d.Price_THB / d.AI_Fair_Price
d['Deal_Label'] = np.where(ratio <= 0.90, 'Good deal', np.where(ratio >= 1.10, 'Overpriced', 'Fair price'))
print(dict(zip(names, coef.round(4))), f'CV MAE={mae:.0f}  MAPE={mape:.1f}%  R2={r2:.3f}')
print(d.Deal_Label.value_counts().to_dict())

# --- 3. Outputs ---------------------------------------------------------------
d['product_id'] = 'nb-' + d['No.'].astype(str).str.zfill(3)
csv = pd.DataFrame({
    'product_id': d.product_id, 'product_name': d.Product_Name, 'brand': d.Brand,
    'category': 'โน้ตบุ๊ก', 'price': d.Price_THB, 'original_price': '', 'rating': '', 'review_count': '',
    'description': '', 'specifications': d.Raw_Specification_From_Price_List,
    'image_url': d.Image_URL, 'seller': 'Advice (' + d.Branch + ')', 'product_url': d.Advice_Product_URL.where(d.Advice_Product_URL != '', d.Source_URL),
    'updated_at': pd.to_datetime(d.Price_List_Last_Update).dt.strftime('%Y-%m-%d'),
    'model_code': d.Product_Code_Model, 'cpu': d.CPU, 'cpu_level': d.CPU_Level, 'gpu': d.GPU,
    'gpu_level': d.GPU_Level, 'ram_gb': d.RAM_GB, 'ssd_gb': d.SSD_GB, 'display_inch': d.Display_Inch,
    'oled': d.OLED, 'os': d.Operating_System, 'warranty': d.Warranty,
    'ai_fair_price': d.AI_Fair_Price, 'deal_label': d.Deal_Label})
import os
if os.path.exists(os.path.join(HERE, 'shopee_links.json')):
    links = json.load(open(os.path.join(HERE, 'shopee_links.json')))
    csv['shopee_link'] = csv.product_id.map(links)
    d['Shopee_Affiliate_Link'] = d['No.'].map(lambda n: links.get('nb-%03d' % n, ''))
csv.to_csv(f'{out}/ValueWise_Notebooks_Clean.csv', index=False, encoding='utf-8-sig')

with pd.ExcelWriter(f'{out}/ValueWise_Notebooks_Clean.xlsx') as xw:
    d.drop(columns=['product_id'], errors='ignore').to_excel(xw, 'Notebook_Data', index=False)
    pd.DataFrame({'Item': ['Model', 'Target', 'Features', 'Validation', 'MAE (THB)', 'MAPE (%)', 'R²',
                           'Deal rule', 'Rows'],
                  'Value': ['Ridge linear regression', 'log(Price_THB)', ', '.join(names[1:]),
                            '5-fold cross-validation', round(mae), round(mape, 1), round(r2, 3),
                            'price ≤ 90% of fair price = Good deal; ≥ 110% = Overpriced', len(d)]}
                 ).to_excel(xw, 'AI_Model', index=False)
    pd.DataFrame({'Change': ['Removed Display_Type, Refresh_Rate_Hz (99–100% empty)',
                             'Filled Display_Inch for Acer Nitro V15/V16 from model name',
                             'Filled missing Operating_System with "ไม่ระบุ"',
                             'Removed "Notebook" prefix from Product_Name',
                             'Added OLED flag, CPU_Level (1–5), GPU_Level (0–5)',
                             'Added AI_Fair_Price and Deal_Label from the price model',
                             'Image_URL and Advice_Product_URL taken from the team file (with_Image_URLs); 98/100 photo links tested OK, 2 fixed (A0185900 .jpeg, A0187568 .png)']}
                 ).to_excel(xw, 'Cleaning_Log', index=False)

gallery = json.load(open(os.path.join(HERE, 'gallery_nums.json'))) if __import__('os').path.exists(os.path.join(HERE, 'gallery_nums.json')) else {}
def photos(url):
    m = re.search(r'/(A\d+)/\1OK_BIG_1\.(\w+)$', url or '')
    if not m: return [url] if url else []
    code = m.group(1)
    return [url.replace(f'OK_BIG_1.', f'OK_BIG_{n}.') for n in gallery.get(code, [1])]
items = [{'id': r.product_id, 'name': r.Product_Name, 'brand': r.Brand, 'category': 'โน้ตบุ๊ก',
          'price': int(r.Price_THB), 'cpu': r.CPU, 'cpu_level': int(r.CPU_Level), 'gpu': r.GPU,
          'gpu_level': int(r.GPU_Level), 'ram_gb': int(r.RAM_GB), 'ssd_gb': int(r.SSD_GB),
          'display_inch': None if pd.isna(r.Display_Inch) else float(r.Display_Inch), 'oled': int(r.OLED),
          'os': r.Operating_System, 'warranty': r.Warranty, 'spec': r.Raw_Specification_From_Price_List,
          'model_code': r.Product_Code_Model, 'seller': 'Advice', 'product_url': r.Advice_Product_URL or r.Source_URL,
          'image_url': r.Image_URL, 'images': photos(r.Image_URL),
          'updated_at': pd.Timestamp(r.Price_List_Last_Update).strftime('%Y-%m-%d'),
          'rating': None, 'reviews': None} for r in d.itertuples()]
model = {'coef': dict(zip(names, [round(float(c), 6) for c in coef])), 'mae': round(mae),
         'mape': round(mape, 1), 'r2': round(r2, 3), 'rows': len(d)}
with open(f'{out}/data.js', 'w', encoding='utf-8') as f:
    f.write('// Generated by build_data.py from ValueWise_AI_Advice_Notebook_100.xlsx\n')
    f.write('const priceModel = ' + json.dumps(model, ensure_ascii=False) + ';\n')
    f.write('const notebookData = ' + '[\n' + ',\n'.join(json.dumps(i, ensure_ascii=False) for i in items) + '\n]' + ';\n')
