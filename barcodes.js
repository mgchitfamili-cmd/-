/**
 * =========================================================
 * BARCODE GENERATOR & LABEL PRINT CONTROLLER (barcodes.js)
 * - 100% Offline Pure-JS Standards-Compliant EAN-13 & CODE-128B Engine
 * - Lists every Simple Product & Variant Pack
 * - Auto-generate missing EAN-13 barcodes + Edit + Download PNG
 * - Print Queue with Thermal Sticker (40x30 / 50x30) & A4 Sheet Layouts
 * =========================================================
 */
(function () {
  'use strict';

  /* =======================================================
     PURE-JS BARCODE ENCODER (EAN-13 & CODE-128B)
     ======================================================= */
  const EAN_L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  const EAN_G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
  const EAN_R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
  const EAN_PARITY = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];

  const CODE128_PATTERNS = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131','211412','211214','211232','2331112'
  ];

  function calcEan13CheckDigit(digits12) {
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      const n = Number(digits12[i]) || 0;
      sum += (i % 2 === 0) ? n : n * 3;
    }
    return String((10 - (sum % 10)) % 10);
  }

  function isValidEan13(code) {
    if (!/^\d{13}$/.test(code)) return false;
    return calcEan13CheckDigit(code.slice(0, 12)) === code[12];
  }

  function encodeEan13Bits(code13) {
    const first = Number(code13[0]);
    const parity = EAN_PARITY[first];
    let bits = '101';
    for (let i = 1; i <= 6; i++) {
      const d = Number(code13[i]);
      bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
    }
    bits += '01010';
    for (let i = 7; i <= 12; i++) {
      bits += EAN_R[Number(code13[i])];
    }
    bits += '101';
    return bits;
  }

  function encodeCode128Bits(rawText) {
    const text = String(rawText || '').replace(/[^\x20-\x7e]/g, '');
    if (!text) return '';
    const values = [104]; // Start Code B
    let checksum = 104;
    for (let i = 0; i < text.length; i++) {
      const val = text.charCodeAt(i) - 32;
      values.push(val);
      checksum += val * (i + 1);
    }
    values.push(checksum % 103);
    values.push(106); // Stop

    let bits = '';
    values.forEach(v => {
      const pat = CODE128_PATTERNS[v];
      for (let j = 0; j < pat.length; j++) {
        const isBar = (j % 2 === 0);
        bits += (isBar ? '1' : '0').repeat(Number(pat[j]));
      }
    });
    return bits;
  }

  function encodeBarcodeBits(rawCode) {
    const clean = String(rawCode || '').trim();
    if (!clean) return { format: '', bits: '', text: '' };
    if (isValidEan13(clean)) {
      return { format: 'EAN13', bits: encodeEan13Bits(clean), text: clean };
    }
    return { format: 'CODE128', bits: encodeCode128Bits(clean), text: clean };
  }

  function renderBarcodeSvg(rawCode, height = 46, showText = true) {
    const enc = encodeBarcodeBits(rawCode);
    if (!enc.bits) return '';
    const quiet = 10;
    const totalModules = enc.bits.length + quiet * 2;
    const textArea = showText ? 15 : 0;
    const svgH = height + textArea;

    // Combine consecutive 1s into single <rect> elements for crisp vector output
    const rects = [];
    let i = 0;
    while (i < enc.bits.length) {
      if (enc.bits[i] === '1') {
        const start = i;
        while (i < enc.bits.length && enc.bits[i] === '1') i++;
        rects.push(`<rect x="${start + quiet}" y="0" width="${i - start}" height="${height}" />`);
      } else {
        i++;
      }
    }

    const safeText = escapeHtml(enc.text);
    return `
      <svg class="bc-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${svgH}" preserveAspectRatio="xMidYMid meet">
        <rect x="0" y="0" width="${totalModules}" height="${svgH}" fill="#ffffff" />
        <g fill="#000000">${rects.join('')}</g>
        ${showText ? `<text x="${totalModules / 2}" y="${height + 12}" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#000000">${safeText}</text>` : ''}
      </svg>
    `;
  }

  function generateUniqueEan13(existingSet) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const rand9 = String(Math.floor(100000000 + Math.random() * 900000000));
      const base12 = '883' + rand9;
      const full13 = base12 + calcEan13CheckDigit(base12);
      if (!existingSet.has(full13)) {
        existingSet.add(full13);
        return full13;
      }
    }
    const ts12 = ('883' + Date.now().toString().slice(-9)).slice(0, 12);
    return ts12 + calcEan13CheckDigit(ts12);
  }

  /* =======================================================
     STATE & ELEMENTS
     ======================================================= */
  let products = [];
  let flatItems = []; // { key, productId, variantId, name, label, displayName, category, barcode, price, stock, expiryDate }
  let printQueue = []; // { key, code, name, price, expiryDate, qty }
  let activeTab = 'products';
  let toastTimer = null;

  const els = {
    kpiReady: document.getElementById('kpiBcReady'),
    kpiMissing: document.getElementById('kpiBcMissing'),
    kpiQueue: document.getElementById('kpiBcQueue'),
    btnAutoGenMissing: document.getElementById('btnAutoGenMissing'),

    modeTabs: document.getElementById('bcModeTabs'),
    productsPane: document.getElementById('bcProductsPane'),
    customPane: document.getElementById('bcCustomPane'),

    filterCard: document.getElementById('bcFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleBcFilter'),
    filterSummary: document.getElementById('bcFilterSummary'),
    searchInput: document.getElementById('bcSearchInput'),
    catFilter: document.getElementById('bcCatFilter'),
    statusFilter: document.getElementById('bcStatusFilter'),
    btnAddAllStock: document.getElementById('btnAddAllStockToQueue'),
    tableBody: document.getElementById('bcProductTableBody'),

    customForm: document.getElementById('bcCustomForm'),
    fCustomCode: document.getElementById('fCustomCode'),
    btnGenCustomCode: document.getElementById('btnGenCustomCode'),
    fCustomName: document.getElementById('fCustomName'),
    fCustomPrice: document.getElementById('fCustomPrice'),
    fCustomExpiry: document.getElementById('fCustomExpiry'),
    fCustomQty: document.getElementById('fCustomQty'),
    customPreview: document.getElementById('bcCustomPreview'),
    btnDownloadCustomPng: document.getElementById('btnDownloadCustomPng'),

    queueSubText: document.getElementById('bcQueueSubText'),
    btnClearQueue: document.getElementById('btnClearBcQueue'),
    labelSizeSelect: document.getElementById('bcLabelSizeSelect'),
    chkShowShop: document.getElementById('chkBcShowShop'),
    chkShowName: document.getElementById('chkBcShowName'),
    chkShowPrice: document.getElementById('chkBcShowPrice'),
    chkShowExpiry: document.getElementById('chkBcShowExpiry'),
    queueList: document.getElementById('bcQueueList'),
    stickerPreview: document.getElementById('bcStickerPreview'),
    btnPrintBarcodes: document.getElementById('btnPrintBarcodes'),
    printSheet: document.getElementById('bcPrintSheet'),

    editModal: document.getElementById('bcEditModal'),
    editModalTitle: document.getElementById('bcEditModalTitle'),
    editForm: document.getElementById('bcEditForm'),
    editItemKey: document.getElementById('editBcItemKey'),
    editCodeInput: document.getElementById('editBcCodeInput'),
    btnGenModalCode: document.getElementById('btnGenModalCode'),
    editModalPreview: document.getElementById('bcEditModalPreview'),

    toast: document.getElementById('toast')
  };

  function escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatMMKShort(val) {
    return (Number(val) || 0).toLocaleString('en-US');
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
  }

  function getShopName() {
    if (window.SettingsStore && typeof window.SettingsStore.getSync === 'function') {
      return window.SettingsStore.getSync().shopName || 'စုံစုံမာမီ စားသောက်ကုန်';
    }
    return 'စုံစုံမာမီ စားသောက်ကုန်';
  }

  /* =======================================================
     FLATTEN PRODUCTS + VARIANTS
     ======================================================= */
  function buildFlatItems() {
    const out = [];
    products.forEach(p => {
      if (p.productType === 'variant' && Array.isArray(p.variants) && p.variants.length) {
        p.variants.forEach(v => {
          out.push({
            key: `${p.id}__${v.id}`,
            productId: p.id,
            variantId: v.id,
            name: p.name,
            label: v.label,
            displayName: `${p.name} (${v.label})`,
            category: p.category || 'အထွေထွေ',
            barcode: (v.barcode || '').trim(),
            price: Number(v.sellPrice) || 0,
            stock: Number(v.stock) || 0,
            expiryDate: p.expiryDate || ''
          });
        });
      } else {
        out.push({
          key: p.id,
          productId: p.id,
          variantId: null,
          name: p.name,
          label: '',
          displayName: p.name,
          category: p.category || 'အထွေထွေ',
          barcode: (p.barcode || '').trim(),
          price: Number(p.sellPrice) || 0,
          stock: Number(p.stock) || 0,
          expiryDate: p.expiryDate || ''
        });
      }
    });
    flatItems = out;
  }

  function syncCategoryOptions() {
    const cats = [...new Set(flatItems.map(i => i.category).filter(Boolean))];
    const prev = els.catFilter.value;
    els.catFilter.innerHTML = '<option value="ALL">အမျိုးအစား အားလုံး</option>' +
      cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (cats.includes(prev)) els.catFilter.value = prev;
  }

  function renderKpis() {
    const ready = flatItems.filter(i => Boolean(i.barcode)).length;
    const missing = flatItems.length - ready;
    const totalQueueLabels = printQueue.reduce((sum, q) => sum + (Number(q.qty) || 0), 0);

    els.kpiReady.textContent = String(ready);
    els.kpiMissing.textContent = String(missing);
    els.kpiQueue.textContent = String(totalQueueLabels);
    els.queueSubText.textContent = `${printQueue.length} မျိုး · စုစုပေါင်း ${totalQueueLabels} စောင်`;
  }

  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (els.catFilter.value !== 'ALL') parts.push(els.catFilter.value);
    if (els.statusFilter.value === 'has') parts.push('Barcode ရှိပြီး');
    else if (els.statusFilter.value === 'missing') parts.push('Barcode မရှိသေး');
    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);
    els.filterSummary.textContent = parts.length ? parts.join(' · ') : 'အားလုံး';
  }

  function getFilteredItems() {
    const q = els.searchInput.value.trim().toLowerCase();
    const cat = els.catFilter.value;
    const st = els.statusFilter.value;

    return flatItems.filter(it => {
      if (cat !== 'ALL' && it.category !== cat) return false;
      if (st === 'has' && !it.barcode) return false;
      if (st === 'missing' && it.barcode) return false;
      if (q) {
        const hay = [it.displayName, it.category, it.barcode].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderProductTable() {
    updateFilterSummary();
    renderKpis();

    const filtered = getFilteredItems();
    if (!filtered.length) {
      els.tableBody.innerHTML = '<tr><td colspan="4" class="empty-state">ကုန်ပစ္စည်း မတွေ့ပါ။</td></tr>';
      return;
    }

    const qMap = new Map(printQueue.map(x => [x.key, x.qty]));

    els.tableBody.innerHTML = filtered.map(it => {
      const qQty = qMap.get(it.key) || 0;
      const bcCell = it.barcode
        ? `
          <div class="bc-mini-wrap">
            <div class="bc-mini-svg">${renderBarcodeSvg(it.barcode, 28, false)}</div>
            <div class="bc-code-row">
              <span class="product-sku">${escapeHtml(it.barcode)}</span>
              <button type="button" class="deli-track-btn" data-bc-action="edit" title="Barcode ပြင်ရန်">✎</button>
              <button type="button" class="deli-track-btn" data-bc-action="png" title="PNG သိမ်းရန်">PNG</button>
            </div>
          </div>
        `
        : `
          <div class="bc-missing-row">
            <span class="expiry-tag expired">မရှိသေး</span>
            <button type="button" class="deli-track-btn" data-bc-action="gen">+ ဖန်တီး</button>
            <button type="button" class="deli-track-btn" data-bc-action="edit">ရိုက်ထည့်</button>
          </div>
        `;

      const queueControl = it.barcode
        ? (qQty > 0
          ? `
            <div class="qty-stepper" style="justify-content:flex-end;">
              <button type="button" class="qty-btn" data-bc-action="q-dec">−</button>
              <span class="qty-val-pill">${qQty}</span>
              <button type="button" class="qty-btn" data-bc-action="q-inc">+</button>
            </div>
          `
          : `<button type="button" class="pill-btn pill-btn-xs" data-bc-action="q-add">+ Print ထည့်</button>`)
        : `<span class="product-sku">-</span>`;

      return `
        <tr data-item-key="${escapeHtml(it.key)}">
          <td data-part="title">
            <div class="order-cust-name">${escapeHtml(it.name)}</div>
            <div class="product-name-row mt-4">
              ${it.label ? `<span class="type-badge">${escapeHtml(it.label)}</span>` : ''}
              <span class="cat-badge badge-sm">${escapeHtml(it.category)}</span>
              <span class="product-sku">ကျန် ${it.stock}</span>
            </div>
          </td>
          <td data-part="full">${bcCell}</td>
          <td data-field="ဈေးနှုန်း" class="text-right">
            <div class="price-sell">MMK ${formatMMKShort(it.price)}</div>
            ${it.expiryDate ? `<div class="product-sku">EXP: ${escapeHtml(it.expiryDate)}</div>` : ''}
          </td>
          <td data-field="Print စောင်ရေ" class="text-right">${queueControl}</td>
        </tr>
      `;
    }).join('');
  }

  /* =======================================================
     STICKER RENDERING & PRINT QUEUE
     ======================================================= */
  function renderSingleStickerHtml(item) {
    const showShop = els.chkShowShop.checked;
    const showName = els.chkShowName.checked;
    const showPrice = els.chkShowPrice.checked;
    const showExpiry = els.chkShowExpiry.checked && Boolean(item.expiryDate);
    const shopName = getShopName();

    return `
      <div class="bc-sticker">
        ${showShop ? `<div class="bc-st-shop">${escapeHtml(shopName)}</div>` : ''}
        ${showName && item.name ? `<div class="bc-st-name">${escapeHtml(item.name)}</div>` : ''}
        <div class="bc-st-bars">${renderBarcodeSvg(item.code, 42, true)}</div>
        <div class="bc-st-foot">
          ${showPrice && item.price > 0 ? `<strong class="bc-st-price">MMK ${formatMMKShort(item.price)}</strong>` : '<span></span>'}
          ${showExpiry ? `<span class="bc-st-exp">EXP: ${escapeHtml(item.expiryDate)}</span>` : ''}
        </div>
      </div>
    `;
  }

  function renderQueueAndPreview() {
    renderKpis();

    if (!printQueue.length) {
      els.queueList.innerHTML = '<div class="cart-empty-box">Print ထုတ်မည့် Barcode မရွေးရသေးပါ။ ဘယ်ဘက်က "+ Print ထည့်" ကို နှိပ်ပါ။</div>';
      els.stickerPreview.innerHTML = '<div class="rp-badge">စတစ်ကာ နမူနာ (ပစ္စည်းရွေးလျှင် ဤနေရာတွင် မြင်ရမည်)</div>';
      return;
    }

    els.queueList.innerHTML = printQueue.map(q => `
      <div class="bc-q-row" data-q-key="${escapeHtml(q.key)}">
        <div class="bc-q-info">
          <div class="bc-q-name">${escapeHtml(q.name || q.code)}</div>
          <div class="product-sku">${escapeHtml(q.code)}</div>
        </div>
        <div class="qty-stepper">
          <button type="button" class="qty-btn" data-q-act="dec">−</button>
          <span class="qty-val-pill">${q.qty}</span>
          <button type="button" class="qty-btn" data-q-act="inc">+</button>
          <button type="button" class="cart-item-remove" data-q-act="rm">&times;</button>
        </div>
      </div>
    `).join('');

    const sample = printQueue[0];
    const sizeVal = els.labelSizeSelect.value;
    els.stickerPreview.innerHTML = `
      <div class="rp-badge">စတစ်ကာ နမူနာ (${escapeHtml(sizeVal)})</div>
      <div class="bc-preview-frame size-${escapeHtml(sizeVal)}">
        ${renderSingleStickerHtml(sample)}
      </div>
    `;
  }

  function renderCustomPreview() {
    const code = els.fCustomCode.value.trim();
    if (!code) {
      els.customPreview.innerHTML = '<div class="rp-badge">Barcode နံပါတ် ရိုက်ထည့်ပါ (သို့) ဖန်တီးရန် နှိပ်ပါ</div>';
      return;
    }
    const sample = {
      code,
      name: els.fCustomName.value.trim() || 'ပစ္စည်းအမည်',
      price: Number(els.fCustomPrice.value) || 0,
      expiryDate: els.fCustomExpiry.value || ''
    };
    els.customPreview.innerHTML = `
      <div class="rp-badge">စိတ်ကြိုက် စတစ်ကာ နမူနာ</div>
      <div class="bc-preview-frame size-${escapeHtml(els.labelSizeSelect.value)}">
        ${renderSingleStickerHtml(sample)}
      </div>
    `;
  }

  function downloadBarcodePng(item) {
    const enc = encodeBarcodeBits(item.code);
    if (!enc.bits) {
      showToast('Barcode နံပါတ် မှန်ကန်စွာ ထည့်ပါ');
      return;
    }
    const showShop = els.chkShowShop.checked;
    const showName = els.chkShowName.checked && Boolean(item.name);
    const showPrice = els.chkShowPrice.checked && Number(item.price) > 0;
    const showExpiry = els.chkShowExpiry.checked && Boolean(item.expiryDate);

    const W = 440;
    let H = 160;
    if (showShop) H += 28;
    if (showName) H += 30;
    if (showPrice || showExpiry) H += 32;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#000000';
    ctx.textAlign = 'center';

    let y = 24;
    if (showShop) {
      ctx.font = '700 18px "Noto Sans Myanmar", sans-serif';
      ctx.fillText(getShopName(), W / 2, y);
      y += 26;
    }
    if (showName) {
      ctx.font = '600 19px "Noto Sans Myanmar", sans-serif';
      ctx.fillText(item.name, W / 2, y);
      y += 18;
    }

    const quiet = 10;
    const totalMods = enc.bits.length + quiet * 2;
    const barAreaW = W - 40;
    const modW = barAreaW / totalMods;
    const barH = 92;
    const startX = 20;

    for (let i = 0; i < enc.bits.length; i++) {
      if (enc.bits[i] === '1') {
        ctx.fillRect(startX + (i + quiet) * modW, y, Math.ceil(modW), barH);
      }
    }
    y += barH + 22;
    ctx.font = '700 20px monospace';
    ctx.fillText(enc.text, W / 2, y);

    if (showPrice || showExpiry) {
      y += 28;
      ctx.font = '700 18px "Noto Sans Myanmar", sans-serif';
      const footTxt = [
        showPrice ? `MMK ${formatMMKShort(item.price)}` : '',
        showExpiry ? `EXP: ${item.expiryDate}` : ''
      ].filter(Boolean).join('   ');
      ctx.fillText(footTxt, W / 2, y);
    }

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `barcode_${enc.text}.png`;
    a.click();
    showToast(`PNG (${enc.text}) သိမ်းဆည်းပြီးပါပြီ`);
  }

  /* =======================================================
     PRODUCT BARCODE SAVE HELPERS
     ======================================================= */
  async function saveBarcodeToItem(itemKey, nextCode) {
    const it = flatItems.find(x => x.key === itemKey);
    if (!it) return false;

    const all = await ProductStore.getAll();
    const prod = all.find(p => p.id === it.productId);
    const target = prod?.productType === 'variant'
      ? prod.variants.find(v => v.id === it.variantId)
      : (!it.variantId && prod);
    if (!target || target.barcode !== it.barcode) {
      showToast('ကုန်ပစ္စည်း ပြောင်းထားပါသည်။ စာမျက်နှာကို ပြန်ဖွင့်ပါ။');
      return false;
    }
    const match = ProductStore.findByBarcodeOrSku(all, nextCode);
    if (match && (match.variant || match.product) !== target) {
      showToast('ဤ Barcode ကို အခြားပစ္စည်းတွင် သုံးထားပါသည်');
      return false;
    }
    if (!/^[ -~]+$/.test(nextCode)) {
      showToast('Barcode အတွက် အင်္ဂလိပ်အက္ခရာ၊ ဂဏန်းနှင့် သင်္ကေတများသာ သုံးပါ');
      return false;
    }
    target.barcode = nextCode;

    products = await ProductStore.saveAll(all, { silent: true });
    buildFlatItems();

    // Update queue entry if present
    const qRow = printQueue.find(q => q.key === itemKey);
    if (qRow) qRow.code = nextCode;

    if (window.ActivityStore) {
      ActivityStore.log({
        module: 'barcode',
        action: 'update',
        unusual: false,
        refId: nextCode,
        title: `Barcode သတ်မှတ်သည် — ${it.displayName}`,
        detail: `Barcode: ${nextCode}`
      });
    }
    return true;
  }

  async function autoGenerateAllMissing() {
    const missingItems = flatItems.filter(i => !i.barcode);
    if (!missingItems.length) {
      showToast('ကုန်ပစ္စည်းအားလုံး Barcode ရှိပြီးသား ဖြစ်ပါသည်');
      return;
    }
    if (!confirm(`Barcode မရှိသေးသော ပစ္စည်း/အထုပ်ခွဲ ${missingItems.length} ခုအတွက် EAN-13 Barcode အလိုအလျောက် ဖန်တီးမလား?`)) return;

    const all = await ProductStore.getAll();
    const used = ProductStore.collectAllBarcodes(all);
    let created = 0;

    all.forEach(p => {
      if (p.productType === 'variant' && Array.isArray(p.variants)) {
        p.variants.forEach(v => {
          if (!v.barcode) {
            v.barcode = generateUniqueEan13(used);
            created++;
          }
        });
      } else {
        if (!p.barcode) {
          p.barcode = generateUniqueEan13(used);
          created++;
        }
      }
    });

    products = await ProductStore.saveAll(all, { silent: true });
    buildFlatItems();
    renderProductTable();

    if (window.ActivityStore && created > 0) {
      ActivityStore.log({
        module: 'barcode',
        action: 'create',
        unusual: false,
        title: `Barcode ${created} ခု အလိုအလျောက် ဖန်တီးခဲ့သည်`,
        detail: 'EAN-13 Auto Generate'
      });
    }
    showToast(`Barcode ${created} ခု ဖန်တီးသိမ်းဆည်းပြီးပါပြီ`);
  }

  function addItemToQueue(item, qtyDelta = 1) {
    if (!item || !item.barcode) return;
    const existing = printQueue.find(q => q.key === item.key);
    if (existing) {
      existing.qty = Math.max(0, existing.qty + qtyDelta);
      if (existing.qty <= 0) {
        printQueue = printQueue.filter(q => q.key !== item.key);
      }
    } else if (qtyDelta > 0) {
      printQueue.push({
        key: item.key,
        code: item.barcode,
        name: item.displayName,
        price: item.price,
        expiryDate: item.expiryDate,
        qty: qtyDelta
      });
    }
    renderProductTable();
    renderQueueAndPreview();
  }

  function printLabelQueue() {
    if (!printQueue.length) {
      showToast('Print ထုတ်ရန် Barcode အရင်ရွေးပါ');
      return;
    }

    const sizeVal = els.labelSizeSelect.value;
    const stickersHtml = [];
    let totalCount = 0;
    printQueue.forEach(q => {
      const n = Math.max(1, Number(q.qty) || 1);
      totalCount += n;
      for (let i = 0; i < n; i++) {
        stickersHtml.push(renderSingleStickerHtml(q));
      }
    });

    els.printSheet.className = `bc-print-sheet sheet-${sizeVal}`;
    els.printSheet.innerHTML = stickersHtml.join('');

    if (window.ActivityStore) {
      ActivityStore.log({
        module: 'barcode',
        action: 'print',
        unusual: false,
        title: `Barcode Sticker ${totalCount} စောင် Print ထုတ်ခဲ့သည်`,
        detail: `${printQueue.length} မျိုး · ${sizeVal}`
      });
    }

    window.print();
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.btnAutoGenMissing.addEventListener('click', PosStore.action(autoGenerateAllMissing, showToast));

    els.modeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.dash-ch-tab');
      if (!btn) return;
      activeTab = btn.dataset.bcTab;
      els.modeTabs.querySelectorAll('.dash-ch-tab').forEach(b => b.classList.toggle('active', b === btn));
      els.productsPane.classList.toggle('hidden', activeTab !== 'products');
      els.customPane.classList.toggle('hidden', activeTab !== 'custom');
      if (activeTab === 'custom') renderCustomPreview();
    });

    els.btnToggleFilter?.addEventListener('click', () => {
      const open = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(open));
    });

    els.searchInput.addEventListener('input', renderProductTable);
    els.catFilter.addEventListener('change', renderProductTable);
    els.statusFilter.addEventListener('change', renderProductTable);

    els.btnAddAllStock.addEventListener('click', () => {
      const filtered = getFilteredItems().filter(i => i.barcode && i.stock > 0);
      if (!filtered.length) {
        showToast('Barcode နှင့် လက်ကျန်ရှိသော ပစ္စည်း မတွေ့ပါ');
        return;
      }
      filtered.forEach(it => {
        const existing = printQueue.find(q => q.key === it.key);
        const targetQty = Math.min(100, Math.max(1, Math.round(it.stock)));
        if (existing) existing.qty = targetQty;
        else {
          printQueue.push({
            key: it.key,
            code: it.barcode,
            name: it.displayName,
            price: it.price,
            expiryDate: it.expiryDate,
            qty: targetQty
          });
        }
      });
      renderProductTable();
      renderQueueAndPreview();
      showToast(`${filtered.length} မျိုးကို လက်ကျန်အတိုင်း Print စာရင်းထည့်ပြီးပါပြီ`);
    });

    // Product Table Actions
    els.tableBody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-bc-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-item-key]');
      if (!tr) return;
      const key = tr.dataset.itemKey;
      const it = flatItems.find(x => x.key === key);
      if (!it) return;

      const act = btn.dataset.bcAction;
      if (act === 'gen') {
        const used = ProductStore.collectAllBarcodes(products);
        const code = generateUniqueEan13(used);
        if (!await PosStore.action(saveBarcodeToItem, showToast)(key, code)) return;
        renderProductTable();
        renderQueueAndPreview();
        showToast(`Barcode ${code} ဖန်တီးပြီးပါပြီ`);
      } else if (act === 'edit') {
        els.editModalTitle.textContent = `Barcode — ${it.displayName}`;
        els.editItemKey.value = it.key;
        els.editCodeInput.value = it.barcode || '';
        els.editModalPreview.innerHTML = it.barcode
          ? renderBarcodeSvg(it.barcode, 44, true)
          : '<div class="rp-badge">Barcode နံပါတ် ထည့်ပါ</div>';
        els.editModal.classList.add('open');
        setTimeout(() => els.editCodeInput.focus(), 60);
      } else if (act === 'png') {
        downloadBarcodePng({ code: it.barcode, name: it.displayName, price: it.price, expiryDate: it.expiryDate });
      } else if (act === 'q-add' || act === 'q-inc') {
        addItemToQueue(it, 1);
      } else if (act === 'q-dec') {
        addItemToQueue(it, -1);
      }
    });

    // Edit Modal
    els.editCodeInput.addEventListener('input', () => {
      const val = els.editCodeInput.value.trim();
      els.editModalPreview.innerHTML = val
        ? renderBarcodeSvg(val, 44, true)
        : '<div class="rp-badge">Barcode နံပါတ် ထည့်ပါ</div>';
    });

    els.btnGenModalCode.addEventListener('click', () => {
      const used = ProductStore.collectAllBarcodes(products);
      const code = generateUniqueEan13(used);
      els.editCodeInput.value = code;
      els.editModalPreview.innerHTML = renderBarcodeSvg(code, 44, true);
    });

    els.editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = els.editItemKey.value;
      const code = els.editCodeInput.value.trim();
      if (!code) return;
      if (!await PosStore.action(saveBarcodeToItem, showToast)(key, code)) return;
      els.editModal.classList.remove('open');
      renderProductTable();
      renderQueueAndPreview();
      showToast('Barcode သိမ်းဆည်းပြီးပါပြီ');
    });

    // Custom Barcode Form
    els.btnGenCustomCode.addEventListener('click', () => {
      const used = ProductStore.collectAllBarcodes(products);
      els.fCustomCode.value = generateUniqueEan13(used);
      renderCustomPreview();
    });

    [els.fCustomCode, els.fCustomName, els.fCustomPrice, els.fCustomExpiry].forEach(inp => {
      inp.addEventListener('input', renderCustomPreview);
    });

    els.btnDownloadCustomPng.addEventListener('click', () => {
      const code = els.fCustomCode.value.trim();
      if (!code) {
        showToast('Barcode နံပါတ် အရင်ထည့်ပါ');
        els.fCustomCode.focus();
        return;
      }
      downloadBarcodePng({
        code,
        name: els.fCustomName.value.trim(),
        price: Number(els.fCustomPrice.value) || 0,
        expiryDate: els.fCustomExpiry.value || ''
      });
    });

    els.customForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = els.fCustomCode.value.trim();
      if (!code) return;
      const qty = Math.max(1, Math.min(200, Math.round(Number(els.fCustomQty.value) || 1)));
      const customKey = 'custom__' + code;
      const existing = printQueue.find(q => q.key === customKey);
      if (existing) {
        existing.qty += qty;
        existing.name = els.fCustomName.value.trim() || existing.name;
        existing.price = Number(els.fCustomPrice.value) || existing.price;
        existing.expiryDate = els.fCustomExpiry.value || existing.expiryDate;
      } else {
        printQueue.push({
          key: customKey,
          code,
          name: els.fCustomName.value.trim(),
          price: Number(els.fCustomPrice.value) || 0,
          expiryDate: els.fCustomExpiry.value || '',
          qty
        });
      }
      renderQueueAndPreview();
      showToast(`"${code}" (${qty} စောင်) Print စာရင်းထဲ ထည့်ပြီးပါပြီ`);
    });

    // Queue Controls
    els.queueList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-q-act]');
      if (!btn) return;
      const row = btn.closest('.bc-q-row');
      if (!row) return;
      const key = row.dataset.qKey;
      const q = printQueue.find(x => x.key === key);
      if (!q) return;

      const act = btn.dataset.qAct;
      if (act === 'inc') q.qty += 1;
      else if (act === 'dec') {
        q.qty -= 1;
        if (q.qty <= 0) printQueue = printQueue.filter(x => x.key !== key);
      } else if (act === 'rm') {
        printQueue = printQueue.filter(x => x.key !== key);
      }
      renderProductTable();
      renderQueueAndPreview();
    });

    els.btnClearQueue.addEventListener('click', () => {
      if (!printQueue.length) return;
      printQueue = [];
      renderProductTable();
      renderQueueAndPreview();
      showToast('Print စာရင်း ရှင်းလင်းပြီးပါပြီ');
    });

    [els.labelSizeSelect, els.chkShowShop, els.chkShowName, els.chkShowPrice, els.chkShowExpiry].forEach(el => {
      el.addEventListener('change', () => {
        renderQueueAndPreview();
        if (activeTab === 'custom') renderCustomPreview();
      });
    });

    els.btnPrintBarcodes.addEventListener('click', printLabelQueue);

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    els.editModal.addEventListener('click', (e) => {
      if (e.target === els.editModal) els.editModal.classList.remove('open');
    });
  }

  async function init() {
    bindEvents();
    products = await ProductStore.getAll();
    buildFlatItems();
    syncCategoryOptions();
    renderProductTable();
    renderQueueAndPreview();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
