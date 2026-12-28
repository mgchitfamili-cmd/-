/**
 * =========================================================
 * CUSTOMERS PAGE CONTROLLER (customers.js)
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 10;
  let customers = [];
  let orders = [];
  let currentPage = 1;
  let toastTimer = null;

  const els = {
    kpiTotalSpent: document.getElementById('kpiCustTotalSpent'),
    kpiCount: document.getElementById('kpiCustCount'),
    kpiPending: document.getElementById('kpiCustPending'),
    kpiBirthdays: document.getElementById('kpiCustBirthdays'),

    filterCard: document.getElementById('custFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleCustFilter'),
    filterSummary: document.getElementById('custFilterSummary'),

    btnAddCustomer: document.getElementById('btnAddCustomer'),
    searchInput: document.getElementById('custSearchInput'),
    btnExportCsv: document.getElementById('btnExportCustCsv'),

    tableBody: document.getElementById('customersTableBody'),
    countText: document.getElementById('custCountText'),
    pageInfoText: document.getElementById('custPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevCustPage'),
    btnNextPage: document.getElementById('btnNextCustPage'),

    customerModal: document.getElementById('customerModal'),
    custModalTitle: document.getElementById('custModalTitle'),
    customerForm: document.getElementById('customerForm'),
    editCustId: document.getElementById('editCustId'),
    inputCustName: document.getElementById('inputCustName'),
    inputCustPhone: document.getElementById('inputCustPhone'),
    inputCustBirthday: document.getElementById('inputCustBirthday'),
    custBirthdayText: document.getElementById('custBirthdayText'),
    btnClearBirthday: document.getElementById('btnClearBirthday'),
    inputCustNote: document.getElementById('inputCustNote'),

    historyModal: document.getElementById('custHistoryModal'),
    historyTitle: document.getElementById('custHistoryTitle'),
    historyBody: document.getElementById('custHistoryBody'),
    toast: document.getElementById('toast')
  };

  /* =======================================================
     HELPERS
     ======================================================= */
  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatTimestamp(ts) {
    if (!ts) return '-';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '-';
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

  function isBirthdayWithin7Days(birthdayIso) {
    if (!birthdayIso) return false;
    const parts = birthdayIso.split('-');
    if (parts.length !== 3) return false;
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = 0; i < 7; i++) {
      const check = new Date(today);
      check.setDate(today.getDate() + i);
      if (check.getMonth() === month && check.getDate() === day) {
        return true;
      }
    }
    return false;
  }

  function getOrdersForCustomer(cust) {
    const cPhone = (cust.phone || '').trim();
    const cName = (cust.name || '').trim().toLowerCase();

    return orders.filter(o => {
      if (o.status === 'refunded' || o.status === 'returned') return false;
      const oPhone = (o.customer?.phone || '').trim();
      const oName = (o.customer?.name || '').trim().toLowerCase();
      if (cPhone || oPhone) return Boolean(cPhone && cPhone === oPhone);
      if (cName && oName && cName === oName) return true;
      return false;
    });
  }

  function buildEnrichedCustomers() {
    return customers.map(c => {
      const custOrders = getOrdersForCustomer(c);
      const totalSpent = custOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
      const pendingCount = custOrders.filter(o => o.status === 'pending').length;
      const lastOrderTs = custOrders.length
        ? Math.max(...custOrders.map(o => Number(o.createdAt) || 0))
        : 0;

      return {
        ...c,
        orders: custOrders,
        orderCount: custOrders.length,
        totalSpent,
        pendingCount,
        lastOrderTs,
        hasUpcomingBday: isBirthdayWithin7Days(c.birthday)
      };
    });
  }

  /* =======================================================
     RENDER KPIs & TABLE
     ======================================================= */
  function render() {
    const enriched = buildEnrichedCustomers();

    // Global KPIs
    const totalPurchasedAll = orders
      .filter(o => o.status === 'completed' || o.status === 'pending')
      .reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const totalPendingOrders = orders.filter(o => o.status === 'pending').length;
    const bdayCount = enriched.filter(c => c.hasUpcomingBday).length;

    els.kpiTotalSpent.textContent = formatMMK(totalPurchasedAll);
    els.kpiCount.textContent = String(enriched.length);
    els.kpiPending.textContent = String(totalPendingOrders);
    els.kpiBirthdays.textContent = String(bdayCount);

    // Search Filter
    const q = els.searchInput.value.trim().toLowerCase();
    const filtered = enriched.filter(c => {
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.note || '').toLowerCase().includes(q)
      );
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.countText.textContent = `${total} ဖောက်သည်`;
    if (els.filterSummary) {
      const qRaw = els.searchInput.value.trim();
      els.filterSummary.textContent = qRaw
        ? `"${qRaw}" · ${total} ဦး`
        : `ဖောက်သည်အားလုံး · ${total} ဦး`;
    }
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">ဖောက်သည် မရှိသေးပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(c => {
      const bdayBadge = c.hasUpcomingBday
        ? '<span class="expiry-tag soon">🎂 မွေးနေ့နီး</span>'
        : '';
      const pendingTag = c.pendingCount > 0
        ? `<div class="cust-pending-tag">Pending ${c.pendingCount}</div>`
        : '';

      return `
        <tr data-cust-id="${escapeHtml(c.id)}">
          <td data-part="title">
            <div class="product-name-row">
              <span class="product-name">${escapeHtml(c.name)}</span>
              ${bdayBadge}
            </div>
            <div class="product-sku">${escapeHtml(c.phone || 'ဖုန်းမရှိပါ')}</div>
          </td>
          <td data-part="full" data-field="လိပ်စာ">
            <div class="cust-addr-cell">${escapeHtml(c.note || '-')}</div>
          </td>
          <td data-field="မှာယူမှု" class="text-right">
            <div class="stock-num">${c.orderCount} ကြိမ်</div>
            ${pendingTag}
          </td>
          <td data-field="ဝယ်ယူငွေ" class="text-right price-sell">${formatMMK(c.totalSpent)}</td>
          <td data-part="full" data-field="နောက်ဆုံးမှာယူချိန်" class="text-right price-buy">${c.lastOrderTs ? escapeHtml(formatTimestamp(c.lastOrderTs)) : '-'}</td>
          <td data-part="actions" class="text-right">
            <div class="action-group">
              <button class="icon-btn" type="button" title="ဝယ်ယူမှုမှတ်တမ်း" data-cust-action="history" aria-label="ဝယ်ယူမှုမှတ်တမ်း" data-caption="မှတ်တမ်း">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
              <button class="icon-btn" type="button" title="ပြင်ဆင်ရန်" data-cust-action="edit" aria-label="ပြင်ဆင်ရန်" data-caption="ပြင်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>
              <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-cust-action="delete" aria-label="ဖျက်ရန်" data-caption="ဖျက်">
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
     MODALS & CRUD
     ======================================================= */
  function updateBirthdayDisplay() {
    const val = els.inputCustBirthday.value;
    if (val) {
      els.custBirthdayText.textContent = formatDisplayDate(val);
      els.custBirthdayText.classList.add('has-value');
      els.btnClearBirthday.classList.add('visible');
    } else {
      els.custBirthdayText.textContent = 'မွေးနေ့ မထည့်ထားပါ';
      els.custBirthdayText.classList.remove('has-value');
      els.btnClearBirthday.classList.remove('visible');
    }
  }

  function openAddModal() {
    els.custModalTitle.textContent = 'ဖောက်သည်အသစ် ထည့်ရန်';
    els.customerForm.reset();
    els.editCustId.value = '';
    els.inputCustBirthday.value = '';
    updateBirthdayDisplay();
    els.customerModal.classList.add('open');
  }

  function openEditModal(id) {
    const c = customers.find(x => x.id === id);
    if (!c) return;
    els.custModalTitle.textContent = 'ဖောက်သည် ပြင်ဆင်ရန်';
    els.editCustId.value = c.id;
    els.inputCustName.value = c.name || '';
    els.inputCustPhone.value = c.phone || '';
    els.inputCustBirthday.value = c.birthday || '';
    updateBirthdayDisplay();
    els.inputCustNote.value = c.note || '';
    els.customerModal.classList.add('open');
  }

  function openHistoryModal(id) {
    const enriched = buildEnrichedCustomers();
    const c = enriched.find(x => x.id === id);
    if (!c) return;

    els.historyTitle.textContent = `${c.name} — ဝယ်ယူမှုမှတ်တမ်း`;

    const orderRowsHtml = c.orders.length
      ? c.orders.map(o => `
          <div class="detail-variant-card">
            <div class="detail-variant-top">
              <strong>${escapeHtml(o.id)}</strong>
              <strong>${formatMMK(o.grandTotal)}</strong>
            </div>
            <div class="detail-variant-meta">
              <span>${escapeHtml(formatDisplayDate(o.saleDate) || formatTimestamp(o.createdAt))} • ${escapeHtml(o.paymentMethod || 'Cash')} • ${o.status === 'pending' ? 'Pending' : 'ရောင်းပြီး'}</span>
            </div>
            <div class="cust-order-items">
              ${(o.items || []).map(it => `${escapeHtml(it.name)} × ${it.qty}`).join(', ')}
            </div>
          </div>
        `).join('')
      : '<div class="empty-state dash-empty-cell">ဝယ်ယူထားသော မှတ်တမ်း မရှိသေးပါ။</div>';

    els.historyBody.innerHTML = `
      <div class="detail-list">
        <div class="detail-item"><span>ဖုန်းနံပါတ်</span><span>${escapeHtml(c.phone || '-')}</span></div>
        <div class="detail-item"><span>မွေးနေ့</span><span>${c.birthday ? escapeHtml(formatDisplayDate(c.birthday)) : '-'}</span></div>
        <div class="detail-item"><span>လိပ်စာ / မှတ်ချက်</span><span>${escapeHtml(c.note || '-')}</span></div>
        <div class="detail-item"><span>စုစုပေါင်း ဝယ်ယူငွေ (${c.orderCount} ကြိမ်)</span><span class="detail-profit">${formatMMK(c.totalSpent)}</span></div>
      </div>
      <div class="detail-variants-wrap mt-12">${orderRowsHtml}</div>
    `;

    els.historyModal.classList.add('open');
  }

  async function deleteCustomer(id) {
    const c = customers.find(x => x.id === id);
    if (!c) return;
    if (!confirm(`"${c.name}" ကို ဖျက်မှာ သေချာပါသလား?`)) return;
    customers = await CustomerStore.remove(id);
    render();
    showToast('ဖောက်သည် ဖျက်လိုက်ပါပြီ');
  }

  /* =======================================================
     CSV EXPORT
     ======================================================= */
  function exportCustomersCsv() {
    const enriched = buildEnrichedCustomers();
    if (!enriched.length) {
      showToast('ထုတ်ယူစရာ ဖောက်သည် မရှိပါ');
      return;
    }

    const headers = ['Name', 'Phone', 'Address_Note', 'Birthday', 'OrderCount', 'TotalSpent', 'LastOrder'];
    const rows = enriched.map(c => [
      c.name || '',
      c.phone || '',
      c.note || '',
      c.birthday || '',
      c.orderCount,
      c.totalSpent,
      c.lastOrderTs ? formatTimestamp(c.lastOrderTs) : ''
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `customers_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.btnAddCustomer.addEventListener('click', openAddModal);

    els.btnToggleFilter?.addEventListener('click', () => {
      const isOpen = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(isOpen));
    });
    els.searchInput.addEventListener('input', () => { currentPage = 1; render(); });
    els.btnExportCsv.addEventListener('click', exportCustomersCsv);

    els.btnPrevPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; render(); } });
    els.btnNextPage.addEventListener('click', () => { currentPage++; render(); });

    // Birthday picker
    els.inputCustBirthday.addEventListener('change', updateBirthdayDisplay);
    els.inputCustBirthday.addEventListener('click', () => {
      if (typeof els.inputCustBirthday.showPicker === 'function') {
        try { els.inputCustBirthday.showPicker(); } catch {}
      }
    });
    els.btnClearBirthday.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      els.inputCustBirthday.value = '';
      updateBirthdayDisplay();
    });

    // Save Customer Form
    els.customerForm.addEventListener('submit', PosStore.action(async (e) => {
      e.preventDefault();
      const id = els.editCustId.value;
      const saved = await CustomerStore.save({
        id: id || undefined,
        name: els.inputCustName.value.trim(),
        phone: els.inputCustPhone.value.trim(),
        birthday: els.inputCustBirthday.value || '',
        note: els.inputCustNote.value.trim()
      });
      if (!saved) {
        showToast('ဖောက်သည်အမည် ထည့်ပါ');
        return;
      }
      customers = await CustomerStore.getAll();
      render();
      els.customerModal.classList.remove('open');
      showToast(id ? 'ဖောက်သည် ပြင်ဆင်ပြီးပါပြီ' : 'ဖောက်သည်အသစ် ထည့်ပြီးပါပြီ');
    }, showToast));

    // Table Actions
    els.tableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cust-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-cust-id]');
      if (!tr) return;
      const id = tr.dataset.custId;
      const action = btn.dataset.custAction;

      if (action === 'history') openHistoryModal(id);
      else if (action === 'edit') openEditModal(id);
      else if (action === 'delete') deleteCustomer(id);
    });

    // Close Modals
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    [els.customerModal, els.historyModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    });
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    bindEvents();
    customers = await CustomerStore.getAll();
    orders = await OrderStore.getAll();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
