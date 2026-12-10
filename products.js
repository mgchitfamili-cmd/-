/**
 * =========================================================
 * PRODUCTS PAGE CONTROLLER (products.js)
 * Supports Simple Products & Variant Products (with per-variant barcode)
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 8;
  let products = [];
  let currentPage = 1;
  let pendingImageBase64 = '';
  let toastTimer = null;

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
    prodType: document.getElementById('prodType'),
    productTypeGroup: document.getElementById('productTypeGroup'),
    prodName: document.getElementById('prodName'),
    prodCategory: document.getElementById('prodCategory'),
    categorySuggestions: document.getElementById('categorySuggestions'),
    prodExpiry: document.getElementById('prodExpiry'),
    expiryDisplayText: document.getElementById('expiryDisplayText'),
    btnClearExpiry: document.getElementById('btnClearExpiry'),
    prodImageFile: document.getElementById('prodImageFile'),
    imagePreview: document.getElementById('imagePreview'),
    btnClearImage: document.getElementById('btnClearImage'),

    simpleProductSection: document.getElementById('simpleProductSection'),
    prodBarcode: document.getElementById('prodBarcode'),
    btnGenerateBarcode: document.getElementById('btnGenerateBarcode'),
    prodSku: document.getElementById('prodSku'),
    prodStock: document.getElementById('prodStock'),
    prodLowStock: document.getElementById('prodLowStock'),
    prodBuyPrice: document.getElementById('prodBuyPrice'),
    prodSellPrice: document.getElementById('prodSellPrice'),
    prodWholesalePrice: document.getElementById('prodWholesalePrice'),
    tierList: document.getElementById('tierList'),
    btnAddTier: document.getElementById('btnAddTier'),

    variantProductSection: document.getElementById('variantProductSection'),
    variantEditorList: document.getElementById('variantEditorList'),
    btnAddVariant: document.getElementById('btnAddVariant'),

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

  function formatPriceRange(prices) {
    const nums = prices.map(n => Number(n) || 0);
    if (!nums.length) return formatMMK(0);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    if (min === max) return formatMMK(min);
    return `MMK ${formatShortMMK(min)} – ${formatShortMMK(max)}`;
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

  function getProductStockStatus(item) {
    if (item.productType === 'variant' && item.variants.length) {
      const totalStock = item.variants.reduce((s, v) => s + v.stock, 0);
      if (totalStock <= 0) return { cls: 'status-out', text: 'ကုန်သွားပြီ' };
      const anyLow = item.variants.some(v => v.stock <= 0 || (v.lowStockAt > 0 && v.stock <= v.lowStockAt));
      if (anyLow) return { cls: 'status-low', text: 'နည်းနေ' };
      return { cls: 'status-ok', text: 'လက်ကျန်ရှိ' };
    }
    const qty = Number(item.stock) || 0;
    const limit = Number(item.lowStockAt) || 0;
    if (qty <= 0) return { cls: 'status-out', text: 'ကုန်သွားပြီ' };
    if (limit > 0 && qty <= limit) return { cls: 'status-low', text: 'နည်းနေ' };
    return { cls: 'status-ok', text: 'လက်ကျန်ရှိ' };
  }

  function generateEAN13() {
    const existing = ProductStore.collectAllBarcodes(products);
    // Also avoid colliding with unsaved variant barcodes currently in the form
    els.variantEditorList.querySelectorAll('.v-barcode').forEach(inp => {
      if (inp.value.trim()) existing.add(inp.value.trim());
    });
    if (els.prodBarcode.value.trim()) existing.add(els.prodBarcode.value.trim());

    for (let attempt = 0; attempt < 30; attempt++) {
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
     FORM TYPE SWITCHING, TIERS & VARIANTS
     ======================================================= */
  function setProductTypeUI(type) {
    const isVariant = type === 'variant';
    els.prodType.value = isVariant ? 'variant' : 'simple';

    els.productTypeGroup.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.prodType === els.prodType.value);
    });

    els.simpleProductSection.classList.toggle('hidden', isVariant);
    els.variantProductSection.classList.toggle('hidden', !isVariant);

    // Ensure at least one variant row exists when switching to variant mode
    if (isVariant && !els.variantEditorList.querySelector('.variant-card')) {
      appendVariantCard();
    }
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

    const row = document.createElement('div');
    row.className = 'tier-row';
    row.innerHTML = `
      <input type="number" class="tier-input tier-min" min="1" step="1" placeholder="အနည်းဆုံး (ခု)" value="${minQty !== '' ? escapeHtml(minQty) : ''}" />
      <input type="number" class="tier-input tier-price" min="0" step="any" placeholder="၁ ခုနှုန်း (MMK)" value="${price !== '' ? escapeHtml(price) : ''}" />
      <button type="button" class="tier-remove-btn" title="ဖယ်ရှားရန်">&times;</button>
    `;
    els.tierList.appendChild(row);
  }

  function collectTiersFromForm() {
    const result = [];
    els.tierList.querySelectorAll('.tier-row').forEach(row => {
      const minQty = Number(row.querySelector('.tier-min')?.value) || 0;
      const price = Number(row.querySelector('.tier-price')?.value) || 0;
      if (minQty > 0 && price > 0) result.push({ minQty, price });
    });
    return result.sort((a, b) => a.minQty - b.minQty);
  }

  function appendVariantCard(v = {}) {
    const card = document.createElement('div');
    card.className = 'variant-card';
    card.dataset.variantId = v.id || '';
    card.innerHTML = `
      <div class="variant-card-top">
        <input type="text" class="form-control v-label" placeholder="အထုပ်အမည် (ဥပမာ- 500 တန်ထုပ် / 10 သားထုပ်)" value="${escapeHtml(v.label || '')}" />
        <button type="button" class="tier-remove-btn v-remove-btn" title="ဖယ်ရှားရန်">&times;</button>
      </div>
      <div class="barcode-row mt-8">
        <input type="text" class="barcode-input barcode-input-sm v-barcode" placeholder="အထုပ်ခွဲ ဘားကုဒ်" value="${escapeHtml(v.barcode || '')}" />
        <button type="button" class="btn-generate btn-generate-sm v-gen-barcode">ဖန်တီးရန်</button>
      </div>
      <div class="variant-grid-3 mt-8">
        <div>
          <label class="mini-label">လက်ကျန် (ထုပ်)</label>
          <input type="number" class="tier-input v-stock" min="0" step="1" value="${v.stock ?? 0}" />
        </div>
        <div>
          <label class="mini-label">နည်းနေ (≤)</label>
          <input type="number" class="tier-input v-low" min="0" step="1" value="${v.lowStockAt ?? 2}" />
        </div>
        <div>
          <label class="mini-label">ဝယ်ဈေး</label>
          <input type="number" class="tier-input v-buy" min="0" step="any" value="${v.buyPrice ?? 0}" />
        </div>
      </div>
      <div class="form-row-2 mt-8">
        <div>
          <label class="mini-label">ပုံမှန်ရောင်းဈေး *</label>
          <input type="number" class="tier-input v-sell" min="0" step="any" value="${v.sellPrice ?? 0}" />
        </div>
        <div>
          <label class="mini-label">ဖောက်သည်ဈေး</label>
          <input type="number" class="tier-input v-wholesale" min="0" step="any" placeholder="ရွေးချယ်ရန်" value="${v.wholesalePrice > 0 ? v.wholesalePrice : ''}" />
        </div>
      </div>
    `;
    els.variantEditorList.appendChild(card);
  }

  function renderVariantCards(variants = []) {
    els.variantEditorList.innerHTML = '';
    if (!variants.length) {
      appendVariantCard();
      return;
    }
    variants.forEach(v => appendVariantCard(v));
  }

  function collectVariantsFromForm() {
    const list = [];
    els.variantEditorList.querySelectorAll('.variant-card').forEach((card, idx) => {
      const label = card.querySelector('.v-label')?.value.trim() || '';
      if (!label) return;
      list.push(ProductStore.normalizeVariant({
        id: card.dataset.variantId || '',
        label,
        barcode: card.querySelector('.v-barcode')?.value.trim() || '',
        stock: Number(card.querySelector('.v-stock')?.value) || 0,
        lowStockAt: Number(card.querySelector('.v-low')?.value) || 0,
        buyPrice: Number(card.querySelector('.v-buy')?.value) || 0,
        sellPrice: Number(card.querySelector('.v-sell')?.value) || 0,
        wholesalePrice: Number(card.querySelector('.v-wholesale')?.value) || 0
      }, idx));
    });
    return list;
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
    if (categories.includes(currentVal)) els.categoryFilter.value = currentVal;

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
      const matchType = type === 'ALL' || p.productType === type;
      const variantMatch = Array.isArray(p.variants) && p.variants.some(v =>
        (v.label || '').toLowerCase().includes(q) ||
        (v.barcode || '').toLowerCase().includes(q) ||
        (v.sku || '').toLowerCase().includes(q)
      );
      const matchQ = !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        variantMatch;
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
      const isVariant = item.productType === 'variant';
      const status = getProductStockStatus(item);
      const initial = (item.name || '?').trim().charAt(0).toUpperCase();
      const thumbHtml = item.image
        ? `<img src="${item.image}" alt="${escapeHtml(item.name)}" />`
        : `<span>${escapeHtml(initial)}</span>`;

      const expInfo = getExpiryInfo(item.expiryDate);
      const expHtml = expInfo
        ? `<span class="expiry-tag ${expInfo.cls}">${escapeHtml(expInfo.label)}</span>`
        : '';

      const metaText = isVariant
        ? item.variants.map(v => v.label).join(' • ')
        : [item.barcode, item.sku].filter(Boolean).join(' • ');

      const buyDisplay = isVariant
        ? formatPriceRange(item.variants.map(v => v.buyPrice))
        : formatMMK(item.buyPrice);

      const sellDisplay = isVariant
        ? formatPriceRange(item.variants.map(v => v.sellPrice))
        : formatMMK(item.sellPrice);

      const subPriceParts = [];
      if (!isVariant) {
        if (item.wholesalePrice > 0) subPriceParts.push(`ဖောက်သည်: ${formatShortMMK(item.wholesalePrice)}`);
        if (item.tiers && item.tiers.length > 0) subPriceParts.push(`အဆင့် ${item.tiers.length} ခု`);
      } else {
        const hasWh = item.variants.some(v => v.wholesalePrice > 0);
        if (hasWh) subPriceParts.push('ဖောက်သည်ဈေး ပါဝင်');
      }

      const subPriceHtml = subPriceParts.length
        ? `<div class="price-sub-info">${escapeHtml(subPriceParts.join(' • '))}</div>`
        : '';

      const stockDisplay = isVariant ? `${item.stock} ထုပ်` : `${item.stock} ခု`;

      return `
        <tr data-id="${escapeHtml(item.id)}">
          <td>
            <div class="product-cell">
              <div class="product-thumb">${thumbHtml}</div>
              <div>
                <div class="product-name-row">
                  <span class="product-name">${escapeHtml(item.name)}</span>
                  ${isVariant ? `<span class="type-badge">အထုပ်ခွဲ (${item.variants.length})</span>` : ''}
                </div>
                <div class="product-meta">
                  ${metaText ? `<span class="product-sku">${escapeHtml(metaText)}</span>` : ''}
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
              <span class="stock-num">${escapeHtml(stockDisplay)}</span>
              <span class="status-pill ${status.cls}">
                <span class="dot"></span>
                <span>${status.text}</span>
              </span>
            </div>
          </td>
          <td class="text-right price-buy admin-only-col">${buyDisplay}</td>
          <td class="text-right">
            <div class="price-sell">${sellDisplay}</div>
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
    setProductTypeUI('simple');
    renderTierRows([]);
    els.variantEditorList.innerHTML = '';
    pendingImageBase64 = '';
    els.imagePreview.innerHTML = 'ပုံမရှိ';
    openModal('productModal');
  }

  function viewProduct(id) {
    const item = products.find(p => p.id === id);
    if (!item) return;

    const isVariant = item.productType === 'variant';
    const thumb = item.image
      ? `<img src="${item.image}" alt="" />`
      : `<span>${escapeHtml((item.name || '?').charAt(0).toUpperCase())}</span>`;
    const expiryText = item.expiryDate ? formatDisplayDate(item.expiryDate) : 'သက်တမ်းကုန်ရက် မရှိ';

    let bodyDetailHtml = '';
    if (isVariant) {
      const variantRows = item.variants.map(v => `
        <div class="detail-variant-card">
          <div class="detail-variant-top">
            <strong>${escapeHtml(v.label)}</strong>
            <span>လက်ကျန်: ${v.stock} ထုပ်</span>
          </div>
          <div class="detail-variant-meta">
            <span>ဘားကုဒ်: ${escapeHtml(v.barcode || '-')}</span>
          </div>
          <div class="detail-variant-prices">
            <span>ဝယ်: ${formatShortMMK(v.buyPrice)}</span>
            <span>ရောင်း: <strong>${formatShortMMK(v.sellPrice)}</strong></span>
            <span>ဖောက်သည်: ${v.wholesalePrice > 0 ? formatShortMMK(v.wholesalePrice) : '-'}</span>
          </div>
        </div>
      `).join('');

      bodyDetailHtml = `
        <div class="detail-item"><span>ပုံစံ</span><span>အထုပ်ခွဲ (${item.variants.length} မျိုး)</span></div>
        <div class="detail-item"><span>အမျိုးအစား</span><span>${escapeHtml(item.category || '-')}</span></div>
        <div class="detail-item"><span>သက်တမ်းကုန်ရက်</span><span>${escapeHtml(expiryText)}</span></div>
        <div class="detail-item"><span>စုစုပေါင်းလက်ကျန်</span><span>${item.stock} ထုပ်</span></div>
        <div class="detail-variants-wrap">${variantRows}</div>
      `;
    } else {
      const status = getProductStockStatus(item);
      const profit = (Number(item.sellPrice) || 0) - (Number(item.buyPrice) || 0);
      const tiersHtml = item.tiers && item.tiers.length
        ? `<div class="detail-tier-list">${item.tiers.map(t => `<div>${t.minQty} ခုအထက် → ${formatMMK(t.price)}</div>`).join('')}</div>`
        : 'မရှိပါ';

      bodyDetailHtml = `
        <div class="detail-item"><span>ဘားကုဒ်</span><span>${escapeHtml(item.barcode || '-')}</span></div>
        <div class="detail-item"><span>SKU</span><span>${escapeHtml(item.sku || '-')}</span></div>
        <div class="detail-item"><span>အမျိုးအစား</span><span>${escapeHtml(item.category || '-')}</span></div>
        <div class="detail-item"><span>သက်တမ်းကုန်ရက်</span><span>${escapeHtml(expiryText)}</span></div>
        <div class="detail-item"><span>လက်ကျန်</span><span>${item.stock} ခု (${status.text})</span></div>
        <div class="detail-item admin-only-row"><span>ဝယ်ဈေး</span><span>${formatMMK(item.buyPrice)}</span></div>
        <div class="detail-item"><span>ပုံမှန်ရောင်းဈေး</span><span>${formatMMK(item.sellPrice)}</span></div>
        <div class="detail-item"><span>ဖောက်သည်ဈေး</span><span>${item.wholesalePrice > 0 ? formatMMK(item.wholesalePrice) : 'မသတ်မှတ်ပါ'}</span></div>
        <div class="detail-item"><span>ဈေးအဆင့်များ</span><span>${tiersHtml}</span></div>
        <div class="detail-item admin-only-row"><span>အမြတ် (၁ ခုလျှင်)</span><span class="detail-profit">${formatMMK(profit)}</span></div>
      `;
    }

    els.detailModalBody.innerHTML = `
      <div class="detail-header">
        <div class="product-thumb product-thumb-lg">${thumb}</div>
        <div>
          <div class="detail-name">${escapeHtml(item.name)}</div>
          <div class="detail-sub">${escapeHtml(isVariant ? `အထုပ်ခွဲ ${item.variants.length} မျိုး` : (item.barcode || item.sku || 'ဘားကုဒ်မရှိပါ'))}</div>
        </div>
      </div>
      <div class="detail-list">${bodyDetailHtml}</div>
    `;
    openModal('detailModal');
  }

  function editProduct(id) {
    const item = products.find(p => p.id === id);
    if (!item) return;

    els.modalTitle.textContent = 'ကုန်ပစ္စည်းပြင်ဆင်ရန်';
    els.prodId.value = item.id;
    els.prodName.value = item.name || '';
    els.prodCategory.value = item.category || '';
    els.prodExpiry.value = item.expiryDate || '';
    updateExpiryDisplay();

    if (item.productType === 'variant') {
      els.variantEditorList.innerHTML = '';
      renderVariantCards(item.variants || []);
      setProductTypeUI('variant');
    } else {
      els.prodBarcode.value = item.barcode || '';
      els.prodSku.value = item.sku || '';
      els.prodStock.value = item.stock ?? 0;
      els.prodLowStock.value = item.lowStockAt ?? 2;
      els.prodBuyPrice.value = item.buyPrice ?? 0;
      els.prodSellPrice.value = item.sellPrice ?? 0;
      els.prodWholesalePrice.value = item.wholesalePrice > 0 ? item.wholesalePrice : '';
      renderTierRows(item.tiers || []);
      setProductTypeUI('simple');
    }

    pendingImageBase64 = item.image || '';
    els.imagePreview.innerHTML = pendingImageBase64 ? `<img src="${pendingImageBase64}" alt="" />` : 'ပုံမရှိ';
    els.prodImageFile.value = '';
    openModal('productModal');
  }

  async function duplicateProduct(id) {
    const item = products.find(p => p.id === id);
    if (!item) return;

    const clonedVariants = Array.isArray(item.variants)
      ? item.variants.map((v, idx) => ({ ...v, id: '', barcode: '', sku: v.sku ? `${v.sku}-C` : '' }))
      : [];

    const copy = ProductStore.normalizeProduct({
      ...item,
      id: '',
      name: `${item.name} (Copy)`,
      barcode: '',
      sku: item.sku ? `${item.sku}-C` : '',
      variants: clonedVariants,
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
    const headers = ['Name', 'ProductType', 'Variant', 'Barcode', 'SKU', 'Category', 'ExpiryDate', 'Stock', 'BuyPrice', 'SellPrice', 'WholesalePrice'];
    const rows = [];
    getFilteredProducts().forEach(p => {
      if (p.productType === 'variant' && p.variants.length) {
        p.variants.forEach(v => {
          rows.push([
            p.name, 'variant', v.label, v.barcode || '', v.sku || '',
            p.category || '', p.expiryDate || '', v.stock ?? 0,
            v.buyPrice ?? 0, v.sellPrice ?? 0, v.wholesalePrice ?? 0
          ]);
        });
      } else {
        rows.push([
          p.name, 'simple', '', p.barcode || '', p.sku || '',
          p.category || '', p.expiryDate || '', p.stock ?? 0,
          p.buyPrice ?? 0, p.sellPrice ?? 0, p.wholesalePrice ?? 0
        ]);
      }
    });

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
      const variantGroups = new Map();

      rows.forEach((row, idx) => {
        const name = String(row.Name || row['အမည်'] || row['ကုန်ပစ္စည်း'] || '').trim();
        if (!name) return;
        const variantLabel = String(row.Variant || row['အထုပ်ခွဲ'] || '').trim();
        const category = String(row.Category || row['အမျိုးအစား'] || 'အထွေထွေ').trim();
        const expiryDate = String(row.ExpiryDate || row['သက်တမ်းကုန်ရက်'] || '').trim();
        const barcode = String(row.Barcode || row['ဘားကုဒ်'] || '').trim();
        const sku = String(row.SKU || '').trim();
        const stock = Number(row.Stock || row['လက်ကျန်'] || 0) || 0;
        const buyPrice = Number(row.BuyPrice || row['ဝယ်ဈေး'] || 0) || 0;
        const sellPrice = Number(row.SellPrice || row['ရောင်းဈေး'] || 0) || 0;
        const wholesalePrice = Number(row.WholesalePrice || row['ဖောက်သည်ဈေး'] || 0) || 0;

        if (variantLabel) {
          if (!variantGroups.has(name)) {
            variantGroups.set(name, {
              name,
              productType: 'variant',
              category,
              expiryDate,
              variants: [],
              createdAt: now + idx
            });
          }
          variantGroups.get(name).variants.push({
            label: variantLabel,
            barcode,
            sku,
            stock,
            lowStockAt: 2,
            buyPrice,
            sellPrice,
            wholesalePrice
          });
        } else {
          products.unshift(ProductStore.normalizeProduct({
            name,
            productType: 'simple',
            barcode,
            sku,
            expiryDate,
            category,
            stock,
            lowStockAt: 2,
            buyPrice,
            sellPrice,
            wholesalePrice,
            createdAt: now + idx
          }));
          added++;
        }
      });

      variantGroups.forEach(group => {
        products.unshift(ProductStore.normalizeProduct(group));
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

    // Table Action Delegation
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

    // Modal Close
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    [els.productModal, els.detailModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    });

    // Product Type Switcher
    els.productTypeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      setProductTypeUI(btn.dataset.prodType);
    });

    // Simple Tier Pricing
    els.btnAddTier.addEventListener('click', () => appendTierRow());
    els.tierList.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('.tier-remove-btn');
      if (!rmBtn) return;
      rmBtn.closest('.tier-row')?.remove();
      if (!els.tierList.querySelector('.tier-row')) renderTierRows([]);
    });

    // Variant Add / Remove / Per-Variant Barcode Generate
    els.btnAddVariant.addEventListener('click', () => appendVariantCard());
    els.variantEditorList.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('.v-remove-btn');
      if (rmBtn) {
        const cards = els.variantEditorList.querySelectorAll('.variant-card');
        if (cards.length <= 1) {
          showToast('အထုပ်ခွဲ အနည်းဆုံး ၁ ခု ရှိရပါမယ်');
          return;
        }
        rmBtn.closest('.variant-card')?.remove();
        return;
      }

      const genBtn = e.target.closest('.v-gen-barcode');
      if (genBtn) {
        const card = genBtn.closest('.variant-card');
        const inp = card?.querySelector('.v-barcode');
        if (inp) {
          inp.value = generateEAN13();
          showToast('အထုပ်ခွဲ ဘားကုဒ် ဖန်တီးပြီးပါပြီ');
        }
      }
    });

    // Simple Barcode Generate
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
      const prodType = els.prodType.value;

      const basePayload = {
        name: els.prodName.value.trim(),
        productType: prodType,
        category: els.prodCategory.value.trim() || 'အထွေထွေ',
        expiryDate: els.prodExpiry.value || '',
        image: pendingImageBase64
      };

      let payload;
      if (prodType === 'variant') {
        const variants = collectVariantsFromForm();
        if (!variants.length) {
          showToast('အထုပ်ခွဲ အမည် အနည်းဆုံး ၁ ခု ထည့်ပါ');
          return;
        }
        payload = { ...basePayload, variants };
      } else {
        payload = {
          ...basePayload,
          barcode: els.prodBarcode.value.trim(),
          sku: els.prodSku.value.trim(),
          stock: Math.max(0, Number(els.prodStock.value) || 0),
          lowStockAt: Math.max(0, Number(els.prodLowStock.value) || 0),
          buyPrice: Math.max(0, Number(els.prodBuyPrice.value) || 0),
          sellPrice: Math.max(0, Number(els.prodSellPrice.value) || 0),
          wholesalePrice: Math.max(0, Number(els.prodWholesalePrice.value) || 0),
          tiers: collectTiersFromForm(),
          variants: []
        };
      }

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
