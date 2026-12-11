/**
 * =========================================================
 * ORDERS PAGE CONTROLLER (orders.js)
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 10;
  let orders = [];
  let dateMode = 'day'; // 'day' | 'range'
  let currentPage = 1;
  let toastTimer = null;

  const els = {
    kpiTotalSales: document.getElementById('kpiTotalSales'),
    kpiOrderCount: document.getElementById('kpiOrderCount'),
    kpiPendingAmount: document.getElementById('kpiPendingAmount'),

    searchInput: document.getElementById('orderSearchInput'),
    dateModeToggle: document.getElementById('dateModeToggle'),
    singleDayNav: document.getElementById('singleDayNav'),
    btnPrevDay: document.getElementById('btnPrevDay'),
    btnNextDay: document.getElementById('btnNextDay'),
    singleDayText: document.getElementById('singleDayText'),
    singleDayInput: document.getElementById('singleDayInput'),
    dateRangeNav: document.getElementById('dateRangeNav'),
    rangeStartInput: document.getElementById('rangeStartInput'),
    rangeEndInput: document.getElementById('rangeEndInput'),

    statusFilter: document.getElementById('statusFilter'),
    channelFilter: document.getElementById('channelFilter'),
    sortSelect: document.getElementById('orderSortSelect'),
    btnExportCsv: document.getElementById('btnExportOrdersCsv'),

    tableBody: document.getElementById('ordersTableBody'),
    orderCountText: document.getElementById('orderCountText'),
    pageInfoText: document.getElementById('orderPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevOrderPage'),
    btnNextPage: document.getElementById('btnNextOrderPage'),

    detailModal: document.getElementById('orderDetailModal'),
    detailTitle: document.getElementById('orderDetailTitle'),
    detailBody: document.getElementById('orderDetailBody'),
    btnPrintOrder: document.getElementById('btnPrintOrder'),
    toast: document.getElementById('toast')
  };

  /* =======================================================
     HELPERS
     ======================================================= */
  function getLocalTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function shiftIsoDate(isoDate, deltaDays) {
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return getLocalTodayIso();
    d.setDate(d.getDate() + deltaDays);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '';
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

  function getStatusMeta(status) {
    if (status === 'pending') return { cls: 'status-low', text: 'Pending' };
    if (status === 'refunded') return { cls: 'status-out', text: 'ငွေပြန်အမ်း' };
    return { cls: 'status-ok', text: 'ရောင်းပြီး' };
  }

  function getOrderDateIso(order) {
    if (order.saleDate) return order.saleDate;
    if (order.createdAt) {
      const d = new Date(order.createdAt);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
    return '';
  }

  /* =======================================================
     FILTERING & RENDERING
     ======================================================= */
  function getFilteredOrders() {
    const q = els.searchInput.value.trim().toLowerCase();
    const status = els.statusFilter.value;
    const channel = els.channelFilter.value;
    const sort = els.sortSelect.value;
    const singleDay = els.singleDayInput.value;
    const rangeStart = els.rangeStartInput.value;
    const rangeEnd = els.rangeEndInput.value;

    const list = orders.filter(o => {
      const oDate = getOrderDateIso(o);
      if (dateMode === 'day' && singleDay) {
        if (oDate !== singleDay) return false;
      } else if (dateMode === 'range') {
        if (rangeStart && oDate < rangeStart) return false;
        if (rangeEnd && oDate > rangeEnd) return false;
      }

      if (status !== 'ALL' && o.status !== status) return false;
      if (channel !== 'ALL' && o.channel !== channel) return false;

      if (q) {
        const matchId = (o.id || '').toLowerCase().includes(q);
        const matchName = (o.customer?.name || '').toLowerCase().includes(q);
        const matchPhone = (o.customer?.phone || '').toLowerCase().includes(q);
        const matchTx = (o.txRef || '').toLowerCase().includes(q);
        if (!matchId && !matchName && !matchPhone && !matchTx) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      switch (sort) {
        case 'oldest': return (a.createdAt || 0) - (b.createdAt || 0);
        case 'total_desc': return (Number(b.grandTotal) || 0) - (Number(a.grandTotal) || 0);
        case 'total_asc': return (Number(a.grandTotal) || 0) - (Number(b.grandTotal) || 0);
        case 'newest':
        default: return (b.createdAt || 0) - (a.createdAt || 0);
      }
    });

    return list;
  }

  function renderKpis(filtered) {
    let totalSales = 0;
    let pendingAmount = 0;

    filtered.forEach(o => {
      const amt = Number(o.grandTotal) || 0;
      if (o.status === 'completed') totalSales += amt;
      if (o.status === 'pending') pendingAmount += amt;
    });

    els.kpiTotalSales.textContent = formatMMK(totalSales);
    els.kpiOrderCount.textContent = String(filtered.length);
    els.kpiPendingAmount.textContent = formatMMK(pendingAmount);
  }

  function renderTable() {
    const filtered = getFilteredOrders();
    renderKpis(filtered);

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.orderCountText.textContent = `${total} အော်ဒါ`;
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = '<tr><td colspan="7" class="empty-state">အော်ဒါ မရှိသေးပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(o => {
      const st = getStatusMeta(o.status);
      const chBadge = o.channel === 'online'
        ? '<span class="type-badge">Online</span>'
        : '<span class="cat-badge badge-sm">ဆိုင်</span>';
      const cashierText = o.soldByRole === 'staff' ? 'Staff' : 'Owner';
      const custName = o.customer?.name || 'လက်လီဝယ်သူ';
      const custPhone = o.customer?.phone || '';
      const dateStr = formatDisplayDate(getOrderDateIso(o));
      const timeStr = formatTime(o.createdAt);

      const markPaidBtn = o.status === 'pending'
        ? `<button class="icon-btn btn-ok" type="button" title="ငွေရှင်းပြီးဟုမှတ်ရန်" data-order-action="complete">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </button>`
        : '';

      const refundBtn = o.status !== 'refunded'
        ? `<button class="icon-btn danger" type="button" title="ငွေပြန်အမ်းရန်" data-order-action="refund">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="1 4 1 10 7 10"></polyline>
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
            </svg>
          </button>`
        : '';

      return `
        <tr data-order-id="${escapeHtml(o.id)}">
          <td>
            <div class="product-name-row">
              <span class="product-name">${escapeHtml(o.id)}</span>
              ${chBadge}
            </div>
            <div class="product-sku">${escapeHtml(dateStr)}${timeStr ? ' • ' + escapeHtml(timeStr) : ''}</div>
          </td>
          <td>
            <div class="order-cust-name">${escapeHtml(custName)}</div>
            ${custPhone ? `<div class="product-sku">${escapeHtml(custPhone)}</div>` : ''}
          </td>
          <td>
            <span class="cashier-pill">${escapeHtml(cashierText)}</span>
          </td>
          <td>
            <div class="product-name-row">
              <span class="order-pay-method">${escapeHtml(o.paymentMethod || 'Cash')}</span>
              ${o.paymentStatus === 'partial_cod'
                ? '<span class="expiry-tag partial-tag">တစ်ဝက် COD</span>'
                : (o.paymentStatus === 'cod' || o.paymentMethod === 'Cash on Delivery'
                  ? '<span class="expiry-tag soon">COD</span>'
                  : (o.deliveryCarrier ? '<span class="expiry-tag paid-tag">Paid</span>' : ''))}
            </div>
            ${o.paymentBreakdown && o.paymentBreakdown.cash > 0 && o.paymentBreakdown.digital > 0
              ? `<div class="product-sku">Cash: ${Number(o.paymentBreakdown.cash).toLocaleString('en-US')} • ${escapeHtml(o.paymentBreakdown.digitalMethod || 'Pay')}: ${Number(o.paymentBreakdown.digital).toLocaleString('en-US')}</div>`
              : (o.codAmount > 0 && o.paidNow > 0 ? `<div class="product-sku">ကြို: ${Number(o.paidNow).toLocaleString('en-US')} • COD: ${Number(o.codAmount).toLocaleString('en-US')}</div>` : '')}
            ${o.deliveryCarrier ? `<div class="product-sku">${escapeHtml(o.deliveryCarrier)}${o.deliveryCity ? ' • ' + escapeHtml(o.deliveryCity) : ''}</div>` : ''}
            ${o.txRef ? `<div class="product-sku">#${escapeHtml(o.txRef)}</div>` : ''}
          </td>
          <td class="text-right">
            <div class="price-sell">${formatMMK(o.grandTotal)}</div>
            <div class="product-sku">${o.items.length} မျိုး</div>
          </td>
          <td class="text-right">
            <span class="status-pill ${st.cls}">
              <span class="dot"></span>
              <span>${st.text}</span>
            </span>
          </td>
          <td class="text-right">
            <div class="action-group">
              <button class="icon-btn" type="button" title="အသေးစိတ်ကြည့်ရန်" data-order-action="view">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
              </button>
              ${markPaidBtn}
              ${refundBtn}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  /* =======================================================
     ACTIONS (View, Mark Completed, Refund + Stock Restore)
     ======================================================= */
  function viewOrderDetail(id) {
    const order = orders.find(o => o.id === id);
    if (!order) return;

    const st = getStatusMeta(order.status);
    els.detailTitle.textContent = `ဘောင်ချာ ${order.id}`;

    const itemsHtml = order.items.map(i => `
      <div class="receipt-row">
        <span>${escapeHtml(i.name)} × ${i.qty}</span>
        <strong>${formatMMK(i.total)}</strong>
      </div>
      ${i.note ? `<div class="receipt-item-note">• ${escapeHtml(i.note)}</div>` : ''}
    `).join('');

    const extraHtml = (order.extraCharges || []).filter(c => Number(c.amount) > 0).map(c => `
      <div class="receipt-row">
        <span>${escapeHtml(c.label || 'အခြားကောက်ခံငွေ')}</span>
        <span>${formatMMK(c.amount)}</span>
      </div>
    `).join('');

    els.detailBody.innerHTML = `
      <div class="receipt-box">
        <div class="receipt-row"><span>အခြေအနေ</span><span class="status-pill ${st.cls}"><span class="dot"></span><span>${st.text}</span></span></div>
        <div class="receipt-row"><span>ရက်စွဲ</span><span>${escapeHtml(formatDisplayDate(getOrderDateIso(order)))} ${escapeHtml(formatTime(order.createdAt))}</span></div>
        <div class="receipt-row"><span>အရောင်းလမ်းကြောင်း</span><span>${order.channel === 'online' ? 'Online အရောင်း' : 'ဆိုင်အရောင်း'}</span></div>
        ${order.deliveryCity ? `<div class="receipt-row"><span>ပို့ရန်မြို့</span><span>${escapeHtml(order.deliveryCity)}</span></div>` : ''}
        ${order.deliveryCarrier ? `<div class="receipt-row"><span>Delivery</span><span>${escapeHtml(order.deliveryCarrier)}</span></div>` : ''}
        <div class="receipt-row"><span>ငွေကိုင်</span><span>${order.soldByRole === 'staff' ? 'Staff' : 'Owner'}</span></div>
        <div class="receipt-row"><span>ငွေပေးချေမှု</span><span>${escapeHtml(order.paymentMethod || 'Cash')}${order.txRef ? ' (#' + escapeHtml(order.txRef) + ')' : ''}</span></div>
        ${order.customer?.name ? `<div class="receipt-row"><span>ဖောက်သည်</span><span>${escapeHtml(order.customer.name)}${order.customer.phone ? ' (' + escapeHtml(order.customer.phone) + ')' : ''}</span></div>` : ''}
        ${order.customer?.note ? `<div class="receipt-row"><span>လိပ်စာ/မှတ်ချက်</span><span>${escapeHtml(order.customer.note)}</span></div>` : ''}
        <div class="receipt-divider"></div>
        ${itemsHtml}
        <div class="receipt-divider"></div>
        <div class="receipt-row"><span>ပစ္စည်းဖိုး</span><span>${formatMMK(order.subtotal)}</span></div>
        ${order.discountAmount > 0 ? `<div class="receipt-row"><span>လျှော့ဈေး</span><span>- ${formatMMK(order.discountAmount)}</span></div>` : ''}
        ${order.delivery > 0 ? `<div class="receipt-row"><span>ပို့ဆောင်ခ</span><span>${formatMMK(order.delivery)}</span></div>` : ''}
        ${extraHtml}
        <div class="receipt-row receipt-grand-row">
          <span>စုစုပေါင်း</span>
          <span>${formatMMK(order.grandTotal)}</span>
        </div>
        ${order.paymentBreakdown && order.paymentBreakdown.cash > 0 && order.paymentBreakdown.digital > 0 ? `
          <div class="receipt-row"><span>Cash ငွေသား</span><span>${formatMMK(order.paymentBreakdown.cash)}</span></div>
          <div class="receipt-row"><span>${escapeHtml(order.paymentBreakdown.digitalMethod || 'Online Pay')}</span><span>${formatMMK(order.paymentBreakdown.digital)}</span></div>
        ` : (order.codAmount > 0 ? `
          ${order.paidNow > 0 ? `<div class="receipt-row"><span>ကြိုရှင်းပြီး (${escapeHtml(order.paidMethod || '')})</span><span>${formatMMK(order.paidNow)}</span></div>` : ''}
          <div class="receipt-row"><span>Deli ကောက်ရမည့် COD</span><strong>${formatMMK(order.codAmount)}</strong></div>
        ` : (order.received > 0 ? `<div class="receipt-row"><span>လက်ခံငွေ / ပြန်အမ်း</span><span>${formatMMK(order.received)} / ${formatMMK(order.change)}</span></div>` : ''))}
      </div>
    `;

    els.detailModal.classList.add('open');
  }

  async function markOrderCompleted(id) {
    const order = orders.find(o => o.id === id);
    if (!order || order.status !== 'pending') return;
    if (!confirm(`${order.id} ကို ငွေရှင်းပြီး (Completed) အဖြစ် ပြောင်းမလား?`)) return;
    await OrderStore.updateStatus(id, 'completed');
    orders = await OrderStore.getAll();
    renderTable();
    showToast('ငွေရှင်းပြီးအဖြစ် မှတ်သားပြီးပါပြီ');
  }

  async function refundOrder(id) {
    const order = orders.find(o => o.id === id);
    if (!order || order.status === 'refunded') return;
    if (!confirm(`${order.id} ကို ငွေပြန်အမ်းပြီး ပစ္စည်းလက်ကျန် ပြန်ပေါင်းထည့်မှာ သေချာပါသလား?`)) return;
    await ProductStore.restoreStock(order.items);
    await OrderStore.updateStatus(id, 'refunded');
    orders = await OrderStore.getAll();
    renderTable();
    showToast('ငွေပြန်အမ်းပြီး လက်ကျန်ပြန်ပေါင်းထည့်ပြီးပါပြီ');
  }

  /* =======================================================
     CSV EXPORT
     ======================================================= */
  function exportOrdersCsv() {
    const filtered = getFilteredOrders();
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ အော်ဒါ မရှိပါ');
      return;
    }

    const headers = ['Invoice', 'Date', 'Channel', 'Cashier', 'Customer', 'Phone', 'Payment', 'TxRef', 'Status', 'Subtotal', 'Discount', 'Delivery', 'GrandTotal', 'PaidNow', 'COD'];
    const rows = filtered.map(o => [
      o.id,
      getOrderDateIso(o),
      o.channel === 'online' ? 'Online' : 'Shop',
      o.soldByRole === 'staff' ? 'Staff' : 'Owner',
      o.customer?.name || '',
      o.customer?.phone || '',
      o.paymentMethod || '',
      o.txRef || '',
      o.status || 'completed',
      o.subtotal || 0,
      o.discountAmount || 0,
      o.delivery || 0,
      o.grandTotal || 0,
      o.paidNow || 0,
      o.codAmount || 0
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders_${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  /* =======================================================
     DATE CONTROLS & EVENTS
     ======================================================= */
  function setSingleDay(isoDate) {
    els.singleDayInput.value = isoDate;
    els.singleDayText.textContent = formatDisplayDate(isoDate);
    currentPage = 1;
    renderTable();
  }

  function bindEvents() {
    els.searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
    els.statusFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.channelFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.sortSelect.addEventListener('change', () => { currentPage = 1; renderTable(); });

    // Date Mode Toggle
    els.dateModeToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('.date-mode-btn');
      if (!btn) return;
      dateMode = btn.dataset.mode;
      els.dateModeToggle.querySelectorAll('.date-mode-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      els.singleDayNav.classList.toggle('hidden', dateMode !== 'day');
      els.dateRangeNav.classList.toggle('hidden', dateMode !== 'range');
      currentPage = 1;
      renderTable();
    });

    // Single Day Prev / Next / Picker
    els.btnPrevDay.addEventListener('click', () => {
      setSingleDay(shiftIsoDate(els.singleDayInput.value, -1));
    });
    els.btnNextDay.addEventListener('click', () => {
      setSingleDay(shiftIsoDate(els.singleDayInput.value, 1));
    });
    els.singleDayInput.addEventListener('change', () => {
      if (els.singleDayInput.value) setSingleDay(els.singleDayInput.value);
    });
    els.singleDayInput.addEventListener('click', () => {
      if (typeof els.singleDayInput.showPicker === 'function') {
        try { els.singleDayInput.showPicker(); } catch {}
      }
    });

    // Date Range Inputs
    els.rangeStartInput.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.rangeEndInput.addEventListener('change', () => { currentPage = 1; renderTable(); });

    // Pagination
    els.btnPrevPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
    els.btnNextPage.addEventListener('click', () => { currentPage++; renderTable(); });

    // Table Actions
    els.tableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-order-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-order-id]');
      if (!tr) return;
      const id = tr.dataset.orderId;
      const action = btn.dataset.orderAction;

      if (action === 'view') viewOrderDetail(id);
      else if (action === 'complete') markOrderCompleted(id);
      else if (action === 'refund') refundOrder(id);
    });

    // CSV Export & Print
    els.btnExportCsv.addEventListener('click', exportOrdersCsv);
    els.btnPrintOrder.addEventListener('click', () => window.print());

    // Close Modal
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    els.detailModal.addEventListener('click', (e) => {
      if (e.target === els.detailModal) els.detailModal.classList.remove('open');
    });
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    const today = getLocalTodayIso();
    els.singleDayInput.value = today;
    els.singleDayText.textContent = formatDisplayDate(today);
    els.rangeStartInput.value = shiftIsoDate(today, -6);
    els.rangeEndInput.value = today;

    bindEvents();
    orders = await OrderStore.getAll();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
