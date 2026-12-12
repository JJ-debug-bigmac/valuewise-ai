// Thai / English switch. The site is written in Thai; in English mode every Thai text on the page
// (including text the app adds later) is swapped for English, and switching back restores the Thai.

// Patterns with numbers or names first, so word order reads naturally in English.
const I18N_PATTERNS = [
  [/ดูเพิ่มอีก (\d+) รายการ \(แสดงแล้ว (\d+) จาก (\d+)\)/g, 'Show $1 more ($2 of $3 shown)'],
  [/รีเฟรชเรต (\d+)Hz ภาพลื่น เหมาะเล่นเกม/g, '$1Hz refresh rate, smooth for gaming'],
  [/รีเฟรชเรต (\d+)Hz ไม่ค่อยเหมาะเล่นเกม/g, '$1Hz refresh rate, not ideal for gaming'],
  [/ความละเอียด (\w+) ภาพคมชัด/g, '$1 resolution, sharp picture'],
  [/ถูกกว่าที่ AI ประเมิน (\d+)%/g, '$1% below the AI estimate'],
  [/แพงกว่าที่ AI ประเมิน (\d+)%/g, '$1% above the AI estimate'],
  [/ใกล้เคียงราคาที่ AI ประเมิน \(±(\d+)%\)/g, 'close to the AI estimate (±$1%)'],
  [/ถูกกว่าที่ควร (\d+)%/g, '$1% under fair price'],
  [/แพงกว่าที่ควร (\d+)%/g, '$1% over fair price'],
  [/CPU แรงระดับ (\d)\/5/g, 'Strong CPU (level $1/5)'],
  [/RAM (\d+)GB ทำหลายงานพร้อมกันได้/g, 'RAM $1GB for multitasking'],
  [/RAM (\d+)GB อาจไม่พอสำหรับงานหนัก/g, 'RAM $1GB may be low for heavy work'],
  [/มีการ์ดจอแยก (.+)/g, 'Dedicated graphics: $1'],
  [/SSD (\d+)GB พื้นที่น้อย/g, 'SSD $1GB, limited storage'],
  [/จอ ([\d.]+) นิ้ว พกพาง่าย/g, '$1" screen, easy to carry'],
  [/จอ ([\d.]+) นิ้ว ค่อนข้างใหญ่/g, '$1" screen, quite large'],
  [/ประกัน (\d) ปี/g, '$1-year warranty'],
  [/^(\d) ปี$/g, '$1 years'],
  [/(\d+(?:\.\d+)?) นิ้ว/g, '$1"'],
  [/ระดับ (\d)\/5/g, 'level $1/5'],
  [/(\d+)\/(\d+) · คลิกดูรูปใหญ่/g, '$1/$2 · Click to enlarge'],
  [/รูปที่ (\d+)/g, 'photo $1'],
  [/รูป (\d+) \/ (\d+)/g, 'Photo $1 / $2'],
  [/งบ: ไม่เกิน (฿[\d,]+)/g, 'Budget: up to $1'],
  [/แบรนด์: /g, 'Brand: '],
  [/Top (\d) ที่ AI แนะนำสำหรับคุณ/g, 'Top $1 AI picks for you'],
  [/เทียบ Top (\d) แบบละเอียด/g, 'Top $1 in detail'],
  [/ตารางเทียบ Top (\d)/g, 'Top $1 comparison table'],
  [/อันดับ 1 · Best Choice/g, '#1 · Best Choice'],
  [/^อันดับ (\d)$/g, '#$1'],
  [/เทียบอันดับ 1: /g, 'vs #1: '],
  [/ถูกกว่า (฿[\d,]+)/g, '$1 cheaper'],
  [/แพงกว่า (฿[\d,]+)/g, '$1 more'],
  [/คะแนนน้อยกว่า (\d+)/g, '$1 points lower'],
  [/ดูทั้งหมด (\d+) รุ่นที่ตรงเงื่อนไข/g, 'See all $1 matching models'],
  [/เลือกแล้ว (\d)\/4/g, 'Selected $1/4'],
  [/เลือกอีก (\d) รุ่น/g, 'Pick $1 more'],
  [/นำ (.+) ออกจากการเปรียบเทียบ/g, 'Remove $1 from comparison'],
  [/นำ (.+) ออก$/g, 'Remove $1'],
  [/ดูรายละเอียด (.+)/g, 'View details: $1'],
  [/พบ (\d+) รายการ/g, '$1 results'],
  [/รายการโปรด \((\d+)\)/g, 'Favorites ($1)'],
  [/ฝึกจาก (\d+) รุ่น/g, 'trained on $1 laptops'],
  [/(\d+) ครั้ง/g, '$1 times'],
  [/(\d+) รุ่น 6 แบรนด์/g, '$1 models, 6 brands'],
  [/ข้อมูลจริง (\d+) รุ่น/g, 'Real data: $1 models'],
  [/^(\d+) รุ่น(คะแนนสูงสุด|คุ้มราคาที่สุด|สเปกแรงที่สุด|ราคาถูกที่สุด)$/g, (m, n, k) => ({
    'คะแนนสูงสุด': `Top ${n} by score`, 'คุ้มราคาที่สุด': `${n} best value`, 'สเปกแรงที่สุด': `${n} most powerful`, 'ราคาถูกที่สุด': `${n} cheapest`
  })[k]],
  [/(\d+) รุ่น/g, '$1 models'],
  [/เพิ่ม (.+) แล้ว$/g, 'Added $1'],
  [/(.+) อยู่ในตารางแล้ว$/g, '$1 is already in the table'],
  [/(\S+) · รุ่น (\S+)/g, '$1 · Model $2'],
  [/^เทียบ(?!สินค้า|เร็ว|ครบ)(.+)$/g, 'Comparing: $1']
];

