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
  let editItems = [];
  let editOrigDeductedMap = new Map();
  let editWasStockRestored = false;
  let productsCatalog = [];
  let flatCatalog = [];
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
    editItemsCount: document.getElementById('editOrderItemsCount'),
    editItemAddWrap: document.getElementById('editItemAddWrap'),
    editItemSearchInput: document.getElementById('editItemSearchInput'),
    editItemPickerMenu: document.getElementById('editItemPickerMenu'),
    editItemsList: document.getElementById('editOrderItemsList'),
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
    editRetainedBox: document.getElementById('editOrderRetainedBox'),
    editRetainedDeposit: document.getElementById('editOrderRetainedDeposit'),
    editRetainedMethod: document.getElementById('editOrderRetainedMethod'),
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

  function formatShortMMK(val) {
    const num = Math.round(Number(val) || 0);
    return num.toLocaleString('en-US');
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

  function isInactiveOrderStatus(status) {
    return status === 'refunded' || status === 'returned';
  }

  function cleanDepositMethod(raw) {
    const cleaned = String(raw || '')
      .replace(/\s*\+\s*COD$/i, '')
      .replace(/\s*\(Paid\)$/i, '')
      .trim();
    if (!cleaned || /^Cash on Delivery$/i.test(cleaned) || /^COD$/i.test(cleaned) || /^Credit$/i.test(cleaned)) {
      return 'Cash';
    }
    return cleaned;
  }

  function getStatusMeta(status) {
    if (status === 'pending') return { cls: 'status-low', text: 'Pending' };
    if (status === 'returned') return { cls: 'status-returned', text: 'Return ဖြစ်' };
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
    else if (st === 'returned') parts.push('Return ဖြစ်');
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
        ? `<button class="icon-btn btn-ok" type="button" title="ငွေရှင်းပြီးဟုမှတ်ရန်" data-order-action="complete" aria-label="ငွေရှင်းပြီးဟုမှတ်ရန်" data-caption="ငွေရှင်း">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </button>`
        : '';

      const canEdit = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canEditOrder');
      const canRefund = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canRefund');

      const editBtnHtml = canEdit
        ? `<button class="icon-btn" type="button" title="ပြင်ဆင်ရန်" data-order-action="edit" aria-label="ပြင်ဆင်ရန်" data-caption="ပြင်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>`
        : '';

      const deleteBtnHtml = canEdit
        ? `<button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-order-action="delete" aria-label="ဖျက်ရန်" data-caption="ဖျက်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                  <path d="M10 11v6"></path>
                  <path d="M14 11v6"></path>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
                </svg>
              </button>`
        : '';

      const refundBtn = (canRefund && !isInactiveOrderStatus(o.status))
        ? `<button class="icon-btn" type="button" title="ငွေပြန်အမ်းရန်" data-order-action="refund" aria-label="ငွေပြန်အမ်းရန်" data-caption="ပြန်အမ်း">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="1 4 1 10 7 10"></polyline>
              <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>
            </svg>
          </button>`
        : '';

      return `
        <tr data-order-id="${escapeHtml(o.id)}">
          <td data-part="head">
            <div class="order-date-main">${escapeHtml(dateStr)}${timeStr ? ' • ' + escapeHtml(timeStr) : ''}</div>
            <div class="product-sku">${escapeHtml(o.id)}</div>
          </td>
          <td data-part="badge">${chBadge}</td>
          <td data-field="ဖောက်သည်">
            <div class="order-cust-name">${escapeHtml(custName)}</div>
            ${custPhone ? `<div class="product-sku">${escapeHtml(custPhone)}</div>` : ''}
          </td>
          <td data-field="ငွေကိုင်">
            <span class="cashier-pill">${escapeHtml(cashierText)}</span>
          </td>
          <td data-field="ပို့ဆောင်ရေး">${deliveryCellHtml}</td>
          <td data-field="ငွေပေးချေမှု">
            <span class="order-pay-method">${escapeHtml(o.paymentMethod || 'Cash')}</span>
            ${o.creditPaidDate && o.status === 'completed' ? `<div class="product-sku">${escapeHtml(o.paidMethod)} · ${escapeHtml(formatDisplayDate(o.creditPaidDate))}</div>` : ''}
          </td>
          <td data-field="စုစုပေါင်း" class="text-right">
            <div class="price-sell">${formatMMK(o.grandTotal)}</div>
            <div class="product-sku">${o.items.length} မျိုး</div>
          </td>
          <td data-field="အခြေအနေ" class="text-right">
            <span class="status-pill ${st.cls}">
              <span class="dot"></span>
              <span>${st.text}</span>
            </span>
            ${isInactiveOrderStatus(o.status) && !o.stockRestored ? `<div class="product-sku">${o.returnDisposition === 'lost' ? 'ပစ္စည်းဆုံးရှုံး' : 'ပစ္စည်းပြန်မဝင်သေး'}</div>` : ''}
            ${(o.status === 'returned' && (Number(o.retainedDeposit) || 0) > 0) ? `<div class="deli-retained-tag mt-4">စရံသိမ်း +${formatShortMMK(o.retainedDeposit)}</div>` : ''}
          </td>
          <td data-part="actions" class="text-right">
            <div class="action-group">
              <button class="icon-btn" type="button" title="အသေးစိတ်ကြည့်ရန်" data-order-action="view" aria-label="အသေးစိတ်ကြည့်ရန်" data-caption="ကြည့်">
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
        ${(order.status === 'returned' && (Number(order.retainedDeposit) || 0) > 0) ? `
          <div class="receipt-divider"></div>
          <div class="receipt-row"><span>Return စရံသိမ်းငွေ (${escapeHtml(order.retainedDepositMethod || 'Cash')})</span><strong class="net-pos">+ ${formatMMK(order.retainedDeposit)}</strong></div>
        ` : ''}
        ${receiptFooterHtml}
      </div>
    `;

    els.detailModal.classList.add('open');
  }

  /* =======================================================
     ORDER ITEM EDITOR (Catalog Lookup, Stock Pool & Live Totals)
     ======================================================= */
  function makeItemKey(productId, variantId = null) {
    return variantId ? `${productId}__${variantId}` : String(productId || '');
  }

  function buildFlatCatalog(prods) {
    const out = [];
    (prods || []).forEach(p => {
      if (p.productType === 'variant' && Array.isArray(p.variants) && p.variants.length) {
        p.variants.forEach(v => {
          const displayName = `${p.name} (${v.label})`;
          out.push({
            key: makeItemKey(p.id, v.id),
            productId: p.id,
            variantId: v.id,
            name: displayName,
            searchText: `${p.name} ${v.label} ${v.barcode || ''} ${v.sku || ''} ${p.category || ''}`.toLowerCase(),
            stock: Math.max(0, Number(v.stock) || 0),
            buyPrice: Math.max(0, Number(v.buyPrice) || 0),
            sellPrice: Math.max(0, Number(v.sellPrice) || 0),
            wholesalePrice: Math.max(0, Number(v.wholesalePrice) || 0),
            priceTarget: v,
            unitWord: 'ထုပ်'
          });
        });
      } else {
        out.push({
          key: makeItemKey(p.id, null),
          productId: p.id,
          variantId: null,
          name: p.name,
          searchText: `${p.name} ${p.barcode || ''} ${p.sku || ''} ${p.category || ''}`.toLowerCase(),
          stock: Math.max(0, Number(p.stock) || 0),
          buyPrice: Math.max(0, Number(p.buyPrice) || 0),
          sellPrice: Math.max(0, Number(p.sellPrice) || 0),
          wholesalePrice: Math.max(0, Number(p.wholesalePrice) || 0),
          priceTarget: p,
          unitWord: 'ခု'
        });
      }
    });
    flatCatalog = out;
  }

  function getCatalogEntry(productId, variantId = null) {
    const key = makeItemKey(productId, variantId);
    return flatCatalog.find(x => x.key === key) || null;
  }

  function getEditItemMaxAllowed(productId, variantId = null) {
    const cat = getCatalogEntry(productId, variantId);
    if (!cat) return Infinity; // Legacy / deleted product: do not artificially block
    const key = makeItemKey(productId, variantId);
    const origHeld = editWasStockRestored ? 0 : (editOrigDeductedMap.get(key) || 0);
    return Number((cat.stock + origHeld).toFixed(2));
  }

  function getDraftQtyForKey(key) {
    return editItems.reduce((sum, it) => {
      return makeItemKey(it.productId, it.variantId) === key
        ? Number((sum + (Number(it.qty) || 0)).toFixed(2))
        : sum;
    }, 0);
  }

  function calcEditItemsSubtotal() {
    return editItems.reduce((sum, it) => {
      const lineTotal = Math.round((Number(it.qty) || 0) * (Number(it.rate) || 0));
      return sum + lineTotal;
    }, 0);
  }

  function renderEditItemPicker() {
    if (!els.editItemPickerMenu || !els.editItemSearchInput) return;
    const q = els.editItemSearchInput.value.trim().toLowerCase();
    const isWholesale = Boolean(editingOrder && editingOrder.isWholesale);
    const isRefunded = els.editStatus && isInactiveOrderStatus(els.editStatus.value);

    let matches = flatCatalog;
    if (q) {
      const starts = [];
      const contains = [];
      flatCatalog.forEach(it => {
        const lbl = it.name.toLowerCase();
        if (lbl.startsWith(q) || it.searchText.startsWith(q)) starts.push(it);
        else if (it.searchText.includes(q)) contains.push(it);
      });
      matches = [...starts, ...contains];
    }

    const limited = matches.slice(0, 30);
    if (!limited.length) {
      els.editItemPickerMenu.innerHTML = '<div class="combo-empty">ကုန်ပစ္စည်း မတွေ့ပါ</div>';
      return;
    }

    els.editItemPickerMenu.innerHTML = limited.map(cat => {
      const maxAllowed = getEditItemMaxAllowed(cat.productId, cat.variantId);
      const usedQty = getDraftQtyForKey(cat.key);
      const remaining = isFinite(maxAllowed) ? Math.max(0, Number((maxAllowed - usedQty).toFixed(2))) : 999;
      const isOut = !isRefunded && remaining <= 0;
      const rate = (isWholesale && cat.wholesalePrice > 0) ? cat.wholesalePrice : cat.sellPrice;
      const stockLabel = isOut ? 'ကုန်' : `ကျန် ${remaining}`;
      return `
        <button type="button" class="order-picker-row ${isOut ? 'is-out' : ''}" data-pick-key="${escapeHtml(cat.key)}" role="option">
          <div class="order-picker-main">
            <span class="order-picker-name">${escapeHtml(cat.name)}</span>
            <span class="order-picker-sub">${formatShortMMK(rate)} MMK${usedQty > 0 ? ` · ထည့်ပြီး ${usedQty}` : ''}</span>
          </div>
          <span class="order-picker-stock ${isOut ? 'is-zero' : ''}">${stockLabel}</span>
        </button>
      `;
    }).join('');
  }

  function openEditItemPicker() {
    if (!els.editItemPickerMenu) return;
    renderEditItemPicker();
    els.editItemPickerMenu.classList.remove('hidden');
  }

  function closeEditItemPicker() {
    els.editItemPickerMenu?.classList.add('hidden');
  }

  function addCatalogItemToEdit(key) {
    const cat = flatCatalog.find(x => x.key === key);
    if (!cat || !editingOrder) return false;

    const isRefunded = els.editStatus && isInactiveOrderStatus(els.editStatus.value);
    const maxAllowed = getEditItemMaxAllowed(cat.productId, cat.variantId);
    const usedQty = getDraftQtyForKey(cat.key);

    if (!isRefunded && usedQty >= maxAllowed) {
      window.AppSound?.play('error');
      showToast(`"${cat.name}" လက်ကျန်မလောက်ပါ (အများဆုံး ${maxAllowed} ${cat.unitWord})`);
      return false;
    }

    const isWholesale = Boolean(editingOrder.isWholesale);
    const existing = editItems.find(it => makeItemKey(it.productId, it.variantId) === cat.key);

    if (existing) {
      existing.qty = Number(((Number(existing.qty) || 0) + 1).toFixed(2));
      if (!existing.rateManual && window.ProductStore && typeof ProductStore.calculateItemPrice === 'function') {
        const calc = ProductStore.calculateItemPrice(cat.priceTarget, existing.qty, isWholesale);
        existing.rate = calc.rate;
      }
      existing.total = Math.round(existing.qty * existing.rate);
    } else {
      let rate = (isWholesale && cat.wholesalePrice > 0) ? cat.wholesalePrice : cat.sellPrice;
      if (window.ProductStore && typeof ProductStore.calculateItemPrice === 'function') {
        rate = ProductStore.calculateItemPrice(cat.priceTarget, 1, isWholesale).rate;
      }
      editItems.push({
        uid: 'ei_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
        productId: cat.productId,
        variantId: cat.variantId,
        name: cat.name,
        qty: 1,
        rate,
        buyPrice: cat.buyPrice,
        total: Math.round(rate),
        flavor: '',
        note: '',
        rateManual: false
      });
    }

    window.AppSound?.play('add');
    if (els.editItemSearchInput) els.editItemSearchInput.value = '';
    closeEditItemPicker();
    renderEditItemsList();
    updateEditTotalsPreview({ clampDiscount: true, syncPayments: true });
    return true;
  }

  function renderEditItemsList() {
    if (!els.editItemsList) return;
    const isRefunded = els.editStatus && isInactiveOrderStatus(els.editStatus.value);

    if (els.editItemsCount) {
      const totalQty = editItems.reduce((s, it) => s + (Number(it.qty) || 0), 0);
      els.editItemsCount.textContent = `${editItems.length} မျိုး · ${totalQty} ခု`;
    }

    if (!editItems.length) {
      els.editItemsList.innerHTML = '<div class="order-edit-items-empty">ပစ္စည်း မရှိတော့ပါ — အပေါ်မှ ရိုက်ရှာပြီး ထပ်ထည့်ပါ</div>';
      return;
    }

    els.editItemsList.innerHTML = editItems.map(it => {
      const key = makeItemKey(it.productId, it.variantId);
      const cat = getCatalogEntry(it.productId, it.variantId);
      const unitWord = it.variantId ? 'ထုပ်' : 'ခု';
      const maxAllowed = getEditItemMaxAllowed(it.productId, it.variantId);
      const usedTotal = getDraftQtyForKey(key);
      const atMax = !isRefunded && isFinite(maxAllowed) && usedTotal >= maxAllowed;
      const overStock = !isRefunded && isFinite(maxAllowed) && usedTotal > maxAllowed;
      const lineTotal = Math.round((Number(it.qty) || 0) * (Number(it.rate) || 0));
      const stockInfo = cat
        ? (overStock
            ? `<span class="order-edit-stock-warn">လက်ကျန်မလောက် (အများဆုံး ${maxAllowed})</span>`
            : `<span class="order-edit-stock-hint">အများဆုံး ${maxAllowed} ${unitWord}</span>`)
        : '';

      return `
        <div class="order-edit-item-row" data-edit-uid="${escapeHtml(it.uid)}">
          <div class="order-edit-item-top">
            <div class="order-edit-item-title-wrap">
              <div class="order-edit-item-name">${escapeHtml(it.name)}</div>
              ${stockInfo}
            </div>
            <button type="button" class="order-edit-item-rm" data-eitem-act="remove" title="ဖယ်ရှားရန်" aria-label="ဖယ်ရှားရန်">&times;</button>
          </div>

          <div class="order-edit-item-mid">
            <div class="order-edit-stepper">
              <button type="button" class="qty-btn qty-btn-dec order-edit-qbtn" data-eitem-act="dec" aria-label="လျှော့ရန်">−</button>
              <span class="order-edit-qval">${it.qty} ${unitWord}</span>
              <button type="button" class="qty-btn qty-btn-inc order-edit-qbtn ${atMax ? 'is-maxed' : ''}" data-eitem-act="inc" aria-label="တိုးရန်">+</button>
            </div>

            <div class="order-edit-rate-wrap">
              <span class="order-edit-rate-x">×</span>
              <input type="number" class="form-control order-edit-rate-input" data-eitem-field="rate" min="0" step="any" value="${it.rate}" aria-label="နှုန်းထား" />
            </div>

            <strong class="order-edit-line-total" data-eitem-total="1">${formatShortMMK(lineTotal)}</strong>
          </div>

          <input type="text" class="form-control order-edit-note-input" data-eitem-field="note" value="${escapeHtml(it.note || '')}" placeholder="မှတ်ချက် / အချို-အစပ် (ရွေးချယ်ရန်)" />
        </div>
      `;
    }).join('');
  }

  function parseSplitDigitalMethod(methodStr) {
    const m = String(methodStr || '').trim().match(/^Cash\s*\+\s*(.+)$/i);
    if (!m) return '';
    const digital = m[1].trim();
    if (!digital || /^COD$/i.test(digital)) return '';
    return digital;
  }

  function setRetainedMethodSelectValue(method) {
    if (!els.editRetainedMethod) return;
    const clean = cleanDepositMethod(method);
    const hasOpt = Array.from(els.editRetainedMethod.options).some(opt => opt.value === clean);
    els.editRetainedMethod.value = hasOpt ? clean : 'Cash';
  }

  function syncEditRetainedUI() {
    const status = els.editStatus.value;
    const inactive = isInactiveOrderStatus(status);
    els.editRetainedBox.classList.toggle('hidden', status !== 'returned');
    document.getElementById('returnStockBox').classList.toggle('hidden', !inactive);
    const stockState = document.getElementById('returnStockState');
    stockState.disabled = editWasStockRestored;
    stockState.value = editWasStockRestored ? 'restored'
      : (isInactiveOrderStatus(editingOrder.status) ? editingOrder.returnDisposition || 'transit' : 'restored');
    const limit = OrderStore.availableDeposit(editingOrder);
    els.editRetainedDeposit.max = limit;
    els.editRetainedDeposit.value = status === 'returned' && editingOrder.status === 'returned' ? limit : 0;
    document.getElementById('depositLimit').textContent = 'သိမ်းနိုင်သည့် စရံ အများဆုံး ' + formatMMK(limit);
    setRetainedMethodSelectValue(editingOrder.retainedDepositMethod || editingOrder.paidMethod || 'Cash');
    for (const field of [els.editPayMethod, els.editDiscount, els.editDelivery, els.editPaidNow, els.editCod,
      els.editSplitCash, els.editSplitDigital]) field.disabled = inactive;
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
      method = '';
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
    const subtotal = calcEditItemsSubtotal();
    const extraTotal = (editingOrder.extraCharges || []).reduce((s, c) => s + (Math.max(0, Number(c.amount) || 0)), 0);
    if (els.editDiscount) els.editDiscount.max = subtotal;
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

  async function openEditModal(id) {
    if (window.AppSession && typeof window.AppSession.can === 'function' && !window.AppSession.can('canEditOrder')) {
      showToast('အော်ဒါပြင်ဆင်ခွင့် ပိတ်ထားပါသည်');
      return;
    }
    const order = orders.find(o => o.id === id);
    if (!order) return;
    editingOrder = order;

    try {

    // Load fresh products & linked delivery so available stock limits are 100% accurate
    const [freshProducts, existingDeliveries] = await Promise.all([
      window.ProductStore ? ProductStore.getAll() : Promise.resolve([]),
      window.DeliveryStore ? DeliveryStore.getAll() : Promise.resolve([])
    ]);
    productsCatalog = freshProducts;
    buildFlatCatalog(freshProducts);

    const linkedDeli = existingDeliveries.find(d => d.orderId === id) || null;
    editWasStockRestored = Boolean(order.stockRestored || (linkedDeli && linkedDeli.stockRestored));

    // Track exact quantities originally deducted by this order
    editOrigDeductedMap = new Map();
    if (!editWasStockRestored) {
      (order.items || []).forEach(it => {
        const key = makeItemKey(it.productId, it.variantId || null);
        const ded = (it.deductedQty !== undefined && it.deductedQty !== null)
          ? Math.max(0, Number(it.deductedQty) || 0)
          : Math.max(0, Number(it.qty) || 0);
        if (ded > 0) {
          editOrigDeductedMap.set(key, Number(((editOrigDeductedMap.get(key) || 0) + ded).toFixed(2)));
        }
      });
    }

    // Clone order items into editable draft array
    editItems = (order.items || []).map((it, idx) => {
      const qty = Number(it.qty) > 0 ? Number(it.qty) : 1;
      const rate = Math.max(0, Number(it.rate) || 0);
      return {
        uid: `ei_${idx}_${Date.now().toString(36)}`,
        productId: it.productId || '',
        variantId: it.variantId || null,
        name: it.name || 'ပစ္စည်း',
        qty,
        rate,
        buyPrice: Math.max(0, Number(it.buyPrice) || 0),
        total: Math.round(qty * rate),
        flavor: it.flavor || '',
        note: it.note || '',
        deductedQty: it.deductedQty,
        rateManual: false
      };
    });

    if (els.editItemSearchInput) els.editItemSearchInput.value = '';
    closeEditItemPicker();

    els.editTitle.textContent = `ပြင်ဆင်ရန် (${order.id})`;
    els.editOrderId.value = order.id;
    els.editDate.value = getOrderDateIso(order) || getLocalTodayIso();
    els.editChannel.value = order.channel === 'online' ? 'online' : 'shop';
    els.editStatus.value = order.status || 'completed';
    const allowRefund = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canRefund');
    const refundOpt = els.editStatus.querySelector('option[value="refunded"]');
    const returnOpt = els.editStatus.querySelector('option[value="returned"]');
    if (refundOpt) refundOpt.disabled = !allowRefund && order.status !== 'refunded';
    if (returnOpt) returnOpt.disabled = !allowRefund && order.status !== 'returned';
    els.editStatus.disabled = !allowRefund && isInactiveOrderStatus(order.status);
    els.editCashier.value = order.soldByRole === 'staff' ? 'staff' : 'admin';
    els.editCustName.value = order.customer?.name || '';
    els.editCustPhone.value = order.customer?.phone || '';
    els.editCustNote.value = order.customer?.note || '';
    els.editCity.value = order.deliveryCity || '';
    els.editCarrier.value = order.deliveryCarrier || '';
    els.editPayMethod.value = order.paymentMethod || 'Cash';
    els.editTxRef.value = order.txRef || '';

    const subtotal = calcEditItemsSubtotal();
    els.editDiscount.max = subtotal;
    els.editDiscount.value = Math.min(subtotal, Math.max(0, Number(order.discountAmount) || 0));
    els.editDelivery.value = order.delivery || 0;
    els.editPaidNow.value = order.paidNow || 0;
    els.editCod.value = order.codAmount || 0;

    if (els.editSplitCash && els.editSplitDigital) {
      els.editSplitCash.value = order.paymentBreakdown ? (order.paymentBreakdown.cash || 0) : 0;
      els.editSplitDigital.value = order.paymentBreakdown ? (order.paymentBreakdown.digital || 0) : 0;
    }
    if (els.editRetainedDeposit) {
      els.editRetainedDeposit.value = order.status === 'returned' ? (Number(order.retainedDeposit) || 0) : 0;
    }
    setRetainedMethodSelectValue(order.retainedDepositMethod || order.paidMethod || order.paymentMethod || 'Cash');

    renderEditItemsList();
    const gt = updateEditTotalsPreview();
    syncEditSplitUI(gt, true);
    syncEditRetainedUI('open');
    els.editModal.classList.add('open');
    } catch (err) {
      console.error('openEditModal error:', err);
      editingOrder = null;
      showToast(err?.message || 'အော်ဒါပြင်ဆင်ရန် ဖွင့်မရပါ');
    }
  }

  async function saveOrderEdit(e) {
    e.preventDefault();
    if (!editingOrder) return;

    const id = els.editOrderId.value;
    const freshOrdersList = await OrderStore.getAll();
    const prevOrder = freshOrdersList.find(o => o.id === id);
    if (!prevOrder || prevOrder.createdAt !== editingOrder.createdAt || prevOrder.updatedAt !== editingOrder.updatedAt) {
      orders = freshOrdersList;
      els.editModal.classList.remove('open');
      renderTable();
      showToast('အော်ဒါပြောင်းထားပါသည်။ ပြန်ဖွင့်ပြီး စစ်ဆေးပါ။');
      return;
    }
    if (window.AppSession && !window.AppSession.can('canEditOrder')) {
      showToast('အော်ဒါပြင်ဆင်ခွင့် ပိတ်ထားပါသည်');
      return;
    }

    // Validate at least 1 valid item remains
    const cleanDraftItems = editItems
      .filter(it => (Number(it.qty) || 0) > 0)
      .map(it => {
        const qty = Number(it.qty) || 0;
        const rate = Math.max(0, Number(it.rate) || 0);
        return {
          productId: it.productId || '',
          variantId: it.variantId || null,
          name: it.name || 'ပစ္စည်း',
          qty,
          rate,
          buyPrice: Math.max(0, Number(it.buyPrice) || 0),
          total: Math.round(qty * rate),
          flavor: it.flavor || '',
          note: String(it.note || '').trim(),
          deductedQty: it.deductedQty
        };
      });

    if (!cleanDraftItems.length) {
      window.AppSound?.play('error');
      showToast('အော်ဒါတွင် ကုန်ပစ္စည်း အနည်းဆုံး ၁ မျိုး ရှိရပါမည် (အားလုံးဖျက်လိုပါက ဘောင်ချာဖျက်/Refund လုပ်ပါ)');
      return;
    }

    const subtotal = cleanDraftItems.reduce((s, it) => s + it.total, 0);
    const rawDiscount = Math.max(0, Number(els.editDiscount.value) || 0);
    if (rawDiscount > subtotal) {
      els.editDiscount.value = subtotal;
      updateEditTotalsPreview({ syncPayments: true });
      window.AppSound?.play('error');
      showToast('လျှော့ဈေးသည် ပစ္စည်းဖိုးထက် မပိုရပါ');
      els.editDiscount.focus();
      return;
    }

    if (window.AppSession && !window.AppSession.can('canDiscount') && rawDiscount !== (Number(prevOrder.discountAmount) || 0)) {
      showToast('လျှော့ဈေးပြင်ခွင့် မရှိပါ');
      return;
    }
    const grandTotal = updateEditTotalsPreview();
    const nextStatus = els.editStatus.value;
    const canRefund = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canRefund');
    if (!canRefund && nextStatus !== prevOrder.status && (isInactiveOrderStatus(nextStatus) || isInactiveOrderStatus(prevOrder.status))) {
      window.AppSound?.play('error');
      showToast('Return / ငွေပြန်အမ်း (Refund) ခွင့် ပိတ်ထားပါသည်');
      return;
    }

    let nextPayMethod = els.editPayMethod.value.trim() || 'Cash';
    const discountAmount = Math.min(subtotal, rawDiscount);
    const delivery = Math.max(0, Number(els.editDelivery.value) || 0);
    let paidNow = Math.max(0, Number(els.editPaidNow.value) || 0);
    let codAmount = Math.max(0, Number(els.editCod.value) || 0);
    const deliveryCity = els.editCity.value.trim();
    const deliveryCarrier = els.editCarrier.value.trim();

    if (nextStatus === 'pending' || (nextStatus === 'completed' && /^Credit$/i.test(nextPayMethod))) {
      if (!els.editCustName.value.trim() && !els.editCustPhone.value.trim()) {
        showToast('အကြွေးရောင်းရန် ဖောက်သည်အမည် သို့မဟုတ် ဖုန်းနံပါတ် ထည့်ပါ');
        return;
      }
      nextPayMethod = 'Credit';
      paidNow = 0;
      codAmount = 0;
    }
    if (prevOrder.status === 'pending' && nextStatus === 'completed' && (!els.editPayMethod.value.trim() || nextPayMethod === 'Credit (Paid)')) {
      showToast('လက်ခံသည့်နည်းလမ်း ရွေးပါ။ အကြွေးဆပ်ရန် ငွေရှင်းခလုတ်ကိုလည်း သုံးနိုင်ပါသည်။');
      els.editPayMethod.focus();
      return;
    }
    if (nextStatus === 'completed' && nextPayMethod === 'Credit') {
      showToast('အကြွေးမရှင်းသေးပါက Pending ရွေးပါ');
      return;
    }
    if (nextStatus === 'completed' && codAmount > 0 && !deliveryCarrier) {
      showToast('COD အတွက် Delivery ကုမ္ပဏီ ရွေးပေးပါ');
      return;
    }

    // Handle Cash + Digital Split Payment vs Non-Split
    const splitDigitalName = parseSplitDigitalMethod(nextPayMethod);
    let paymentBreakdown = null;
    if (splitDigitalName && nextStatus === 'completed') {
      const sCash = Math.max(0, Number(els.editSplitCash?.value) || 0);
      const sDigital = Math.max(0, Number(els.editSplitDigital?.value) || 0);
      if (Math.abs((sCash + sDigital) - grandTotal) > 0.000001) {
        window.AppSound?.play('error');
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
      if (Math.abs((paidNow + codAmount) - grandTotal) > 0.000001) {
        window.AppSound?.play('error');
        showToast(`လက်ခံပြီး + COD ပေါင်းလဒ်သည် စုစုပေါင်း (${formatMMK(grandTotal)}) နှင့် ကိုက်ညီရပါမည်`);
        els.editPaidNow.focus();
        return;
      }
    }

    let paymentStatus = 'paid';
    if (codAmount > 0 && paidNow > 0) paymentStatus = 'partial_cod';
    else if (codAmount > 0) paymentStatus = 'cod';
    else if (nextStatus === 'pending' || nextPayMethod === 'Credit') paymentStatus = 'unpaid';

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

    const retainedDeposit = nextStatus === 'returned'
      ? Math.max(0, Number(els.editRetainedDeposit?.value) || 0)
      : 0;
    const retainedDepositMethod = (nextStatus === 'returned' && retainedDeposit > 0)
      ? cleanDepositMethod(els.editRetainedMethod?.value || paidMethod || nextPayMethod || 'Cash')
      : '';

    const existingDeliveries = window.DeliveryStore ? await DeliveryStore.getAll() : [];
    const linkedDelivery = existingDeliveries.find(d => d.orderId === id) || null;
    let stockRestoredFlag = Boolean(prevOrder.stockRestored || (linkedDelivery && linkedDelivery.stockRestored));
    let updatedItems = cleanDraftItems;
    let stockNote = '';

    const wasInactive = isInactiveOrderStatus(prevOrder.status);
    const willBeInactive = isInactiveOrderStatus(nextStatus);

    const desiredDisposition = document.getElementById('returnStockState').value;
    if (willBeInactive && (!canRefund || retainedDeposit > OrderStore.availableDeposit(prevOrder) ||
        grandTotal !== prevOrder.grandTotal || delivery !== prevOrder.delivery || discountAmount !== prevOrder.discountAmount)) {
      showToast('Return စရံ၊ မူလပို့ခ၊ လျှော့ဈေး၊ စုစုပေါင်းနှင့် ပြင်ဆင်ခွင့်ကို စစ်ဆေးပါ');
      return;
    }
    let correctedPayment = null;
    if (wasInactive && nextStatus === 'completed') {
      if (linkedDelivery || prevOrder.channel === 'online') {
        correctedPayment = OrderStore.codPayment(grandTotal, OrderStore.availableDeposit(prevOrder),
          prevOrder.retainedDepositMethod || prevOrder.paidMethod || 'Cash');
        if (correctedPayment.codAmount > 0 && !deliveryCarrier) {
          showToast('ပြန်ပို့ရန် Delivery ကုမ္ပဏီ ထည့်ပေးပါ');
          return;
        }
        if (!confirm(`သိမ်းထားသည့်စရံ ${formatMMK(correctedPayment.paidNow)} ဖြင့် ပြန်ဖွင့်ပြီး COD ${formatMMK(correctedPayment.codAmount)} ကောက်မလား။`)) return;
      } else if (!confirm(`ဘောင်ချာပြန်ဖွင့်ရန် ${formatMMK(paidNow)} (သိမ်းထားသည့်စရံ အပါအဝင်) ရရှိပြီးကြောင်း အတည်ပြုပါ။`)) return;
    }
    if (!correctedPayment && nextStatus === 'completed' && (codAmount > 0 || /^(Cash on Delivery|COD)$|\+\s*COD$/i.test(nextPayMethod))) {
      correctedPayment = OrderStore.codPayment(grandTotal, paidNow, nextPayMethod);
    }
    if (linkedDelivery?.settled && (linkedDelivery.status === 'delivered' || DeliveryStore.getNetSettlement(linkedDelivery) !== 0) && !willBeInactive && !wasInactive &&
        (codAmount !== prevOrder.codAmount || paidNow !== prevOrder.paidNow || delivery !== prevOrder.delivery || nextStatus !== prevOrder.status)) {
      showToast('Delivery စာရင်းရှင်းပြီးဖြစ်၍ ငွေပမာဏ မပြင်နိုင်ပါ။');
      return;
    }
    // An inactive order must keep the original items, quantities and amounts.
    if (willBeInactive) {
      const signature = items => JSON.stringify(items.map(it => [
        it.productId, it.variantId || null, Number(it.qty), Number(it.rate), it.note || ''
      ]));
      if (signature(prevOrder.items) !== signature(cleanDraftItems)) {
        showToast('Return / Refund ပြုလုပ်ချိန်တွင် ပစ္စည်းစာရင်း ပြင်၍မရပါ');
        return;
      }
      updatedItems = (prevOrder.items || []).map(it => ({ ...it }));
    }

    try {
      if (willBeInactive) {
        if (!stockRestoredFlag && desiredDisposition === 'restored') {
          await ProductStore.restoreStock(prevOrder.items);
          stockRestoredFlag = true;
          stockNote = 'လက်ကျန်ပြန်ပေါင်းပြီး';
        }
      }
      // Case B: Returned / Refunded (already restored) -> Active (deduct edited items with strict stock check)
      else if (wasInactive && !willBeInactive && stockRestoredFlag) {
        const res = await ProductStore.reconcileOrderStock([], cleanDraftItems, {
          restorePrev: false,
          deductNext: true,
          enforceStock: true
        });
        updatedItems = res.items;
        stockRestoredFlag = false;
        stockNote = 'လက်ကျန်ပြန်နှုတ်ပြီး';
      }
      // Case C: Active -> Active (or un-restored Inactive -> Active): reconcile item qty deltas atomically
      else if (!willBeInactive) {
        const res = await ProductStore.reconcileOrderStock(prevOrder.items || [], cleanDraftItems, {
          restorePrev: !stockRestoredFlag,
          deductNext: true,
          enforceStock: true
        });
        updatedItems = res.items;
        stockRestoredFlag = false;
        stockNote = 'Stock ညှိပြီး';
      }
    } catch (err) {
      window.AppSound?.play('error');
      showToast(err?.message || 'ပစ္စည်းလက်ကျန် စစ်ဆေးရာတွင် အမှားဖြစ်နေပါသည်');
      return;
    }

    const nextRole = els.editCashier.value === 'staff' ? 'staff' : 'admin';
    const nextSoldByName = nextRole === prevOrder.soldByRole
      ? (prevOrder.soldByName || (nextRole === 'staff' ? 'Staff' : 'Owner'))
      : (nextRole === 'staff' ? 'Staff' : 'Owner');

    // Keep received/change clean for reprinted receipts when total changes
    let nextReceived = Number(prevOrder.received) || 0;
    let nextChange = Number(prevOrder.change) || 0;
    if (paymentBreakdown) {
      nextReceived = grandTotal;
      nextChange = 0;
    } else if (nextStatus === 'completed' && codAmount <= 0 && nextPayMethod !== 'Credit') {
      if (nextReceived < grandTotal || Math.abs(nextReceived - (Number(prevOrder.grandTotal) || 0)) <= 1) {
        nextReceived = grandTotal;
        nextChange = 0;
      } else {
        nextChange = Math.max(0, nextReceived - grandTotal);
      }
    } else if (codAmount > 0 || nextPayMethod === 'Credit' || nextStatus === 'pending') {
      nextReceived = paidNow;
      nextChange = 0;
    }

    const patch = {
      saleDate: els.editDate.value || getLocalTodayIso(),
      channel: els.editChannel.value === 'online' ? 'online' : 'shop',
      status: nextStatus,
      stockRestored: stockRestoredFlag,
      retainedDeposit,
      retainedDepositMethod,
      items: updatedItems,
      subtotal,
      soldByRole: nextRole,
      soldByStaffId: nextRole === prevOrder.soldByRole ? prevOrder.soldByStaffId : '',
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
      codAmount,
      received: nextReceived,
      change: nextChange
    };

    patch.returnDisposition = willBeInactive ? (stockRestoredFlag ? 'restored' : desiredDisposition) : '';
    patch.lossDate = patch.returnDisposition === 'lost' ? (prevOrder.lossDate || getLocalTodayIso()) : '';
    if (willBeInactive) {
      for (const key of ['paymentStatus','paymentMethod','paidMethod','paymentBreakdown','paidNow','received','codAmount','change']) {
        patch[key] = prevOrder[key];
      }
    } else {
      if (correctedPayment) Object.assign(patch, correctedPayment);
      if (nextStatus === 'pending' || wasInactive) patch.creditPaidDate = '';
      if (prevOrder.status === 'pending' && nextStatus === 'completed' && !patch.codAmount) patch.creditPaidDate = getLocalTodayIso();
    }
    if (!prevOrder.customerId && (patch.customer.name || patch.customer.phone)) {
      const match = (await CustomerStore.getAll()).filter(c => CustomerStore.matches(c, patch.customer));
      if (match.length === 1) patch.customerId = match[0].id;
      else if (!match.length && nextStatus === 'pending') patch.customerId = (await CustomerStore.save(patch.customer)).id;
    }
    const updated = await OrderStore.update(id, patch);

    // Sync linked Delivery record (including updated itemsSummary & items!)
    if (updated && window.DeliveryStore) {
      const updatedItemsSummary = (updated.items || [])
        .map(i => `${i.name}${i.flavor ? ' (' + i.flavor + ')' : ''} × ${i.qty}`)
        .join(', ');

      if (linkedDelivery) {
        const nextCarrier = updated.deliveryCarrier || linkedDelivery.carrier;
        const nextIsOwnCar = nextCarrier.includes('ကိုယ်ပိုင်');
        const prevIsOwnCar = (linkedDelivery.carrier || '').includes('ကိုယ်ပိုင်');
        let nextDeliFee = Number(linkedDelivery.deliFee) || 0;
        if (nextIsOwnCar) {
          nextDeliFee = 0;
        } else if (prevIsOwnCar && nextDeliFee === 0) {
          nextDeliFee = Math.max(0, Number(updated.delivery) || 0);
        } else if (Math.abs(nextDeliFee - (Number(linkedDelivery.customerDeliFee) || 0)) <= 0.5) {
          nextDeliFee = Math.max(0, Number(updated.delivery) || 0);
        }

        const nextDeliStatus = (willBeInactive && linkedDelivery.status !== 'returned')
          ? 'returned'
          : ((wasInactive && !willBeInactive && linkedDelivery.status === 'returned') ? 'handed' : linkedDelivery.status);

        const prevNet = DeliveryStore.getNetSettlement ? DeliveryStore.getNetSettlement(linkedDelivery) : 0;
        const nextNet = nextDeliStatus === 'returned'
          ? -nextDeliFee
          : ((Number(updated.codAmount) || 0) - nextDeliFee);

        const deliPatch = {
          handedDate: updated.saleDate,
          carrier: nextCarrier,
          deliveryCity: updated.deliveryCity,
          customerName: updated.customer?.name || 'လက်လီဝယ်သူ',
          customerPhone: updated.customer?.phone || '',
          customerAddress: updated.customer?.note || '',
          itemsSummary: updatedItemsSummary,
          items: updated.items || linkedDelivery.items,
          codAmount: updated.codAmount,
          paidNow: updated.paidNow,
          paidMethod: updated.paidMethod || '',
          customerDeliFee: updated.delivery,
          deliFee: nextDeliFee,
          status: nextDeliStatus,
          stockRestored: stockRestoredFlag,
          retainedDeposit: nextStatus === 'returned' ? retainedDeposit : 0
        };

        // Reconcile settled status whenever Net changes (prevents COD receivable from staying hidden as settled!)
        if (nextNet === 0) {
          deliPatch.settled = true;
          deliPatch.codReceived = (Number(updated.codAmount) || 0) > 0 && nextDeliStatus === 'delivered';
          deliPatch.feePaid = false;
        } else if (prevNet !== nextNet || nextDeliStatus !== linkedDelivery.status) {
          deliPatch.settled = false;
          deliPatch.settledAt = '';
          deliPatch.codReceived = false;
          deliPatch.codReceivedAt = '';
          deliPatch.feePaid = false;
          deliPatch.feePaidAt = '';
        }
        await DeliveryStore.update(linkedDelivery.id, deliPatch);
      } else if (updated.deliveryCarrier && !willBeInactive) {
        const isOwnCar = updated.deliveryCarrier.includes('ကိုယ်ပိုင်');
        const actualFee = isOwnCar ? 0 : (Number(updated.delivery) || 0);
        await DeliveryStore.add({
          orderId: updated.id,
          trackingNo: '',
          carrier: updated.deliveryCarrier,
          deliveryCity: updated.deliveryCity,
          handedDate: updated.saleDate,
          customerName: updated.customer?.name || 'လက်လီဝယ်သူ',
          customerPhone: updated.customer?.phone || '',
          customerAddress: updated.customer?.note || '',
          itemsSummary: updatedItemsSummary,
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
    editItems = [];
    renderTable();
    window.AppSound?.play('checkout');
    showToast(stockNote ? `အော်ဒါ ပြင်ဆင်သိမ်းဆည်းပြီး (${stockNote})` : 'အော်ဒါ ပြင်ဆင်သိမ်းဆည်းပြီးပါပြီ');
  }

  let creditSnapshot = null;
  const creditModal = document.getElementById('creditPaymentModal');
  async function markOrderCompleted(id) {
    orders = await OrderStore.getAll();
    const order = orders.find(o => o.id === id);
    if (!order || !(order.status === 'pending' || (order.status === 'completed' &&
        order.paymentMethod === 'Credit' && order.paymentStatus !== 'paid'))) return;
    creditSnapshot = order;
    document.getElementById('creditAmount').textContent = order.id + ' · ' + formatMMK(order.grandTotal);
    document.getElementById('creditMethod').value = 'Cash';
    creditModal.classList.add('open');
    document.getElementById('creditMethod').focus();
  }

  document.getElementById('creditPaymentForm').addEventListener('submit', PosStore.action(async () => {
    if (!creditSnapshot || !creditModal.classList.contains('open')) return;
    const order = (await OrderStore.getAll()).find(o => o.id === creditSnapshot.id);
    creditModal.classList.remove('open');
    if (!order || order.createdAt !== creditSnapshot.createdAt || order.updatedAt !== creditSnapshot.updatedAt ||
        order.status !== creditSnapshot.status || order.grandTotal !== creditSnapshot.grandTotal) {
      showToast('ဘောင်ချာ ပြောင်းထားသဖြင့် ပြန်စစ်ပါ။');
    } else {
      const paidMethod = document.getElementById('creditMethod').value;
      await OrderStore.updateStatus(order.id, 'completed', { paidMethod });
      showToast('အကြွေးဆပ်ပြီး (' + paidMethod + ') အဖြစ် မှတ်သားပြီးပါပြီ');
    }
    creditSnapshot = null;
    orders = await OrderStore.getAll();
    renderTable();
  }, showToast));

  async function refundOrder(id) {
    if (window.AppSession && typeof window.AppSession.can === 'function' && !window.AppSession.can('canRefund')) {
      showToast('ငွေပြန်အမ်း (Refund) ခွင့် ပိတ်ထားပါသည်');
      return;
    }
    orders = await OrderStore.getAll();
    const order = orders.find(o => o.id === id);
    if (!order || isInactiveOrderStatus(order.status)) return;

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
    await OrderStore.updateStatus(id, 'refunded', { stockRestored: true, returnDisposition: 'restored', lossDate: '', retainedDeposit: 0, retainedDepositMethod: '' });

    // Sync linked Delivery so COD does not remain active and stock cannot be restored twice
    if (linked && window.DeliveryStore) {
      await DeliveryStore.update(linked.id, {
        status: 'returned',
        settledAt: '', codReceivedAt: '', feePaidAt: '',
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
    orders = await OrderStore.getAll();
    const order = orders.find(o => o.id === id);
    if (!order) return;
    const label = `${order.id}${order.customer?.name ? ' (' + order.customer.name + ')' : ''}`;
    if (!confirm(`"${label}" ဘောင်ချာကို အပြီးဖျက်မှာ သေချာပါသလား?`)) return;

    const deliveries = window.DeliveryStore ? await DeliveryStore.getAll() : [];
    const linked = deliveries.find(d => d.orderId === id) || null;
    const alreadyRestored = Boolean(order.stockRestored || (linked && linked.stockRestored));
    let didRestoreStock = alreadyRestored;

    if (!alreadyRestored && !isInactiveOrderStatus(order.status) && Array.isArray(order.items) && order.items.length) {
      if (confirm('ဖျက်လိုက်တဲ့ ဘောင်ချာထဲက ပစ္စည်းလက်ကျန်တွေကို ပြန်ပေါင်းထည့်မလား?')) {
        await ProductStore.restoreStock(order.items);
        didRestoreStock = true;
      }
    }

    if (linked && window.DeliveryStore) {
      if (confirm(`ချိတ်ဆက်ထားတဲ့ Delivery မှတ်တမ်း (${linked.carrier}) ကိုပါ ဖျက်မလား?\n(Cancel နှိပ်ပါက Delivery ကို Return အဖြစ်ပြောင်းပြီး COD ဖျက်ပေးမည်)`)) {
        await DeliveryStore.remove(linked.id, { cascade: true });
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
      'Subtotal', 'Discount', 'DeliveryFee', 'GrandTotal', 'PaidNow', 'COD', 'RetainedDeposit'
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
      o.codAmount || 0,
      o.status === 'returned' ? (o.retainedDeposit || 0) : 0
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
      else if (action === 'complete') PosStore.action(markOrderCompleted, showToast)(id);
      else if (action === 'refund') PosStore.action(refundOrder, showToast)(id);
      else if (action === 'delete') PosStore.action(deleteOrder, showToast)(id);
    });

    // Edit Modal: Product Search & Add Picker
    els.editItemSearchInput?.addEventListener('focus', openEditItemPicker);
    els.editItemSearchInput?.addEventListener('input', openEditItemPicker);
    els.editItemSearchInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeEditItemPicker();
        els.editItemSearchInput.blur();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const q = els.editItemSearchInput.value.trim().toLowerCase();
        if (!q) return;
        const exact = flatCatalog.find(it =>
          it.name.toLowerCase() === q ||
          (it.priceTarget && ((it.priceTarget.barcode || '').toLowerCase() === q || (it.priceTarget.sku || '').toLowerCase() === q))
        ) || flatCatalog.find(it => it.searchText.includes(q));
        if (exact) addCatalogItemToEdit(exact.key);
      }
    });

    els.editItemPickerMenu?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-key]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      addCatalogItemToEdit(btn.dataset.pickKey);
    });

    document.addEventListener('pointerdown', (e) => {
      if (els.editItemAddWrap && !els.editItemAddWrap.contains(e.target)) {
        closeEditItemPicker();
      }
    });

    // Edit Modal: Item Qty + / - / Remove
    els.editItemsList?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-eitem-act]');
      if (!btn || !editingOrder) return;
      const row = btn.closest('[data-edit-uid]');
      if (!row) return;
      const uid = row.dataset.editUid;
      const item = editItems.find(x => x.uid === uid);
      if (!item) return;

      const act = btn.dataset.eitemAct;
      const key = makeItemKey(item.productId, item.variantId);
      const cat = getCatalogEntry(item.productId, item.variantId);
      const isWholesale = Boolean(editingOrder.isWholesale);
      const isRefunded = els.editStatus && isInactiveOrderStatus(els.editStatus.value);

      if (act === 'inc') {
        const maxAllowed = getEditItemMaxAllowed(item.productId, item.variantId);
        const usedTotal = getDraftQtyForKey(key);
        if (!isRefunded && isFinite(maxAllowed) && usedTotal >= maxAllowed) {
          window.AppSound?.play('error');
          showToast(`"${item.name}" လက်ကျန်မလောက်ပါ (အများဆုံး ${maxAllowed})`);
          return;
        }
        item.qty = Number(((Number(item.qty) || 0) + 1).toFixed(2));
        if (!item.rateManual && cat && window.ProductStore && typeof ProductStore.calculateItemPrice === 'function') {
          item.rate = ProductStore.calculateItemPrice(cat.priceTarget, item.qty, isWholesale).rate;
        }
        item.total = Math.round(item.qty * item.rate);
        window.AppSound?.play('add');
        renderEditItemsList();
        updateEditTotalsPreview({ clampDiscount: true, syncPayments: true });
      } else if (act === 'dec') {
        const nextQty = Number(((Number(item.qty) || 0) - 1).toFixed(2));
        if (nextQty <= 0) {
          editItems = editItems.filter(x => x.uid !== uid);
          window.AppSound?.play('remove');
        } else {
          item.qty = nextQty;
          if (!item.rateManual && cat && window.ProductStore && typeof ProductStore.calculateItemPrice === 'function') {
            item.rate = ProductStore.calculateItemPrice(cat.priceTarget, item.qty, isWholesale).rate;
          }
          item.total = Math.round(item.qty * item.rate);
          window.AppSound?.play('minus');
        }
        renderEditItemsList();
        updateEditTotalsPreview({ clampDiscount: true, syncPayments: true });
      } else if (act === 'remove') {
        editItems = editItems.filter(x => x.uid !== uid);
        window.AppSound?.play('remove');
        renderEditItemsList();
        updateEditTotalsPreview({ clampDiscount: true, syncPayments: true });
      }
    });

    // Edit Modal: Item Rate & Note inline editing
    els.editItemsList?.addEventListener('input', (e) => {
      const inp = e.target.closest('[data-eitem-field]');
      if (!inp || !editingOrder) return;
      const row = inp.closest('[data-edit-uid]');
      if (!row) return;
      const item = editItems.find(x => x.uid === row.dataset.editUid);
      if (!item) return;

      const field = inp.dataset.eitemField;
      if (field === 'rate') {
        item.rate = Math.max(0, Number(inp.value) || 0);
        item.rateManual = true;
        item.total = Math.round((Number(item.qty) || 0) * item.rate);
        const totEl = row.querySelector('[data-eitem-total]');
        if (totEl) totEl.textContent = formatShortMMK(item.total);
        updateEditTotalsPreview({ clampDiscount: true, syncPayments: true });
      } else if (field === 'note') {
        item.note = inp.value;
      }
    });

    // Edit Modal Live Total, Discount Cap, Paid/COD Sync & Split Breakdown Sync
    els.editDiscount?.addEventListener('input', () => {
      updateEditTotalsPreview({ clampDiscount: true, syncPayments: true });
    });
    els.editDelivery?.addEventListener('input', () => {
      if (editingOrder?.channel === 'online' && els.editStatus.value === 'completed' &&
          !parseSplitDigitalMethod(els.editPayMethod.value)) {
        const total = updateEditTotalsPreview();
        const paid = Number(els.editPaidNow.value) || 0;
        els.editCod.value = Math.max(0, total - paid);
        return;
      }
      updateEditTotalsPreview({ syncPayments: true });
    });
    els.editStatus?.addEventListener('change', () => {
      renderEditItemsList();
      updateEditTotalsPreview({ syncPayments: true, source: 'status' });
      syncEditRetainedUI('status');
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
    els.editForm?.addEventListener('submit', PosStore.action(saveOrderEdit, showToast));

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
