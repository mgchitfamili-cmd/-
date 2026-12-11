/**
 * =========================================================
 * DELIVERY TRACKING & COD SETTLEMENT CONTROLLER (delivery.js)
 * Overdue threshold: 7 days (1 week)
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 10;
  let deliveries = [];
  let carriers = [];
  let cities = [];
  let quickFilter = 'all'; // 'all' | 'cod_unpaid' | 'fee_unpaid' | 'overdue' | 'complaint'
  let currentPage = 1;
  let toastTimer = null;

  const STATUS_META = {
    handed: { cls: 'deli-st-handed', text: 'အပ်ပြီး' },
    delivering: { cls: 'deli-st-delivering', text: 'ပို့ဆဲ' },
    delivered: { cls: 'status-ok', text: 'ပို့ပြီး' },
    returned: { cls: 'status-out', text: 'Return ဖြစ်' }
  };

  const els = {
    kpiCodPending: document.getElementById('kpiCodPending'),
    subCodPending: document.getElementById('subCodPending'),
    kpiFeeUnpaid: document.getElementById('kpiFeeUnpaid'),
    subFeeUnpaid: document.getElementById('subFeeUnpaid'),
    kpiInTransit: document.getElementById('kpiInTransit'),
    subOverdueCount: document.getElementById('subOverdueCount'),
    kpiReturned: document.getElementById('kpiReturned'),
    subComplaintsCount: document.getElementById('subComplaintsCount'),

    carrierSummaryStrip: document.getElementById('carrierSummaryStrip'),

    btnAddDelivery: document.getElementById('btnAddDelivery'),
    searchInput: document.getElementById('deliSearchInput'),
    quickFilters: document.getElementById('deliQuickFilters'),
    carrierFilter: document.getElementById('deliCarrierFilter'),
    statusFilter: document.getElementById('deliStatusFilter'),
    datePreset: document.getElementById('deliDatePreset'),
    btnExportCsv: document.getElementById('btnExportDeliCsv'),

    tableBody: document.getElementById('deliveryTableBody'),
    countText: document.getElementById('deliCountText'),
    pageInfoText: document.getElementById('deliPageInfoText'),
    btnPrevPage: document.getElementById('btnPrevDeliPage'),
    btnNextPage: document.getElementById('btnNextDeliPage'),

    modal: document.getElementById('deliveryModal'),
    modalTitle: document.getElementById('deliModalTitle'),
    form: document.getElementById('deliveryForm'),
    editId: document.getElementById('editDeliId'),
    fCarrier: document.getElementById('fDeliCarrier'),
    carrierList: document.getElementById('deliCarrierList'),
    fDate: document.getElementById('fDeliDate'),
    fTracking: document.getElementById('fDeliTracking'),
    fOrderId: document.getElementById('fDeliOrderId'),
    fCustName: document.getElementById('fDeliCustName'),
    fCustPhone: document.getElementById('fDeliCustPhone'),
    fCity: document.getElementById('fDeliCity'),
    cityList: document.getElementById('deliCityList'),
    fAddress: document.getElementById('fDeliAddress'),
    fItemsSummary: document.getElementById('fDeliItemsSummary'),
    fStatus: document.getElementById('fDeliStatus'),
    fCod: document.getElementById('fDeliCod'),
    fCodReceived: document.getElementById('fDeliCodReceived'),
    fFee: document.getElementById('fDeliFee'),
    fFeePaid: document.getElementById('fDeliFeePaid'),
    fComplaint: document.getElementById('fDeliComplaint'),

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

  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatShortMMK(val) {
    return (Number(val) || 0).toLocaleString('en-US');
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '-';
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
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
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2400);
  }

  /* =======================================================
     CARRIER OPTIONS & PER-CARRIER SUMMARY
     ======================================================= */
  function syncCarrierUI() {
    const allCarriers = [...new Set([
      ...carriers,
      ...deliveries.map(d => d.carrier).filter(Boolean)
    ])];

    const prev = els.carrierFilter.value;
    els.carrierFilter.innerHTML = '<option value="ALL">Deli အားလုံး</option>' +
      allCarriers.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (allCarriers.includes(prev)) els.carrierFilter.value = prev;

    els.carrierList.innerHTML = allCarriers
      .map(c => `<option value="${escapeHtml(c)}"></option>`)
      .join('');

    const allCities = [...new Set([
      ...cities,
      ...deliveries.map(d => d.deliveryCity).filter(Boolean)
    ])];
    if (els.cityList) {
      els.cityList.innerHTML = allCities
        .map(c => `<option value="${escapeHtml(c)}"></option>`)
        .join('');
    }
  }

  function renderCarrierSummaryStrip() {
    const map = new Map();
    deliveries.forEach(d => {
      const name = d.carrier || 'ကိုယ်ပိုင်ကား';
      if (!map.has(name)) {
        map.set(name, { name, codUnpaid: 0, feeUnpaid: 0, overdue: 0, active: 0 });
      }
      const entry = map.get(name);
      if (d.status !== 'returned' && d.codAmount > 0 && !d.codReceived) {
        entry.codUnpaid += d.codAmount;
      }
      if (d.deliFee > 0 && !d.feePaid) {
        entry.feeUnpaid += d.deliFee;
      }
      if (d.status === 'handed' || d.status === 'delivering') {
        entry.active++;
        if (DeliveryStore.isOverdue(d)) entry.overdue++;
      }
    });

    const summaryRows = [...map.values()].filter(r => r.codUnpaid > 0 || r.feeUnpaid > 0 || r.active > 0);
    if (!summaryRows.length) {
      els.carrierSummaryStrip.classList.add('hidden');
      els.carrierSummaryStrip.innerHTML = '';
      return;
    }

    const activeCarrier = els.carrierFilter.value;
    els.carrierSummaryStrip.classList.remove('hidden');
    els.carrierSummaryStrip.innerHTML = summaryRows.map(r => `
      <button type="button" class="carrier-summary-pill ${activeCarrier === r.name ? 'active' : ''}" data-pick-carrier="${escapeHtml(r.name)}">
        <div class="cs-top">
          <strong>${escapeHtml(r.name)}</strong>
          ${r.overdue > 0 ? `<span class="expiry-tag expired">ရက်ကြာ ${r.overdue}</span>` : ''}
        </div>
        <div class="cs-nums">
          <span>COD ရရန်: <strong>${formatShortMMK(r.codUnpaid)}</strong></span>
          <span>Deli ခ ပေးရန်: <strong>${formatShortMMK(r.feeUnpaid)}</strong></span>
        </div>
      </button>
    `).join('');
  }

  /* =======================================================
     FILTERING & RENDERING
     ======================================================= */
  function getFilteredDeliveries() {
    const q = els.searchInput.value.trim().toLowerCase();
    const carrier = els.carrierFilter.value;
    const status = els.statusFilter.value;
    const datePreset = els.datePreset.value;
    const today = getLocalTodayIso();

    return deliveries.filter(d => {
      if (carrier !== 'ALL' && d.carrier !== carrier) return false;
      if (status !== 'ALL' && d.status !== status) return false;

      if (datePreset === 'TODAY' && d.handedDate !== today) return false;
      if (datePreset === '7DAYS' && DeliveryStore.getDaysSince(d.handedDate) > 7) return false;
      if (datePreset === '30DAYS' && DeliveryStore.getDaysSince(d.handedDate) > 30) return false;

      if (quickFilter === 'cod_unpaid') {
        if (!(d.codAmount > 0 && !d.codReceived && d.status !== 'returned')) return false;
      } else if (quickFilter === 'fee_unpaid') {
        if (!(d.deliFee > 0 && !d.feePaid)) return false;
      } else if (quickFilter === 'overdue') {
        if (!DeliveryStore.isOverdue(d)) return false;
      } else if (quickFilter === 'complaint') {
        if (!d.complaint) return false;
      }

      if (q) {
        const hay = [
          d.id, d.orderId, d.trackingNo, d.carrier,
          d.customerName, d.customerPhone, d.deliveryCity, d.customerAddress,
          d.itemsSummary, d.complaint
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }

  function renderKpis() {
    let codPendingAmt = 0;
    let codPendingCount = 0;
    let feeUnpaidAmt = 0;
    let feeUnpaidCount = 0;
    let inTransitCount = 0;
    let overdueCount = 0;
    let returnedCount = 0;
    let complaintCount = 0;

    deliveries.forEach(d => {
      if (d.status !== 'returned' && d.codAmount > 0 && !d.codReceived) {
        codPendingAmt += d.codAmount;
        codPendingCount++;
      }
      if (d.deliFee > 0 && !d.feePaid) {
        feeUnpaidAmt += d.deliFee;
        feeUnpaidCount++;
      }
      if (d.status === 'handed' || d.status === 'delivering') {
        inTransitCount++;
        if (DeliveryStore.isOverdue(d)) overdueCount++;
      }
      if (d.status === 'returned') returnedCount++;
      if (d.complaint) complaintCount++;
    });

    els.kpiCodPending.textContent = formatMMK(codPendingAmt);
    els.subCodPending.textContent = `မရသေး ${codPendingCount} ပါဆယ်`;

    els.kpiFeeUnpaid.textContent = formatMMK(feeUnpaidAmt);
    els.subFeeUnpaid.textContent = `မရှင်းသေး ${feeUnpaidCount} ပါဆယ်`;

    els.kpiInTransit.textContent = String(inTransitCount);
    els.subOverdueCount.textContent = overdueCount > 0
      ? `⚠️ ရက်ကြာ ${overdueCount} ပါဆယ်`
      : 'ရက်ကြာ 0 ပါဆယ်';

    els.kpiReturned.textContent = String(returnedCount);
    els.subComplaintsCount.textContent = `Complaint ${complaintCount} ခု`;
  }

  function renderTable() {
    renderKpis();
    renderCarrierSummaryStrip();

    const filtered = getFilteredDeliveries();
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / ITEMS_PER_PAGE));
    if (currentPage > totalPages) currentPage = totalPages;

    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

    els.countText.textContent = `${total} ပါဆယ်`;
    els.pageInfoText.textContent = `စာမျက်နှာ ${currentPage} / ${totalPages}`;
    els.btnPrevPage.disabled = currentPage <= 1;
    els.btnNextPage.disabled = currentPage >= totalPages;

    if (!pageItems.length) {
      els.tableBody.innerHTML = '<tr><td colspan="6" class="empty-state">Delivery မှတ်တမ်း မတွေ့ပါ။</td></tr>';
      return;
    }

    els.tableBody.innerHTML = pageItems.map(d => {
      const days = DeliveryStore.getDaysSince(d.handedDate);
      const isOverdue = DeliveryStore.isOverdue(d);
      const stMeta = STATUS_META[d.status] || STATUS_META.handed;

      const ageBadge = (d.status === 'delivered' || d.status === 'returned')
        ? ''
        : isOverdue
          ? `<span class="expiry-tag expired">⚠️ ရက်ကြာ (${days} ရက်)</span>`
          : `<span class="expiry-tag">${days === 0 ? 'ယနေ့' : days + ' ရက်'}</span>`;

      // COD column
      let codHtml = '<span class="settle-pill paid static-pill">Paid (ပေးပြီး)</span>';
      if (d.codAmount > 0) {
        if (d.status === 'returned') {
          codHtml = `<div class="price-buy" style="text-decoration: line-through;">${formatMMK(d.codAmount)}</div><span class="expiry-tag">Return</span>`;
        } else {
          const codBtnCls = d.codReceived ? 'settle-pill paid' : 'settle-pill unpaid';
          const codBtnText = d.codReceived ? 'ရပြီး ✓' : 'မရသေး';
          codHtml = `
            <div class="price-sell">${formatMMK(d.codAmount)}</div>
            <button type="button" class="${codBtnCls}" data-deli-action="toggle-cod" title="COD အခြေအနေပြောင်းရန်">${codBtnText}</button>
          `;
        }
      }

      // Deli fee column (supports 1-tap edit for Free Deli / custom carrier fees)
      const isOwnCar = (d.carrier || '').includes('ကိုယ်ပိုင်');
      let feeHtml = isOwnCar
        ? '<span class="product-sku">ကိုယ်ပိုင် (0)</span>'
        : '<button type="button" class="deli-track-btn" data-deli-action="edit-fee">+ Deli ခ ထည့်</button>';
      if (d.deliFee > 0) {
        const feeBtnCls = d.feePaid ? 'settle-pill paid' : 'settle-pill warn';
        const feeBtnText = d.feePaid ? 'ရှင်းပြီး ✓' : 'မရှင်းသေး';
        feeHtml = `
          <div class="price-sell">${formatMMK(d.deliFee)}</div>
          <button type="button" class="${feeBtnCls}" data-deli-action="toggle-fee" title="Deli ခ အခြေအနေပြောင်းရန်">${feeBtnText}</button>
        `;
      }

      const complaintHtml = d.complaint
        ? `<div class="deli-complaint-preview">📝 ${escapeHtml(d.complaint)}</div>`
        : '';

      return `
        <tr data-deli-id="${escapeHtml(d.id)}" class="${isOverdue ? 'row-overdue' : ''}">
          <td>
            <div class="product-name-row">
              <span class="product-name">${escapeHtml(d.orderId || d.id)}</span>
              ${ageBadge}
            </div>
            <div class="product-sku">${escapeHtml(formatDisplayDate(d.handedDate))}</div>
            <div class="deli-track-wrap">
              <button type="button" class="deli-track-btn ${d.trackingNo ? 'has-track' : ''}" data-deli-action="tracking">
                ${d.trackingNo ? '#' + escapeHtml(d.trackingNo) + ' ✎' : '+ Tracking ထည့်'}
              </button>
            </div>
            ${d.itemsSummary ? `<div class="deli-items-sub">${escapeHtml(d.itemsSummary)}</div>` : ''}
          </td>
          <td>
            <div class="product-name-row">
              <span class="cat-badge badge-sm">${escapeHtml(d.carrier)}</span>
              ${d.deliveryCity ? `<span class="type-badge">${escapeHtml(d.deliveryCity)}</span>` : ''}
              <span class="order-cust-name">${escapeHtml(d.customerName || 'လက်လီဝယ်သူ')}</span>
            </div>
            <div class="product-sku">${escapeHtml(d.customerPhone || '')}${d.customerAddress ? (d.customerPhone ? ' • ' : '') + escapeHtml(d.customerAddress) : ''}</div>
          </td>
          <td class="text-right">${codHtml}</td>
          <td class="text-right">${feeHtml}</td>
          <td>
            <div class="deli-status-cell">
              <select class="deli-inline-select ${stMeta.cls}" data-deli-status="true" aria-label="ပါဆယ်အခြေအနေ">
                <option value="handed" ${d.status === 'handed' ? 'selected' : ''}>အပ်ပြီး</option>
                <option value="delivering" ${d.status === 'delivering' ? 'selected' : ''}>ပို့ဆဲ</option>
                <option value="delivered" ${d.status === 'delivered' ? 'selected' : ''}>ပို့ပြီး</option>
                <option value="returned" ${d.status === 'returned' ? 'selected' : ''}>Return ဖြစ်</option>
              </select>
              ${complaintHtml}
            </div>
          </td>
          <td class="text-right">
            <div class="action-group">
              <button class="icon-btn" type="button" title="ပြင်ဆင် / Complaint ထည့်ရန်" data-deli-action="edit">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>
              <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-deli-action="delete">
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
     MODAL & ACTIONS
     ======================================================= */
  function openAddModal() {
    els.modalTitle.textContent = 'ပါဆယ်အသစ် ထည့်ရန်';
    els.form.reset();
    els.editId.value = '';
    els.fDate.value = getLocalTodayIso();
    els.fStatus.value = 'handed';
    els.fCod.value = 0;
    els.fFee.value = 0;
    els.fCodReceived.checked = false;
    els.fFeePaid.checked = false;
    if (carriers.length) els.fCarrier.value = carriers[0];
    els.modal.classList.add('open');
  }

  function openEditModal(id, focusField = '') {
    const d = deliveries.find(x => x.id === id);
    if (!d) return;
    els.modalTitle.textContent = `ပြင်ဆင်ရန် (${d.orderId || d.id})`;
    els.editId.value = d.id;
    els.fCarrier.value = d.carrier || '';
    els.fDate.value = d.handedDate || getLocalTodayIso();
    els.fTracking.value = d.trackingNo || '';
    els.fOrderId.value = d.orderId || '';
    els.fCustName.value = d.customerName || '';
    els.fCustPhone.value = d.customerPhone || '';
    els.fCity.value = d.deliveryCity || '';
    els.fAddress.value = d.customerAddress || '';
    els.fItemsSummary.value = d.itemsSummary || '';
    els.fStatus.value = d.status || 'handed';
    els.fCod.value = d.codAmount || 0;
    els.fCodReceived.checked = Boolean(d.codReceived);
    els.fFee.value = d.deliFee || 0;
    els.fFeePaid.checked = Boolean(d.feePaid);
    els.fComplaint.value = d.complaint || '';
    els.modal.classList.add('open');
    if (focusField === 'tracking' && els.fTracking) {
      setTimeout(() => {
        els.fTracking.focus();
        els.fTracking.select();
      }, 60);
    } else if (focusField === 'fee' && els.fFee) {
      setTimeout(() => {
        els.fFee.focus();
        els.fFee.select();
      }, 60);
    }
  }

  async function maybeRestoreStockOnReturn(delivery) {
    if (!delivery || delivery.stockRestored || !delivery.items || !delivery.items.length) return false;
    const yes = confirm(`"${delivery.orderId || delivery.id}" ကို Return ဖြစ်လို့ ပစ္စည်းလက်ကျန် ပြန်ပေါင်းထည့်မလား?`);
    if (yes) {
      await ProductStore.restoreStock(delivery.items);
      if (delivery.orderId) {
        await OrderStore.updateStatus(delivery.orderId, 'refunded');
      }
      return true;
    }
    return false;
  }

  async function handleStatusChange(id, nextStatus) {
    const d = deliveries.find(x => x.id === id);
    if (!d) return;
    const patch = { status: nextStatus };

    if (nextStatus === 'returned' && !d.stockRestored && d.items && d.items.length) {
      const restored = await maybeRestoreStockOnReturn(d);
      if (restored) patch.stockRestored = true;
    }

    await DeliveryStore.update(id, patch);
    deliveries = await DeliveryStore.getAll();
    renderTable();
    showToast(`အခြေအနေ "${STATUS_META[nextStatus]?.text || nextStatus}" ပြောင်းပြီးပါပြီ`);
  }

  async function toggleCod(id) {
    const d = deliveries.find(x => x.id === id);
    if (!d || d.codAmount <= 0) return;
    const nextVal = !d.codReceived;
    await DeliveryStore.update(id, {
      codReceived: nextVal,
      codReceivedAt: nextVal ? getLocalTodayIso() : ''
    });
    deliveries = await DeliveryStore.getAll();
    renderTable();
    showToast(nextVal ? 'COD ငွေရပြီးအဖြစ် မှတ်သားပြီးပါပြီ' : 'COD မရသေးအဖြစ် ပြန်ပြောင်းပြီးပါပြီ');
  }

  async function toggleFee(id) {
    const d = deliveries.find(x => x.id === id);
    if (!d || d.deliFee <= 0) return;
    const nextVal = !d.feePaid;
    await DeliveryStore.update(id, {
      feePaid: nextVal,
      feePaidAt: nextVal ? getLocalTodayIso() : ''
    });
    deliveries = await DeliveryStore.getAll();
    renderTable();
    showToast(nextVal ? 'Deli ခ ရှင်းပြီးအဖြစ် မှတ်သားပြီးပါပြီ' : 'Deli ခ မရှင်းသေးအဖြစ် ပြန်ပြောင်းပြီးပါပြီ');
  }

  async function deleteDelivery(id) {
    const d = deliveries.find(x => x.id === id);
    if (!d) return;
    if (!confirm(`"${d.orderId || d.id} (${d.customerName || d.carrier})" မှတ်တမ်းကို ဖျက်မှာ သေချာပါသလား?`)) return;
    deliveries = await DeliveryStore.remove(id);
    syncCarrierUI();
    renderTable();
    showToast('Delivery မှတ်တမ်း ဖျက်လိုက်ပါပြီ');
  }

  /* =======================================================
     CSV EXPORT
     ======================================================= */
  function exportCsv() {
    const filtered = getFilteredDeliveries();
    if (!filtered.length) {
      showToast('ထုတ်ယူစရာ Delivery မှတ်တမ်း မရှိပါ');
      return;
    }

    const headers = [
      'ID', 'Invoice', 'TrackingNo', 'HandedDate', 'DaysElapsed', 'Overdue_7d',
      'Carrier', 'City', 'Customer', 'Phone', 'Address', 'Items',
      'Status', 'COD_Amount', 'COD_Received', 'Deli_Fee', 'Fee_Paid', 'Complaint'
    ];

    const rows = filtered.map(d => [
      d.id,
      d.orderId || '',
      d.trackingNo || '',
      d.handedDate || '',
      DeliveryStore.getDaysSince(d.handedDate),
      DeliveryStore.isOverdue(d) ? 'YES' : 'NO',
      d.carrier || '',
      d.deliveryCity || '',
      d.customerName || '',
      d.customerPhone || '',
      d.customerAddress || '',
      d.itemsSummary || '',
      STATUS_META[d.status]?.text || d.status,
      d.codAmount || 0,
      d.codAmount > 0 ? (d.codReceived ? 'COD Received' : 'COD Pending') : 'Paid',
      d.deliFee || 0,
      d.deliFee > 0 ? (d.feePaid ? 'Paid' : 'Unpaid') : 'None',
      d.complaint || ''
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
      .map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `delivery_${getLocalTodayIso()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV ထုတ်ယူပြီးပါပြီ');
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.btnAddDelivery.addEventListener('click', openAddModal);
    els.searchInput.addEventListener('input', () => { currentPage = 1; renderTable(); });
    els.carrierFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.statusFilter.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.datePreset.addEventListener('change', () => { currentPage = 1; renderTable(); });
    els.btnExportCsv.addEventListener('click', exportCsv);

    // Quick filter chips
    els.quickFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.deli-chip');
      if (!btn) return;
      quickFilter = btn.dataset.qfilter;
      els.quickFilters.querySelectorAll('.deli-chip').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      currentPage = 1;
      renderTable();
    });

    // Carrier Summary Strip Click (filter by carrier)
    els.carrierSummaryStrip.addEventListener('click', (e) => {
      const pill = e.target.closest('.carrier-summary-pill');
      if (!pill) return;
      const picked = pill.dataset.pickCarrier;
      els.carrierFilter.value = els.carrierFilter.value === picked ? 'ALL' : picked;
      currentPage = 1;
      renderTable();
    });

    // Pagination
    els.btnPrevPage.addEventListener('click', () => { if (currentPage > 1) { currentPage--; renderTable(); } });
    els.btnNextPage.addEventListener('click', () => { currentPage++; renderTable(); });

    // Table Click Actions
    els.tableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-deli-action]');
      if (!btn) return;
      const tr = btn.closest('tr[data-deli-id]');
      if (!tr) return;
      const id = tr.dataset.deliId;
      const action = btn.dataset.deliAction;

      if (action === 'toggle-cod') toggleCod(id);
      else if (action === 'toggle-fee') toggleFee(id);
      else if (action === 'tracking') openEditModal(id, 'tracking');
      else if (action === 'edit-fee') openEditModal(id, 'fee');
      else if (action === 'edit') openEditModal(id, '');
      else if (action === 'delete') deleteDelivery(id);
    });

    // Inline Status Select Change
    els.tableBody.addEventListener('change', (e) => {
      if (!e.target.matches('[data-deli-status]')) return;
      const tr = e.target.closest('tr[data-deli-id]');
      if (!tr) return;
      handleStatusChange(tr.dataset.deliId, e.target.value);
    });

    // Modal Form Submit
    els.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = els.editId.value;
      const payload = {
        carrier: els.fCarrier.value.trim() || 'ကိုယ်ပိုင်ကား',
        handedDate: els.fDate.value || getLocalTodayIso(),
        trackingNo: els.fTracking.value.trim(),
        orderId: els.fOrderId.value.trim(),
        customerName: els.fCustName.value.trim(),
        customerPhone: els.fCustPhone.value.trim(),
        deliveryCity: els.fCity.value.trim(),
        customerAddress: els.fAddress.value.trim(),
        itemsSummary: els.fItemsSummary.value.trim(),
        status: els.fStatus.value,
        codAmount: Math.max(0, Number(els.fCod.value) || 0),
        codReceived: els.fCodReceived.checked,
        deliFee: Math.max(0, Number(els.fFee.value) || 0),
        feePaid: els.fFeePaid.checked,
        complaint: els.fComplaint.value.trim()
      };

      if (id) {
        const prev = deliveries.find(x => x.id === id);
        if (payload.status === 'returned' && prev && !prev.stockRestored && prev.items && prev.items.length) {
          const restored = await maybeRestoreStockOnReturn(prev);
          if (restored) payload.stockRestored = true;
        }
        await DeliveryStore.update(id, payload);
        showToast('Delivery မှတ်တမ်း ပြင်ဆင်ပြီးပါပြီ');
      } else {
        await DeliveryStore.add(payload);
        currentPage = 1;
        showToast('ပါဆယ်အသစ် ထည့်ပြီးပါပြီ');
      }

      deliveries = await DeliveryStore.getAll();
      carriers = await DeliveryStore.getCarriers();
      cities = await DeliveryStore.getCities();
      syncCarrierUI();
      renderTable();
      els.modal.classList.remove('open');
    });

    // Close Modal
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => document.getElementById(btn.dataset.close)?.classList.remove('open'));
    });
    els.modal.addEventListener('click', (e) => {
      if (e.target === els.modal) els.modal.classList.remove('open');
    });
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    bindEvents();
    carriers = await DeliveryStore.getCarriers();
    cities = await DeliveryStore.getCities();
    deliveries = await DeliveryStore.getAll();
    syncCarrierUI();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