// Whole phrases (longest are applied first).
const I18N_PHRASES = {
  // header, hero, search
  'AI แนะนำ': 'AI Picks', 'สินค้า': 'Products', 'แดชบอร์ด': 'Dashboard', 'เปรียบเทียบ': 'Compare', 'เปลี่ยนธีม': 'Change theme',
  'ซื้อให้คุ้ม': 'Buy smart,', 'ด้วยข้อมูลที่': 'with data you can', 'เข้าใจได้': 'understand',
  'บอกความต้องการของคุณ แล้วให้ ValueWise AI ช่วยจัดลำดับสินค้าอย่างโปร่งใส ทั้งสเปก ราคาที่ AI ประเมิน และงบของคุณ': 'Tell us what you need and ValueWise AI ranks laptops openly by specs, AI-estimated fair price and your budget.',
  'โน้ตบุ๊กจริงที่ AI ประเมินราคาให้แล้ว': 'real laptops priced by AI',
  'ประสิทธิภาพ · ความคุ้มราคา · งบ': 'Performance · Value · Budget',
  'คุณกำลังมองหาอะไร?': 'What are you looking for?',
  'เช่น หาโน้ตบุ๊กไม่เกิน 25,000 บาท สำหรับเขียนโปรแกรมและเรียนมหาวิทยาลัย พกพาง่าย': 'e.g. a laptop under 25,000 baht for coding and university, easy to carry',
  'วิเคราะห์ความต้องการ': 'Find my laptop', 'ตัวอย่างคำค้น': 'Example searches',
  'เรียน งบ 20,000': 'Study, ฿20,000', 'เขียนโปรแกรม': 'Coding', 'ตัดต่อวิดีโอ': 'Video editing', 'เล่นเกม': 'Gaming',
  // intro + steps
  'ตัดสินใจจากสิ่งที่สำคัญ': 'Decide on what matters,', 'ไม่ใช่แค่ราคาที่ถูกที่สุด': 'not just the lowest price',
  'ValueWise AI ช่วยแปลงภาษาที่คุณใช้ในชีวิตประจำวันให้เป็นเกณฑ์เปรียบเทียบที่ชัดเจน แล้วอธิบายว่าทำไมสินค้าหนึ่งจึงเหมาะกับคุณมากกว่าอีกชิ้น คะแนนเป็นการประมาณจากข้อมูลที่มี เพื่อช่วยให้คุณตัดสินใจได้เร็วขึ้นและตรวจสอบเหตุผลได้เอง': 'ValueWise AI turns everyday words into clear comparison criteria and explains why one product suits you better than another. Scores are estimates from the available data, to help you decide faster and check the reasons yourself.',
  'จากคำถามสู่คำตอบใน 3 ขั้น': 'From question to answer in 3 steps',
  'เล่าความต้องการ': 'Describe your needs', 'พิมพ์งบประมาณ งานที่ต้องใช้ และสิ่งที่ให้ความสำคัญด้วยภาษาปกติ': 'Type your budget, what you will use it for and what matters to you, in plain words.',
  'ดูคะแนนที่อธิบายได้': 'See explainable scores', 'AI ประเมินราคาที่ควรเป็น แล้วให้คะแนนจากการใช้งาน ความคุ้ม และงบ พร้อมเหตุผล': 'AI estimates a fair price, then scores each laptop on fit, value and budget, with reasons.',
  'เทียบก่อนตัดสินใจ': 'Compare before you buy', 'เลือกสินค้า 2–4 รายการเพื่อเห็นจุดต่าง ข้อดี ข้อจำกัด และการใช้งานที่เหมาะ': 'Pick 2–4 products to see the differences, pros, limits and best uses.',
  // products + filters
  'เลือกโน้ตบุ๊กที่เหมาะกับคุณ': 'Find the right laptop', 'ค้นหารุ่น แบรนด์ CPU หรือการ์ดจอ': 'Search model, brand, CPU or graphics',
  'อุปกรณ์ทั้งหมด': 'All devices', 'ราคาต่ำสุด': 'Lowest price', 'ราคาสูงสุด': 'Highest price',
  'ทุกระดับราคา': 'All price levels', 'เฉพาะรุ่นคุ้มราคา': 'Good deals only', 'ไม่รวมรุ่นแพงเกิน': 'Hide overpriced',
  'เรียงตาม': 'Sort by', 'คุ้มราคาที่สุด (AI)': 'Best value (AI)', 'สเปกแรงที่สุด': 'Most powerful',
  'นำเข้า CSV': 'Import CSV', 'ไม่พบสินค้าที่ตรงกับเงื่อนไข': 'No products match these filters',
  'ทุกแบรนด์': 'All brands', 'กรองตามแบรนด์': 'Filter by brand', 'ล้างตัวกรอง': 'Clear filters', 'รายการโปรด': 'Favorites',
  'ดูรายละเอียด ›': 'View details ›', 'รายละเอียดสินค้า': 'Product details',
  // deals, describe, scoring
  'คุ้มราคา': 'Good deal', 'ราคาเหมาะสม': 'Fair price', 'แพงกว่าที่ควร': 'Overpriced',
  'AI ประเมินราคาที่ควรเป็น': 'AI fair price',
  'เล่นเกมและตัดต่อได้': 'Gaming and video editing', 'เขียนโปรแกรมและทำงานหลายโปรแกรมได้สบาย': 'Coding and heavy multitasking',
  'เรียน ทำงาน และเขียนโปรแกรมเบื้องต้น': 'Study, work and basic coding', 'งานเรียนและงานเอกสาร': 'Study and office work',
  'พกพาง่าย': 'Easy to carry', 'จอ OLED สีสวย': 'Vivid OLED screen',
  'เรียน/งานเอกสาร': 'Study/office', 'เขียนโปรแกรม/Data': 'Coding/Data', 'ตัดต่อ/กราฟิก': 'Video/graphics',
  'ตรงกับการใช้งาน': 'Fits your use', 'ประสิทธิภาพ': 'Performance', 'ความคุ้มราคา (AI)': 'Value (AI)', 'อยู่ในงบ': 'Within budget',
  'คะแนนลูกค้า': 'Customer rating', 'ความน่าเชื่อถือรีวิว': 'Review confidence',
  'ไม่มีการ์ดจอแยก ไม่เหมาะกับเกมหรือตัดต่อหนัก': 'No dedicated graphics, not for heavy gaming or editing',
  'SSD 1TB เก็บไฟล์ได้เยอะ': 'SSD 1TB, lots of storage', 'ไม่มี Windows ต้องลงระบบเอง': 'No Windows, install an OS yourself',
  'การ์ดจอออนบอร์ด': 'Integrated graphics', 'คะแนน ValueWise': 'ValueWise score', 'ข้อมูลยังไม่พอให้คะแนน': 'Not enough data to score',
  // detail window, gallery, buttons
  'คลิกเพื่อดูรูปใหญ่': 'Click to enlarge', 'รูปก่อนหน้า': 'Previous photo', 'รูปถัดไป': 'Next photo', 'ปิด': 'Close',
  'ดูใน Shopee': 'View on Shopee', 'ลิงก์พันธมิตร': 'Affiliate link', 'ดูที่ Advice': 'View at Advice',
  'นำออกจากการเทียบ': 'Remove from compare', 'เทียบครบ 4 รุ่นแล้ว': '4 already selected', 'เทียบครบ 4 รายการ': '4 already selected',
  'เพิ่มเพื่อเทียบ': 'Add to compare', 'อยู่ในตารางเทียบแล้ว': 'In compare list', 'เทียบสินค้า': 'Compare',
  'บันทึกแล้ว': 'Saved', 'บันทึก': 'Save', 'สเปกเต็มและแหล่งข้อมูล': 'Full specs and source', 'ทำไมได้คะแนนนี้': 'Why this score',
  'อัปเดตราคา': 'Price updated', 'ไม่ระบุ': 'Not specified', 'การ์ดจอ': 'Graphics', 'ประกัน': 'Warranty', 'ระบบ': 'OS', 'สเปก': 'Specs', 'จอ': 'Screen',
  'โน้ตบุ๊ก': 'Laptop', 'มินิพีซี': 'Mini PC', 'แท็บเล็ต': 'Tablet', 'จอมอนิเตอร์': 'Monitor', 'ซีพียู': 'CPU',
  'แรม': 'RAM', 'เมนบอร์ด': 'Mainboard', 'พาวเวอร์ซัพพลาย': 'Power supply',
  'เคสคอมพิวเตอร์': 'PC case', 'คีย์บอร์ด': 'Keyboard', 'เมาส์': 'Mouse', 'ชุดคีย์บอร์ดและเมาส์': 'Keyboard & mouse set',
  'หูฟัง': 'Headset', 'ไมโครโฟน': 'Microphone', 'อุปกรณ์เสริม': 'Accessory',
  'เลือกอุปกรณ์คอมพิวเตอร์ที่เหมาะกับคุณ': 'Find the right computer gear', 'ราคาเฉลี่ยโน้ตบุ๊ก': 'Average laptop price',
  'ราคาเฉลี่ยโน้ตบุ๊กตามแบรนด์': 'Average laptop price by brand', 'ร้านค้า': 'Shop', ' จาก ': ' from ',
  'ข้อมูลจริง 648 รายการ · Advice และ Shopee Mall': 'Real data: 648 products · Advice and Shopee Mall', 'ประเภท:': 'Type:', 'ไร้สาย': 'Wireless', 'สเปกจอ': 'Screen specs', 'ราคาประหยัด': 'Low price', 'จอ OLED สีสวย คอนทราสต์สูง': 'OLED screen, rich colour and contrast',
  'สินค้าจาก Shopee Mall:': 'Shopee Mall products:',
  'อุปกรณ์คอมพิวเตอร์อีก 548 รายการ 17 หมวด (โน้ตบุ๊ก จอ ซีพียู การ์ดจอ แรม SSD เมนบอร์ด คีย์บอร์ด เมาส์ หูฟัง ฯลฯ) จาก 5 ร้าน Shopee Mall: JIB, Advice, BaNANA, HP Gaming Store และ bmax เลือกรุ่นขายดีของแต่ละหมวด พร้อมรูปสินค้าจากหน้าร้าน Shopee ราคาวันที่ 12 ธ.ค. 2569 สินค้ากลุ่มนี้ยังไม่มีสเปกแยกช่อง จึงยังไม่ได้คะแนน ValueWise และ AI ประเมินราคา': '548 more computer products in 17 categories (laptops, monitors, CPUs, graphics cards, RAM, SSDs, mainboards, keyboards, mice, headsets and more) from 5 Shopee Mall shops: JIB, Advice, BaNANA, HP Gaming Store and bmax. Best sellers of each category, with product photos from the Shopee listings, prices from 12 Dec 2026. These products have no separate spec fields yet, so they get no ValueWise score or AI price estimate.', 'รุ่น': 'models', 'ไม่มีรูปสินค้า': 'No photo', 'ข้อมูลจริง · Advice': 'Real data · Advice', 'นำเข้า CSV ': 'Imported CSV',
  // recommendations, pyramid, feedback
  'AI เข้าใจว่าคุณต้องการ': 'AI understood that you want', 'งบ: ไม่ระบุ': 'Budget: any', 'การใช้งาน: ทั่วไป': 'Use: general',
  'ตรงกับคุณ': 'Match', 'ราคาเท่ากัน': 'same price', 'คะแนนเท่ากัน': 'same score',
  'ไม่พบรุ่นที่ตรงเงื่อนไข ลองเพิ่มงบหรือเอาชื่อแบรนด์ออก': 'No matching models. Try a higher budget or remove the brand.',
  'คำแนะนำนี้ช่วยคุณได้ไหม?': 'Was this helpful?', 'มีประโยชน์ / ไม่มีประโยชน์': 'Helpful / Not helpful', 'มีประโยชน์': 'Helpful', 'ไม่มีประโยชน์': 'Not helpful',
  'ขอบคุณ ระบบบันทึกความเห็นของคุณแล้ว': 'Thank you, your feedback was saved', 'ขอบคุณ! เราจะใช้ความเห็นนี้ปรับปรุงคำแนะนำ': 'Thank you! We will use this to improve our picks',
  'ดีที่สุดในแถว': 'Best in row', 'คะแนนตรงกับคุณ': 'Match score', 'ราคาที่ AI ประเมิน': 'AI fair price', 'ความคุ้มราคา': 'Value', 'อันดับ': 'Rank',
  // compare table + bar
  'AI ประเมินราคา': 'AI fair price', 'รายการ': 'Item', 'ราคา': 'Price', 'เหมาะกับ': 'Good for', 'ซื้อ': 'Buy', 'นำออก': 'Remove', 'ไม่มีลิงก์': 'No link',
  'ข้อมูลไม่พอ': 'Not enough data', 'ไม่มีข้อมูล': 'No data', 'Best Choice': 'Best Choice',
  'เลือกอีก 1 รายการเพื่อเริ่มเปรียบเทียบ': 'Pick 1 more product to start comparing',
  'เลือกสินค้าอย่างน้อย 2 รายการเพื่อดูสเปกและราคาเคียงกัน': 'Pick at least 2 products to see specs and prices side by side',
  'เลือกสินค้า': 'Choose products', 'ตารางเปรียบเทียบสินค้า': 'Product comparison table',
  'คุณเลือกสินค้าคนละประเภท จึงแสดงราคาและสเปกให้ดูเคียงกัน เลือกรุ่นในหมวดเดียวกันเพื่อเทียบคะแนน ValueWise': 'These products are different types, so only price and specs are shown. Pick the same type to compare ValueWise scores.',
  'ว่าง': 'Empty', 'ล้าง': 'Clear', 'ไปหน้าเปรียบเทียบ': 'Go to compare', 'รายการที่เลือกเปรียบเทียบ': 'Products selected for comparison',
  // dashboard + data
  'ภาพรวมข้อมูลสินค้า': 'Product data overview', 'สินค้าในระบบ': 'Products', 'ราคาเฉลี่ย': 'Average price',
  'รุ่นที่ AI บอกว่าคุ้มราคา': 'Good deals found by AI', 'ความแม่นยำ AI ประเมินราคา': 'AI price accuracy',
  'ราคาเฉลี่ยตามแบรนด์': 'Average price by brand', 'Top 5 คะแนน ValueWise': 'Top 5 ValueWise scores', 'AI ตรวจความคุ้มราคา': 'AI value check',
  'Feedback จากผู้ใช้': 'User feedback', 'โมเดล:': 'Model:', 'ทดสอบ': 'tested with', 'คลาดเคลื่อนเฉลี่ย': 'average error',
  'ผู้ใช้บอกว่าคำแนะนำมีประโยชน์': 'of users found the picks helpful', 'ครั้งที่ใช้ AI แนะนำ': 'AI searches', 'การใช้งานที่ค้นหาบ่อย': 'Most searched uses',
  'ยังไม่มีข้อมูล ลองใช้ AI แนะนำด้านบน': 'No data yet. Try the AI search above.',
  'โปร่งใสตั้งแต่ข้อมูลต้นทาง': 'Transparent from the source data', 'ข้อมูลโน้ตบุ๊ก': 'Laptop data:',
  'จากใบราคาสาธารณะของ Advice (สาขาศรีราชา, อัปเดต 22 ก.ค. 2569) พร้อมรูปสินค้าจาก Advice ทำความสะอาดแล้ว: ตัดคอลัมน์ที่ว่างเกือบทั้งหมด เติมขนาดจอที่หาย และเพิ่มระดับ CPU (1–5) และการ์ดจอ (0–5) ราคาอาจเปลี่ยนแล้ว โปรดตรวจสอบที่ร้านก่อนซื้อ': 'from Advice\'s public price list (Sriracha branch, updated 22 Jul 2026) with product photos from Advice. Cleaned: removed almost-empty columns, filled missing screen sizes, and added CPU (1–5) and graphics (0–5) levels. Prices may have changed, so please check with the store before buying.',
  'AI ประเมินราคา:': 'AI fair price:',
  'Ridge Regression ทำนายราคาที่ควรเป็นจาก CPU, การ์ดจอ, RAM, SSD และจอ OLED ถ้าราคาจริงต่ำกว่าที่ประเมิน 10% ขึ้นไป = คุ้มราคา, สูงกว่า 10% ขึ้นไป = แพงกว่าที่ควร': 'Ridge Regression predicts a fair price from CPU, graphics, RAM, SSD and OLED screen. 10% or more below it = good deal; 10% or more above = overpriced.',
  'นำเข้า CSV เพิ่มได้ (คอลัมน์สเปกไม่บังคับ แต่ถ้ามีจะได้คะแนนแบบโน้ตบุ๊ก):': 'You can import more products by CSV (spec columns are optional, but give laptop-style scores):',
  'ระบบช่วยตัดสินใจจากข้อมูล': 'data-driven buying assistant',
  'คะแนนเป็นการประมาณจากข้อมูลที่มี ไม่ใช่การรับประกันคุณภาพ · ปุ่ม “ดูใน Shopee” เป็นลิงก์พันธมิตร ทีมอาจได้รับค่าคอมมิชชันเมื่อคุณซื้อ โดยไม่มีผลต่อราคาหรือคะแนน': 'Scores are estimates from the available data, not a quality guarantee · “View on Shopee” is an affiliate link: our team may earn a commission when you buy, with no effect on price or scores.',
  // compare page
  'เปรียบเทียบโน้ตบุ๊ก': 'Compare laptops', 'เลือกได้สูงสุด 4 รุ่น ·': 'Up to 4 models ·', 'เลือกได้สูงสุด 4 รุ่น': 'You can pick up to 4 models',
  'เพิ่มรุ่นที่ต้องการเทียบ': 'Add a model to compare',
  'พิมพ์ชื่อรุ่น แบรนด์ หรือ CPU เช่น Victus, Lenovo, RTX 4050': 'Type a model, brand or CPU, e.g. Victus, Lenovo, RTX 4050',
  'ครบ 4 รุ่นแล้ว นำออกก่อนเพื่อเพิ่มรุ่นอื่น': '4 models picked. Remove one to add another.',
  'เพิ่ม': 'Add', 'เทียบเร็ว:': 'Quick compare:', 'ล้างทั้งหมด': 'Clear all', 'ดาวน์โหลด CSV': 'Download CSV',
  'เลือกเพิ่มจากหน้าสินค้า': 'Pick more from products', 'ยังไม่ได้เลือกสินค้า': 'No products selected yet',
  'สรุปผลการเปรียบเทียบ': 'Comparison summary', 'ดีที่สุดโดยรวม': 'Best overall', 'คุ้มราคาที่สุด': 'Best value', 'ราคาถูกที่สุด': 'Cheapest',
  'ไม่พบรุ่นนี้ ลองพิมพ์ชื่อสั้นลง เช่น ชื่อแบรนด์หรือรุ่น': 'Model not found. Try a shorter name, like a brand or model.',
  'ดาวน์โหลด': 'Download', 'แชร์รายการเปรียบเทียบ': 'Share comparison', 'คัดลอกลิงก์แล้ว': 'Link copied',
  'ล้างรายการเปรียบเทียบ': 'Clear comparison', 'จัดการรายการเปรียบเทียบ': 'Manage comparison',
  'เปิดเว็บผ่าน HTTP หรือ HTTPS เพื่อสร้างลิงก์สำหรับแชร์': 'Open the site over HTTP or HTTPS to create a share link',
  'ลิงก์รายการเปรียบเทียบ': 'Comparison link'
};

