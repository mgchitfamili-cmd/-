/**
 * =========================================================
 * PURCHASES / STOCK-IN CONTROLLER (purchases.js)
 * - Record Wholesale Purchases from Suppliers (Simple & Variant Products)
 * - Automatically Increases Inventory Stock (+ optional Buy Price Update)
 * - Tracks Paid / Partial / Credit Supplier Debt with Payment History
 * - Reverses Stock safely (with confirmation) when a Purchase is deleted
 * =========================================================
 */
(function () {
  'use strict';

  const NEW_SUP_VAL = '__NEW_SUPPLIER__';
  const ITEMS_PER_PAGE = 10;

  let purchases = [];
  let suppliers = [];
  let products = [];
  let flatCatalog = []; // { key, productId, variantId, displayName, currentStock, buyPrice, sellPrice }
  let draftItems = [];  // { key, productId, variantId, name, currentStock, qty, unitCost }
  let entryMode = 'supplier'; // 'supplier' | 'production'
  let rawCostRows = []; // { id, label, amount }
  let prodOutputItems = []; // { key, productId, variantId, name, currentStock, sellPrice, qty }
  let payPreset = 'paid'; // 'paid' | 'partial' | 'unpaid' | 'custom'
  let quickFilter = 'all';
  let currentPage = 1;
  let activeDetailPo = null;
  let activePayPo = null;
  let toastTimer = null;
  let isSavingPurchase = false;

  const els = {
    lockedCard: document.getElementById('purchasesLockedCard'),
    btnUnlock: document.getElementById('btnUnlockPurchases'),
    content: document.getElementById('purchasesContent'),
    btnNewPurchase: document.getElementById('btnNewPurchase'),

    kpiTotal: document.getElementById('kpiPoTotal'),
    subPaid: document.getElementById('subPoPaid'),
    kpiDue: document.getElementById('kpiPoDue'),
    subUnpaidCount: document.getElementById('subPoUnpaidCount'),
    kpiCount: document.getElementById('kpiPoCount'),
    kpiUnits: document.getElementById('kpiPoUnits'),

    filterCard: document.getElementById('poFilterCard'),
    btnToggleFilter: document.getElementById('btnTogglePoFilter'),
    filterSummary: document.getElementById('poFilterSummary'),
    searchInput: document.getElementById('poSearchInput'),
    quickFilters: document.getElementById('poQuickFilters'),
    supplierFilter: document.getElementById('poSupplierFilter'),
    datePreset: document.getElementById('poDatePreset'),
    btnExportCsv: document.getElementById('btnExportPoCsv'),

    tableBody: document.getElementById('purchasesTableBody'),
    countText: document.getElementById('poCountText'),
    pageInfoText: document.getElementById('poPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevPoPage'),
    btnNextPage: document.getElementById('btnNextPoPage'),

    modal: document.getElementById('purchaseModal'),
    modalTitle: document.getElementById('poModalTitle'),
    form: document.getElementById('purchaseForm'),
    entryModeGroup: document.getElementById('poEntryModeGroup'),
    fEntryMode: document.getElementById('fPoEntryMode'),
    supplierModeWrap: document.getElementById('poSupplierModeWrap'),
    productionModeWrap: document.getElementById('poProductionModeWrap'),
    lblUpdateBuyPrice: document.getElementById('lblPoUpdateBuyPrice'),
    btnSubmit: document.getElementById('btnPoSubmit'),

    fProdDate: document.getElementById('fProdDate'),
    fProdPayMethod: document.getElementById('fProdPayMethod'),
    fProdNote: document.getElementById('fProdNote'),
    btnAddRawCostRow: document.getElementById('btnAddRawCostRow'),
    rawCostChips: document.getElementById('poRawCostChips'),
    rawCostList: document.getElementById('poRawCostList'),
    txtProdRawTotal: document.getElementById('txtProdRawTotal'),
    fProdOutputSelect: document.getElementById('fProdOutputSelect'),
    fProdOutputQty: document.getElementById('fProdOutputQty'),
    btnProdAddOutput: document.getElementById('btnProdAddOutput'),
    prodOutputList: document.getElementById('poProdOutputList'),

    fSupplierSelect: document.getElementById('fPoSupplierSelect'),
    inlineNewSupBox: document.getElementById('inlineNewSupplierBox'),
    fNewSupName: document.getElementById('fPoNewSupName'),
    fNewSupPhone: document.getElementById('fPoNewSupPhone'),
    fDate: document.getElementById('fPoDate'),
    fInvoiceNo: document.getElementById('fPoInvoiceNo'),
    fNote: document.getElementById('fPoNote'),

    fProductSelect: document.getElementById('fPoProductSelect'),
    fItemQty: document.getElementById('fPoItemQty'),
    fItemCost: document.getElementById('fPoItemCost'),
    btnAddItem: document.getElementById('btnPoAddItem'),
    itemsList: document.getElementById('poItemsList'),
    chkUpdateBuyPrice: document.getElementById('chkPoUpdateBuyPrice'),

    txtSubtotal: document.getElementById('txtPoSubtotal'),
    fDiscount: document.getElementById('fPoDiscount'),
    fTransport: document.getElementById('fPoTransport'),
    txtGrandTotal: document.getElementById('txtPoGrandTotal'),
    payPresets: document.getElementById('poPayPresets'),
    fPaidNow: document.getElementById('fPoPaidNow'),
    payMethodGroup: document.getElementById('poPayMethodGroup'),
    fPayMethod: document.getElementById('fPoPayMethod'),
    dueReadoutBox: document.getElementById('poDueReadoutBox'),
    dueReadoutLabel: document.getElementById('poDueReadoutLabel'),
    txtDueReadout: document.getElementById('txtPoDueReadout'),

    detailModal: document.getElementById('poDetailModal'),
    detailTitle: document.getElementById('poDetailTitle'),
    detailBody: document.getElementById('poDetailBody'),
    btnDetailPay: document.getElementById('btnPoDetailPay'),

    payModal: document.getElementById('poPayModal'),
    payModalTitle: document.getElementById('poPayModalTitle'),
    payForm: document.getElementById('poPayForm'),
    payTargetId: document.getElementById('poPayTargetId'),
    paySummary: document.getElementById('poPaySummary'),
    fPayDate: document.getElementById('fPoPayDate'),
    fPayMethodModal: document.getElementById('fPoPayMethodModal'),
    fPayAmountModal: document.getElementById('fPoPayAmountModal'),
    btnPayFull: document.getElementById('btnPoPayFull'),
    fPayNoteModal: document.getElementById('fPoPayNoteModal'),

    toast: document.getElementById('toast')
  };

  function getLocalTodayIso() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function daysSince(isoDate) {
    if (!isoDate) return 0;
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((today - d) / (1000 * 60 * 60 * 24)));
  }

  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatShortMMK(val) {
    return (Number(val) || 0).toLocaleString('en-US');
  }

  function formatDisplayDate(iso) {
    if (!iso) return '-';
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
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
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
  }

  function syncAccessLock() {
    const isStaff = window.AppSession && window.AppSession.getRole() === 'staff';
    const hasPin = window.AppSession && window.AppSession.hasOwnerPin();
    const locked = isStaff && hasPin;
    els.lockedCard?.classList.toggle('hidden', !locked);
    els.content?.classList.toggle('hidden', locked);
    els.btnNewPurchase?.classList.toggle('hidden', locked);
  }

  /* =======================================================
     CATALOG & SUPPLIER DROPDOWNS
     ======================================================= */
  function buildFlatCatalog() {
    const out = [];
    products.forEach(p => {
      if (p.productType === 'variant' && Array.isArray(p.variants) && p.variants.length) {
        p.variants.forEach(v => {
          out.push({
            key: `${p.id}__${v.id}`,
            productId: p.id,
            variantId: v.id,
            displayName: `${p.name} (${v.label})`,
            currentStock: Number(v.stock) || 0,
            buyPrice: Number(v.buyPrice) || 0,
            sellPrice: Number(v.sellPrice) || 0
          });
        });
      } else {
        out.push({
          key: p.id,
          productId: p.id,
          variantId: null,
          displayName: p.name,
          currentStock: Number(p.stock) || 0,
          buyPrice: Number(p.buyPrice) || 0,
          sellPrice: Number(p.sellPrice) || 0
        });
      }
    });
    flatCatalog = out;

    const optsHtml = flatCatalog.map(it =>
      `<option value="${escapeHtml(it.key)}">${escapeHtml(it.displayName)} — ကျန် ${it.currentStock} (ဝယ် ${formatShortMMK(it.buyPrice)})</option>`
    ).join('');

    els.fProductSelect.innerHTML = '<option value="">ကုန်ပစ္စည်း / အထုပ်ခွဲ ရွေးပါ...</option>' + optsHtml;
    if (els.fProdOutputSelect) {
      els.fProdOutputSelect.innerHTML = '<option value="">ထွက်ရှိ ကုန်ချော / အထုပ်ခွဲ ရွေးပါ...</option>' +
        flatCatalog.map(it =>
          `<option value="${escapeHtml(it.key)}">${escapeHtml(it.displayName)} — ကျန် ${it.currentStock} (ရောင်း ${formatShortMMK(it.sellPrice)})</option>`
        ).join('');
    }
  }

  function syncSupplierDropdowns() {
    const prevFilter = els.supplierFilter.value;
    const supNamesFromHistory = [...new Set(purchases.map(p => p.supplierName).filter(Boolean))];
    const opts = suppliers.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}${s.phone ? ' (' + escapeHtml(s.phone) + ')' : ''}</option>`).join('');

    els.supplierFilter.innerHTML = '<option value="ALL">Supplier အားလုံး</option>' + opts;
    if (suppliers.some(s => s.id === prevFilter)) els.supplierFilter.value = prevFilter;

    const prevForm = els.fSupplierSelect.value;
    els.fSupplierSelect.innerHTML =
      '<option value="">Supplier ရွေးရန်...</option>' +
      opts +
      `<option value="${NEW_SUP_VAL}">+ Supplier အသစ်ထည့်မည်...</option>`;
    if (prevForm && (suppliers.some(s => s.id === prevForm) || prevForm === NEW_SUP_VAL)) {
      els.fSupplierSelect.value = prevForm;
    }
    void supNamesFromHistory;
  }

  /* =======================================================
     FILTERING & TABLE RENDERING
     ======================================================= */
  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (quickFilter === 'supplier_only') parts.push('Supplier ဝယ်ယူမှု');
    else if (quickFilter === 'production_only') parts.push('ကိုယ်တိုင်ထုတ်လုပ်');
    else if (quickFilter === 'unpaid_any') parts.push('အကြွေးကျန်ရှိ');
    else if (quickFilter === 'partial') parts.push('တစ်ဝက်ရှင်း');
    else if (quickFilter === 'paid') parts.push('အကျေရှင်းပြီး');

    if (els.supplierFilter.value !== 'ALL') {
      const s = suppliers.find(x => x.id === els.supplierFilter.value);
      if (s) parts.push(s.name);
    }
    if (els.datePreset.value === 'TODAY') parts.push('ယနေ့');
    else if (els.datePreset.value === '7DAYS') parts.push('၇ ရက်');
    else if (els.datePreset.value === '30DAYS') parts.push('၃၀ ရက်');
    else if (els.datePreset.value === 'MONTH') parts.push('ဤလ');

    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);
    els.filterSummary.textContent = parts.length ? parts.join(' · ') : 'အားလုံး';
  }

  function getFilteredPurchases() {
    const q = els.searchInput.value.trim().toLowerCase();
    const supId = els.supplierFilter.value;
    const preset = els.datePreset.value;
    const today = getLocalTodayIso();
    const thisMonth = today.slice(0, 7);

    return purchases.filter(p => {
      if (quickFilter === 'supplier_only' && p.entryType === 'production') return false;
      if (quickFilter === 'production_only' && p.entryType !== 'production') return false;
      if (quickFilter === 'unpaid_any' && p.dueAmount <= 0) return false;
      if (quickFilter === 'partial' && p.paymentStatus !== 'partial') return false;
      if (quickFilter === 'paid' && p.paymentStatus !== 'paid') return false;

      if (supId !== 'ALL') {
        const sup = suppliers.find(x => x.id === supId);
        const matchId = p.supplierId === supId;
        const matchName = !p.supplierId && sup && p.supplierName.toLowerCase() === sup.name.toLowerCase();
        if (!matchId && !matchName) return false;
      }

      if (preset === 'TODAY' && p.purchaseDate !== today) return false;
      if (preset === '7DAYS' && daysSince(p.purchaseDate) > 7) return false;
      if (preset === '30DAYS' && daysSince(p.purchaseDate) > 30) return false;
      if (preset === 'MONTH' && !String(p.purchaseDate || '').startsWith(thisMonth)) return false;

      if (q) {
        const itemNames = (p.items || []).map(i => i.name).join(' ');
        const hay = [p.id, p.invoiceNo, p.supplierName, p.supplierPhone, itemNames, p.note].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis(filtered) {
    let totalBought = 0;
    let totalPaid = 0;
    let totalDue = 0;
    let unpaidCount = 0;
    let totalUnits = 0;

    filtered.forEach(p => {
      totalBought += p.grandTotal;
      totalPaid += p.paidAmount;
      totalDue += p.dueAmount;
      if (p.dueAmount > 0) unpaidCount++;
      (p.items || []).forEach(i => { totalUnits += Number(i.qty) || 0; });
    });

    els.kpiTotal.textContent = formatMMK(totalBought);
    els.subPaid.textContent = `ပေးပြီး MMK ${formatShortMMK(totalPaid)}`;
    els.kpiDue.textContent = formatMMK(totalDue);
    els.subUnpaidCount.textContent = `မရှင်းသေး ${unpaidCount} ဘောင်ချာ`;
    els.kpiCount.textContent = String(filtered.length);
    els.kpiUnits.textContent = String(Number(totalUnits.toFixed(2)));
  }

  function getStatusMeta(st) {
    if (st === 'paid') return { cls: 'status-ok', text: 'အကျေ' };
    if (st === 'partial') return { cls: 'status-low', text: 'တစ်ဝက်' };
    return { cls: 'status-out', text: 'အကြွေး' };
  }

  function renderTable() {
    updateFilterSummary();
    const filtered = getFilteredPurchases();
    renderKpis(filtered);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.countText.textContent = `${total} ဘောင်ချာ`;
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">ဝယ်ယူမှုမှတ်တမ်း မရှိသေးပါ။ "+ ဝယ်ယူမှုအသစ် ထည့်မည်" ကိုနှိပ်ပြီး ကုန်အဝင်ထည့်ပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(p => {
      const isProd = p.entryType === 'production';
      const st = isProd ? { cls: 'status-ok', text: 'လက်ငင်း' } : getStatusMeta(p.paymentStatus);
      const qtySum = (p.items || []).reduce((s, i) => s + (Number(i.qty) || 0), 0);
      const summaryLine = (p.items || []).map(i => `${i.name} × ${i.qty}`).join(', ');

      const payBtn = (!isProd && p.dueAmount > 0)
        ? `<button class="icon-btn btn-ok" type="button" title="Supplier အကြွေးဆပ်ရန်" data-po-action="pay">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="2" y="5" width="20" height="14" rx="2"></rect>
              <line x1="2" y1="10" x2="22" y2="10"></line>
            </svg>
          </button>`
        : '';

      const sourceCellHtml = isProd
        ? `
          <div class="product-name-row">
            <span class="po-type-badge is-prod">ကိုယ်တိုင်ထုတ်လုပ်</span>
          </div>
          <div class="product-sku mt-4">${escapeHtml(p.note || (p.rawCosts?.length ? `ကုန်ကြမ်း ${p.rawCosts.length} မျိုး` : p.paymentMethod))}</div>
        `
        : `
          <div class="order-cust-name">${escapeHtml(p.supplierName)}</div>
          ${p.supplierPhone ? `<div class="product-sku">${escapeHtml(p.supplierPhone)}</div>` : ''}
        `;

      return `
        <tr data-po-id="${escapeHtml(p.id)}" class="${p.dueAmount > 0 ? 'row-overdue' : ''}">
          <td>
            <div class="order-date-main">${escapeHtml(formatDisplayDate(p.purchaseDate))}</div>
            <div class="product-sku">${escapeHtml(p.id)}${p.invoiceNo ? ' · #' + escapeHtml(p.invoiceNo) : ''}</div>
          </td>
          <td>${sourceCellHtml}</td>
          <td>
            <div class="deli-items-sub" title="${escapeHtml(summaryLine)}">${escapeHtml(summaryLine || '-')}</div>
            <div class="product-sku mt-4">${p.items.length} မျိုး · စုစုပေါင်း ${qtySum} ခု ${p.stockAdded ? '<span class="expiry-tag paid-tag">Stock +ပြီး</span>' : ''}</div>
          </td>
          <td class="text-right">
            <div class="price-sell">MMK ${formatShortMMK(p.grandTotal)}</div>
            ${isProd
              ? `<div class="product-sku">ကုန်ကြမ်းစရိတ် (${escapeHtml(p.paymentMethod)})</div>`
              : (p.transportFee > 0 ? `<div class="product-sku">ကားခ ${formatShortMMK(p.transportFee)} ပါ</div>` : '')}
          </td>
          <td class="text-right">
            <div class="product-name-row" style="justify-content:flex-end;">
              <span class="status-pill ${st.cls}"><span class="dot"></span><span>${st.text}</span></span>
            </div>
            ${p.dueAmount > 0
              ? `<div class="price-sell net-neg mt-4">ကျန် ${formatShortMMK(p.dueAmount)}</div><div class="product-sku">ပေးပြီး ${formatShortMMK(p.paidAmount)}</div>`
              : `<div class="product-sku mt-4">ပေးပြီး ${formatShortMMK(p.paidAmount)}</div>`}
          </td>
          <td class="text-right">
            <div class="action-group">
              <button class="icon-btn" type="button" title="အသေးစိတ်ကြည့်ရန်" data-po-action="view">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
              ${payBtn}
              <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-po-action="delete">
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
     NEW PURCHASE MODAL LOGIC
     ======================================================= */
  function calcDraftTotals() {
    const subtotal = draftItems.reduce((sum, it) => sum + Math.round((Number(it.qty) || 0) * (Number(it.unitCost) || 0)), 0);
    const rawDiscount = Math.max(0, Number(els.fDiscount.value) || 0);
    const discount = Math.min(subtotal, rawDiscount);
    const transport = Math.max(0, Number(els.fTransport.value) || 0);
    const grandTotal = Math.max(0, subtotal - discount + transport);

    let paidNow = 0;
    if (payPreset === 'paid') {
      paidNow = grandTotal;
      if (document.activeElement !== els.fPaidNow) els.fPaidNow.value = grandTotal;
    } else if (payPreset === 'unpaid') {
      paidNow = 0;
      if (document.activeElement !== els.fPaidNow) els.fPaidNow.value = 0;
    } else {
      paidNow = Math.min(grandTotal, Math.max(0, Number(els.fPaidNow.value) || 0));
    }
    const due = Math.max(0, grandTotal - paidNow);
    return { subtotal, discount, transport, grandTotal, paidNow, due };
  }

  function renderDraftTotals() {
    const t = calcDraftTotals();
    els.txtSubtotal.textContent = formatMMK(t.subtotal);
    els.txtGrandTotal.textContent = formatMMK(t.grandTotal);
    els.txtDueReadout.textContent = formatMMK(t.due);

    els.dueReadoutBox.classList.toggle('is-cod', t.due > 0);
    els.dueReadoutBox.classList.toggle('is-paid', t.due <= 0);
    els.dueReadoutLabel.textContent = t.due > 0
      ? 'ပေးရန်ကျန် (Supplier အကြွေး)'
      : 'အကြွေးကျန် မရှိပါ (အကျေ)';

    els.payMethodGroup.classList.toggle('hidden', t.paidNow <= 0);
    els.payPresets.querySelectorAll('.pay-preset-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.preset === payPreset);
    });
  }

  function renderDraftItems() {
    if (!draftItems.length) {
      els.itemsList.innerHTML = '<div class="cart-empty-box">ဝယ်ယူမည့် ကုန်ပစ္စည်း မထည့်ရသေးပါ။ အပေါ်ကနေ ရွေးပြီး "+ ထည့်" ကို နှိပ်ပါ။</div>';
      renderDraftTotals();
      return;
    }

    els.itemsList.innerHTML = draftItems.map(it => {
      const lineTotal = Math.round((Number(it.qty) || 0) * (Number(it.unitCost) || 0));
      const nextStock = Number((it.currentStock + (Number(it.qty) || 0)).toFixed(2));
      return `
        <div class="po-draft-row" data-draft-key="${escapeHtml(it.key)}">
          <div class="po-draft-top">
            <div>
              <div class="cart-item-name">${escapeHtml(it.name)}</div>
              <div class="product-sku">လက်ကျန်: ${it.currentStock} → <strong class="net-pos">${nextStock}</strong></div>
            </div>
            <button type="button" class="cart-item-remove" data-draft-rm="true" title="ဖယ်ရန်">&times;</button>
          </div>
          <div class="po-draft-inputs">
            <div>
              <span class="mini-label">အရေအတွက်</span>
              <input type="number" class="tier-input po-draft-qty" min="0.1" step="any" value="${it.qty}" />
            </div>
            <div>
              <span class="mini-label">ဝယ်ဈေး (MMK)</span>
              <input type="number" class="tier-input po-draft-cost" min="0" step="any" value="${it.unitCost}" />
            </div>
            <div class="po-draft-total">
              <span class="mini-label">သင့်ငွေ</span>
              <strong>${formatShortMMK(lineTotal)}</strong>
            </div>
          </div>
        </div>
      `;
    }).join('');

    renderDraftTotals();
  }

  /* =======================================================
     SELF-PRODUCTION / COOKING BATCH HELPERS
     ======================================================= */
  function setEntryModeUI(mode) {
    entryMode = mode === 'production' ? 'production' : 'supplier';
    if (els.fEntryMode) els.fEntryMode.value = entryMode;

    els.entryModeGroup?.querySelectorAll('[data-po-mode]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.poMode === entryMode);
    });

    const isProd = entryMode === 'production';
    els.supplierModeWrap?.classList.toggle('hidden', isProd);
    els.productionModeWrap?.classList.toggle('hidden', !isProd);

    if (els.modalTitle) {
      els.modalTitle.textContent = isProd
        ? 'ကိုယ်တိုင်ထုတ်လုပ် / ကြော်လှော်သွင်း'
        : 'Supplier ဝယ်ယူမှုအသစ် (ကုန်အဝင်)';
    }
    if (els.lblUpdateBuyPrice) {
      els.lblUpdateBuyPrice.textContent = isProd
        ? 'တွက်ချက်ရရှိသော အရင်းဈေးအသစ်ကို ကုန်ပစ္စည်းစာရင်းထဲ Update လုပ်မည်'
        : 'ဝယ်ဈေးအသစ်ကို ကုန်ပစ္စည်းစာရင်းထဲ အလိုအလျောက် Update လုပ်မည်';
    }
    if (els.btnSubmit) {
      els.btnSubmit.textContent = isProd
        ? 'ထုတ်လုပ်မှုသိမ်းပြီး Stock ပေါင်းမည်'
        : 'သိမ်းပြီး Stock ပေါင်းထည့်မည်';
    }

    if (isProd) {
      renderRawCostRows();
      renderProdOutputItems();
    } else {
      renderDraftItems();
    }
  }

  function getProdRawTotal() {
    return rawCostRows.reduce((sum, r) => sum + Math.max(0, Number(r.amount) || 0), 0);
  }

  function computeProductionAllocations() {
    const totalRaw = getProdRawTotal();
    const valid = prodOutputItems.filter(it => (Number(it.qty) || 0) > 0);
    if (!valid.length) return { totalRaw, map: new Map() };

    // Allocate raw material cost across finished packs proportionally by sell-value (qty * sellPrice),
    // falling back to qty ratio if sellPrice is missing on any item.
    const allHaveSell = valid.every(it => (Number(it.sellPrice) || 0) > 0);
    const weights = valid.map(it => {
      const q = Number(it.qty) || 0;
      return allHaveSell ? (q * (Number(it.sellPrice) || 0)) : q;
    });
    const totalWeight = weights.reduce((s, w) => s + w, 0);

    const map = new Map();
    let allocatedSoFar = 0;
    valid.forEach((it, idx) => {
      const q = Number(it.qty) || 0;
      const lineTotal = idx === valid.length - 1
        ? Math.max(0, totalRaw - allocatedSoFar)
        : (totalWeight > 0 ? Math.round(totalRaw * (weights[idx] / totalWeight)) : 0);
      allocatedSoFar += lineTotal;
      const unitCost = q > 0 ? Math.round(lineTotal / q) : 0;
      map.set(it.key, { lineTotal, unitCost });
    });

    return { totalRaw, map };
  }

  function updateRawCostTotalUI() {
    const totalRaw = getProdRawTotal();
    if (els.txtProdRawTotal) els.txtProdRawTotal.textContent = formatMMK(totalRaw);
    renderProdOutputItems();
  }

  function renderRawCostRows() {
    if (!els.rawCostList) return;
    if (!rawCostRows.length) {
      rawCostRows.push({ id: 'rc_' + Date.now(), label: 'ကုန်ကြမ်းစရိတ် စုစုပေါင်း', amount: '' });
    }
    els.rawCostList.innerHTML = rawCostRows.map(rc => `
      <div class="po-raw-cost-row" data-raw-id="${escapeHtml(rc.id)}">
        <input type="text" class="form-control po-raw-label" placeholder="စရိတ်အမည် (ဥပမာ- ငါး/အသား)" value="${escapeHtml(rc.label)}" />
        <input type="number" class="form-control po-raw-amt" min="0" step="any" placeholder="0" value="${rc.amount !== '' && rc.amount !== null ? escapeHtml(rc.amount) : ''}" />
        <button type="button" class="tier-remove-btn po-raw-rm" data-raw-rm="true" title="ဖယ်ရှားရန်">&times;</button>
      </div>
    `).join('');
    updateRawCostTotalUI();
  }

  function addRawCostRow(presetLabel = '') {
    // If there's a single default empty row, fill its label instead of cluttering with empty rows
    if (
      presetLabel &&
      rawCostRows.length === 1 &&
      (rawCostRows[0].amount === '' || Number(rawCostRows[0].amount) === 0) &&
      (rawCostRows[0].label === 'ကုန်ကြမ်းစရိတ် စုစုပေါင်း' || !rawCostRows[0].label.trim())
    ) {
      rawCostRows[0].label = presetLabel;
      renderRawCostRows();
      const firstAmt = els.rawCostList?.querySelector('.po-raw-amt');
      firstAmt?.focus();
      return;
    }
    const newId = 'rc_' + Date.now() + '_' + Math.floor(Math.random() * 100);
    rawCostRows.push({ id: newId, label: presetLabel, amount: '' });
    renderRawCostRows();
    const rowEl = els.rawCostList?.querySelector(`[data-raw-id="${newId}"]`);
    const targetInput = presetLabel ? rowEl?.querySelector('.po-raw-amt') : rowEl?.querySelector('.po-raw-label');
    targetInput?.focus();
  }

  function renderProdOutputItems() {
    if (!els.prodOutputList) return;
    if (!prodOutputItems.length) {
      els.prodOutputList.innerHTML = '<div class="cart-empty-box">ထွက်လာမည့် ကုန်ချောအထုပ် မထည့်ရသေးပါ။ အပေါ်ကနေ ရွေးပြီး "+ ထည့်" နှိပ်ပါ။</div>';
      return;
    }

    const { map } = computeProductionAllocations();

    els.prodOutputList.innerHTML = prodOutputItems.map(it => {
      const qty = Number(it.qty) || 0;
      const nextStock = Number((it.currentStock + qty).toFixed(2));
      const alloc = map.get(it.key) || { lineTotal: 0, unitCost: 0 };
      const sell = Number(it.sellPrice) || 0;
      const unitProfit = sell > 0 ? (sell - alloc.unitCost) : null;
      const marginPct = (sell > 0 && alloc.unitCost > 0) ? Math.round((unitProfit / sell) * 100) : null;

      let marginHtml = '';
      if (sell > 0 && alloc.unitCost > 0) {
        const cls = unitProfit >= 0 ? 'net-pos' : 'net-neg';
        marginHtml = `<span class="po-margin-pill ${cls}">ရောင်း ${formatShortMMK(sell)} · မြတ် ${unitProfit >= 0 ? '+' : ''}${formatShortMMK(unitProfit)} (${marginPct}%)</span>`;
      } else if (sell > 0) {
        marginHtml = `<span class="product-sku">ရောင်းဈေး ${formatShortMMK(sell)}</span>`;
      }

      return `
        <div class="po-draft-row po-prod-out-row" data-out-key="${escapeHtml(it.key)}">
          <div class="po-draft-top">
            <div>
              <div class="cart-item-name">${escapeHtml(it.name)}</div>
              <div class="product-sku">လက်ကျန်: ${it.currentStock} → <strong class="net-pos">${nextStock}</strong></div>
            </div>
            <button type="button" class="cart-item-remove" data-out-rm="true" title="ဖယ်ရန်">&times;</button>
          </div>
          <div class="po-prod-out-bottom">
            <div class="po-out-qty-wrap">
              <span class="mini-label">ထွက်ရှိ (ထုပ်/ခု)</span>
              <input type="number" class="tier-input po-out-qty" min="0.1" step="any" value="${it.qty}" />
            </div>
            <div class="po-out-cost-preview">
              <span class="mini-label">၁ ထုပ် ကျသင့်အရင်း (အလိုအလျောက်)</span>
              <strong class="po-unit-cost-val">MMK ${formatShortMMK(alloc.unitCost)}</strong>
              ${marginHtml}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function addProdOutputFromPicker() {
    const key = els.fProdOutputSelect?.value;
    if (!key) {
      showToast('ထွက်ရှိ ကုန်ချောပစ္စည်း အရင်ရွေးပါ');
      els.fProdOutputSelect?.focus();
      return;
    }
    const catItem = flatCatalog.find(x => x.key === key);
    if (!catItem) return;

    const qty = Math.max(0.1, Number(els.fProdOutputQty?.value) || 0);
    const existing = prodOutputItems.find(d => d.key === key);
    if (existing) {
      existing.qty = Number((existing.qty + qty).toFixed(2));
    } else {
      prodOutputItems.push({
        key: catItem.key,
        productId: catItem.productId,
        variantId: catItem.variantId,
        name: catItem.displayName,
        currentStock: catItem.currentStock,
        sellPrice: catItem.sellPrice,
        qty
      });
    }

    els.fProdOutputSelect.value = '';
    els.fProdOutputQty.value = 1;
    renderProdOutputItems();
  }

  function openNewPurchaseModal(preselectSupplierId = '', initialMode = 'supplier') {
    buildFlatCatalog();
    syncSupplierDropdowns();

    draftItems = [];
    payPreset = 'paid';
    els.fDate.value = getLocalTodayIso();
    els.fInvoiceNo.value = '';
    els.fNote.value = '';
    els.fDiscount.value = 0;
    els.fTransport.value = 0;
    els.fPaidNow.value = 0;
    els.fPayMethod.value = 'Cash';
    els.chkUpdateBuyPrice.checked = true;
    els.fProductSelect.value = '';
    els.fItemQty.value = 1;
    els.fItemCost.value = 0;
    els.fNewSupName.value = '';
    els.fNewSupPhone.value = '';
    els.inlineNewSupBox.classList.add('hidden');

    if (preselectSupplierId && suppliers.some(s => s.id === preselectSupplierId)) {
      els.fSupplierSelect.value = preselectSupplierId;
    } else if (suppliers.length === 1) {
      els.fSupplierSelect.value = suppliers[0].id;
    } else {
      els.fSupplierSelect.value = '';
    }

    // Reset self-production fields
    rawCostRows = [{ id: 'rc_' + Date.now(), label: 'ကုန်ကြမ်းစရိတ် စုစုပေါင်း', amount: '' }];
    prodOutputItems = [];
    if (els.fProdDate) els.fProdDate.value = getLocalTodayIso();
    if (els.fProdPayMethod) els.fProdPayMethod.value = 'Cash';
    if (els.fProdNote) els.fProdNote.value = '';
    if (els.fProdOutputSelect) els.fProdOutputSelect.value = '';
    if (els.fProdOutputQty) els.fProdOutputQty.value = 1;

    setEntryModeUI(preselectSupplierId ? 'supplier' : initialMode);
    els.modal.classList.add('open');
  }

  function addDraftItemFromPicker() {
    const key = els.fProductSelect.value;
    if (!key) {
      showToast('ကုန်ပစ္စည်း အရင်ရွေးပါ');
      els.fProductSelect.focus();
      return;
    }
    const catItem = flatCatalog.find(x => x.key === key);
    if (!catItem) return;

    const qty = Math.max(0.1, Number(els.fItemQty.value) || 0);
    const cost = Math.max(0, Number(els.fItemCost.value) || 0);

    const existing = draftItems.find(d => d.key === key);
    if (existing) {
      existing.qty = Number((existing.qty + qty).toFixed(2));
      if (cost > 0) existing.unitCost = cost;
    } else {
      draftItems.push({
        key: catItem.key,
        productId: catItem.productId,
        variantId: catItem.variantId,
        name: catItem.displayName,
        currentStock: catItem.currentStock,
        qty,
        unitCost: cost
      });
    }

    els.fProductSelect.value = '';
    els.fItemQty.value = 1;
    els.fItemCost.value = 0;
    renderDraftItems();
  }

  async function saveNewProductionBatch() {
    const cleanCosts = rawCostRows
      .map(r => ({
        label: String(r.label || 'ကုန်ကြမ်းစရိတ်').trim() || 'ကုန်ကြမ်းစရိတ်',
        amount: Math.max(0, Number(r.amount) || 0)
      }))
      .filter(r => r.amount > 0);

    const totalRaw = cleanCosts.reduce((s, r) => s + r.amount, 0);
    if (totalRaw <= 0) {
      showToast('ကုန်ကြမ်းစရိတ် ပမာဏ (MMK) ထည့်ပါ');
      els.rawCostList?.querySelector('.po-raw-amt')?.focus();
      return;
    }

    const validOutputs = prodOutputItems.filter(it => (Number(it.qty) || 0) > 0);
    if (!validOutputs.length) {
      showToast('ထွက်ရှိလာသော ကုန်ချောအထုပ် အနည်းဆုံး ၁ မျိုး ထည့်ပါ');
      els.fProdOutputSelect?.focus();
      return;
    }

    isSavingPurchase = true;
    try {
      const freshProducts = await ProductStore.getAll();
      const getCurrentBuyPrice = (productId, variantId) => {
        const prod = freshProducts.find(x => x.id === productId);
        if (!prod) return 0;
        if (variantId && prod.productType === 'variant' && Array.isArray(prod.variants)) {
          const v = prod.variants.find(vx => vx.id === variantId);
          if (v) return Math.max(0, Number(v.buyPrice) || 0);
        }
        return Math.max(0, Number(prod.buyPrice) || 0);
      };

      const { map } = computeProductionAllocations();
      const updateBuyPrice = Boolean(els.chkUpdateBuyPrice.checked);

      const itemsPayload = validOutputs.map(it => {
        const qty = Number(it.qty) || 0;
        const alloc = map.get(it.key) || { lineTotal: 0, unitCost: 0 };
        return {
          productId: it.productId,
          variantId: it.variantId || null,
          name: it.name,
          qty,
          unitCost: alloc.unitCost,
          effectiveUnitCost: alloc.unitCost,
          prevBuyPrice: getCurrentBuyPrice(it.productId, it.variantId),
          total: alloc.lineTotal
        };
      });

      const payload = {
        entryType: 'production',
        purchaseDate: els.fProdDate?.value || getLocalTodayIso(),
        invoiceNo: '',
        supplierId: '',
        supplierName: 'ကိုယ်တိုင်ထုတ်လုပ် / ကြော်လှော်',
        supplierPhone: '',
        rawCosts: cleanCosts,
        items: itemsPayload,
        subtotal: totalRaw,
        discount: 0,
        transportFee: 0,
        grandTotal: totalRaw,
        paidAmount: totalRaw,
        paymentMethod: els.fProdPayMethod?.value || 'Cash',
        stockAdded: true,
        updateBuyPrice,
        landedCostApplied: true,
        note: els.fProdNote?.value.trim() || ''
      };

      const savedBatch = await PurchaseStore.add(payload);

      try {
        products = await ProductStore.applyPurchaseStock(itemsPayload, {
          direction: 1,
          updateBuyPrice
        });
      } catch (stockErr) {
        try {
          await PurchaseStore.remove(savedBatch.id);
        } catch {}
        throw stockErr;
      }

      purchases = await PurchaseStore.getAll();
      buildFlatCatalog();
      syncSupplierDropdowns();
      renderTable();
      els.modal.classList.remove('open');
      showToast(updateBuyPrice
        ? 'ထုတ်လုပ်မှုသိမ်းပြီး Stock နှင့် အရင်းဈေးအသစ် Update လုပ်ပြီးပါပြီ'
        : 'ထုတ်လုပ်မှုသိမ်းပြီး ကုန်ချော Stock ပေါင်းထည့်ပြီးပါပြီ');
    } catch (err) {
      showToast(err?.message || 'ထုတ်လုပ်မှုမှတ်တမ်း သိမ်းဆည်းမရပါ');
    } finally {
      isSavingPurchase = false;
    }
  }

  async function saveNewPurchase(e) {
    e.preventDefault();
    if (isSavingPurchase) return;

    if (entryMode === 'production') {
      await saveNewProductionBatch();
      return;
    }

    if (!draftItems.length) {
      showToast('ဝယ်ယူမည့် ကုန်ပစ္စည်း အနည်းဆုံး ၁ မျိုး ထည့်ပါ');
      return;
    }

    let supplierId = els.fSupplierSelect.value;
    let supplierName = '';
    let supplierPhone = '';

    if (supplierId === NEW_SUP_VAL) {
      const newName = els.fNewSupName.value.trim();
      const newPhone = els.fNewSupPhone.value.trim();
      if (!newName) {
        showToast('Supplier အမည် ရိုက်ထည့်ပါ');
        els.fNewSupName.focus();
        return;
      }
      const savedSup = await SupplierStore.save({ name: newName, phone: newPhone });
      suppliers = await SupplierStore.getAll();
      supplierId = savedSup.id;
      supplierName = savedSup.name;
      supplierPhone = savedSup.phone;
    } else if (supplierId) {
      const found = suppliers.find(s => s.id === supplierId);
      supplierName = found ? found.name : '';
      supplierPhone = found ? found.phone : '';
    } else {
      showToast('Supplier ရွေးချယ်ပါ (သို့) အသစ်ထည့်ပါ');
      els.fSupplierSelect.focus();
      return;
    }

    const validDraft = draftItems.filter(it => (Number(it.qty) || 0) > 0);
    if (!validDraft.length) {
      showToast('အရေအတွက် 0 ထက်ကြီးသော ပစ္စည်း အနည်းဆုံး ၁ မျိုး ထည့်ပါ');
      return;
    }

    isSavingPurchase = true;
    try {
      const freshProducts = await ProductStore.getAll();
      const getCurrentBuyPrice = (productId, variantId) => {
        const prod = freshProducts.find(x => x.id === productId);
        if (!prod) return 0;
        if (variantId && prod.productType === 'variant' && Array.isArray(prod.variants)) {
          const v = prod.variants.find(vx => vx.id === variantId);
          if (v) return Math.max(0, Number(v.buyPrice) || 0);
        }
        return Math.max(0, Number(prod.buyPrice) || 0);
      };

      const t = calcDraftTotals();
      const updateBuyPrice = Boolean(els.chkUpdateBuyPrice.checked);
      const netFreightAdj = t.transport - t.discount;
      const totalQtySum = validDraft.reduce((s, it) => s + (Number(it.qty) || 0), 0);

      const itemsPayload = validDraft.map(it => {
        const qty = Number(it.qty) || 0;
        const unitCost = Number(it.unitCost) || 0;
        const lineTotal = Math.round(qty * unitCost);
        const share = t.subtotal > 0 ? (lineTotal / t.subtotal) : (totalQtySum > 0 ? (qty / totalQtySum) : 0);
        const landedLineTotal = Math.max(0, Math.round(lineTotal + netFreightAdj * share));
        const effectiveUnitCost = qty > 0 ? Math.round(landedLineTotal / qty) : unitCost;
        return {
          productId: it.productId,
          variantId: it.variantId || null,
          name: it.name,
          qty,
          unitCost,
          effectiveUnitCost,
          prevBuyPrice: getCurrentBuyPrice(it.productId, it.variantId),
          total: lineTotal
        };
      });

      const payload = {
        purchaseDate: els.fDate.value || getLocalTodayIso(),
        invoiceNo: els.fInvoiceNo.value.trim(),
        supplierId,
        supplierName,
        supplierPhone,
        items: itemsPayload,
        subtotal: t.subtotal,
        discount: t.discount,
        transportFee: t.transport,
        grandTotal: t.grandTotal,
        paidAmount: t.paidNow,
        paymentMethod: t.paidNow > 0 ? els.fPayMethod.value : 'Credit',
        stockAdded: true,
        updateBuyPrice,
        landedCostApplied: updateBuyPrice,
        note: els.fNote.value.trim()
      };

      // 1. Save purchase record first
      const savedPo = await PurchaseStore.add(payload);

      // 2. Increase inventory stock (+ update buyPrice if checked), rollback PO if this fails
      try {
        products = await ProductStore.applyPurchaseStock(itemsPayload, {
          direction: 1,
          updateBuyPrice
        });
      } catch (stockErr) {
        try {
          await PurchaseStore.remove(savedPo.id);
        } catch {}
        throw stockErr;
      }

      purchases = await PurchaseStore.getAll();
      buildFlatCatalog();
      syncSupplierDropdowns();
      renderTable();
      els.modal.classList.remove('open');
      showToast(t.due > 0
        ? `ကုန်အဝင် Stock ပေါင်းထည့်ပြီး Supplier အကြွေး ${formatShortMMK(t.due)} မှတ်ပြီးပါပြီ`
        : 'ဝယ်ယူမှုသိမ်းပြီး Stock အလိုအလျောက် ပေါင်းထည့်ပြီးပါပြီ');
    } catch (err) {
      showToast(err?.message || 'ဝယ်ယူမှု သိမ်းဆည်းမရပါ');
    } finally {
      isSavingPurchase = false;
    }
  }

  /* =======================================================
     VIEW DETAIL, SETTLE DEBT & DELETE
     ======================================================= */
  function openDetailModal(id) {
    const p = purchases.find(x => x.id === id);
    if (!p) return;
    activeDetailPo = p;
    const isProd = p.entryType === 'production';
    const st = isProd ? { cls: 'status-ok', text: 'လက်ငင်း' } : getStatusMeta(p.paymentStatus);

    els.detailTitle.textContent = isProd ? `ကိုယ်တိုင်ထုတ်လုပ် ${p.id}` : `ဝယ်ယူမှု ${p.id}`;
    els.btnDetailPay.classList.toggle('hidden', isProd || p.dueAmount <= 0);

    const itemsHtml = (p.items || []).map(i => `
      <div class="receipt-row">
        <span>${escapeHtml(i.name)} × ${i.qty} (@ ${formatShortMMK(i.unitCost)})</span>
        <strong>${formatMMK(i.total)}</strong>
      </div>
    `).join('');

    if (isProd) {
      const rawCostsHtml = (p.rawCosts || []).length
        ? `
          <div class="receipt-divider"></div>
          <div style="font-weight:700;color:var(--text-primary);margin-bottom:4px;">ကုန်ကြမ်း နှင့် ထုတ်လုပ်စရိတ်</div>
          ${p.rawCosts.map(rc => `
            <div class="receipt-row">
              <span>${escapeHtml(rc.label)}</span>
              <span>${formatMMK(rc.amount)}</span>
            </div>
          `).join('')}
        `
        : '';

      els.detailBody.innerHTML = `
        <div class="receipt-box">
          <div class="receipt-row"><span>အမျိုးအစား</span><span class="po-type-badge is-prod">ကိုယ်တိုင်ထုတ်လုပ်</span></div>
          <div class="receipt-row"><span>ထုတ်လုပ်ရက်</span><span>${escapeHtml(formatDisplayDate(p.purchaseDate))}</span></div>
          <div class="receipt-row"><span>ကုန်ကြမ်းရှင်းနည်း</span><span>${escapeHtml(p.paymentMethod || 'Cash')} (လက်ငင်း)</span></div>
          ${p.note ? `<div class="receipt-row"><span>မှတ်ချက်</span><span>${escapeHtml(p.note)}</span></div>` : ''}
          ${rawCostsHtml}
          <div class="receipt-divider"></div>
          <div style="font-weight:700;color:var(--text-primary);margin-bottom:4px;">ထွက်ရှိ ကုန်ချောများ (၁ ထုပ်အရင်း)</div>
          ${itemsHtml}
          <div class="receipt-divider"></div>
          <div class="receipt-row receipt-grand-row">
            <span>စုစုပေါင်း ကုန်ကြမ်းစရိတ်</span>
            <span>${formatMMK(p.grandTotal)}</span>
          </div>
          <div class="receipt-row"><span>အရင်းဈေး Update</span><span>${p.updateBuyPrice ? 'လုပ်ပြီး' : 'မလုပ်ပါ'}</span></div>
        </div>
      `;
      els.detailModal.classList.add('open');
      return;
    }

    const payHistoryHtml = (p.payments || []).length
      ? `
        <div class="receipt-divider"></div>
        <div style="font-weight:700;color:var(--text-primary);">ငွေပေးချေမှု မှတ်တမ်း</div>
        ${p.payments.map(pay => `
          <div class="receipt-row">
            <span>${escapeHtml(formatDisplayDate(pay.date))} · ${escapeHtml(pay.method)}${pay.note ? ' (' + escapeHtml(pay.note) + ')' : ''}</span>
            <strong class="net-pos">${formatMMK(pay.amount)}</strong>
          </div>
        `).join('')}
      `
      : '';

    els.detailBody.innerHTML = `
      <div class="receipt-box">
        <div class="receipt-row"><span>အခြေအနေ</span><span class="status-pill ${st.cls}"><span class="dot"></span><span>${st.text}</span></span></div>
        <div class="receipt-row"><span>ဝယ်ယူရက်</span><span>${escapeHtml(formatDisplayDate(p.purchaseDate))}</span></div>
        <div class="receipt-row"><span>Supplier</span><strong>${escapeHtml(p.supplierName)}</strong></div>
        ${p.supplierPhone ? `<div class="receipt-row"><span>ဖုန်း</span><span>${escapeHtml(p.supplierPhone)}</span></div>` : ''}
        ${p.invoiceNo ? `<div class="receipt-row"><span>ဒိုင်ဘောင်ချာ</span><span>#${escapeHtml(p.invoiceNo)}</span></div>` : ''}
        ${p.note ? `<div class="receipt-row"><span>မှတ်ချက်</span><span>${escapeHtml(p.note)}</span></div>` : ''}
        <div class="receipt-divider"></div>
        ${itemsHtml}
        <div class="receipt-divider"></div>
        <div class="receipt-row"><span>ပစ္စည်းဖိုး</span><span>${formatMMK(p.subtotal)}</span></div>
        ${p.discount > 0 ? `<div class="receipt-row"><span>လျှော့ဈေး</span><span>- ${formatMMK(p.discount)}</span></div>` : ''}
        ${p.transportFee > 0 ? `<div class="receipt-row"><span>ကားခ / ပို့ခ</span><span>${formatMMK(p.transportFee)}</span></div>` : ''}
        <div class="receipt-row receipt-grand-row">
          <span>စုစုပေါင်း</span>
          <span>${formatMMK(p.grandTotal)}</span>
        </div>
        <div class="receipt-row"><span>ပေးချေပြီး</span><strong class="net-pos">${formatMMK(p.paidAmount)}</strong></div>
        <div class="receipt-row"><span>ပေးရန်ကျန် (အကြွေး)</span><strong class="${p.dueAmount > 0 ? 'net-neg' : 'net-pos'}">${formatMMK(p.dueAmount)}</strong></div>
        ${payHistoryHtml}
      </div>
    `;
    els.detailModal.classList.add('open');
  }

  function openPayModal(id) {
    const p = purchases.find(x => x.id === id);
    if (!p || p.dueAmount <= 0) return;
    activePayPo = p;

    els.payModalTitle.textContent = `အကြွေးဆပ်ရန် (${p.id})`;
    els.payTargetId.value = p.id;
    els.paySummary.innerHTML = `
      <div><strong>${escapeHtml(p.supplierName)}</strong> (${escapeHtml(p.id)})</div>
      <div class="mt-4">စုစုပေါင်း: ${formatMMK(p.grandTotal)} · ပေးပြီး: ${formatMMK(p.paidAmount)}</div>
      <div class="mt-4 net-neg"><strong>ပေးရန်ကျန်: ${formatMMK(p.dueAmount)}</strong></div>
    `;
    els.fPayDate.value = getLocalTodayIso();
    els.fPayMethodModal.value = 'Cash';
    els.fPayAmountModal.value = p.dueAmount;
    els.fPayAmountModal.max = p.dueAmount;
    els.fPayNoteModal.value = '';
    els.payModal.classList.add('open');
    setTimeout(() => { els.fPayAmountModal.focus(); els.fPayAmountModal.select(); }, 60);
  }

  async function deletePurchase(id) {
    // Always load fresh purchases & products before checking stock reversal safety
    [purchases, products] = await Promise.all([
      PurchaseStore.getAll(),
      ProductStore.getAll()
    ]);
    buildFlatCatalog();

    const p = purchases.find(x => x.id === id);
    if (!p) return;

    const remaining = purchases.filter(x => x.id !== id);
    const hasItems = Array.isArray(p.items) && p.items.length > 0;

    // Prevent deleting a purchase whose stock has already been sold or deducted (avoids phantom stock on future refunds)
    if (hasItems && p.stockAdded && typeof ProductStore.checkPurchaseReversalShortages === 'function') {
      const shortages = await ProductStore.checkPurchaseReversalShortages(p.items);
      if (shortages.length > 0) {
        window.AppSound?.play('error');
        const detailLines = shortages
          .map(s => `• ${s.name}: ဝယ် ${s.purchasedQty} / လက်ရှိကျန် ${s.currentStock} (ရောင်း/သုံးပြီး ${s.soldOrUsedQty})`)
          .join('\n');
        alert(
          `⚠️ "${p.id}" ဝယ်ယူမှုဘောင်ချာထဲမှ ပစ္စည်းများကို ရောင်းချ/အသုံးပြုပြီးသား ဖြစ်နေ၍ ဖျက်ခွင့်မရှိပါ:\n\n` +
          `${detailLines}\n\n` +
          `(ရောင်းပြီးသား အဝယ်ဘောင်ချာကို ဖျက်ပါက လက်ကျန်စာရင်းနှင့် Refund စာရင်းများ မှားယွင်းနိုင်ပါသည်။)`
        );
        return;
      }
    }

    if (!confirm(`"${p.id} (${p.supplierName})" ဝယ်ယူမှုဘောင်ချာကို ဖျက်မှာ သေချာပါသလား?`)) return;

    let revertedBuyPrice = false;

    if (hasItems && p.stockAdded) {
      const msg = p.updateBuyPrice
        ? 'ဒီဝယ်ယူမှုကနေ ပေါင်းတိုးထားတဲ့ Stock ကို ပြန်နှုတ်ပြီး ပြောင်းထားတဲ့ ဝယ်ဈေးတွေကိုပါ မူလအတိုင်း ပြန်ပြောင်းမလား?'
        : 'ဒီဝယ်ယူမှုကနေ ပေါင်းတိုးထားတဲ့ ကုန်ပစ္စည်းလက်ကျန် (Stock) တွေကို ပြန်နှုတ်မလား?';
      if (confirm(msg)) {
        try {
          products = await ProductStore.applyPurchaseStock(p.items, { direction: -1, enforceStock: true });
        } catch (err) {
          window.AppSound?.play('error');
          alert(err?.message || 'ရောင်းပြီးသား ပစ္စည်းပါနေ၍ Stock ပြန်နှုတ်မရပါ');
          return;
        }
        if (p.updateBuyPrice) {
          products = await ProductStore.revertPurchaseBuyPrices(p, remaining);
          revertedBuyPrice = true;
        }
        buildFlatCatalog();
      } else if (p.updateBuyPrice && confirm('Stock မနှုတ်ပေမယ့် ဒီဝယ်ယူမှုက ပြောင်းထားတဲ့ ဝယ်ဈေးတွေကို မူလအတိုင်း ပြန်ပြောင်းမလား?')) {
        products = await ProductStore.revertPurchaseBuyPrices(p, remaining);
        revertedBuyPrice = true;
        buildFlatCatalog();
      }
    } else if (hasItems && p.updateBuyPrice) {
      if (confirm('ဒီဝယ်ယူမှုက ပြောင်းထားတဲ့ ဝယ်ဈေးတွေကို မူလအတိုင်း ပြန်ပြောင်းမလား?')) {
        products = await ProductStore.revertPurchaseBuyPrices(p, remaining);
        revertedBuyPrice = true;
        buildFlatCatalog();
      }
    }

    purchases = await PurchaseStore.remove(id);
    renderTable();
    showToast(revertedBuyPrice
      ? 'ဝယ်ယူမှုဖျက်ပြီး မူလဝယ်ဈေး ပြန်ပြောင်းပြီးပါပြီ'
      : 'ဝယ်ယူမှုမှတ်တမ်း ဖျက်လိုက်ပါပြီ');
  }

  function exportCsv() {
    const filtered = getFilteredPurchases();
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ ဝယ်ယူမှုမှတ်တမ်း မရှိပါ');
      return;
    }
    const headers = ['ID', 'Type', 'Date', 'SupplierInvoice', 'SourceOrSupplier', 'Phone', 'RawCosts', 'Items', 'Subtotal', 'Discount', 'TransportFee', 'GrandTotal', 'Paid', 'Due', 'Status', 'Note'];
    const rows = filtered.map(p => [
      p.id,
      p.entryType === 'production' ? 'Self-Production' : 'Supplier',
      p.purchaseDate,
      p.invoiceNo,
      p.supplierName,
      p.supplierPhone,
      (p.rawCosts || []).map(rc => `${rc.label}:${rc.amount}`).join('; '),
      (p.items || []).map(i => `${i.name} x${i.qty} @${i.unitCost}`).join('; '),
      p.subtotal,
      p.discount,
      p.transportFee,
      p.grandTotal,
      p.paidAmount,
      p.dueAmount,
      p.paymentStatus,
      p.note
    ]);
    const csv = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `purchases_${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.btnUnlock?.addEventListener('click', () => {
      window.AppSession?.requestAdminUnlock(syncAccessLock);
    });
    document.addEventListener('app:rolechange', syncAccessLock);

    els.btnNewPurchase?.addEventListener('click', () => openNewPurchaseModal(''));

    els.btnToggleFilter?.addEventListener('click', () => {
      const open = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(open));
    });

    els.searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
    els.supplierFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.datePreset.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.btnExportCsv.addEventListener('click', exportCsv);

    els.quickFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.deli-chip');
      if (!btn) return;
      quickFilter = btn.dataset.qfilter;
      els.quickFilters.querySelectorAll('.deli-chip').forEach(b => b.classList.toggle('active', b === btn));
      currentPage = 1;
      renderTable();
    });

    els.btnPrevPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
    els.btnNextPage.addEventListener('click', () => { currentPage++; renderTable(); });

    // Table Row Actions
    els.tableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-po-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-po-id]');
      if (!tr) return;
      const id = tr.dataset.poId;
      const act = btn.dataset.poAction;
      if (act === 'view') openDetailModal(id);
      else if (act === 'pay') openPayModal(id);
      else if (act === 'delete') deletePurchase(id);
    });

    // Mode Switcher inside Stock-In Modal
    els.entryModeGroup?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-po-mode]');
      if (!btn) return;
      setEntryModeUI(btn.dataset.poMode);
    });

    // Self-Production: Raw Cost Rows & Quick Chips
    els.btnAddRawCostRow?.addEventListener('click', () => addRawCostRow(''));

    els.rawCostChips?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cost-label]');
      if (!chip) return;
      addRawCostRow(chip.dataset.costLabel);
    });

    els.rawCostList?.addEventListener('click', (e) => {
      if (!e.target.closest('[data-raw-rm]')) return;
      const row = e.target.closest('.po-raw-cost-row');
      if (!row) return;
      rawCostRows = rawCostRows.filter(r => r.id !== row.dataset.rawId);
      renderRawCostRows();
    });

    els.rawCostList?.addEventListener('input', (e) => {
      const row = e.target.closest('.po-raw-cost-row');
      if (!row) return;
      const rc = rawCostRows.find(r => r.id === row.dataset.rawId);
      if (!rc) return;
      if (e.target.classList.contains('po-raw-label')) {
        rc.label = e.target.value;
      } else if (e.target.classList.contains('po-raw-amt')) {
        rc.amount = e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0);
        updateRawCostTotalUI();
      }
    });

    // Self-Production: Finished Goods Output Picker & List
    els.fProdOutputSelect?.addEventListener('change', () => {
      if (els.fProdOutputSelect.value) {
        els.fProdOutputQty?.focus();
        els.fProdOutputQty?.select();
      }
    });

    els.btnProdAddOutput?.addEventListener('click', addProdOutputFromPicker);

    els.prodOutputList?.addEventListener('click', (e) => {
      if (!e.target.closest('[data-out-rm]')) return;
      const row = e.target.closest('.po-prod-out-row');
      if (!row) return;
      prodOutputItems = prodOutputItems.filter(d => d.key !== row.dataset.outKey);
      renderProdOutputItems();
    });

    els.prodOutputList?.addEventListener('input', (e) => {
      if (!e.target.classList.contains('po-out-qty')) return;
      const row = e.target.closest('.po-prod-out-row');
      if (!row) return;
      const item = prodOutputItems.find(d => d.key === row.dataset.outKey);
      if (!item) return;
      item.qty = Math.max(0, Number(e.target.value) || 0);
      // Update all unit costs live without losing focus on active input
      const { map } = computeProductionAllocations();
      els.prodOutputList.querySelectorAll('.po-prod-out-row').forEach(rEl => {
        const it = prodOutputItems.find(x => x.key === rEl.dataset.outKey);
        if (!it) return;
        const alloc = map.get(it.key) || { lineTotal: 0, unitCost: 0 };
        const nextStock = Number((it.currentStock + (Number(it.qty) || 0)).toFixed(2));
        const stEl = rEl.querySelector('.product-sku strong');
        const costEl = rEl.querySelector('.po-unit-cost-val');
        const mEl = rEl.querySelector('.po-margin-pill');
        if (stEl) stEl.textContent = String(nextStock);
        if (costEl) costEl.textContent = `MMK ${formatShortMMK(alloc.unitCost)}`;
        if (mEl && (Number(it.sellPrice) || 0) > 0 && alloc.unitCost > 0) {
          const sell = Number(it.sellPrice);
          const prof = sell - alloc.unitCost;
          const pct = Math.round((prof / sell) * 100);
          mEl.textContent = `ရောင်း ${formatShortMMK(sell)} · မြတ် ${prof >= 0 ? '+' : ''}${formatShortMMK(prof)} (${pct}%)`;
          mEl.classList.toggle('net-pos', prof >= 0);
          mEl.classList.toggle('net-neg', prof < 0);
        }
      });
    });

    // New Purchase Modal: Inline Supplier toggle
    els.fSupplierSelect.addEventListener('change', () => {
      const isNew = els.fSupplierSelect.value === NEW_SUP_VAL;
      els.inlineNewSupBox.classList.toggle('hidden', !isNew);
      if (isNew) els.fNewSupName.focus();
    });

    // Auto-fill current buyPrice when product selected
    els.fProductSelect.addEventListener('change', () => {
      const item = flatCatalog.find(x => x.key === els.fProductSelect.value);
      if (item) {
        els.fItemCost.value = item.buyPrice || 0;
        els.fItemQty.focus();
        els.fItemQty.select();
      }
    });

    els.btnAddItem.addEventListener('click', addDraftItemFromPicker);

    // Inline Edit & Remove inside Draft Items List
    els.itemsList.addEventListener('click', (e) => {
      if (!e.target.closest('[data-draft-rm]')) return;
      const row = e.target.closest('.po-draft-row');
      if (!row) return;
      draftItems = draftItems.filter(d => d.key !== row.dataset.draftKey);
      renderDraftItems();
    });

    els.itemsList.addEventListener('input', (e) => {
      const row = e.target.closest('.po-draft-row');
      if (!row) return;
      const item = draftItems.find(d => d.key === row.dataset.draftKey);
      if (!item) return;
      if (e.target.classList.contains('po-draft-qty')) {
        item.qty = Math.max(0, Number(e.target.value) || 0);
      } else if (e.target.classList.contains('po-draft-cost')) {
        item.unitCost = Math.max(0, Number(e.target.value) || 0);
      }
      const lineTotal = Math.round(item.qty * item.unitCost);
      const nextStock = Number((item.currentStock + item.qty).toFixed(2));
      const totalEl = row.querySelector('.po-draft-total strong');
      const stockEl = row.querySelector('.product-sku strong');
      if (totalEl) totalEl.textContent = formatShortMMK(lineTotal);
      if (stockEl) stockEl.textContent = String(nextStock);
      renderDraftTotals();
    });

    // Totals & Payment Presets
    [els.fDiscount, els.fTransport].forEach(el => {
      el.addEventListener('focus', () => el.select());
      el.addEventListener('input', renderDraftTotals);
    });

    els.payPresets.addEventListener('click', (e) => {
      const btn = e.target.closest('.pay-preset-btn');
      if (!btn) return;
      payPreset = btn.dataset.preset;
      if (payPreset === 'partial') {
        const t = calcDraftTotals();
        els.fPaidNow.value = Math.round(t.grandTotal / 2);
        renderDraftTotals();
        setTimeout(() => { els.fPaidNow.focus(); els.fPaidNow.select(); }, 30);
      } else {
        renderDraftTotals();
      }
    });

    els.fPaidNow.addEventListener('focus', () => els.fPaidNow.select());
    els.fPaidNow.addEventListener('input', () => {
      payPreset = 'custom';
      renderDraftTotals();
    });

    els.form.addEventListener('submit', saveNewPurchase);

    // Detail Modal -> Pay button
    els.btnDetailPay.addEventListener('click', () => {
      if (!activeDetailPo) return;
      els.detailModal.classList.remove('open');
      openPayModal(activeDetailPo.id);
    });

    // Pay Debt Modal
    els.btnPayFull.addEventListener('click', () => {
      if (activePayPo) els.fPayAmountModal.value = activePayPo.dueAmount;
    });

    els.payForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!activePayPo) return;
      const amt = Math.max(0, Number(els.fPayAmountModal.value) || 0);
      if (amt <= 0) {
        showToast('ဆပ်မည့်ငွေပမာဏ ထည့်ပါ');
        return;
      }
      if (amt > activePayPo.dueAmount) {
        showToast(`ပေးရန်ကျန်ငွေ (${formatShortMMK(activePayPo.dueAmount)}) ထက် မပိုရပါ`);
        return;
      }
      await PurchaseStore.recordPayment(activePayPo.id, {
        date: els.fPayDate.value || getLocalTodayIso(),
        amount: amt,
        method: els.fPayMethodModal.value,
        note: els.fPayNoteModal.value.trim()
      });
      purchases = await PurchaseStore.getAll();
      els.payModal.classList.remove('open');
      renderTable();
      showToast('Supplier အကြွေးဆပ်မှတ်သားပြီးပါပြီ');
    });

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    [els.modal, els.detailModal, els.payModal].forEach(m => {
      m?.addEventListener('click', (e) => {
        if (e.target === m) m.classList.remove('open');
      });
    });
  }

  async function init() {
    bindEvents();
    syncAccessLock();
    [products, suppliers, purchases] = await Promise.all([
      ProductStore.getAll(),
      SupplierStore.getAll(),
      PurchaseStore.getAll()
    ]);
    buildFlatCatalog();
    syncSupplierDropdowns();
    renderTable();

    // Auto-open New Purchase Modal if navigated from Suppliers page (?supplier=ID)
    const params = new URLSearchParams(window.location.search);
    const preSup = params.get('supplier');
    if (preSup) {
      openNewPurchaseModal(preSup);
    }

    window.addEventListener('storage', async (e) => {
      if (e.key === 'pos_products_v3') {
        products = await ProductStore.getAll();
        buildFlatCatalog();
      } else if (e.key === 'pos_purchases_v1') {
        purchases = await PurchaseStore.getAll();
        renderTable();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
