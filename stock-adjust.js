/**
 * =========================================================
 * STOCK ADJUSTMENT & REPACK CONTROLLER (stock-adjust.js)
 * - Deduct Stock (Waste / Expired / Home Use / Lost / Audit) with cost tracking
 * - Add Stock (Audit Surplus / Found)
 * - Repack / Convert Bulk Product -> Multiple Smaller Variant Packs atomically
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 12;
  let products = [];
  let flatCatalog = [];
  let adjusts = [];
  let adjustType = 'deduct'; // 'deduct' | 'add'
  let repackTargets = []; // { key, productId, variantId, name, currentStock, unitCost, qty }
  let quickFilter = 'all';
  let currentPage = 1;
  let toastTimer = null;

  const els = {
    btnOpenAdjust: document.getElementById('btnOpenAdjustModal'),
    btnOpenRepack: document.getElementById('btnOpenRepackModal'),

    kpiTotal: document.getElementById('kpiAdjTotal'),
    subCount: document.getElementById('subAdjCount'),
    kpiWasteVal: document.getElementById('kpiAdjWasteVal'),
    subWasteCount: document.getElementById('subAdjWasteCount'),
    kpiRepack: document.getElementById('kpiAdjRepack'),
    kpiAddCount: document.getElementById('kpiAdjAddCount'),

    filterCard: document.getElementById('adjFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleAdjFilter'),
    filterSummary: document.getElementById('adjFilterSummary'),
    searchInput: document.getElementById('adjSearchInput'),
    quickFilters: document.getElementById('adjQuickFilters'),
    datePreset: document.getElementById('adjDatePreset'),
    btnExportCsv: document.getElementById('btnExportAdjCsv'),

    tableBody: document.getElementById('adjTableBody'),
    countText: document.getElementById('adjCountText'),
    pageInfoText: document.getElementById('adjPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevAdjPage'),
    btnNextPage: document.getElementById('btnNextAdjPage'),

    // Adjust Modal
    adjustModal: document.getElementById('adjustModal'),
    adjustForm: document.getElementById('adjustForm'),
    adjTypeSegment: document.getElementById('adjTypeSegment'),
    fAdjProduct: document.getElementById('fAdjProduct'),
    fAdjQty: document.getElementById('fAdjQty'),
    fAdjDate: document.getElementById('fAdjDate'),
    fAdjReason: document.getElementById('fAdjReason'),
    fAdjNote: document.getElementById('fAdjNote'),
    adjPreviewBox: document.getElementById('adjPreviewBox'),
    adjPreviewLabel: document.getElementById('adjPreviewLabel'),
    adjPreviewVal: document.getElementById('adjPreviewVal'),

    // Repack Modal
    repackModal: document.getElementById('repackModal'),
    repackForm: document.getElementById('repackForm'),
    fRepackDate: document.getElementById('fRepackDate'),
    fRepackNote: document.getElementById('fRepackNote'),
    fRepackSource: document.getElementById('fRepackSource'),
    fRepackSourceQty: document.getElementById('fRepackSourceQty'),
    txtRepackSourceAfter: document.getElementById('txtRepackSourceAfter'),
    fRepackTargetSelect: document.getElementById('fRepackTargetSelect'),
    fRepackTargetQty: document.getElementById('fRepackTargetQty'),
    btnAddRepackTarget: document.getElementById('btnAddRepackTarget'),
    repackTargetsList: document.getElementById('repackTargetsList'),

    toast: document.getElementById('toast')
  };

  function getLocalTodayIso() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function daysAgo(iso) {
    if (!iso) return 0;
    const d = new Date(iso + 'T00:00:00');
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
            buyPrice: Number(v.buyPrice) || 0
          });
        });
      } else {
        out.push({
          key: p.id,
          productId: p.id,
          variantId: null,
          displayName: p.name,
          currentStock: Number(p.stock) || 0,
          buyPrice: Number(p.buyPrice) || 0
        });
      }
    });
    flatCatalog = out;

    const optsHtml = flatCatalog.map(it =>
      `<option value="${escapeHtml(it.key)}">${escapeHtml(it.displayName)} — လက်ကျန် ${it.currentStock}</option>`
    ).join('');

    els.fAdjProduct.innerHTML = '<option value="">ကုန်ပစ္စည်း ရွေးပါ...</option>' + optsHtml;
    els.fRepackSource.innerHTML = '<option value="">မူရင်းပစ္စည်း ရွေးပါ...</option>' + optsHtml;
    els.fRepackTargetSelect.innerHTML = '<option value="">ရရှိမည့် အထုပ်ခွဲ / ပစ္စည်း ရွေးပါ...</option>' + optsHtml;
  }

  function syncReasonDropdown() {
    const list = (StockAdjustStore.REASONS && StockAdjustStore.REASONS[adjustType]) || ['အခြား'];
    els.fAdjReason.innerHTML = list.map(r => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
  }

  /* =======================================================
     TABLE & KPI RENDERING
     ======================================================= */
  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (quickFilter === 'deduct') parts.push('နှုတ် / အလေအလွင့်');
    else if (quickFilter === 'add') parts.push('ပေါင်းထည့်');
    else if (quickFilter === 'repack') parts.push('အထုပ်ခွဲ / ပြန်ထုပ်');
    if (els.datePreset.value === 'TODAY') parts.push('ယနေ့');
    else if (els.datePreset.value === '7DAYS') parts.push('၇ ရက်');
    else if (els.datePreset.value === '30DAYS') parts.push('၃၀ ရက်');
    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);
    els.filterSummary.textContent = parts.length ? parts.join(' · ') : 'အားလုံး';
  }

  function getFilteredAdjusts() {
    const q = els.searchInput.value.trim().toLowerCase();
    const preset = els.datePreset.value;
    const today = getLocalTodayIso();

    return adjusts.filter(a => {
      if (quickFilter !== 'all' && a.type !== quickFilter) return false;
      if (preset === 'TODAY' && a.date !== today) return false;
      if (preset === '7DAYS' && daysAgo(a.date) > 7) return false;
      if (preset === '30DAYS' && daysAgo(a.date) > 30) return false;
      if (q) {
        const names = (a.items || []).map(i => i.name).join(' ');
        const hay = [a.id, a.reason, a.note, a.createdBy, names].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderKpis() {
    const deducts = adjusts.filter(a => a.type === 'deduct');
    const adds = adjusts.filter(a => a.type === 'add');
    const repacks = adjusts.filter(a => a.type === 'repack');
    const wasteTotal = deducts.reduce((s, a) => s + (Number(a.costImpact) || 0), 0);

    els.kpiTotal.textContent = String(adjusts.length);
    els.subCount.textContent = `နှုတ် ${deducts.length} · ပေါင်း ${adds.length} · ပြန်ထုပ် ${repacks.length}`;
    els.kpiWasteVal.textContent = formatMMK(wasteTotal);
    els.subWasteCount.textContent = `နှုတ်ခြင်း ${deducts.length} ကြိမ် (ဝယ်ဈေးဖြင့်)`;
    els.kpiRepack.textContent = String(repacks.length);
    els.kpiAddCount.textContent = String(adds.length);
  }

  function renderTable() {
    updateFilterSummary();
    renderKpis();

    const filtered = getFilteredAdjusts();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.countText.textContent = `${total} မှတ်တမ်း`;
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = '<tr><td colspan="5" class="empty-state">Stock ညှိ / ပြန်ထုပ် မှတ်တမ်း မရှိသေးပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(a => {
      const badgeHtml = a.type === 'deduct'
        ? '<span class="status-pill status-out"><span class="dot"></span><span>− Stock နှုတ်</span></span>'
        : a.type === 'add'
          ? '<span class="status-pill status-ok"><span class="dot"></span><span>+ Stock ပေါင်း</span></span>'
          : '<span class="status-pill status-low"><span class="dot"></span><span>⇄ အထုပ်ခွဲ/ပြန်ထုပ်</span></span>';

      const itemsHtml = (a.items || []).map(it => {
        const cls = it.delta < 0 ? 'net-neg' : 'net-pos';
        const sign = it.delta > 0 ? '+' : '';
        return `
          <div class="adj-item-line">
            <strong class="${cls}">${sign}${it.delta}</strong>
            <span>${escapeHtml(it.name)}</span>
            <span class="product-sku">(${it.beforeStock} → ${it.afterStock})</span>
          </div>
        `;
      }).join('');

      const costCell = a.type === 'deduct' && a.costImpact > 0
        ? `<div class="price-sell net-neg">-MMK ${formatShortMMK(a.costImpact)}</div>`
        : `<span class="product-sku">-</span>`;

      return `
        <tr data-adj-id="${escapeHtml(a.id)}" class="${a.type === 'deduct' ? 'row-overdue' : ''}">
          <td>
            <div class="order-date-main">${escapeHtml(formatDisplayDate(a.date))}</div>
            <div class="product-sku">${escapeHtml(a.id)} · ${escapeHtml(a.createdBy)}</div>
          </td>
          <td>
            ${badgeHtml}
            <div class="order-cust-name mt-4">${escapeHtml(a.reason)}</div>
            ${a.note ? `<div class="product-sku">${escapeHtml(a.note)}</div>` : ''}
          </td>
          <td><div class="adj-items-stack">${itemsHtml}</div></td>
          <td class="text-right admin-only-col">${costCell}</td>
          <td class="text-right">
            <button class="icon-btn danger" type="button" title="မှတ်တမ်းဖျက်ရန်" data-adj-del="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                <path d="M10 11v6"></path>
                <path d="M14 11v6"></path>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
              </svg>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  /* =======================================================
     ADJUST MODAL LOGIC
     ======================================================= */
  function updateAdjustPreview() {
    const it = flatCatalog.find(x => x.key === els.fAdjProduct.value);
    const qty = Math.max(0, Number(els.fAdjQty.value) || 0);
    els.adjPreviewBox.classList.remove('is-pos', 'is-neg', 'is-zero');

    if (!it || qty <= 0) {
      els.adjPreviewBox.classList.add('is-zero');
      els.adjPreviewLabel.textContent = 'လက်ကျန်ပြောင်းလဲမှု';
      els.adjPreviewVal.textContent = '-';
      return;
    }

    if (adjustType === 'deduct') {
      const actualQty = Math.min(it.currentStock, qty);
      const after = Math.max(0, Number((it.currentStock - actualQty).toFixed(2)));
      const cost = Math.round(actualQty * it.buyPrice);
      els.adjPreviewBox.classList.add('is-neg');
      els.adjPreviewLabel.textContent = qty > it.currentStock
        ? `လက်ကျန်: ${it.currentStock} → 0 (တကယ်နှုတ် ${actualQty})`
        : `လက်ကျန်: ${it.currentStock} → ${after}`;
      els.adjPreviewVal.textContent = cost > 0 ? `တန်ဖိုး -MMK ${formatShortMMK(cost)}` : `−${actualQty}`;
    } else {
      const after = Math.max(0, Number((it.currentStock + qty).toFixed(2)));
      els.adjPreviewBox.classList.add('is-pos');
      els.adjPreviewLabel.textContent = `လက်ကျန်: ${it.currentStock} → ${after}`;
      els.adjPreviewVal.textContent = `+${qty}`;
    }
  }

  function openAdjustModal() {
    buildFlatCatalog();
    adjustType = 'deduct';
    els.adjTypeSegment.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.adjType === 'deduct');
    });
    syncReasonDropdown();
    els.fAdjProduct.value = '';
    els.fAdjQty.value = 1;
    els.fAdjDate.value = getLocalTodayIso();
    els.fAdjNote.value = '';
    updateAdjustPreview();
    els.adjustModal.classList.add('open');
  }

  async function saveAdjustForm(e) {
    e.preventDefault();
    const selectedKey = els.fAdjProduct.value;
    products = await ProductStore.getAll();
    buildFlatCatalog();
    els.fAdjProduct.value = selectedKey;

    const it = flatCatalog.find(x => x.key === selectedKey);
    if (!it) {
      showToast('ကုန်ပစ္စည်း ရွေးချယ်ပါ');
      return;
    }
    const qty = Math.max(0, Number(els.fAdjQty.value) || 0);
    if (qty <= 0) {
      showToast('အရေအတွက် မှန်ကန်စွာ ထည့်ပါ');
      return;
    }
    let actualQty = qty;
    if (adjustType === 'deduct') {
      if (it.currentStock <= 0) {
        showToast('လက်ကျန် 0 ဖြစ်နေသောကြောင့် ထပ်နှုတ်မရပါ');
        return;
      }
      if (qty > it.currentStock) {
        if (!confirm(`လက်ကျန် (${it.currentStock}) ပဲ ရှိသောကြောင့် ${it.currentStock} ခုသာ နှုတ်ပြီး လက်ကျန် 0 ဖြစ်သွားပါမည်။ ဆက်လုပ်မလား?`)) {
          return;
        }
        actualQty = it.currentStock;
      }
    }

    const delta = adjustType === 'deduct' ? -actualQty : actualQty;
    const afterStock = Math.max(0, Number((it.currentStock + delta).toFixed(2)));
    const costImpact = adjustType === 'deduct' ? Math.round(actualQty * it.buyPrice) : 0;

    try {
      products = await ProductStore.applyStockDeltas([{
        productId: it.productId,
        variantId: it.variantId,
        name: it.displayName,
        delta
      }], { enforceStock: adjustType === 'deduct' });
    } catch (err) {
      window.AppSound?.play('error');
      showToast(err?.message || 'လက်ကျန်မလောက်ပါ');
      return;
    }

    await StockAdjustStore.add({
      date: els.fAdjDate.value || getLocalTodayIso(),
      type: adjustType,
      reason: els.fAdjReason.value || 'စာရင်းညှိ',
      note: els.fAdjNote.value.trim(),
      costImpact,
      items: [{
        productId: it.productId,
        variantId: it.variantId,
        name: it.displayName,
        delta,
        beforeStock: it.currentStock,
        afterStock,
        unitCost: it.buyPrice
      }]
    });

    adjusts = await StockAdjustStore.getAll();
    buildFlatCatalog();
    renderTable();
    els.adjustModal.classList.remove('open');
    showToast(adjustType === 'deduct' ? 'Stock နှုတ်ပြီး မှတ်တမ်းတင်ပြီးပါပြီ' : 'Stock ပေါင်းထည့်ပြီး မှတ်တမ်းတင်ပြီးပါပြီ');
  }

  /* =======================================================
     REPACK MODAL LOGIC (Bulk -> Smaller Packs)
     ======================================================= */
  function updateRepackSourcePreview() {
    const src = flatCatalog.find(x => x.key === els.fRepackSource.value);
    const qty = Math.max(0, Number(els.fRepackSourceQty.value) || 0);
    if (!src) {
      els.txtRepackSourceAfter.textContent = '-';
      return;
    }
    if (qty > src.currentStock) {
      els.txtRepackSourceAfter.textContent = `လက်ကျန်မလောက် (${src.currentStock} ပဲရှိ)`;
      els.txtRepackSourceAfter.classList.add('net-neg');
    } else {
      const after = Math.max(0, Number((src.currentStock - qty).toFixed(2)));
      els.txtRepackSourceAfter.textContent = `${src.currentStock} → ${after}`;
      els.txtRepackSourceAfter.classList.remove('net-neg');
    }
  }

  function renderRepackTargets() {
    if (!repackTargets.length) {
      els.repackTargetsList.innerHTML = '<div class="cart-empty-box">ပြန်ထုပ်ရရှိမည့် အထုပ်ခွဲ / ပစ္စည်း မထည့်ရသေးပါ။</div>';
      return;
    }
    els.repackTargetsList.innerHTML = repackTargets.map(t => {
      const after = Number((t.currentStock + (Number(t.qty) || 0)).toFixed(2));
      return `
        <div class="po-draft-row" data-rtarget-key="${escapeHtml(t.key)}">
          <div class="po-draft-top">
            <div>
              <div class="cart-item-name">${escapeHtml(t.name)}</div>
              <div class="product-sku">လက်ကျန်: ${t.currentStock} → <strong class="net-pos">${after}</strong></div>
            </div>
            <button type="button" class="cart-item-remove" data-rtarget-rm="true">&times;</button>
          </div>
          <div class="form-row-2">
            <div>
              <span class="mini-label">ရရှိမည့် အရေအတွက်</span>
              <input type="number" class="tier-input rtarget-qty-input" min="0.1" step="any" value="${t.qty}" />
            </div>
            <div class="po-draft-total">
              <span class="mini-label">ပေါင်းတိုးမည်</span>
              <strong class="net-pos">+${t.qty}</strong>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function openRepackModal() {
    buildFlatCatalog();
    repackTargets = [];
    els.fRepackDate.value = getLocalTodayIso();
    els.fRepackNote.value = '';
    els.fRepackSource.value = '';
    els.fRepackSourceQty.value = 1;
    els.fRepackTargetSelect.value = '';
    els.fRepackTargetQty.value = 10;
    updateRepackSourcePreview();
    renderRepackTargets();
    els.repackModal.classList.add('open');
  }

  function addRepackTarget() {
    const key = els.fRepackTargetSelect.value;
    if (!key) {
      showToast('ရရှိမည့် ပစ္စည်း / အထုပ်ခွဲ အရင်ရွေးပါ');
      return;
    }
    if (key === els.fRepackSource.value) {
      showToast('မူရင်းပစ္စည်းနှင့် တူညီနေပါသည် — အခြားအထုပ်ခွဲကို ရွေးပါ');
      return;
    }
    const cat = flatCatalog.find(x => x.key === key);
    if (!cat) return;
    const qty = Math.max(0.1, Number(els.fRepackTargetQty.value) || 0);
    const existing = repackTargets.find(t => t.key === key);
    if (existing) {
      existing.qty = Number((existing.qty + qty).toFixed(2));
    } else {
      repackTargets.push({
        key: cat.key,
        productId: cat.productId,
        variantId: cat.variantId,
        name: cat.displayName,
        currentStock: cat.currentStock,
        unitCost: cat.buyPrice,
        qty
      });
    }
    els.fRepackTargetSelect.value = '';
    renderRepackTargets();
  }

  async function saveRepackForm(e) {
    e.preventDefault();
    const srcKey = els.fRepackSource.value;
    products = await ProductStore.getAll();
    buildFlatCatalog();
    els.fRepackSource.value = srcKey;

    const src = flatCatalog.find(x => x.key === srcKey);
    if (!src) {
      showToast('ဖောက်ယူမည့် မူရင်းပစ္စည်း ရွေးပါ');
      return;
    }
    const srcQty = Math.max(0, Number(els.fRepackSourceQty.value) || 0);
    if (srcQty <= 0) {
      showToast('ဖောက်ယူမည့် အရေအတွက် ထည့်ပါ');
      return;
    }
    const validTargets = repackTargets
      .filter(t => (Number(t.qty) || 0) > 0)
      .map(t => {
        const freshTarget = flatCatalog.find(x => x.key === t.key);
        return freshTarget
          ? { ...t, currentStock: freshTarget.currentStock, unitCost: freshTarget.buyPrice, name: freshTarget.displayName }
          : t;
      });

    if (!validTargets.length) {
      showToast('ပြန်ထုပ်ရရှိမည့် အထုပ်ခွဲ (အရေအတွက် > 0) အနည်းဆုံး ၁ ခု ထည့်ပါ');
      return;
    }
    if (validTargets.some(t => t.key === src.key)) {
      showToast('မူရင်းပစ္စည်းနှင့် ရရှိမည့်အထုပ်ခွဲ တူညီနေပါသည်');
      return;
    }
    if (src.currentStock <= 0) {
      showToast(`"${src.displayName}" လက်ကျန် 0 ဖြစ်နေသောကြောင့် ဖောက်ယူမရပါ`);
      return;
    }
    if (srcQty > src.currentStock) {
      showToast(`မူရင်းလက်ကျန် (${src.currentStock}) ထက် ပိုဖောက်ယူမရပါ — လက်ကျန်အရင်ထည့်ပြီးမှ ပြန်ထုပ်ပါ`);
      els.fRepackSourceQty.focus();
      els.fRepackSourceQty.select();
      return;
    }

    const deltas = [
      { productId: src.productId, variantId: src.variantId, name: src.displayName, delta: -srcQty },
      ...validTargets.map(t => ({ productId: t.productId, variantId: t.variantId, name: t.name, delta: Number(t.qty) || 0 }))
    ];

    const recordItems = [
      {
        productId: src.productId,
        variantId: src.variantId,
        name: src.displayName,
        delta: -srcQty,
        beforeStock: src.currentStock,
        afterStock: Math.max(0, Number((src.currentStock - srcQty).toFixed(2))),
        unitCost: src.buyPrice
      },
      ...validTargets.map(t => ({
        productId: t.productId,
        variantId: t.variantId,
        name: t.name,
        delta: Number(t.qty) || 0,
        beforeStock: t.currentStock,
        afterStock: Number((t.currentStock + (Number(t.qty) || 0)).toFixed(2)),
        unitCost: t.unitCost
      }))
    ];

    try {
      products = await ProductStore.applyStockDeltas(deltas, { enforceStock: true });
    } catch (err) {
      window.AppSound?.play('error');
      showToast(err?.message || 'မူရင်းလက်ကျန် မလောက်ပါ');
      return;
    }

    await StockAdjustStore.add({
      date: els.fRepackDate.value || getLocalTodayIso(),
      type: 'repack',
      reason: 'အထုပ်ခွဲ / ပြန်ထုပ်',
      note: els.fRepackNote.value.trim(),
      costImpact: 0,
      items: recordItems
    });

    adjusts = await StockAdjustStore.getAll();
    buildFlatCatalog();
    renderTable();
    els.repackModal.classList.remove('open');
    showToast('အထုပ်ခွဲ / ပြန်ထုပ်ပြီး Stock ပြောင်းလဲပြီးပါပြီ');
  }

  async function deleteAdjust(id) {
    [adjusts, products] = await Promise.all([
      StockAdjustStore.getAll(),
      ProductStore.getAll()
    ]);
    buildFlatCatalog();

    const rec = adjusts.find(a => a.id === id);
    if (!rec) return;
    if (!confirm(`"${rec.id} (${rec.reason})" မှတ်တမ်းကို ဖျက်မှာ သေချာပါသလား?`)) return;

    if ((rec.items || []).length) {
      if (confirm('ဒီမှတ်တမ်းက ပြောင်းလဲထားတဲ့ Stock အရေအတွက်တွေကို မူလအတိုင်း ပြန်ပြောင်း (Revert) မလား?')) {
        const reverseDeltas = rec.items.map(it => {
          const actualDelta = (it.beforeStock !== undefined && it.afterStock !== undefined)
            ? Number((Number(it.afterStock) - Number(it.beforeStock)).toFixed(2))
            : (Number(it.delta) || 0);
          return {
            productId: it.productId,
            variantId: it.variantId,
            name: it.name,
            delta: -actualDelta
          };
        });

        try {
          // Strict atomic validation prevents Phantom Stock when repacked/added items were already sold
          products = await ProductStore.applyStockDeltas(reverseDeltas, { enforceStock: true });
          buildFlatCatalog();
        } catch (err) {
          window.AppSound?.play('error');
          if (err && err.code === 'INSUFFICIENT_STOCK' && Array.isArray(err.shortages) && err.shortages.length) {
            const lines = err.shortages
              .map(s => `• ${s.name}: ပြန်နှုတ်ရန် ${s.requiredQty} / လက်ရှိကျန် ${s.currentStock} (ရောင်း/သုံးပြီး ${s.shortQty})`)
              .join('\n');
            alert(
              `⚠️ "${rec.id} (${rec.reason})" မှတ်တမ်းမှ ပေါင်းတိုးထားသော ပစ္စည်းများကို ရောင်းချ/အသုံးပြုပြီးသား ဖြစ်နေ၍ Stock ပြန်ပြောင်း (Revert) ခွင့်မရှိပါ:

` +
              `${lines}

` +
              `(ပြန်ပြောင်းပါက မရှိသော Stock အပိုများ တိုးလာပြီး စာရင်းမှားယွင်းနိုင်ပါသည်။)`
            );
          } else {
            showToast(err?.message || 'Stock ပြန်ပြောင်းမရပါ — လက်ကျန်မလောက်ပါ');
          }
          return;
        }
      }
    }

    adjusts = await StockAdjustStore.remove(id);
    renderTable();
    showToast('မှတ်တမ်း ဖျက်လိုက်ပါပြီ');
  }

  function exportCsv() {
    const filtered = getFilteredAdjusts();
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ မှတ်တမ်း မရှိပါ');
      return;
    }
    const headers = ['ID', 'Date', 'Type', 'Reason', 'Items', 'CostImpact_MMK', 'By', 'Note'];
    const rows = filtered.map(a => [
      a.id,
      a.date,
      a.type,
      a.reason,
      (a.items || []).map(i => `${i.name} (${i.delta > 0 ? '+' : ''}${i.delta}: ${i.beforeStock}->${i.afterStock})`).join('; '),
      a.costImpact,
      a.createdBy,
      a.note
    ]);
    const csv = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock_adjustments_${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  function bindEvents() {
    els.btnOpenAdjust.addEventListener('click', openAdjustModal);
    els.btnOpenRepack.addEventListener('click', openRepackModal);

    els.btnToggleFilter?.addEventListener('click', () => {
      const open = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(open));
    });

    els.searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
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

    els.tableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-adj-del]');
      if (!btn) return;
      const tr = btn.closest('tr[data-adj-id]');
      if (tr) deleteAdjust(tr.dataset.adjId);
    });

    // Adjust Modal Events
    els.adjTypeSegment.addEventListener('click', (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      adjustType = btn.dataset.adjType;
      els.adjTypeSegment.querySelectorAll('.segment-btn').forEach(b => b.classList.toggle('active', b === btn));
      syncReasonDropdown();
      updateAdjustPreview();
    });

    els.fAdjProduct.addEventListener('change', updateAdjustPreview);
    els.fAdjQty.addEventListener('input', updateAdjustPreview);
    els.adjustForm.addEventListener('submit', saveAdjustForm);

    // Repack Modal Events
    els.fRepackSource.addEventListener('change', updateRepackSourcePreview);
    els.fRepackSourceQty.addEventListener('input', updateRepackSourcePreview);
    els.btnAddRepackTarget.addEventListener('click', addRepackTarget);

    els.repackTargetsList.addEventListener('click', (e) => {
      if (!e.target.closest('[data-rtarget-rm]')) return;
      const row = e.target.closest('.po-draft-row');
      if (!row) return;
      repackTargets = repackTargets.filter(t => t.key !== row.dataset.rtargetKey);
      renderRepackTargets();
    });

    els.repackTargetsList.addEventListener('input', (e) => {
      if (!e.target.classList.contains('rtarget-qty-input')) return;
      const row = e.target.closest('.po-draft-row');
      const target = repackTargets.find(t => t.key === row?.dataset.rtargetKey);
      if (!target) return;
      target.qty = Math.max(0, Number(e.target.value) || 0);
      const after = Number((target.currentStock + target.qty).toFixed(2));
      const stockStrong = row.querySelector('.product-sku strong');
      const plusStrong = row.querySelector('.po-draft-total strong');
      if (stockStrong) stockStrong.textContent = String(after);
      if (plusStrong) plusStrong.textContent = `+${target.qty}`;
    });

    els.repackForm.addEventListener('submit', saveRepackForm);

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    [els.adjustModal, els.repackModal].forEach(m => {
      m?.addEventListener('click', (e) => {
        if (e.target === m) m.classList.remove('open');
      });
    });
  }

  async function init() {
    bindEvents();
    [products, adjusts] = await Promise.all([
      ProductStore.getAll(),
      StockAdjustStore.getAll()
    ]);
    buildFlatCatalog();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