const I18N_LIST = Object.entries(I18N_PHRASES).sort((a, b) => b[0].length - a[0].length);
const HAS_THAI = /[฀-๿]/;
const i18nText = new Map();          // text node -> {orig, trans}
const i18nAttrs = new Map();         // element -> {attr: {orig, trans}}
const I18N_ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
let siteLang = 'th';
try { siteLang = localStorage.getItem('valuewise:lang') === 'en' ? 'en' : 'th'; } catch { /* default Thai */ }

function toEnglish(text) {
  const lead = text.match(/^\s*/)[0], tail = text.match(/\s*$/)[0];
  let t = text.trim();
  if (I18N_PHRASES[t]) return lead + I18N_PHRASES[t] + tail;
  for (const [rx, to] of I18N_PATTERNS) t = t.replace(rx, to);
  for (const [th, en] of I18N_LIST) if (t.includes(th)) t = t.split(th).join(en);
  return lead + t + tail;
}
function skip(el, forAttr = false) {
  return !el || el.closest?.(forAttr ? 'script,style,[data-no-i18n]' : 'script,style,textarea,[data-no-i18n]');
}
function translateTree(root) {
  if (siteLang !== 'en' || !root) return;
  if (root.nodeType === Node.TEXT_NODE) { translateTextNode(root); return; }
  if (root.nodeType !== Node.ELEMENT_NODE || skip(root)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) translateTextNode(n);
  [root, ...root.querySelectorAll('[placeholder],[aria-label],[title],[alt]')].forEach(translateAttrs);
}
function translateTextNode(n) {
  if (!HAS_THAI.test(n.data) || skip(n.parentElement)) return;
  const prev = i18nText.get(n);
  if (prev && prev.trans === n.data) return;      // already done (text that keeps some Thai, e.g. a name)
  const trans = toEnglish(n.data);
  if (trans === n.data) return;
  i18nText.set(n, {orig: n.data, trans});
  n.data = trans;
}
function translateAttrs(el) {
  if (!el.getAttribute || skip(el, true)) return;
  for (const a of I18N_ATTRS) {
    const v = el.getAttribute(a);
    if (!v || !HAS_THAI.test(v)) continue;
    const rec = i18nAttrs.get(el) || {};
    if (rec[a] && rec[a].trans === v) continue;
    const trans = toEnglish(v);
    if (trans === v) continue;
    rec[a] = {orig: v, trans};
    i18nAttrs.set(el, rec);
    el.setAttribute(a, trans);
  }
}
function restoreThai() {
  i18nText.forEach((r, n) => { if (n.isConnected && n.data === r.trans) n.data = r.orig; });
  i18nAttrs.forEach((rec, el) => Object.entries(rec).forEach(([a, r]) => { if (el.getAttribute(a) === r.trans) el.setAttribute(a, r.orig); }));
  i18nText.clear();
  i18nAttrs.clear();
}
function setLang(lang) {
  siteLang = lang;
  try { localStorage.setItem('valuewise:lang', lang); } catch { /* keep for this visit */ }
  document.documentElement.lang = lang;
  if (lang === 'en') translateTree(document.body); else restoreThai();
  document.title = lang === 'en'
    ? (document.body.dataset.page === 'compare' ? 'Compare laptops — ValueWise AI' : 'ValueWise AI — Smart laptop comparison')
    : document.body.dataset.titleTh;
  document.querySelectorAll('.lang-switch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}
// Translate anything the app adds or changes while English is on.
new MutationObserver(list => {
  if (siteLang !== 'en') return;
  for (const m of list) {
    if (m.type === 'characterData') translateTextNode(m.target);
    else if (m.type === 'attributes') translateAttrs(m.target);
    else m.addedNodes.forEach(translateTree);
  }
}).observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS});

// The TH / EN buttons sit next to the theme button on both pages.
(function addSwitch() {
  document.body.dataset.titleTh = document.title;
  const box = document.createElement('div');
  box.className = 'lang-switch';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Language / ภาษา');
  box.dataset.noI18n = '';
  box.innerHTML = '<button type="button" data-lang="th" lang="th">ไทย</button><button type="button" data-lang="en" lang="en">EN</button>';
  box.addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b && b.dataset.lang !== siteLang) setLang(b.dataset.lang); });
  const theme = document.getElementById('themeBtn');
  const actions = document.createElement('div');
  actions.className = 'top-actions';
  if (theme) { theme.before(actions); actions.append(box, theme); } else { document.querySelector('.topbar')?.append(actions); actions.append(box); }
  setLang(siteLang);
})();
