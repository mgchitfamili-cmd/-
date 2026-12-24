/**
 * =========================================================
 * ORDERS PAGE CONTROLLER (orders.js)
 * - Mobile collapsible Search & Filter bar
 * - Columns: Date, Shop/Online, Customer, Cashier, Delivery, Payment, Total, Status, Actions
 * - Actions: View, Edit, Complete (Pending), Refund, Delete
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 10;
  let orders = [];
  let dateMode = 'day'; // 'day' | 'range'
  let currentPage = 1;
  let editingOrder = null;
  let activeDetailOrder = null;
  let toastTimer = null;

  const els = {
    kpiTotalSales: document.getElementById('kpiTotalSales'),
    kpiOrderCount: document.getElementById('kpiOrderCount'),
    kpiPendingAmount: document.getElementById('kpiPendingAmount'),

    filterCard: document.getElementById('ordersFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleOrderFilter'),
    filterSummary: document.getElementById('orderFilterSummary'),
    filterBody: document.getElementById('ordersFilterBody'),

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
    btnPickPrintOrder: document.getElementById('btnPickPrintOrder'),
    btnPrintOrder: document.getElementById('btnPrintOrder'),

    editModal: document.getElementById('orderEditModal'),
    editTitle: document.getElementById('orderEditTitle'),
    editForm: document.getElementById('orderEditForm'),
    editOrderId: document.getElementById('editOrderId'),
    editDate: document.getElementById('editOrderDate'),
    editChannel: document.getElementById('editOrderChannel'),
    editStatus: document.getElementById('editOrderStatus'),
    editCashier: document.getElementById('editOrderCashier'),
    editCustName: document.getElementById('editOrderCustName'),
    editCustPhone: document.getElementById('editOrderCustPhone'),
    editCustNote: document.getElementById('editOrderCustNote'),
    editCity: document.getElementById('editOrderCity'),
    editCityList: document.getElementById('orderEditCityList'),
    editCarrier: document.getElementById('editOrderCarrier'),
    editCarrierList: document.getElementById('orderEditCarrierList'),
    editPayMethod: document.getElementById('editOrderPayMethod'),
    editTxRef: document.getElementById('editOrderTxRef'),
    editDiscount: document.getElementById('editOrderDiscount'),
    editDelivery: document.getElementById('editOrderDelivery'),
    editPaidNow: document.getElementById('editOrderPaidNow'),
    editCod: document.getElementById('editOrderCod'),
    editSplitBox: document.getElementById('editOrderSplitBox'),
    editSplitCash: document.getElementById('editOrderSplitCash'),
    editSplitDigital: document.getElementById('editOrderSplitDigital'),
    lblEditSplitDigital: document.getElementById('lblEditOrderSplitDigital'),
    editSubtotalTxt: document.getElementById('editOrderSubtotalTxt'),
    editGrandTotalTxt: document.getElementById('editOrderGrandTotalTxt'),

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

  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (dateMode === 'day') {
      const d = els.singleDayInput.value;
      parts.push(d === getLocalTodayIso() ? `ယနေ့ (${formatDisplayDate(d)})` : formatDisplayDate(d));
    } else {
      const s = els.rangeStartInput.value;
      const e = els.rangeEndInput.value;
      parts.push(`${formatDisplayDate(s)} – ${formatDisplayDate(e)}`);
    }

    const ch = els.channelFilter.value;
    if (ch === 'shop') parts.push('ဆိုင်');
    else if (ch === 'online') parts.push('Online');

    const st = els.statusFilter.value;
    if (st === 'completed') parts.push('ရောင်းပြီး');
    else if (st === 'pending') parts.push('Pending');
    else if (st === 'refunded') parts.push('ငွေပြန်အမ်း');

    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);

    els.filterSummary.textContent = parts.join(' · ');
  }

  async function loadEditSuggestions() {
    if (!window.DeliveryStore) return;
    const [cities, carriers] = await Promise.all([
      DeliveryStore.getCities(),
      DeliveryStore.getCarriers()
    ]);
    if (els.editCityList) {
      els.editCityList.innerHTML = cities.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');
    }
    if (els.editCarrierList) {
      els.editCarrierList.innerHTML = carriers.map(c => `<option value="${escapeHtml(c)}"></option>`).join('');
    }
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
        const hay = [
          o.id,
          o.customer?.name,
          o.customer?.phone,
          o.customer?.note,
          o.deliveryCarrier,
          o.deliveryCity,
          o.paymentMethod,
          o.txRef
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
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
      if (o.status === 'pending' || (o.status === 'completed' && o.paymentMethod === 'Credit' && o.paymentStatus !== 'paid')) {
        pendingAmount += amt;
      }
    });

    els.kpiTotalSales.textContent = formatMMK(totalSales);
    els.kpiOrderCount.textContent = String(filtered.length);
    els.kpiPendingAmount.textContent = formatMMK(pendingAmount);
  }

  function renderTable() {
    updateFilterSummary();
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
      els.tableBody.innerHTML = '<tr><td colspan="9" class="empty-state">အော်ဒါ မရှိသေးပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(o => {
      const st = getStatusMeta(o.status);
      const chBadge = o.channel === 'online'
        ? '<span class="type-badge">Online</span>'
        : '<span class="cat-badge badge-sm">ဆိုင်</span>';
      const cashierText = o.soldByName || (o.soldByRole === 'staff' ? 'Staff' : 'Owner');
      const custName = o.customer?.name || 'လက်လီဝယ်သူ';
      const custPhone = o.customer?.phone || '';
      const dateStr = formatDisplayDate(getOrderDateIso(o));
      const timeStr = formatTime(o.createdAt);

      const deliveryCellHtml = o.deliveryCarrier
        ? `
          <div class="product-name-row">
            <span class="cat-badge badge-sm">${escapeHtml(o.deliveryCarrier)}</span>
          </div>
          ${o.deliveryCity ? `<div class="product-sku">${escapeHtml(o.deliveryCity)}</div>` : ''}
        `
        : `<span class="product-sku">${o.deliveryCity ? escapeHtml(o.deliveryCity) : 'ဆိုင်ယူ'}</span>`;

      const isUnpaidCredit = o.status === 'pending' || (o.status === 'completed' && o.paymentMethod === 'Credit' && o.paymentStatus !== 'paid');
      const markPaidBtn = isUnpaidCredit
        ? `<button class="icon-btn btn-ok" type="button" title="ငွေရှင်းပြီးဟုမှတ်ရန်" data-order-action="complete">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </button>`
        : '';

      const canEdit = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canEditOrder');
      const canRefund = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canRefund');

      const editBtnHtml = canEdit
        ? `<button class="icon-btn" type="button" title="ပြင်ဆင်ရန်" data-order-action="edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>`
        : '';

      const deleteBtnHtml = canEdit
        ? `<button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-order-action="delete">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6"></path>
                  <path d="M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>`
        : '';

      const refundBtn = (canRefund && o.status !== 'refunded')
        ? `<button class="icon-btn" type="button" title="ငွေပြန်အမ်းရန်" data-order-action="refund">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="1 4 1 10 7 10"></polyline>
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
            </svg>
          </button>`
        : '';

      return `
        <tr data-order-id="${escapeHtml(o.id)}">
          <td>
            <div class="order-date-main">${escapeHtml(dateStr)}${timeStr ? ' • ' + escapeHtml(timeStr) : ''}</div>
            <div class="product-sku">${escapeHtml(o.id)}</div>
          </td>
          <td>${chBadge}</td>
          <td>
            <div class="order-cust-name">${escapeHtml(custName)}</div>
            ${custPhone ? `<div class="product-sku">${escapeHtml(custPhone)}</div>` : ''}
          </td>
          <td>
            <span class="cashier-pill">${escapeHtml(cashierText)}</span>
          </td>
          <td>${deliveryCellHtml}</td>
          <td>
            <span class="order-pay-method">${escapeHtml(o.paymentMethod || 'Cash')}</span>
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
              ${editBtnHtml}
              ${markPaidBtn}
              ${refundBtn}
              ${deleteBtnHtml}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  /* =======================================================
     ACTIONS: VIEW, EDIT, COMPLETE, REFUND, DELETE
     ======================================================= */
  function viewOrderDetail(id) {
    const order = orders.find(o => o.id === id);
    if (!order) return;
    activeDetailOrder = order;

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

    const shopSet = window.SettingsStore ? SettingsStore.getSync() : {};
    const shopLogoHtml = (shopSet.shopLogo && shopSet.showLogoOnReceipt !== false)
      ? `<img src="${shopSet.shopLogo}" class="receipt-shop-logo" alt="Logo" />`
      : '';
    const shopHeaderHtml = `
      <div class="receipt-shop-head">
        ${shopLogoHtml}
        <div class="receipt-shop-name">${escapeHtml(shopSet.shopName || 'စုံစုံမာမီ စားသောက်ကုန်')}</div>
        ${shopSet.shopAddress ? `<div class="receipt-shop-meta">${escapeHtml(shopSet.shopAddress)}</div>` : ''}
        ${shopSet.shopPhone ? `<div class="receipt-shop-meta">Ph: ${escapeHtml(shopSet.shopPhone)}</div>` : ''}
      </div>
      <div class="receipt-divider"></div>
    `;
    const receiptFooterHtml = shopSet.receiptFooter
      ? `<div class="receipt-divider"></div><div class="receipt-footer-note">${escapeHtml(shopSet.receiptFooter)}</div>`
      : '';

    els.detailBody.innerHTML = `
      <div class="receipt-box">
        ${shopHeaderHtml}
        <div class="receipt-row"><span>အခြေအနေ</span><span class="status-pill ${st.cls}"><span class="dot"></span><span>${st.text}</span></span></div>
        <div class="receipt-row"><span>ရက်စွဲ</span><span>${escapeHtml(formatDisplayDate(getOrderDateIso(order)))} ${escapeHtml(formatTime(order.createdAt))}</span></div>
        <div class="receipt-row"><span>အရောင်းလမ်းကြောင်း</span><span>${order.channel === 'online' ? 'Online အရောင်း' : 'ဆိုင်အရောင်း'}</span></div>
        ${order.deliveryCity ? `<div class="receipt-row"><span>ပို့ရန်မြို့</span><span>${escapeHtml(order.deliveryCity)}</span></div>` : ''}
        ${order.deliveryCarrier ? `<div class="receipt-row"><span>Delivery</span><span>${escapeHtml(order.deliveryCarrier)}</span></div>` : ''}
        <div class="receipt-row"><span>ငွေကိုင်</span><span>${escapeHtml(order.soldByName || (order.soldByRole === 'staff' ? 'Staff' : 'Owner'))}</span></div>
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
        ${receiptFooterHtml}
      </div>
    `;

    els.detailModal.classList.add('open');
  }

  function parseSplitDigitalMethod(methodStr) {
    const m = String(methodStr || '').trim().match(/^Cash\s*\+\s*(.+)$/i);
    if (!m) return '';
    const digital = m[1].trim();
    if (!digital || /^COD$/i.test(digital)) return '';
    return digital;
  }

  function syncEditSplitUI(grandTotal, preserveSplit = false) {
    if (!els.editSplitBox) return;
    const digitalName = parseSplitDigitalMethod(els.editPayMethod.value);
    const isSplit = Boolean(digitalName);
    els.editSplitBox.classList.toggle('hidden', !isSplit);
    if (!isSplit) return;

    if (els.lblEditSplitDigital) {
      els.lblEditSplitDigital.textContent = `${digitalName} (MMK)`;
    }

    if (!preserveSplit) {
      const curCash = Math.min(grandTotal, Math.max(0, Number(els.editSplitCash.value) || 0));
      const nextDigital = Math.max(0, grandTotal - curCash);
      els.editSplitCash.value = curCash;
      els.editSplitDigital.value = nextDigital;
    }
  }

  function syncEditPaidAndCod(grandTotal, source = 'amount') {
    const nextStatus = els.editStatus.value;
    let method = els.editPayMethod.value.trim();

    if (source === 'status' && nextStatus === 'completed' && /^Credit$/i.test(method)) {
      method = 'Credit (Paid)';
      els.editPayMethod.value = method;
    }

    const isCredit = nextStatus === 'pending' || /^Credit$/i.test(method);
    const isSplit = Boolean(parseSplitDigitalMethod(method));

    if (isCredit) {
      els.editPaidNow.value = 0;
      els.editCod.value = 0;
      syncEditSplitUI(grandTotal, false);
      return;
    }

    if (isSplit) {
      els.editPaidNow.value = grandTotal;
      els.editCod.value = 0;
      syncEditSplitUI(grandTotal, false);
      return;
    }

    const curPaid = Math.max(0, Number(els.editPaidNow.value) || 0);
    const curCod = Math.max(0, Number(els.editCod.value) || 0);
    const methodIsCodOnly = /^Cash on Delivery$/i.test(method) || /^COD$/i.test(method);
    const methodIsPartialCod = /\+\s*COD$/i.test(method);

    if (source === 'method') {
      if (methodIsCodOnly) {
        els.editPaidNow.value = 0;
        els.editCod.value = grandTotal;
      } else if (methodIsPartialCod) {
        const clampedPaid = Math.min(grandTotal, curPaid);
        els.editPaidNow.value = clampedPaid;
        els.editCod.value = Math.max(0, grandTotal - clampedPaid);
      } else {
        els.editPaidNow.value = grandTotal;
        els.editCod.value = 0;
      }
      syncEditSplitUI(grandTotal, false);
      return;
    }

    const isCodOnly = methodIsCodOnly || (curCod > 0 && curPaid <= 0);
    const isPartialCod = methodIsPartialCod || (curCod > 0 && curPaid > 0);

    if (isCodOnly) {
      els.editPaidNow.value = 0;
      els.editCod.value = grandTotal;
    } else if (isPartialCod) {
      const clampedPaid = Math.min(grandTotal, curPaid);
      els.editPaidNow.value = clampedPaid;
      els.editCod.value = Math.max(0, grandTotal - clampedPaid);
    } else {
      els.editPaidNow.value = grandTotal;
      els.editCod.value = 0;
    }
    syncEditSplitUI(grandTotal, false);
  }

  function updateEditTotalsPreview(opts = {}) {
    if (!editingOrder) return 0;
    const subtotal = Math.max(0, Number(editingOrder.subtotal) || 0);
    const extraTotal = (editingOrder.extraCharges || []).reduce((s, c) => s + (Math.max(0, Number(c.amount) || 0)), 0);
    const rawDiscount = Math.max(0, Number(els.editDiscount.value) || 0);
    const discount = Math.min(subtotal, rawDiscount);
    if (opts.clampDiscount && rawDiscount > subtotal) {
      els.editDiscount.value = subtotal;
      showToast('လျှော့ဈေးသည် ပစ္စည်းဖိုးထက် မပိုရပါ');
    }
    const delivery = Math.max(0, Number(els.editDelivery.value) || 0);
    const grandTotal = Math.max(0, subtotal - discount + delivery + extraTotal);

    els.editSubtotalTxt.textContent = formatMMK(subtotal);
    els.editGrandTotalTxt.textContent = formatMMK(grandTotal);

    if (opts.syncPayments) {
      syncEditPaidAndCod(grandTotal, opts.source || 'amount');
    }
    return grandTotal;
  }

  function openEditModal(id) {
    if (window.AppSession && typeof window.AppSession.can === 'function' && !window.AppSession.can('canEditOrder')) {
      showToast('အော်ဒါပြင်ဆင်ခွင့် ပိတ်ထားပါသည်');
      return;
    }
    const order = orders.find(o => o.id === id);
    if (!order) return;
    editingOrder = order;

    const subtotal = Math.max(0, Number(order.subtotal) || 0);
    els.editTitle.textContent = `ပြင်ဆင်ရန် (${order.id})`;
    els.editOrderId.value = order.id;
    els.editDate.value = getOrderDateIso(order) || getLocalTodayIso();
    els.editChannel.value = order.channel === 'online' ? 'online' : 'shop';
    els.editStatus.value = order.status || 'completed';
    const allowRefund = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canRefund');
    const refundOpt = els.editStatus.querySelector('option[value="refunded"]');
    if (refundOpt) refundOpt.disabled = !allowRefund && order.status !== 'refunded';
    els.editStatus.disabled = !allowRefund && order.status === 'refunded';
    els.editCashier.value = order.soldByRole === 'staff' ? 'staff' : 'admin';
    els.editCustName.value = order.customer?.name || '';
    els.editCustPhone.value = order.customer?.phone || '';
    els.editCustNote.value = order.customer?.note || '';
    els.editCity.value = order.deliveryCity || '';
    els.editCarrier.value = order.deliveryCarrier || '';
    els.editPayMethod.value = order.paymentMethod || 'Cash';
    els.editTxRef.value = order.txRef || '';
    els.editDiscount.max = subtotal;
    els.editDiscount.value = Math.min(subtotal, Math.max(0, Number(order.discountAmount) || 0));
    els.editDelivery.value = order.delivery || 0;
    els.editPaidNow.value = order.paidNow || 0;
    els.editCod.value = order.codAmount || 0;

    if (els.editSplitCash && els.editSplitDigital) {
      els.editSplitCash.value = order.paymentBreakdown ? (order.paymentBreakdown.cash || 0) : 0;
      els.editSplitDigital.value = order.paymentBreakdown ? (order.paymentBreakdown.digital || 0) : 0;
    }

    const gt = updateEditTotalsPreview();
    syncEditSplitUI(gt, true);
    els.editModal.classList.add('open');
  }

  async function saveOrderEdit(e) {
    e.preventDefault();
    if (!editingOrder) return;

    const id = els.editOrderId.value;
    const prevOrder = editingOrder;
    const subtotal = Math.max(0, Number(prevOrder.subtotal) || 0);
    const rawDiscount = Math.max(0, Number(els.editDiscount.value) || 0);
    if (rawDiscount > subtotal) {
      els.editDiscount.value = subtotal;
      updateEditTotalsPreview({ syncPayments: true });
      showToast('လျှော့ဈေးသည် ပစ္စည်းဖိုးထက် မပိုရပါ');
      els.editDiscount.focus();
      return;
    }

    const grandTotal = updateEditTotalsPreview();
    const nextStatus = els.editStatus.value;
    const canRefund = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canRefund');
    if (!canRefund && nextStatus !== prevOrder.status && (nextStatus === 'refunded' || prevOrder.status === 'refunded')) {
      showToast('ငွေပြန်အမ်း (Refund) ခွင့် ပိတ်ထားပါသည်');
      return;
    }
    let nextPayMethod = els.editPayMethod.value.trim() || 'Cash';
    const discountAmount = Math.min(subtotal, rawDiscount);
    const delivery = Math.max(0, Number(els.editDelivery.value) || 0);
    let paidNow = Math.max(0, Number(els.editPaidNow.value) || 0);
    let codAmount = Math.max(0, Number(els.editCod.value) || 0);
    const deliveryCity = els.editCity.value.trim();
    const deliveryCarrier = els.editCarrier.value.trim();

    // Handle Cash + Digital Split Payment vs Non-Split (Bug #11)
    const splitDigitalName = parseSplitDigitalMethod(nextPayMethod);
    let paymentBreakdown = null;
    if (splitDigitalName) {
      const sCash = Math.max(0, Number(els.editSplitCash?.value) || 0);
      const sDigital = Math.max(0, Number(els.editSplitDigital?.value) || 0);
      if (Math.abs((sCash + sDigital) - grandTotal) > 1) {
        showToast(`Cash + ${splitDigitalName} ပေါင်းလဒ်သည် စုစုပေါင်း (${formatMMK(grandTotal)}) နှင့် ကိုက်ညီရပါမည်`);
        els.editSplitCash?.focus();
        return;
      }
      paidNow = grandTotal;
      codAmount = 0;
      if (sCash > 0 && sDigital > 0) {
        paymentBreakdown = { cash: sCash, digital: sDigital, digitalMethod: splitDigitalName };
        nextPayMethod = `Cash + ${splitDigitalName}`;
      } else if (sDigital > 0) {
        nextPayMethod = splitDigitalName;
      } else {
        nextPayMethod = 'Cash';
      }
    } else if (nextStatus === 'completed' && nextPayMethod !== 'Credit') {
      // Validate Paid + COD matches Grand Total (Bug #9)
      if (Math.abs((paidNow + codAmount) - grandTotal) > 1) {
        showToast(`လက်ခံပြီး + COD ပေါင်းလဒ်သည် စုစုပေါင်း (${formatMMK(grandTotal)}) နှင့် ကိုက်ညီရပါမည်`);
        els.editPaidNow.focus();
        return;
      }
    }

    let paymentStatus = 'paid';
    if (codAmount > 0 && paidNow > 0) paymentStatus = 'partial_cod';
    else if (codAmount > 0) paymentStatus = 'cod';
    else if (nextStatus === 'pending' || nextPayMethod === 'Credit') paymentStatus = 'unpaid';

    // Determine clean paidMethod for reports reconciliation
    let paidMethod = '';
    if (paidNow > 0) {
      if (paymentBreakdown) {
        paidMethod = nextPayMethod;
      } else if (/^Credit\b/i.test(nextPayMethod)) {
        paidMethod = (prevOrder.paidMethod && !/^Credit\b/i.test(prevOrder.paidMethod)) ? prevOrder.paidMethod : 'Cash';
      } else if (/\+\s*COD$/i.test(nextPayMethod)) {
        paidMethod = nextPayMethod.replace(/\s*\+\s*COD$/i, '').trim() || 'Online Pay';
      } else {
        paidMethod = nextPayMethod.replace(/\s*\(Paid\)$/i, '').trim() || 'Cash';
      }
    }

    const existingDeliveries = window.DeliveryStore ? await DeliveryStore.getAll() : [];
    const linkedDelivery = existingDeliveries.find(d => d.orderId === id) || null;
    let stockRestoredFlag = Boolean(prevOrder.stockRestored || (linkedDelivery && linkedDelivery.stockRestored));
    let updatedItems = Array.isArray(prevOrder.items) ? prevOrder.items.map(it => ({ ...it })) : [];
    let didReDeductStock = false;

    // Case A: Non-refunded -> Refunded (offer stock restore once)
    if (nextStatus === 'refunded' && prevOrder.status !== 'refunded' && !stockRestoredFlag && updatedItems.length) {
      if (confirm('ငွေပြန်အမ်း (Refunded) ပြောင်းလိုက်လို့ ပစ္စည်းလက်ကျန် ပြန်ပေါင်းထည့်မလား?')) {
        await ProductStore.restoreStock(updatedItems);
        stockRestoredFlag = true;
      }
    }
    // Case B: Refunded -> Completed / Pending (Bug #12: re-deduct stock!)
    else if (prevOrder.status === 'refunded' && nextStatus !== 'refunded' && stockRestoredFlag && updatedItems.length) {
      const stockRes = await ProductStore.deductStockWithReport(updatedItems);
      updatedItems = stockRes.items;
      stockRestoredFlag = false;
      didReDeductStock = true;
    }

    const nextRole = els.editCashier.value === 'staff' ? 'staff' : 'admin';
    const nextSoldByName = nextRole === prevOrder.soldByRole
      ? (prevOrder.soldByName || (nextRole === 'staff' ? 'Staff' : 'Owner'))
      : (nextRole === 'staff' ? 'Staff' : 'Owner');

    const patch = {
      saleDate: els.editDate.value || getLocalTodayIso(),
      channel: els.editChannel.value === 'online' ? 'online' : 'shop',
      status: nextStatus,
      stockRestored: stockRestoredFlag,
      items: updatedItems,
      soldByRole: nextRole,
      soldByName: nextSoldByName,
      customer: {
        name: els.editCustName.value.trim(),
        phone: els.editCustPhone.value.trim(),
        note: els.editCustNote.value.trim()
      },
      deliveryCity,
      deliveryCarrier,
      paymentMethod: nextPayMethod,
      paidMethod,
      paymentStatus,
      paymentBreakdown,
      txRef: els.editTxRef.value.trim(),
      discountAmount,
      delivery,
      grandTotal,
      paidNow,
      codAmount
    };

    const updated = await OrderStore.update(id, patch);

    // Sync linked Delivery record (or create if carrier newly added)
    if (updated && window.DeliveryStore) {
      if (linkedDelivery) {
        const deliPatch = {
          handedDate: updated.saleDate,
          carrier: updated.deliveryCarrier || linkedDelivery.carrier,
          deliveryCity: updated.deliveryCity,
          customerName: updated.customer?.name || 'လက်လီဝယ်သူ',
          customerPhone: updated.customer?.phone || '',
          customerAddress: updated.customer?.note || '',
          items: updated.items || linkedDelivery.items,
          codAmount: updated.codAmount,
          paidNow: updated.paidNow,
          customerDeliFee: updated.delivery,
          stockRestored: stockRestoredFlag
        };
        if (nextStatus === 'refunded' && linkedDelivery.status !== 'returned') {
          deliPatch.status = 'returned';
          deliPatch.settled = (Number(linkedDelivery.deliFee) || 0) === 0;
        } else if (prevOrder.status === 'refunded' && nextStatus !== 'refunded' && linkedDelivery.status === 'returned') {
          deliPatch.status = 'handed';
          deliPatch.settled = (updated.codAmount - (Number(linkedDelivery.deliFee) || 0)) === 0;
        }
        await DeliveryStore.update(linkedDelivery.id, deliPatch);
      } else if (updated.deliveryCarrier && nextStatus !== 'refunded') {
        const isOwnCar = updated.deliveryCarrier.includes('ကိုယ်ပိုင်');
        const actualFee = isOwnCar ? 0 : (Number(updated.delivery) || 0);
        const itemsSummary = (updated.items || []).map(i => `${i.name} × ${i.qty}`).join(', ');
        await DeliveryStore.add({
          orderId: updated.id,
          trackingNo: '',
          carrier: updated.deliveryCarrier,
          deliveryCity: updated.deliveryCity,
          handedDate: updated.saleDate,
          customerName: updated.customer?.name || 'လက်လီဝယ်သူ',
          customerPhone: updated.customer?.phone || '',
          customerAddress: updated.customer?.note || '',
          itemsSummary,
          items: updated.items || [],
          paidNow: updated.paidNow,
          paidMethod: updated.paidMethod || '',
          codAmount: updated.codAmount,
          customerDeliFee: updated.delivery,
          deliFee: actualFee,
          settled: (updated.codAmount - actualFee) === 0,
          status: 'handed'
        });
      }
    }

    orders = await OrderStore.getAll();
    els.editModal.classList.remove('open');
    editingOrder = null;
    renderTable();
    showToast(didReDeductStock ? 'အော်ဒါပြင်ဆင်ပြီး ပစ္စည်းလက်ကျန် ပြန်နှုတ်ပြီးပါပြီ' : 'အော်ဒါ ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ');
  }

  async function markOrderCompleted(id) {
    const order = orders.find(o => o.id === id);
    const canMarkPaid = order && (order.status === 'pending' || (order.status === 'completed' && order.paymentMethod === 'Credit' && order.paymentStatus !== 'paid'));
    if (!canMarkPaid) return;
    if (!confirm(`${order.id} ကို အကြွေးဆပ် / ငွေရှင်းပြီး (Cash) အဖြစ် မှတ်သားမလား?`)) return;
    await OrderStore.updateStatus(id, 'completed', { paidMethod: 'Cash' });
    orders = await OrderStore.getAll();
    renderTable();
    showToast('အကြွေးဆပ်ပြီး (Cash) အဖြစ် မှတ်သားပြီးပါပြီ');
  }

  async function refundOrder(id) {
    if (window.AppSession && typeof window.AppSession.can === 'function' && !window.AppSession.can('canRefund')) {
      showToast('ငွေပြန်အမ်း (Refund) ခွင့် ပိတ်ထားပါသည်');
      return;
    }
    const order = orders.find(o => o.id === id);
    if (!order || order.status === 'refunded') return;

    const deliveries = window.DeliveryStore ? await DeliveryStore.getAll() : [];
    const linked = deliveries.find(d => d.orderId === id) || null;
    const alreadyRestored = Boolean(order.stockRestored || (linked && linked.stockRestored));

    const promptMsg = alreadyRestored
      ? `${order.id} ကို ငွေပြန်အမ်း (Refunded) ပြောင်းမလား? (လက်ကျန်ကို ပြန်ပေါင်းပြီးသားဖြစ်ပါသည်)`
      : `${order.id} ကို ငွေပြန်အမ်းပြီး ပစ္စည်းလက်ကျန် ပြန်ပေါင်းထည့်မှာ သေချာပါသလား?`;
    if (!confirm(promptMsg)) return;

    if (!alreadyRestored) {
      await ProductStore.restoreStock(order.items);
    }
    await OrderStore.updateStatus(id, 'refunded', { stockRestored: true });

    // Sync linked Delivery so COD does not remain active and stock cannot be restored twice
    if (linked && window.DeliveryStore) {
      await DeliveryStore.update(linked.id, {
        status: 'returned',
        stockRestored: true,
        settled: (Number(linked.deliFee) || 0) === 0
      });
    }

    orders = await OrderStore.getAll();
    renderTable();
    showToast(linked ? 'ငွေပြန်အမ်းပြီး Delivery ကိုလည်း Return ပြောင်းပြီးပါပြီ' : 'ငွေပြန်အမ်းပြီး လက်ကျန်ပြန်ပေါင်းထည့်ပြီးပါပြီ');
  }

  async function deleteOrder(id) {
    if (window.AppSession && typeof window.AppSession.can === 'function' && !window.AppSession.can('canEditOrder')) {
      showToast('အော်ဒါဖျက်ခွင့် ပိတ်ထားပါသည်');
      return;
    }
    const order = orders.find(o => o.id === id);
    if (!order) return;
    const label = `${order.id}${order.customer?.name ? ' (' + order.customer.name + ')' : ''}`;
    if (!confirm(`"${label}" ဘောင်ချာကို အပြီးဖျက်မှာ သေချာပါသလား?`)) return;

    const deliveries = window.DeliveryStore ? await DeliveryStore.getAll() : [];
    const linked = deliveries.find(d => d.orderId === id) || null;
    const alreadyRestored = Boolean(order.stockRestored || (linked && linked.stockRestored));
    let didRestoreStock = alreadyRestored;

    if (!alreadyRestored && order.status !== 'refunded' && Array.isArray(order.items) && order.items.length) {
      if (confirm('ဖျက်လိုက်တဲ့ ဘောင်ချာထဲက ပစ္စည်းလက်ကျန်တွေကို ပြန်ပေါင်းထည့်မလား?')) {
        await ProductStore.restoreStock(order.items);
        didRestoreStock = true;
      }
    }

    if (linked && window.DeliveryStore) {
      if (confirm(`ချိတ်ဆက်ထားတဲ့ Delivery မှတ်တမ်း (${linked.carrier}) ကိုပါ ဖျက်မလား?\n(Cancel နှိပ်ပါက Delivery ကို Return အဖြစ်ပြောင်းပြီး COD ဖျက်ပေးမည်)`)) {
        await DeliveryStore.remove(linked.id);
      } else {
        await DeliveryStore.update(linked.id, {
          status: 'returned',
          codAmount: 0,
          stockRestored: didRestoreStock,
          settled: (Number(linked.deliFee) || 0) === 0
        });
      }
    }

    orders = await OrderStore.remove(id);
    renderTable();
    showToast('အော်ဒါ ဖျက်လိုက်ပါပြီ');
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

    const headers = [
      'Invoice', 'Date', 'Channel', 'Cashier', 'Customer', 'Phone',
      'DeliveryCarrier', 'DeliveryCity', 'Payment', 'TxRef', 'Status',
      'Subtotal', 'Discount', 'DeliveryFee', 'GrandTotal', 'PaidNow', 'COD'
    ];
    const rows = filtered.map(o => [
      o.id,
      getOrderDateIso(o),
      o.channel === 'online' ? 'Online' : 'Shop',
      o.soldByRole === 'staff' ? 'Staff' : 'Owner',
      o.customer?.name || '',
      o.customer?.phone || '',
      o.deliveryCarrier || '',
      o.deliveryCity || '',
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
    document.addEventListener('app:rolechange', renderTable);

    // Mobile Filter Toggle
    els.btnToggleFilter?.addEventListener('click', () => {
      const isOpen = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(isOpen));
    });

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
      else if (action === 'edit') openEditModal(id);
      else if (action === 'complete') markOrderCompleted(id);
      else if (action === 'refund') refundOrder(id);
      else if (action === 'delete') deleteOrder(id);
    });

    // Edit Modal Live Total, Discount Cap, Paid/COD Sync & Split Breakdown Sync
    els.editDiscount?.addEventListener('input', () => {
      updateEditTotalsPreview({ clampDiscount: true, syncPayments: true });
    });
    els.editDelivery?.addEventListener('input', () => {
      updateEditTotalsPreview({ syncPayments: true });
    });
    els.editStatus?.addEventListener('change', () => {
      updateEditTotalsPreview({ syncPayments: true, source: 'status' });
    });
    els.editPayMethod?.addEventListener('input', () => {
      updateEditTotalsPreview({ syncPayments: true, source: 'method' });
    });
    els.editPaidNow?.addEventListener('input', () => {
      if (!editingOrder) return;
      const gt = updateEditTotalsPreview();
      const paid = Math.min(gt, Math.max(0, Number(els.editPaidNow.value) || 0));
      if (els.editChannel.value === 'online' || (Number(els.editCod.value) || 0) > 0 || /COD/i.test(els.editPayMethod.value)) {
        els.editCod.value = Math.max(0, gt - paid);
      }
    });
    els.editCod?.addEventListener('input', () => {
      if (!editingOrder) return;
      const gt = updateEditTotalsPreview();
      const cod = Math.min(gt, Math.max(0, Number(els.editCod.value) || 0));
      els.editPaidNow.value = Math.max(0, gt - cod);
    });
    els.editSplitCash?.addEventListener('input', () => {
      if (!editingOrder) return;
      const gt = updateEditTotalsPreview();
      const sCash = Math.min(gt, Math.max(0, Number(els.editSplitCash.value) || 0));
      els.editSplitDigital.value = Math.max(0, gt - sCash);
    });
    els.editSplitDigital?.addEventListener('input', () => {
      if (!editingOrder) return;
      const gt = updateEditTotalsPreview();
      const sDig = Math.min(gt, Math.max(0, Number(els.editSplitDigital.value) || 0));
      els.editSplitCash.value = Math.max(0, gt - sDig);
    });
    els.editForm?.addEventListener('submit', saveOrderEdit);

    // CSV Export & Print
    els.btnExportCsv.addEventListener('click', exportOrdersCsv);
    async function doOrderReceiptPrint(forcePrompt) {
      if (window.PosPrinter && activeDetailOrder) {
        try {
          const res = await PosPrinter.printReceipt(activeDetailOrder, null, { allowPrompt: true, forcePrompt: Boolean(forcePrompt) });
          if (res && res.mode === 'canceled') return;
          if (res && (res.mode === 'bluetooth' || res.mode === 'usb')) {
            showToast(`ဘောင်ချာ Print ထုတ်ပြီးပါပြီ${res.deviceName ? ' (' + res.deviceName + ')' : ''}`);
          }
        } catch (err) {
          showToast(err?.message || 'Print ထုတ်မရပါ');
        }
      } else {
        window.print();
      }
    }
    els.btnPickPrintOrder?.addEventListener('click', () => doOrderReceiptPrint(true));
    els.btnPrintOrder.addEventListener('click', () => doOrderReceiptPrint(false));

    // Close Modals
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    [els.detailModal, els.editModal].forEach(modal => {
      modal?.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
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
    await loadEditSuggestions();
    orders = await OrderStore.getAll();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
