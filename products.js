/**
 * =========================================================
 * PRODUCTS PAGE CONTROLLER (products.js)
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 8;
  let products = [];
  let currentPage = 1;
  let pendingImageBase64 = '';
  let toastTimer = null;

  // DOM Cache
  const els = {
    tableBody: document.getElementById('productTableBody'),
    searchInput: document.getElementById('searchInput'),
    categoryFilter: document.getElementById('categoryFilter'),
    typeFilter: document.getElementById('typeFilter'),
    sortSelect: document.getElementById('sortSelect'),
    totalCountText: document.getElementById('totalCountText'),
    pageInfoText: document.getElementById('pageInfoText'),
    btnPrevPage: document.getElementById('btnPrevPage'),
    btnNextPage: document.getElementById('btnNextPage'),
    btnAddProduct: document.getElementById('btnAddProduct'),
    btnImportExcel: document.getElementById('btnImportExcel'),
    importFileInput: document.getElementById('importFileInput'),
    btnExportCsv: document.getElementById('btnExportCsv'),

    productModal: document.getElementById('productModal'),
    detailModal: document.getElementById('detailModal'),
    detailModalBody: document.getElementById('detailModalBody'),
    modalTitle: document.getElementById('modalTitle'),
    productForm: document.getElementById('productForm'),

    prodId: document.getElementById('prodId'),
    prodSaleType: document.getElementById('prodSaleType'),
    saleTypeGroup: document.getElementById('saleTypeGroup'),
    prodName: document.getElementById('prodName'),
    prodBarcode: document.getElementById('prodBarcode'),
    btnGenerateBarcode: document.getElementById('btnGenerateBarcode'),
    prodSku: document.getElementById('prodSku'),
    prodCategory: document.getElementById('prodCategory'),
    categorySuggestions: document.getElementById('categorySuggestions'),
    prodExpiry: document.getElementById('prodExpiry'),
    expiryDisplayText: document.getElementById('expiryDisplayText'),
    btnClearExpiry: document.getElementById('btnClearExpiry'),
    prodStock: document.getElementById('prodStock'),
    prodLowStock: document.getElementById('prodLowStock'),
    prodBuyPrice: document.getElementById('prodBuyPrice'),
    prodSellPrice: document.getElementById('prodSellPrice'),
    prodWholesalePrice: document.getElementById('prodWholesalePrice'),
    prodImageFile: document.getElementById('prodImageFile'),
    imagePreview: document.getElementById('imagePreview'),
    btnClearImage: document.getElementById('btnClearImage'),

    lblStock: document.getElementById('lblStock'),
    lblLowStock: document.getElementById('lblLowStock'),
    weightStockHint: document.getElementById('weightStockHint'),
    priceSectionTitle: document.getElementById('priceSectionTitle'),
    lblBuyPrice: document.getElementById('lblBuyPrice'),
    lblSellPrice: document.getElementById('lblSellPrice'),
    lblWholesalePrice: document.getElementById('lblWholesalePrice'),
    lblTierTitle: document.getElementById('lblTierTitle'),
    tierList: document.getElementById('tierList'),
    btnAddTier: document.getElementById('btnAddTier'),
    toast: document.getElementById('toast')
  };

  /* =======================================================
     FORMATTERS & HELPERS
     ======================================================= */
  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatShortMMK(val) {
    return (Number(val) || 0).toLocaleString('en-US');
  }

  function formatStock(qty, saleType) {
    const num = Number(qty) || 0;
    if (saleType !== 'weight') return `${num} ခု`;
    if (num >= 100) {
      const viss = Math.floor(num / 100);
      const rem = Number((num % 100).toFixed(2));
      return rem > 0 ? `${viss} ပိဿာ ${rem} သား` : `${viss} ပိဿာ`;
    }
    return `${num} သား`;
  }

  function formatTierMin(minQty, saleType) {
    if (saleType !== 'weight') return `${minQty} ခုအထက်`;
    if (minQty >= 100 && minQty % 100 === 0) return `${minQty / 100} ပိဿာအထက်`;
    return `${minQty} သားအထက်`;
  }

  function escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2400);
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
  }

  function getExpiryInfo(isoDate) {
    if (!isoDate) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(isoDate + 'T00:00:00');
    if (isNaN(exp.getTime())) return null;
    const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { cls: 'expired', label: `သက်တမ်းကုန် (${formatDisplayDate(isoDate)})` };
    if (diffDays <= 30) return { cls: 'soon', label: `EXP: ${formatDisplayDate(isoDate)}` };
    return { cls: '', label: `EXP: ${formatDisplayDate(isoDate)}` };
  }

  function getStockStatus(stock, lowStockAt = 2) {
    const qty = Number(stock) || 0;
    const limit = Number(lowStockAt) || 0;
    if (qty <= 0) return { cls: 'status-out', text: 'ကုန်သွားပြီ' };
    if (limit > 0 && qty <= limit) return { cls: 'status-low', text: 'နည်းနေ' };
    return { cls: 'status-ok', text: 'လက်ကျန်ရှိ' };
  }

  function generateEAN13() {
    const existing = new Set(products.map(p => p.barcode).filter(Boolean));
    for (let attempt = 0; attempt < 20; attempt++) {
      let base = '883';
      for (let i = 0; i < 9; i++) base += Math.floor(Math.random() * 10);
      let sum = 0;
      for (let i = 0; i < 12; i++) sum += Number(base[i]) * (i % 2 === 0 ? 1 : 3);
      const checkDigit = (10 - (sum % 10)) % 10;
      const code = base + checkDigit;
      if (!existing.has(code)) return code;
    }
    return '883' + String(Date.now()).slice(-10);
  }

  /* =======================================================
     SALE TYPE & TIER PRICING FORM UI
     ======================================================= */
  function setSaleTypeUI(saleType) {
    const isWeight = saleType === 'weight';
    els.prodSaleType.value = isWeight ? 'weight' : 'unit';

    els.saleTypeGroup.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.saleType === els.prodSaleType.value);
    });

    els.lblStock.textContent = isWeight ? 'လက်ကျန် (ကျပ်သား) *' : 'လက်ကျန် (ခု) *';
    els.lblLowStock.textContent = isWeight ? 'နည်းနေသတိပေး (≤ သား)' : 'နည်းနေသတိပေး (≤ ခု)';
    els.weightStockHint.classList.toggle('hidden', !isWeight);

    els.priceSectionTitle.textContent = isWeight
      ? 'ဈေးနှုန်းသတ်မှတ်ချက် (၁၀ ကျပ်သားနှုန်း)'
      : 'ဈေးနှုန်းသတ်မှတ်ချက် (၁ ခုနှုန်း)';
    els.lblBuyPrice.textContent = isWeight ? 'ဝယ်ဈေး (၁၀ သား / MMK)' : 'ဝယ်ဈေး (MMK)';
    els.lblSellPrice.textContent = isWeight ? 'ပုံမှန်ရောင်းဈေး (၁၀ သား / MMK) *' : 'ပုံမှန်ရောင်းဈေး (MMK) *';
    els.lblWholesalePrice.textContent = isWeight
      ? 'ဖောက်သည်ဈေး (၁၀ သား / MMK - ရွေးချယ်ရန်)'
      : 'ဖောက်သည်ဈေး (MMK - ရွေးချယ်ရန်)';
    els.lblTierTitle.textContent = isWeight
      ? 'အလေးချိန်အလိုက် ဈေးအဆင့် (ဥပမာ 50 သား, 100 သား)'
      : 'အရေအတွက်အလိုက် ဈေးအဆင့် (ရွေးချယ်ရန်)';

    // Update placeholders of existing tier inputs
    els.tierList.querySelectorAll('.tier-row').forEach(row => {
      const minInput = row.querySelector('.tier-min');
      const priceInput = row.querySelector('.tier-price');
      if (minInput) minInput.placeholder = isWeight ? 'အနည်းဆုံး (သား)' : 'အနည်းဆုံး (ခု)';
      if (priceInput) priceInput.placeholder = isWeight ? '၁၀ သားနှုန်း (MMK)' : '၁ ခုနှုန်း (MMK)';
    });
  }

  function renderTierRows(tiers = []) {
    els.tierList.innerHTML = '';
    if (!tiers.length) {
      els.tierList.innerHTML = '<div class="tier-empty">ဈေးအဆင့် မထည့်ရသေးပါ (လိုအပ်မှ + အဆင့်ထည့် နှိပ်ပါ)</div>';
      return;
    }
    tiers.forEach(t => appendTierRow(t.minQty, t.price));
  }

  function appendTierRow(minQty = '', price = '') {
    const emptyEl = els.tierList.querySelector('.tier-empty');
    if (emptyEl) emptyEl.remove();

    const isWeight = els.prodSaleType.value === 'weight';
    const row = document.createElement('div');
    row.className = 'tier-row';
    row.innerHTML = `
      <input type="number" class="tier-input tier-min" min="1" step="any"
        placeholder="${isWeight ? 'အနည်းဆုံး (သား)' : 'အနည်းဆုံး (ခု)'}"
        value="${minQty !== '' ? escapeHtml(minQty) : ''}" />
      <input type="number" class="tier-input tier-price" min="0" step="any"
        placeholder="${isWeight ? '၁၀ သားနှုန်း (MMK)' : '၁ ခုနှုန်း (MMK)'}"
        value="${price !== '' ? escapeHtml(price) : ''}" />
      <button type="button" class="tier-remove-btn" title="ဖယ်ရှားရန်">&times;</button>
    `;
    els.tierList.appendChild(row);
  }

  function collectTiersFromForm() {
    const rows = els.tierList.querySelectorAll('.tier-row');
    const result = [];
    rows.forEach(row => {
      const minQty = Number(row.querySelector('.tier-min')?.value) || 0;
      const price = Number(row.querySelector('.tier-price')?.value) || 0;
      if (minQty > 0 && price > 0) {
        result.push({ minQty, price });
      }
    });
    return result.sort((a, b) => a.minQty - b.minQty);
  }

  function updateExpiryDisplay() {
    const val = els.prodExpiry.value;
    if (val) {
      els.expiryDisplayText.textContent = formatDisplayDate(val);
      els.expiryDisplayText.classList.add('has-value');
      els.btnClearExpiry.classList.add('visible');
    } else {
      els.expiryDisplayText.textContent = 'သက်တမ်းကုန်ရက် မရှိ';
      els.expiryDisplayText.classList.remove('has-value');
      els.btnClearExpiry.classList.remove('visible');
    }
  }

  /* =======================================================
     FILTERING & TABLE RENDERING
     ======================================================= */
  function updateCategoryOptions() {
    const currentVal = els.categoryFilter.value;
    const categories = [...new Set(products.map(p => (p.category || '').trim()).filter(Boolean))];
    els.categoryFilter.innerHTML = '<option value="ALL">အားလုံး</option>' +
      categories.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (categories.includes(currentVal)) {
      els.categoryFilter.value = currentVal;
    }

    els.categorySuggestions.innerHTML = categories
      .map(c => `<option value="${escapeHtml(c)}"></option>`)
      .join('');
  }

  function getFilteredProducts() {
    const q = els.searchInput.value.trim().toLowerCase();
    const cat = els.categoryFilter.value;
    const type = els.typeFilter.value;
    const sort = els.sortSelect.value;

    const list = products.filter(p => {
      const matchCat = cat === 'ALL' || p.category === cat;
      const matchType = type === 'ALL' || p.saleType === type;
      const matchQ = !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchCat && matchType && matchQ;
    });

    list.sort((a, b) => {
      switch (sort) {
        case 'oldest': return (a.createdAt || 0) - (b.createdAt || 0);
        case 'name_asc': return (a.name || '').localeCompare(b.name || '');
        case 'price_asc': return (Number(a.sellPrice) || 0) - (Number(b.sellPrice) || 0);
        case 'price_desc': return (Number(b.sellPrice) || 0) - (Number(a.sellPrice) || 0);
        case 'stock_asc': return (Number(a.stock) || 0) - (Number(b.stock) || 0);
        case 'expiry_asc':
          return (a.expiryDate || '9999-12-31').localeCompare(b.expiryDate || '9999-12-31');
        case 'newest':
        default:
          return (b.createdAt || 0) - (a.createdAt || 0);
      }
    });

    return list;
  }

  function renderTable() {
    const filtered = getFilteredProducts();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.totalCountText.textContent = `${total} ကုန်ပစ္စည်း`;
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (pageItems.length === 0) {
      els.tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">ကုန်ပစ္စည်း မတွေ့ပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(item => {
      const isWeight = item.saleType === 'weight';
      const status = getStockStatus(item.stock, item.lowStockAt);
      const initial = (item.name || '?').trim().charAt(0).toUpperCase();
      const thumbHtml = item.image
        ? `<img src="${item.image}" alt="${escapeHtml(item.name)}" />`
        : `<span>${escapeHtml(initial)}</span>`;

      const codeDisplay = [item.barcode, item.sku].filter(Boolean).join(' • ');
      const expInfo = getExpiryInfo(item.expiryDate);
      const expHtml = expInfo
        ? `<span class="expiry-tag ${expInfo.cls}">${escapeHtml(expInfo.label)}</span>`
        : '';

      const rateSuffix = isWeight ? ' <span class="price-unit-label">/ ၁၀ သား</span>' : '';
      const subPriceParts = [];
      if (item.wholesalePrice > 0) subPriceParts.push(`ဖောက်သည်: ${formatShortMMK(item.wholesalePrice)}`);
      if (item.tiers && item.tiers.length > 0) subPriceParts.push(`အဆင့် ${item.tiers.length} ခု`);
      const subPriceHtml = subPriceParts.length
        ? `<div class="price-sub-info">${escapeHtml(subPriceParts.join(' • '))}</div>`
        : '';

      return `
        <tr data-id="${escapeHtml(item.id)}">
          <td>
            <div class="product-cell">
              <div class="product-thumb">${thumbHtml}</div>
              <div>
                <div class="product-name-row">
                  <span class="product-name">${escapeHtml(item.name)}</span>
                  ${isWeight ? '<span class="type-badge">အလေးချိန်</span>' : ''}
                </div>
                <div class="product-meta">
                  ${codeDisplay ? `<span class="product-sku">${escapeHtml(codeDisplay)}</span>` : ''}
                  ${expHtml}
                </div>
              </div>
            </div>
          </td>
          <td>
            <span class="cat-badge">${escapeHtml(item.category || '-')}</span>
          </td>
          <td class="text-right">
            <div class="stock-wrap">
              <span class="stock-num">${escapeHtml(formatStock(item.stock, item.saleType))}</span>
              <span class="status-pill ${status.cls}">
                <span class="dot"></span>
                <span>${status.text}</span>
              </span>
            </div>
          </td>
          <td class="text-right price-buy">${formatMMK(item.buyPrice)}${rateSuffix}</td>
          <td class="text-right">
            <div class="price-sell">${formatMMK(item.sellPrice)}${rateSuffix}</div>
            ${subPriceHtml}
          </td>
          <td class="text-right">
            <div class="action-group">
              <button class="icon-btn" type="button" title="ကြည့်ရန်" data-action="view">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
              <button class="icon-btn" type="button" title="ပြင်ရန်" data-action="edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>
              <button class="icon-btn" type="button" title="ပွားရန်" data-action="duplicate">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
              </button>
              <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-action="delete">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6"></path>
                  <path d="M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  /* =======================================================
     MODAL & CRUD ACTIONS
     ======================================================= */
  function openModal(id) {
    document.getElementById(id).classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove('open');
  }

  function openAddModal() {
    els.modalTitle.textContent = 'ကုန်ပစ္စည်းအသစ်ထည့်ရန်';
    els.productForm.reset();
    els.prodId.value = '';
    els.prodLowStock.value = 2;
    els.prodBarcode.value = '';
    els.prodExpiry.value = '';
    updateExpiryDisplay();
    setSaleTypeUI('unit');
    renderTierRows([]);
    pendingImageBase64 = '';
    els.imagePreview.innerHTML = 'ပုံမရှိ';
    openModal('productModal');
  }

  function viewProduct(id) {
    const item = products.find(p => p.id === id);
    if (!item) return;

    const isWeight = item.saleType === 'weight';
    const unitLabel = isWeight ? ' (၁၀ သားနှုန်း)' : ' (၁ ခုနှုန်း)';
    const status = getStockStatus(item.stock, item.lowStockAt);
    const profit = (Number(item.sellPrice) || 0) - (Number(item.buyPrice) || 0);
    const thumb = item.image
      ? `<img src="${item.image}" alt="" />`
      : `<span>${escapeHtml((item.name || '?').charAt(0).toUpperCase())}</span>`;
    const expiryText = item.expiryDate ? formatDisplayDate(item.expiryDate) : 'သက်တမ်းကုန်ရက် မရှိ';

    const tiersHtml = item.tiers && item.tiers.length
      ? `<div class="detail-tier-list">${item.tiers
          .map(t => `<div>${escapeHtml(formatTierMin(t.minQty, item.saleType))} → ${formatMMK(t.price)}</div>`)
          .join('')}</div>`
      : 'မရှိပါ';

    els.detailModalBody.innerHTML = `
      <div class="detail-header">
        <div class="product-thumb product-thumb-lg">${thumb}</div>
        <div>
          <div class="detail-name">${escapeHtml(item.name)}</div>
          <div class="detail-sub">${escapeHtml(item.barcode || item.sku || 'ဘားကုဒ်မရှိပါ')}</div>
        </div>
      </div>
      <div class="detail-list">
        <div class="detail-item"><span>ရောင်းချမှုပုံစံ</span><span>${isWeight ? 'အလေးချိန် (၁၀ သားနှုန်း)' : 'အရေအတွက် (Unit)'}</span></div>
        <div class="detail-item"><span>ဘားကုဒ်</span><span>${escapeHtml(item.barcode || '-')}</span></div>
        <div class="detail-item"><span>SKU</span><span>${escapeHtml(item.sku || '-')}</span></div>
        <div class="detail-item"><span>အမျိုးအစား</span><span>${escapeHtml(item.category || '-')}</span></div>
        <div class="detail-item"><span>သက်တမ်းကုန်ရက်</span><span>${escapeHtml(expiryText)}</span></div>
        <div class="detail-item"><span>လက်ကျန်</span><span>${escapeHtml(formatStock(item.stock, item.saleType))} (${status.text})</span></div>
        <div class="detail-item"><span>ဝယ်ဈေး${unitLabel}</span><span>${formatMMK(item.buyPrice)}</span></div>
        <div class="detail-item"><span>ပုံမှန်ရောင်းဈေး${unitLabel}</span><span>${formatMMK(item.sellPrice)}</span></div>
        <div class="detail-item"><span>ဖောက်သည်ဈေး${unitLabel}</span><span>${item.wholesalePrice > 0 ? formatMMK(item.wholesalePrice) : 'မသတ်မှတ်ပါ'}</span></div>
        <div class="detail-item"><span>ဈေးအဆင့်များ</span><span>${tiersHtml}</span></div>
        <div class="detail-item"><span>အမြတ်${unitLabel}</span><span class="detail-profit">${formatMMK(profit)}</span></div>
      </div>
    `;
    openModal('detailModal');
  }

  function editProduct(id) {
    const item = products.find(p => p.id === id);
    if (!item) return;

    els.modalTitle.textContent = 'ကုန်ပစ္စည်းပြင်ဆင်ရန်';
    els.prodId.value = item.id;
    els.prodName.value = item.name || '';
    els.prodBarcode.value = item.barcode || '';
    els.prodSku.value = item.sku || '';
    els.prodExpiry.value = item.expiryDate || '';
    updateExpiryDisplay();
    setSaleTypeUI(item.saleType || 'unit');
    els.prodCategory.value = item.category || '';
    els.prodStock.value = item.stock ?? 0;
    els.prodLowStock.value = item.lowStockAt ?? 2;
    els.prodBuyPrice.value = item.buyPrice ?? 0;
    els.prodSellPrice.value = item.sellPrice ?? 0;
    els.prodWholesalePrice.value = item.wholesalePrice > 0 ? item.wholesalePrice : '';
    renderTierRows(item.tiers || []);
    pendingImageBase64 = item.image || '';
    els.imagePreview.innerHTML = pendingImageBase64 ? `<img src="${pendingImageBase64}" alt="" />` : 'ပုံမရှိ';
    els.prodImageFile.value = '';
    openModal('productModal');
  }

  async function duplicateProduct(id) {
    const item = products.find(p => p.id === id);
    if (!item) return;
    const copy = ProductStore.normalizeProduct({
      ...item,
      id: '',
      name: `${item.name} (Copy)`,
      barcode: '',
      sku: item.sku ? `${item.sku}-C` : '-C',
      createdAt: Date.now()
    });
    products.unshift(copy);
    products = await ProductStore.saveAll(products);
    currentPage = 1;
    updateCategoryOptions();
    renderTable();
    showToast('ကုန်ပစ္စည်း ကူးယူပြီးပါပြီ');
  }

  async function deleteProduct(id) {
    const item = products.find(p => p.id === id);
    if (!item) return;
    if (!confirm(`"${item.name}" ကို ဖျက်မှာ သေချာပါသလား?`)) return;
    products = products.filter(p => p.id !== id);
    products = await ProductStore.saveAll(products);
    updateCategoryOptions();
    renderTable();
    showToast('ဖျက်လိုက်ပါပြီ');
  }

  /* =======================================================
     IMPORT / EXPORT (CSV & EXCEL)
     ======================================================= */
  function exportCsv() {
    const headers = ['Name', 'SaleType', 'Barcode', 'SKU', 'Category', 'ExpiryDate', 'Stock', 'BuyPrice', 'SellPrice', 'WholesalePrice'];
    const rows = getFilteredProducts().map(p => [
      p.name || '',
      p.saleType || 'unit',
      p.barcode || '',
      p.sku || '',
      p.category || '',
      p.expiryDate || '',
      p.stock ?? 0,
      p.buyPrice ?? 0,
      p.sellPrice ?? 0,
      p.wholesalePrice ?? 0
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
      .map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `products_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  async function handleImportFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const data = await file.arrayBuffer();
      if (typeof XLSX === 'undefined') {
        showToast('Excel ဖတ်ရန် အင်တာနက်ချိတ်ဆက်မှု လိုအပ်ပါသည်');
        return;
      }
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

      let added = 0;
      const now = Date.now();
      rows.forEach((row, idx) => {
        const name = row.Name || row['အမည်'] || row['ကုန်ပစ္စည်း'] || '';
        if (!String(name).trim()) return;
        const saleTypeRaw = String(row.SaleType || row['ပုံစံ'] || 'unit').toLowerCase();
        products.unshift(ProductStore.normalizeProduct({
          id: 'p_' + (now + idx) + '_' + Math.random().toString(36).slice(2, 5),
          name: String(name).trim(),
          saleType: saleTypeRaw.includes('weight') || saleTypeRaw.includes('အလေး') ? 'weight' : 'unit',
          barcode: String(row.Barcode || row['ဘားကုဒ်'] || '').trim(),
          sku: String(row.SKU || '').trim(),
          expiryDate: String(row.ExpiryDate || row['သက်တမ်းကုန်ရက်'] || '').trim(),
          category: String(row.Category || row['အမျိုးအစား'] || 'အထွေထွေ').trim(),
          stock: Number(row.Stock || row['လက်ကျန်'] || 0) || 0,
          lowStockAt: 2,
          buyPrice: Number(row.BuyPrice || row['ဝယ်ဈေး'] || 0) || 0,
          sellPrice: Number(row.SellPrice || row['ရောင်းဈေး'] || 0) || 0,
          wholesalePrice: Number(row.WholesalePrice || row['ဖောက်သည်ဈေး'] || 0) || 0,
          tiers: [],
          image: '',
          createdAt: now + idx
        }));
        added++;
      });

      if (added > 0) {
        products = await ProductStore.saveAll(products);
        currentPage = 1;
        updateCategoryOptions();
        renderTable();
        showToast(`ကုန်ပစ္စည်း ${added} ခု ထည့်သွင်းပြီးပါပြီ`);
      } else {
        showToast('ထည့်သွင်းနိုင်မည့် စာရင်းမတွေ့ပါ');
      }
    } catch (err) {
      console.error(err);
      showToast('ဖိုင်ဖတ်ရာတွင် အမှားဖြစ်နေပါသည်');
    } finally {
      els.importFileInput.value = '';
    }
  }

  /* =======================================================
     EVENT BINDINGS
     ======================================================= */
  function bindEvents() {
    els.btnAddProduct.addEventListener('click', openAddModal);

    // Table Action Delegation (No inline onclick)
    els.tableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-id]');
      if (!tr) return;
      const id = tr.dataset.id;
      const action = btn.dataset.action;

      if (action === 'view') viewProduct(id);
      else if (action === 'edit') editProduct(id);
      else if (action === 'duplicate') duplicateProduct(id);
      else if (action === 'delete') deleteProduct(id);
    });

    // Modal Close Buttons & Backdrop
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });

    [els.productModal, els.detailModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    });

    // Sale Type Switcher
    els.saleTypeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      setSaleTypeUI(btn.dataset.saleType);
    });

    // Tier Pricing Add / Remove
    els.btnAddTier.addEventListener('click', () => appendTierRow());
    els.tierList.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('.tier-remove-btn');
      if (!rmBtn) return;
      rmBtn.closest('.tier-row')?.remove();
      if (!els.tierList.querySelector('.tier-row')) {
        renderTierRows([]);
      }
    });

    // Barcode Auto-Generate
    els.btnGenerateBarcode.addEventListener('click', () => {
      els.prodBarcode.value = generateEAN13();
      showToast('ဘားကုဒ် အသစ်ဖန်တီးပြီးပါပြီ');
    });

    // Expiry Date Picker
    els.prodExpiry.addEventListener('change', updateExpiryDisplay);
    els.prodExpiry.addEventListener('click', () => {
      if (typeof els.prodExpiry.showPicker === 'function') {
        try { els.prodExpiry.showPicker(); } catch {}
      }
    });
    els.btnClearExpiry.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      els.prodExpiry.value = '';
      updateExpiryDisplay();
    });

    // Image Upload & Resize
    els.prodImageFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const size = 160;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          pendingImageBase64 = canvas.toDataURL('image/jpeg', 0.8);
          els.imagePreview.innerHTML = `<img src="${pendingImageBase64}" alt="preview" />`;
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    els.btnClearImage.addEventListener('click', () => {
      pendingImageBase64 = '';
      els.prodImageFile.value = '';
      els.imagePreview.innerHTML = 'ပုံမရှိ';
    });

    // Form Submit
    els.productForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = els.prodId.value;
      const payload = {
        name: els.prodName.value.trim(),
        saleType: els.prodSaleType.value,
        barcode: els.prodBarcode.value.trim(),
        sku: els.prodSku.value.trim(),
        expiryDate: els.prodExpiry.value || '',
        category: els.prodCategory.value.trim() || 'အထွေထွေ',
        stock: Math.max(0, Number(els.prodStock.value) || 0),
        lowStockAt: Math.max(0, Number(els.prodLowStock.value) || 0),
        buyPrice: Math.max(0, Number(els.prodBuyPrice.value) || 0),
        sellPrice: Math.max(0, Number(els.prodSellPrice.value) || 0),
        wholesalePrice: Math.max(0, Number(els.prodWholesalePrice.value) || 0),
        tiers: collectTiersFromForm(),
        image: pendingImageBase64
      };

      if (id) {
        const idx = products.findIndex(p => p.id === id);
        if (idx !== -1) {
          products[idx] = ProductStore.normalizeProduct({ ...products[idx], ...payload });
          showToast('ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ');
        }
      } else {
        products.unshift(ProductStore.normalizeProduct({
          ...payload,
          id: '',
          createdAt: Date.now()
        }));
        currentPage = 1;
        showToast('ကုန်ပစ္စည်းအသစ် ထည့်ပြီးပါပြီ');
      }

      products = await ProductStore.saveAll(products);
      updateCategoryOptions();
      renderTable();
      closeModal('productModal');
    });

    // Filters & Pagination
    els.searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
    els.categoryFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.typeFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.sortSelect.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.btnPrevPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
    els.btnNextPage.addEventListener('click', () => { currentPage++; renderTable(); });

    // Import & Export
    els.btnExportCsv.addEventListener('click', exportCsv);
    els.btnImportExcel.addEventListener('click', () => els.importFileInput.click());
    els.importFileInput.addEventListener('change', handleImportFile);
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    bindEvents();
    products = await ProductStore.getAll();
    updateCategoryOptions();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
