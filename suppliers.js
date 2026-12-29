/**
 * =========================================================
 * SUPPLIERS CONTROLLER (suppliers.js)
 * - Manage Supplier Profiles (Name, Phone, Category, Address, Note)
 * - Auto-calculate Total Purchased, Total Paid, & Remaining Debt (Payable)
 * - View per-supplier Purchase History & Settle Supplier Debt in 1 tap
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 10;
  let suppliers = [];
  let purchases = [];
  let quickFilter = 'all'; // 'all' | 'due' | 'settled'
  let currentPage = 1;
  let activeHistorySupplierId = '';
  let activePayPurchase = null;
  let toastTimer = null;

  const els = {
    lockedCard: document.getElementById('suppliersLockedCard'),
    btnUnlock: document.getElementById('btnUnlockSuppliers'),
    content: document.getElementById('suppliersContent'),
    btnAdd: document.getElementById('btnAddSupplier'),

    kpiTotalBought: document.getElementById('kpiSupTotalBought'),
    subPurchases: document.getElementById('subSupPurchases'),
    kpiTotalDue: document.getElementById('kpiSupTotalDue'),
    subDueCount: document.getElementById('subSupDueCount'),
    kpiCount: document.getElementById('kpiSupCount'),
    kpiTotalPaid: document.getElementById('kpiSupTotalPaid'),

    filterCard: document.getElementById('supFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleSupFilter'),
    filterSummary: document.getElementById('supFilterSummary'),
    searchInput: document.getElementById('supSearchInput'),
    quickFilters: document.getElementById('supQuickFilters'),
    catFilter: document.getElementById('supCatFilter'),
    sortSelect: document.getElementById('supSortSelect'),
    btnExportCsv: document.getElementById('btnExportSupCsv'),

    tableBody: document.getElementById('suppliersTableBody'),
    countText: document.getElementById('supCountText'),
    pageInfoText: document.getElementById('supPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevSupPage'),
    btnNextPage: document.getElementById('btnNextSupPage'),

    modal: document.getElementById('supplierModal'),
    modalTitle: document.getElementById('supModalTitle'),
    form: document.getElementById('supplierForm'),
    editId: document.getElementById('editSupId'),
    fName: document.getElementById('fSupName'),
    fPhone: document.getElementById('fSupPhone'),
    fCategory: document.getElementById('fSupCategory'),
    catSuggestions: document.getElementById('supCatSuggestions'),
    fAddress: document.getElementById('fSupAddress'),
    fNote: document.getElementById('fSupNote'),

    historyModal: document.getElementById('supHistoryModal'),
    historyTitle: document.getElementById('supHistoryTitle'),
    historyBody: document.getElementById('supHistoryBody'),
    btnModalNewPurchase: document.getElementById('btnSupModalNewPurchase'),

    payModal: document.getElementById('supPayModal'),
    payModalTitle: document.getElementById('supPayModalTitle'),
    payForm: document.getElementById('supPayForm'),
    payPurchaseId: document.getElementById('payPurchaseId'),
    paySummary: document.getElementById('supPaySummary'),
    fPayDate: document.getElementById('fPayDate'),
    fPayMethod: document.getElementById('fPayMethod'),
    fPayAmount: document.getElementById('fPayAmount'),
    btnPayFull: document.getElementById('btnSupPayFull'),
    fPayNote: document.getElementById('fPayNote'),

    toast: document.getElementById('toast')
  };

  function getLocalTodayIso() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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
    els.btnAdd?.classList.toggle('hidden', locked);
  }

  function getSupplierPurchases(sup) {
    return purchases.filter(p => {
      if (p.entryType === 'production') return false;
      if (p.supplierId && p.supplierId === sup.id) return true;
      if (!p.supplierId && sup.phone && p.supplierPhone && p.supplierPhone === sup.phone) return true;
      if (!p.supplierId && sup.name && p.supplierName && p.supplierName.toLowerCase() === sup.name.toLowerCase()) return true;
      return false;
    });
  }

  function enrichSuppliers() {
    return suppliers.map(s => {
      const list = getSupplierPurchases(s);
      const totalBought = list.reduce((sum, p) => sum + (Number(p.grandTotal) || 0), 0);
      const totalPaid = list.reduce((sum, p) => sum + (Number(p.paidAmount) || 0), 0);
      const totalDue = list.reduce((sum, p) => sum + (Number(p.dueAmount) || 0), 0);
      const unpaidCount = list.filter(p => (Number(p.dueAmount) || 0) > 0).length;
      const lastDate = list.length ? list[0].purchaseDate : '';
      return {
        ...s,
        purchaseCount: list.length,
        totalBought,
        totalPaid,
        totalDue,
        unpaidCount,
        lastDate
      };
    });
  }

  function syncCategoryOptions() {
    const allCats = [...new Set([
      ...(SupplierStore.DEFAULT_CATEGORIES || []),
      ...suppliers.map(s => s.category).filter(Boolean)
    ])];
    els.catSuggestions.innerHTML = allCats.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');

    const prev = els.catFilter.value;
    els.catFilter.innerHTML = '<option value="ALL">ကုန်အမျိုးအစား အားလုံး</option>' +
      allCats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (allCats.includes(prev)) els.catFilter.value = prev;
  }

  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (quickFilter === 'due') parts.push('အကြွေးကျန်ရှိ');
    else if (quickFilter === 'settled') parts.push('အကြွေးရှင်းပြီး');
    if (els.catFilter.value !== 'ALL') parts.push(els.catFilter.value);
    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);
    els.filterSummary.textContent = parts.length ? parts.join(' · ') : 'အားလုံး';
  }

  function renderKpis(enriched) {
    const supplierOrders = purchases.filter(p => p.entryType !== 'production');
    const totalBought = supplierOrders.reduce((s,p) => s + p.grandTotal, 0);
    const totalPaid = supplierOrders.reduce((s,p) => s + p.paidAmount, 0);
    const totalDue = supplierOrders.reduce((s,p) => s + p.dueAmount, 0);
    const dueSuppliers = enriched.filter(s => s.totalDue > 0).length;

    els.kpiTotalBought.textContent = formatMMK(totalBought);
    els.subPurchases.textContent = `ဝယ်ယူမှု ${supplierOrders.length} ကြိမ်`;
    els.kpiTotalDue.textContent = formatMMK(totalDue);
    els.subDueCount.textContent = `အကြွေးကျန် ${dueSuppliers} ဒိုင်`;
    els.kpiCount.textContent = String(suppliers.length);
    els.kpiTotalPaid.textContent = formatMMK(totalPaid);
  }

  function getFilteredSuppliers(enriched) {
    const q = els.searchInput.value.trim().toLowerCase();
    const cat = els.catFilter.value;
    const sort = els.sortSelect.value;

    const list = enriched.filter(s => {
      if (quickFilter === 'due' && s.totalDue <= 0) return false;
      if (quickFilter === 'settled' && s.totalDue > 0) return false;
      if (cat !== 'ALL' && s.category !== cat) return false;
      if (q) {
        const hay = [s.name, s.phone, s.address, s.category, s.note].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sort === 'bought_desc') return b.totalBought - a.totalBought;
      if (sort === 'newest') return (b.createdAt || 0) - (a.createdAt || 0);
      if (sort === 'name_asc') return a.name.localeCompare(b.name);
      return b.totalDue - a.totalDue || b.totalBought - a.totalBought;
    });
    return list;
  }

  function renderTable() {
    updateFilterSummary();
    const enriched = enrichSuppliers();
    renderKpis(enriched);

    const filtered = getFilteredSuppliers(enriched);
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.countText.textContent = `${total} Supplier`;
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">Supplier စာရင်း မရှိသေးပါ။ "+ Supplier ထည့်မည်" ကိုနှိပ်ပြီး စတင်ထည့်ပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(s => {
      const initial = (s.name || '?').charAt(0).toUpperCase();
      const dueHtml = s.totalDue > 0
        ? `
          <div class="price-sell net-neg">MMK ${formatShortMMK(s.totalDue)}</div>
          <span class="expiry-tag expired">ကျန် ${s.unpaidCount} ဘောင်ချာ</span>
        `
        : `<span class="status-pill status-ok"><span class="dot"></span><span>ရှင်းပြီး</span></span>`;

      return `
        <tr data-sup-id="${escapeHtml(s.id)}">
          <td data-part="title">
            <div class="product-cell" style="min-width: 190px;">
              <div class="product-thumb" style="width:40px;height:40px;font-size:15px;">${escapeHtml(initial)}</div>
              <div>
                <div class="order-cust-name">${escapeHtml(s.name)}</div>
                <div class="product-name-row mt-4">
                  ${s.phone ? `<span class="product-sku">${escapeHtml(s.phone)}</span>` : ''}
                  ${s.category ? `<span class="cat-badge badge-sm">${escapeHtml(s.category)}</span>` : ''}
                </div>
              </div>
            </div>
          </td>
          <td data-part="full" data-field="လိပ်စာ / မှတ်ချက်">
            <div class="cust-addr-cell" title="${escapeHtml(s.address)}">${escapeHtml(s.address || '-')}</div>
            ${s.note ? `<div class="product-sku mt-4">${escapeHtml(s.note)}</div>` : ''}
          </td>
          <td data-field="ဝယ်ယူမှု" class="text-right">
            <div class="stock-num">${s.purchaseCount} ကြိမ်</div>
            ${s.lastDate ? `<div class="product-sku">${escapeHtml(formatDisplayDate(s.lastDate))}</div>` : ''}
          </td>
          <td data-field="ဝယ်ယူငွေ" class="text-right">
            <div class="price-sell">MMK ${formatShortMMK(s.totalBought)}</div>
            <div class="product-sku">ပေးပြီး ${formatShortMMK(s.totalPaid)}</div>
          </td>
          <td data-part="full" data-field="ပေးရန်ကျန်" class="text-right">${dueHtml}</td>
          <td data-part="actions" class="text-right">
            <div class="action-group">
              <a href="purchases.html?supplier=${encodeURIComponent(s.id)}" class="icon-btn btn-ok" title="ဒီ Supplier ဆီမှ ဝယ်ယူမှုထည့်ရန်" aria-label="ဒီ Supplier ဆီမှ ဝယ်ယူမှုထည့်ရန်" data-caption="ဝယ်မည်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
              </a>
              <button class="icon-btn" type="button" title="ဝယ်ယူမှု နှင့် အကြွေးကြည့်ရန်" data-sup-action="history" aria-label="ဝယ်ယူမှု နှင့် အကြွေးကြည့်ရန်" data-caption="မှတ်တမ်း">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
              <button class="icon-btn" type="button" title="ပြင်ဆင်ရန်" data-sup-action="edit" aria-label="ပြင်ဆင်ရန်" data-caption="ပြင်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>
              <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-sup-action="delete" aria-label="ဖျက်ရန်" data-caption="ဖျက်">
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
     MODALS: ADD/EDIT, HISTORY, QUICK DEBT PAYMENT
     ======================================================= */
  function openAddModal() {
    els.modalTitle.textContent = 'Supplier အသစ်ထည့်ရန်';
    els.editId.value = '';
    els.fName.value = '';
    els.fPhone.value = '';
    els.fCategory.value = '';
    els.fAddress.value = '';
    els.fNote.value = '';
    els.modal.classList.add('open');
    setTimeout(() => els.fName.focus(), 60);
  }

  function openEditModal(id) {
    const s = suppliers.find(x => x.id === id);
    if (!s) return;
    els.modalTitle.textContent = `ပြင်ဆင်ရန် — ${s.name}`;
    els.editId.value = s.id;
    els.fName.value = s.name || '';
    els.fPhone.value = s.phone || '';
    els.fCategory.value = s.category || '';
    els.fAddress.value = s.address || '';
    els.fNote.value = s.note || '';
    els.modal.classList.add('open');
  }

  function openHistoryModal(id) {
    const s = suppliers.find(x => x.id === id);
    if (!s) return;
    activeHistorySupplierId = s.id;
    const list = getSupplierPurchases(s);
    const totalBought = list.reduce((sum, p) => sum + p.grandTotal, 0);
    const totalDue = list.reduce((sum, p) => sum + p.dueAmount, 0);

    els.historyTitle.textContent = `${s.name} — ဝယ်ယူမှုမှတ်တမ်း`;
    els.btnModalNewPurchase.href = `purchases.html?supplier=${encodeURIComponent(s.id)}`;

    const summaryHtml = `
      <div class="sup-hist-summary">
        <div class="detail-item">
          <span>စုစုပေါင်း ဝယ်ယူငွေ (${list.length} ကြိမ်)</span>
          <span>${formatMMK(totalBought)}</span>
        </div>
        <div class="detail-item">
          <span>ပေးရန်ကျန် အကြွေး</span>
          <span class="${totalDue > 0 ? 'net-neg' : 'detail-profit'}">${formatMMK(totalDue)}</span>
        </div>
      </div>
    `;

    if (!list.length) {
      els.historyBody.innerHTML = summaryHtml + '<div class="empty-state" style="padding:28px 10px;">ဒီ Supplier ဆီက ဝယ်ယူမှုမှတ်တမ်း မရှိသေးပါ။</div>';
    } else {
      const cardsHtml = list.map(p => {
        const stCls = p.paymentStatus === 'paid' ? 'status-ok' : (p.paymentStatus === 'partial' ? 'status-low' : 'status-out');
        const stTxt = p.paymentStatus === 'paid' ? 'အကျေ' : (p.paymentStatus === 'partial' ? 'တစ်ဝက်' : 'အကြွေး');
        const itemsText = (p.items || []).map(i => `${i.name} × ${i.qty}`).join(', ');
        return `
          <div class="detail-variant-card">
            <div class="detail-variant-top">
              <strong>${escapeHtml(p.id)}${p.invoiceNo ? ' (#' + escapeHtml(p.invoiceNo) + ')' : ''}</strong>
              <span class="status-pill ${stCls}"><span class="dot"></span><span>${stTxt}</span></span>
            </div>
            <div class="detail-variant-meta">${escapeHtml(formatDisplayDate(p.purchaseDate))} · စုစုပေါင်း ${formatMMK(p.grandTotal)}</div>
            <div class="cust-order-items">${escapeHtml(itemsText)}</div>
            <div class="detail-variant-prices">
              <span>ပေးပြီး: ${formatShortMMK(p.paidAmount)} MMK</span>
              ${p.dueAmount > 0
                ? `<button type="button" class="settle-pill unpaid" data-pay-po="${escapeHtml(p.id)}">ကျန် ${formatShortMMK(p.dueAmount)} • ငွေဆပ်မည်</button>`
                : `<span class="net-pos" style="font-weight:700;">အကျေရှင်းပြီး ✓</span>`}
            </div>
          </div>
        `;
      }).join('');
      els.historyBody.innerHTML = summaryHtml + `<div class="detail-variants-wrap mt-12">${cardsHtml}</div>`;
    }

    els.historyModal.classList.add('open');
  }

  function openPayModal(purchaseId) {
    const p = purchases.find(x => x.id === purchaseId);
    if (!p || p.dueAmount <= 0) return;
    activePayPurchase = p;

    els.payModalTitle.textContent = `အကြွေးဆပ်ရန် (${p.id})`;
    els.payPurchaseId.value = p.id;
    els.paySummary.innerHTML = `
      <div><strong>${escapeHtml(p.supplierName)}</strong> (${escapeHtml(p.id)})</div>
      <div class="mt-4">စုစုပေါင်း: ${formatMMK(p.grandTotal)} · ပေးပြီး: ${formatMMK(p.paidAmount)}</div>
      <div class="mt-4 net-neg"><strong>ပေးရန်ကျန်: ${formatMMK(p.dueAmount)}</strong></div>
    `;
    els.fPayDate.value = getLocalTodayIso();
    els.fPayMethod.value = 'Cash';
    els.fPayAmount.value = p.dueAmount;
    els.fPayAmount.max = p.dueAmount;
    els.fPayNote.value = '';
    els.payModal.classList.add('open');
    setTimeout(() => { els.fPayAmount.focus(); els.fPayAmount.select(); }, 60);
  }

  function exportCsv() {
    const enriched = enrichSuppliers();
    const filtered = getFilteredSuppliers(enriched);
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ Supplier စာရင်း မရှိပါ');
      return;
    }
    const headers = ['ID', 'Name', 'Phone', 'Category', 'Address', 'Purchases', 'TotalBought', 'TotalPaid', 'TotalDue', 'Note'];
    const rows = filtered.map(s => [
      s.id, s.name, s.phone, s.category, s.address,
      s.purchaseCount, s.totalBought, s.totalPaid, s.totalDue, s.note
    ]);
    const csv = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `suppliers_${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  function bindEvents() {
    els.btnUnlock?.addEventListener('click', () => {
      window.AppSession?.requestAdminUnlock(syncAccessLock);
    });
    document.addEventListener('app:rolechange', syncAccessLock);

    els.btnAdd?.addEventListener('click', openAddModal);
    els.btnToggleFilter?.addEventListener('click', () => {
      const open = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(open));
    });

    els.searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
    els.catFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.sortSelect.addEventListener('change', () => { currentPage = 1; renderTable(); });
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

    els.tableBody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-sup-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-sup-id]');
      if (!tr) return;
      const id = tr.dataset.supId;
      const sup = suppliers.find(x => x.id === id);
      if (!sup) return;

      const act = btn.dataset.supAction;
      if (act === 'history') openHistoryModal(id);
      else if (act === 'edit') openEditModal(id);
      else if (act === 'delete') {
        if (!confirm(`"${sup.name}" ကို Supplier စာရင်းမှ ဖျက်မှာ သေချာပါသလား?`)) return;
        await PosStore.action(async () => {
          suppliers = await SupplierStore.remove(id);
          syncCategoryOptions();
          renderTable();
          showToast('Supplier ဖျက်လိုက်ပါပြီ');
        }, showToast)();

      }
    });

    // Click Pay button inside History Modal
    els.historyBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pay-po]');
      if (!btn) return;
      openPayModal(btn.dataset.payPo);
    });

    els.btnPayFull.addEventListener('click', () => {
      if (activePayPurchase) els.fPayAmount.value = activePayPurchase.dueAmount;
    });

    els.payForm.addEventListener('submit', PosStore.action(async (e) => {
      e.preventDefault();
      if (!activePayPurchase) return;
      const amt = Math.max(0, Number(els.fPayAmount.value) || 0);
      if (amt <= 0) {
        showToast('ဆပ်မည့်ငွေပမာဏ ထည့်ပါ');
        return;
      }
      if (amt > activePayPurchase.dueAmount) {
        showToast(`ပေးရန်ကျန်ငွေ (${formatShortMMK(activePayPurchase.dueAmount)}) ထက် မပိုရပါ`);
        return;
      }
      const latest = (await PurchaseStore.getAll()).find(po => po.id === activePayPurchase.id);
      if (!latest || latest.createdAt !== activePayPurchase.createdAt || latest.dueAmount !== activePayPurchase.dueAmount) {
        showToast('ပေးရန်ကျန်ငွေ ပြောင်းထားပါသည်။ ဘောင်ချာ ပြန်ဖွင့်ပြီး စစ်ဆေးပါ။');
        return;
      }
      await PurchaseStore.recordPayment(activePayPurchase.id, {
        date: els.fPayDate.value || getLocalTodayIso(),
        amount: amt,
        method: els.fPayMethod.value,
        note: els.fPayNote.value.trim()
      });
      purchases = await PurchaseStore.getAll();
      els.payModal.classList.remove('open');
      renderTable();
      if (activeHistorySupplierId && els.historyModal.classList.contains('open')) {
        openHistoryModal(activeHistorySupplierId);
      }
      showToast('Supplier အကြွေးဆပ်မှတ်သားပြီးပါပြီ');
    }, showToast));

    els.form.addEventListener('submit', PosStore.action(async (e) => {
      e.preventDefault();
      const payload = {
        id: els.editId.value || undefined,
        name: els.fName.value.trim(),
        phone: els.fPhone.value.trim(),
        category: els.fCategory.value.trim(),
        address: els.fAddress.value.trim(),
        note: els.fNote.value.trim()
      };
      if (!payload.name) {
        showToast('Supplier အမည် ထည့်ပါ');
        return;
      }
      await SupplierStore.save(payload);
      suppliers = await SupplierStore.getAll();
      syncCategoryOptions();
      renderTable();
      els.modal.classList.remove('open');
      showToast(els.editId.value ? 'Supplier ပြင်ဆင်ပြီးပါပြီ' : 'Supplier အသစ်ထည့်ပြီးပါပြီ');
    }, showToast));

    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    [els.modal, els.historyModal, els.payModal].forEach(m => {
      m?.addEventListener('click', (e) => {
        if (e.target === m) m.classList.remove('open');
      });
    });
  }

  async function init() {
    bindEvents();
    syncAccessLock();
    [suppliers, purchases] = await Promise.all([
      SupplierStore.getAll(),
      PurchaseStore.getAll()
    ]);
    syncCategoryOptions();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
