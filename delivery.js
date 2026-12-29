/**
 * =========================================================
 * DELIVERY TRACKING & NET SETTLEMENT CONTROLLER (delivery.js)
 * - Mobile collapsible Search & Filter bar (matches Orders page)
 * - Net Settlement = (status === 'returned') ? -deliFee : (codAmount - deliFee)
 *   > 0 : Carrier owes shop (Deli ဆီက ရရန်)
 *   < 0 : Shop owes carrier (Deli ကို ပေးရန်)
 *   = 0 : Balanced (အကျေ)
 * - Overdue threshold: 7 days (1 week)
 * =========================================================
 */
(function () {
  'use strict';

  const ITEMS_PER_PAGE = 10;
  let deliveries = [];
  let carriers = [];
  let cities = [];
  let quickFilter = 'all'; // 'all' | 'unsettled' | 'receivable' | 'payable' | 'overdue' | 'complaint'
  let currentPage = 1;
  let activeStickerRec = null;
  let stkPaperSize = '80mm';
  let stkCopies = 1;
  let toastTimer = null;
  let modalInitialNet = 0;
  let modalSettledManuallyToggled = false;

  const STATUS_META = {
    handed: { cls: 'deli-st-handed', text: 'အပ်ပြီး' },
    delivering: { cls: 'deli-st-delivering', text: 'ပို့ဆဲ' },
    delivered: { cls: 'status-ok', text: 'ပို့ပြီး' },
    returned: { cls: 'status-out', text: 'Return ဖြစ်' }
  };

  const QFILTER_LABELS = {
    all: '',
    unsettled: 'ငွေမရှင်းသေး',
    receivable: 'Deli ဆီက ရရန်',
    payable: 'Deli ကို ပေးရန်',
    overdue: 'ရက်ကြာ (≥ ၇ ရက်)',
    complaint: 'Complaint ရှိ'
  };

  const els = {
    kpiNetReceivable: document.getElementById('kpiNetReceivable'),
    subNetReceivable: document.getElementById('subNetReceivable'),
    kpiNetPayable: document.getElementById('kpiNetPayable'),
    subNetPayable: document.getElementById('subNetPayable'),
    lblOverdueKpi: document.getElementById('lblOverdueKpi'),
    btnOverdueChip: document.getElementById('btnOverdueChip'),
    kpiInTransit: document.getElementById('kpiInTransit'),
    subOverdueCount: document.getElementById('subOverdueCount'),
    kpiReturned: document.getElementById('kpiReturned'),
    subComplaintsCount: document.getElementById('subComplaintsCount'),

    carrierSummaryStrip: document.getElementById('carrierSummaryStrip'),

    filterCard: document.getElementById('deliFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleDeliFilter'),
    filterSummary: document.getElementById('deliFilterSummary'),
    filterBody: document.getElementById('deliFilterBody'),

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
    fCustFee: document.getElementById('fDeliCustFee'),
    fFee: document.getElementById('fDeliFee'),
    fNetPreviewBox: document.getElementById('fNetPreviewBox'),
    fNetPreviewLabel: document.getElementById('fNetPreviewLabel'),
    fNetPreviewVal: document.getElementById('fNetPreviewVal'),
    fSettled: document.getElementById('fDeliSettled'),
    fComplaint: document.getElementById('fDeliComplaint'),

    btnDeliModalPrint: document.getElementById('btnDeliModalPrint'),
    stickerModal: document.getElementById('deliStickerModal'),
    stkPaperSegment: document.getElementById('stkPaperSegment'),
    stkCopiesSegment: document.getElementById('stkCopiesSegment'),
    chkStkShowShop: document.getElementById('chkStkShowShop'),
    chkStkShowItems: document.getElementById('chkStkShowItems'),
    stkPreviewBadge: document.getElementById('stkPreviewBadge'),
    stkPreviewWrap: document.getElementById('stkPreviewWrap'),
    stkPrinterHint: document.getElementById('stkPrinterHint'),
    btnPickPrintSticker: document.getElementById('btnPickPrintSticker'),
    btnPrintSticker: document.getElementById('btnPrintSticker'),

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
    return 'MMK ' + Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatShortMMK(val) {
    return Math.abs(Number(val) || 0).toLocaleString('en-US');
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

  function getNet(d) {
    return DeliveryStore.getNetSettlement(d);
  }

  function canStaffRefund() {
    return !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canRefund');
  }

  function updateFilterSummary() {
    if (!els.filterSummary) return;
    const parts = [];
    if (QFILTER_LABELS[quickFilter]) parts.push(QFILTER_LABELS[quickFilter]);
    if (els.carrierFilter.value !== 'ALL') parts.push(els.carrierFilter.value);
    if (els.statusFilter.value !== 'ALL') {
      parts.push(STATUS_META[els.statusFilter.value]?.text || els.statusFilter.value);
    }
    if (els.datePreset.value === 'TODAY') parts.push('ယနေ့');
    else if (els.datePreset.value === '7DAYS') parts.push('၇ ရက်');
    else if (els.datePreset.value === '30DAYS') parts.push('၃၀ ရက်');

    const q = els.searchInput.value.trim();
    if (q) parts.push(`"${q}"`);

    els.filterSummary.textContent = parts.length ? parts.join(' · ') : 'အားလုံး';
  }

  /* =======================================================
     CARRIER OPTIONS & PER-CARRIER NET SUMMARY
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
        map.set(name, { name, unsettledNet: 0, unsettledCod: 0, unsettledFee: 0, unsettledCount: 0, overdue: 0, active: 0 });
      }
      const entry = map.get(name);
      const net = getNet(d);
      if (!d.settled && net !== 0) {
        entry.unsettledNet += net;
        entry.unsettledCod += (d.status === 'returned' ? 0 : (d.codAmount || 0));
        entry.unsettledFee += (d.deliFee || 0);
        entry.unsettledCount++;
      }
      if (d.status === 'handed' || d.status === 'delivering') {
        entry.active++;
        if (DeliveryStore.isOverdue(d)) entry.overdue++;
      }
    });

    const summaryRows = [...map.values()].filter(r => r.unsettledCount > 0 || r.active > 0);
    if (!summaryRows.length) {
      els.carrierSummaryStrip.classList.add('hidden');
      els.carrierSummaryStrip.innerHTML = '';
      return;
    }

    const activeCarrier = els.carrierFilter.value;
    els.carrierSummaryStrip.classList.remove('hidden');
    els.carrierSummaryStrip.innerHTML = summaryRows.map(r => {
      let netLine = '<span>အသားတင်: <strong>0 (အကျေ)</strong></span>';
      if (r.unsettledNet > 0) {
        netLine = `<span class="cs-net-pos">ရရန်: <strong>+${formatShortMMK(r.unsettledNet)}</strong></span>`;
      } else if (r.unsettledNet < 0) {
        netLine = `<span class="cs-net-neg">ပေးရန်: <strong>-${formatShortMMK(r.unsettledNet)}</strong></span>`;
      }

      return `
        <button type="button" class="carrier-summary-pill ${activeCarrier === r.name ? 'active' : ''}" data-pick-carrier="${escapeHtml(r.name)}">
          <div class="cs-top">
            <strong>${escapeHtml(r.name)}</strong>
            ${r.overdue > 0 ? `<span class="expiry-tag expired">ရက်ကြာ ${r.overdue}</span>` : ''}
          </div>
          <div class="cs-nums">
            ${netLine}
            <span>COD ${formatShortMMK(r.unsettledCod)} − Deli ခ ${formatShortMMK(r.unsettledFee)}</span>
          </div>
        </button>
      `;
    }).join('');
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
      if (!PosStore.inRecentDays(d.handedDate, today, datePreset)) return false;

      const net = getNet(d);
      if (quickFilter === 'unsettled') {
        if (d.settled || net === 0) return false;
      } else if (quickFilter === 'receivable') {
        if (d.settled || net <= 0) return false;
      } else if (quickFilter === 'payable') {
        if (d.settled || net >= 0) return false;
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
    let recvAmt = 0;
    let recvCount = 0;
    let payAmt = 0;
    let payCount = 0;
    let inTransitCount = 0;
    let overdueCount = 0;
    let returnedCount = 0;
    let complaintCount = 0;

    deliveries.forEach(d => {
      const net = getNet(d);
      if (!d.settled && net > 0) {
        recvAmt += net;
        recvCount++;
      } else if (!d.settled && net < 0) {
        payAmt += Math.abs(net);
        payCount++;
      }
      if (d.status === 'handed' || d.status === 'delivering') {
        inTransitCount++;
        if (DeliveryStore.isOverdue(d)) overdueCount++;
      }
      if (d.status === 'returned') returnedCount++;
      if (d.complaint) complaintCount++;
    });

    els.kpiNetReceivable.textContent = formatMMK(recvAmt);
    els.subNetReceivable.textContent = `မရသေး ${recvCount} ပါဆယ်`;

    els.kpiNetPayable.textContent = formatMMK(payAmt);
    els.subNetPayable.textContent = `မရှင်းသေး ${payCount} ပါဆယ်`;

    els.kpiInTransit.textContent = String(inTransitCount);
    els.subOverdueCount.textContent = overdueCount > 0
      ? `⚠️ ရက်ကြာ ${overdueCount} ပါဆယ်`
      : 'ရက်ကြာ 0 ပါဆယ်';

    els.kpiReturned.textContent = String(returnedCount);
    els.subComplaintsCount.textContent = `Complaint ${complaintCount} ခု`;
  }

  function renderTable() {
    updateFilterSummary();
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
      const net = getNet(d);

      const ageBadge = (d.status === 'delivered' || d.status === 'returned')
        ? ''
        : isOverdue
          ? `<span class="expiry-tag expired">⚠️ ${days} ရက်</span>`
          : `<span class="expiry-tag">${days === 0 ? 'ယနေ့' : days + ' ရက်'}</span>`;

      // Column 3: COD & 1-tap Editable Actual Deli Fee
      let codLineHtml = '<div class="product-sku">Paid (COD 0)</div>';
      if (d.codAmount > 0) {
        codLineHtml = d.status === 'returned'
          ? `<div class="product-sku" style="text-decoration: line-through;">COD ${formatShortMMK(d.codAmount)}</div>`
          : `<div class="price-sell">COD ${formatShortMMK(d.codAmount)}</div>`;
      }

      const feeDiffNote = (d.customerDeliFee !== d.deliFee)
        ? `<div class="deli-diff-note">ဝယ်သူပေး ${formatShortMMK(d.customerDeliFee)}</div>`
        : '';

      const feeBtnLabel = d.deliFee > 0
        ? `Deli ခ ${formatShortMMK(d.deliFee)} ✎`
        : ((d.carrier || '').includes('ကိုယ်ပိုင်') ? 'ကိုယ်ပိုင် (0) ✎' : '+ Deli ခ');

      const retainedTagHtml = (d.status === 'returned' && (Number(d.retainedDeposit) || 0) > 0)
        ? `<div class="deli-retained-tag">စရံသိမ်း +${formatShortMMK(d.retainedDeposit)}</div>`
        : '';

      const codAndFeeHtml = `
        ${codLineHtml}
        ${retainedTagHtml}
        <div class="deli-fee-edit-wrap">
          <button type="button" class="deli-track-btn ${d.deliFee > 0 ? 'has-track' : ''}" data-deli-action="edit-fee" title="Deli တကယ်ကျပို့ခ ပြင်ရန်">${feeBtnLabel}</button>
        </div>
        ${feeDiffNote}
      `;

      // Column 4: Net Settlement (COD - Actual Deli Fee) + 1-tap settle toggle
      let netHtml = '';
      if (net === 0) {
        netHtml = `
          <div class="price-buy">0</div>
          <span class="settle-pill paid static-pill">အကျေ</span>
        `;
      } else if (net > 0) {
        const pillCls = d.settled ? 'settle-pill paid' : 'settle-pill unpaid';
        const pillTxt = d.settled ? 'ရပြီး ✓' : 'မရသေး';
        netHtml = `
          <div class="price-sell net-pos">+${formatShortMMK(net)}</div>
          <button type="button" class="${pillCls}" data-deli-action="toggle-settled" title="ငွေရှင်းပြီး/မရှင်းသေး ပြောင်းရန်">${pillTxt}</button>
        `;
      } else {
        const pillCls = d.settled ? 'settle-pill paid' : 'settle-pill warn';
        const pillTxt = d.settled ? 'ပေးပြီး ✓' : 'မပေးသေး';
        netHtml = `
          <div class="price-sell net-neg">-${formatShortMMK(net)}</div>
          <button type="button" class="${pillCls}" data-deli-action="toggle-settled" title="ငွေရှင်းပြီး/မရှင်းသေး ပြောင်းရန်">${pillTxt}</button>
        `;
      }

      const complaintHtml = d.complaint
        ? `<div class="deli-complaint-preview">📝 ${escapeHtml(d.complaint)}</div>`
        : '';

      return `
        <tr data-deli-id="${escapeHtml(d.id)}" class="${isOverdue ? 'row-overdue' : ''}">
          <td data-part="head">
            <div class="product-name-row">
              <span class="order-date-main">${escapeHtml(formatDisplayDate(d.handedDate))}</span>
              ${ageBadge}
            </div>
            <div class="product-sku">${escapeHtml(d.orderId || d.id)}</div>
            <div class="deli-track-wrap">
              <button type="button" class="deli-track-btn ${d.trackingNo ? 'has-track' : ''}" data-deli-action="tracking">
                ${d.trackingNo ? '#' + escapeHtml(d.trackingNo) + ' ✎' : '+ Tracking'}
              </button>
            </div>
          </td>
          <td data-part="badge">
            <div class="product-name-row">
              <span class="cat-badge badge-sm">${escapeHtml(d.carrier)}</span>
              ${d.deliveryCity ? `<span class="type-badge">${escapeHtml(d.deliveryCity)}</span>` : ''}
            </div>
            <div class="order-cust-name mt-4">${escapeHtml(d.customerName || 'လက်လီဝယ်သူ')}</div>
            ${d.customerPhone ? `<div class="product-sku">${escapeHtml(d.customerPhone)}</div>` : ''}
          </td>
          <td data-field="COD / ပို့ခ" class="text-right">${codAndFeeHtml}</td>
          <td data-field="အသားတင်" class="text-right">${netHtml}</td>
          <td data-part="full" data-field="ပါဆယ်အခြေအနေ">
            <div class="deli-status-cell">
              <select class="deli-inline-select ${stMeta.cls}" data-deli-status="true" aria-label="ပါဆယ်အခြေအနေ" ${(!canStaffRefund() && d.status === 'returned') ? 'disabled title="Return အခြေအနေ ပြန်ပြောင်းခွင့် ပိတ်ထားသည်"' : ''}>
                <option value="handed" ${d.status === 'handed' ? 'selected' : ''}>အပ်ပြီး</option>
                <option value="delivering" ${d.status === 'delivering' ? 'selected' : ''}>ပို့ဆဲ</option>
                <option value="delivered" ${d.status === 'delivered' ? 'selected' : ''}>ပို့ပြီး</option>
                <option value="returned" ${d.status === 'returned' ? 'selected' : ''} ${(!canStaffRefund() && d.status !== 'returned') ? 'disabled' : ''}>Return ဖြစ်</option>
              </select>
              ${complaintHtml}
            </div>
          </td>
          <td data-part="actions" class="text-right">
            <div class="action-group">
              <button class="icon-btn" type="button" title="Delivery Sticker Print" data-deli-action="print" aria-label="Delivery Sticker Print" data-caption="Print">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="6 9 6 2 18 2 18 9"></polyline>
                  <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                  <rect x="6" y="14" width="12" height="8"></rect>
                </svg>
              </button>
              <button class="icon-btn" type="button" title="ပြင်ဆင် / Complaint" data-deli-action="edit" aria-label="ပြင်ဆင် / Complaint" data-caption="ပြင်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>
              <button class="icon-btn danger" type="button" title="ဖျက်ရန်" data-deli-action="delete" aria-label="ဖျက်ရန်" data-caption="ဖျက်">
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
     MODAL & LIVE NET PREVIEW
     ======================================================= */
  function updateModalNetPreview() {
    const cod = Math.max(0, Number(els.fCod.value) || 0);
    if (editingSnapshot) {
      const expected = editingSnapshot.codAmount + Number(els.fCustFee.value || 0) - editingSnapshot.customerDeliFee;
      const prepaid = editingSnapshot.paidNow + expected - cod;
      document.getElementById('deliPrepayBox').classList.toggle('hidden', !editingSnapshot.orderId ||
        prepaid <= 0 || Math.abs(expected - cod) < .000001);
      document.getElementById('deliPrepayLabel').textContent = 'ကြိုငွေ စုစုပေါင်း ' + formatMMK(prepaid) + ' လက်ခံနည်း';
    }
    const fee = Math.max(0, Number(els.fFee.value) || 0);
    const st = els.fStatus.value;
    const net = st === 'returned' ? -fee : (cod - fee);

    els.fNetPreviewBox.classList.remove('is-pos', 'is-neg', 'is-zero');
    if (net > 0) {
      els.fNetPreviewBox.classList.add('is-pos');
      els.fNetPreviewLabel.textContent = 'အသားတင် (Deli ဆီက ပြန်ရရန်)';
      els.fNetPreviewVal.textContent = '+' + formatMMK(net);
    } else if (net < 0) {
      els.fNetPreviewBox.classList.add('is-neg');
      els.fNetPreviewLabel.textContent = 'အသားတင် (Deli ကို ပေးရန်)';
      els.fNetPreviewVal.textContent = '-' + formatMMK(net);
    } else {
      els.fNetPreviewBox.classList.add('is-zero');
      els.fNetPreviewLabel.textContent = 'အသားတင်ရှင်းငွေ';
      els.fNetPreviewVal.textContent = 'MMK 0.00 (အကျေ)';
    }

    if (els.fSettled) {
      if (net === 0) {
        els.fSettled.checked = true;
        els.fSettled.disabled = true;
      } else {
        els.fSettled.disabled = false;
        // If Net changed away from initial value (e.g. 0 -> +12,000), auto-uncheck settled unless user explicitly toggled it
        if (!modalSettledManuallyToggled && net !== modalInitialNet) {
          els.fSettled.checked = false;
        }
      }
    }
  }

  let editingSnapshot = null;
  function openEditModal(id, focusField = '') {
    const d = deliveries.find(x => x.id === id);
    if (!d) return;
    modalInitialNet = getNet(d);
    modalSettledManuallyToggled = false;
    els.modalTitle.textContent = `ပြင်ဆင်ရန် (${d.orderId || d.id})`;
    els.editId.value = d.id;
    els.fCarrier.value = d.carrier || '';
    els.fDate.value = d.handedDate || getLocalTodayIso();
    els.fTracking.value = d.trackingNo || '';
    editingSnapshot = d;
    document.getElementById('deliPrepayMethod').value = '';
    els.fOrderId.value = d.orderId || '';
    els.fOrderId.readOnly = true;
    els.fCustName.value = d.customerName || '';
    els.fCustPhone.value = d.customerPhone || '';
    els.fCity.value = d.deliveryCity || '';
    els.fAddress.value = d.customerAddress || '';
    els.fItemsSummary.value = d.itemsSummary || '';
    els.fStatus.value = d.status || 'handed';
    const allowRefund = canStaffRefund();
    const retOpt = els.fStatus.querySelector('option[value="returned"]');
    if (retOpt) retOpt.disabled = !allowRefund && d.status !== 'returned';
    els.fStatus.disabled = !allowRefund && d.status === 'returned';
    els.fCod.value = d.codAmount || 0;
    els.fCustFee.value = d.customerDeliFee || 0;
    els.fFee.value = d.deliFee || 0;
    els.fSettled.checked = Boolean(d.settled);
    els.fComplaint.value = d.complaint || '';
    updateModalNetPreview();
    els.modal.classList.add('open');

    if (focusField === 'tracking' && els.fTracking) {
      setTimeout(() => { els.fTracking.focus(); els.fTracking.select(); }, 60);
    } else if (focusField === 'fee' && els.fFee) {
      setTimeout(() => { els.fFee.focus(); els.fFee.select(); }, 60);
    }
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

  async function syncReturnTransition(delivery, prevStatus, nextStatus) {
    const result = {
      stockRestored: Boolean(delivery.stockRestored),
      items: Array.isArray(delivery.items) ? delivery.items : [],
      retainedDeposit: Math.max(0, Number(delivery.retainedDeposit) || 0),
      retainedDepositMethod: '',
      reDeducted: false,
      orderMarkedReturned: false,
      orderRestored: false
    };
    if (!delivery || prevStatus === nextStatus) return result;

    let linkedOrder = null;
    if (delivery.orderId && window.OrderStore) {
      const allOrders = await OrderStore.getAll();
      linkedOrder = allOrders.find(o => o.id === delivery.orderId) || null;
    }

    if (delivery.orderId && !linkedOrder) throw new Error('ဘောင်ချာ မရှိတော့သဖြင့် ပို့ဆောင်မှု အခြေအနေ ပြောင်း၍မရပါ။');
    // Transition A: Active -> Returned
    if (nextStatus === 'returned' && prevStatus !== 'returned') {
      const alreadyRestored = Boolean(delivery.stockRestored || (linkedOrder && linkedOrder.stockRestored));
      const itemsToRestore = (linkedOrder && Array.isArray(linkedOrder.items) && linkedOrder.items.length)
        ? linkedOrder.items
        : (delivery.items || []);

      if (alreadyRestored) {
        result.stockRestored = true;
      } else if (itemsToRestore.length) {
        const yes = confirm(`"${delivery.orderId || delivery.id}" ကို Return ဖြစ်လို့ ပစ္စည်းလက်ကျန် ပြန်ပေါင်းထည့်မလား?\n(Cancel နှိပ်ပါက အော်ဒါကို Return ဖြစ် ပြောင်းပေးမည်ဖြစ်ပြီး စတော့ပြန်မပေါင်းပါ)`);
        if (yes) {
          await ProductStore.restoreStock(itemsToRestore);
          result.stockRestored = true;
        } else {
          result.stockRestored = false;
          result.lost = confirm('ပစ္စည်း အပြီးဆုံးရှုံးပါသလား။ OK နှိပ်ရင် အရင်းကို အရှုံးမှတ်ပါမည်။ Cancel နှိပ်ရင် ပြန်လာဆဲအဖြစ် ထားပါမည်။');
        }
      }

      // Check prepaid deposit (စရံ): ask whether shop keeps it (non-refundable) or refunds it
      const depositAmt = linkedOrder ? OrderStore.availableDeposit(linkedOrder) : delivery.paidNow;
      if (depositAmt > 0) {
        const depMethod = cleanDepositMethod(
          (linkedOrder && (linkedOrder.retainedDepositMethod || linkedOrder.paidMethod || linkedOrder.paymentMethod)) ||
          delivery.paidMethod ||
          'Cash'
        );
        const keepDeposit = confirm(
          `"${delivery.orderId || delivery.id}" တွင် ကြိုရှင်းစရံ ${formatShortMMK(depositAmt)} MMK (${depMethod}) ပါဝင်ပါသည်။\n\n` +
          `• OK = စရံငွေကို ပြန်မအမ်းဘဲ ဆိုင်ဝင်ငွေအဖြစ် သိမ်းထားမည်\n` +
          `• Cancel = စရံငွေကို ဝယ်သူထံ ပြန်အမ်းမည် (0 MMK)`
        );
        if (keepDeposit) {
          result.retainedDeposit = depositAmt;
          result.retainedDepositMethod = depMethod;
        } else {
          result.retainedDeposit = 0;
          result.retainedDepositMethod = '';
        }
      } else {
        result.retainedDeposit = 0;
        result.retainedDepositMethod = '';
      }

      // The surrounding action restores both records and stock on failure.
      if (linkedOrder && window.OrderStore) {
        await OrderStore.updateStatus(linkedOrder.id, 'returned', {
          stockRestored: result.stockRestored,
          returnDisposition: result.stockRestored ? 'restored' : (result.lost ? 'lost' : 'transit'),
          lossDate: result.lost ? getLocalTodayIso() : '',
          retainedDeposit: result.retainedDeposit,
          retainedDepositMethod: result.retainedDepositMethod
        });
        result.orderMarkedReturned = true;
      }
      return result;
    }

    // Transition B: Returned -> Active (handed / delivering / delivered)
    if (prevStatus === 'returned' && nextStatus !== 'returned') {
      const wasRestored = Boolean(delivery.stockRestored || (linkedOrder && linkedOrder.stockRestored));
      let baseItems = (linkedOrder && Array.isArray(linkedOrder.items) && linkedOrder.items.length)
        ? linkedOrder.items.map(it => ({ ...it }))
        : (delivery.items || []).map(it => ({ ...it }));

      if (wasRestored && baseItems.length) {
        // Strict stock check prevents re-activating a returned order when restored items were already sold
        const stockRes = await ProductStore.reconcileOrderStock([], baseItems, {
          restorePrev: false,
          deductNext: true,
          enforceStock: true
        });
        baseItems = stockRes.items;
        result.items = baseItems;
        result.reDeducted = true;
      }
      result.stockRestored = false;
      result.retainedDeposit = 0;
      result.retainedDepositMethod = '';

      if (linkedOrder && window.OrderStore && (linkedOrder.status === 'returned' || linkedOrder.status === 'refunded')) {
        const restoredStatus = (linkedOrder.paymentMethod === 'Credit' && linkedOrder.paymentStatus !== 'paid')
          ? 'pending'
          : 'completed';
        if (restoredStatus === 'completed') {
          const retained = OrderStore.availableDeposit(linkedOrder);
          const payment = OrderStore.codPayment(linkedOrder.grandTotal, retained,
            linkedOrder.retainedDepositMethod || linkedOrder.paidMethod || 'Cash');
          result.payment = { paidNow: payment.paidNow, paidMethod: payment.paidMethod, codAmount: payment.codAmount };
          result.orderPayment = payment;
        }
        await OrderStore.updateStatus(linkedOrder.id, restoredStatus, {
          ...result.orderPayment, returnDisposition: '', lossDate: '', creditPaidDate: '',
          stockRestored: false,
          retainedDeposit: 0,
          retainedDepositMethod: '',
          items: baseItems
        });
        result.orderRestored = true;
      }
      return result;
    }

    return result;
  }

  async function handleStatusChange(id, nextStatus) {
    deliveries = await DeliveryStore.getAll();
    const d = deliveries.find(x => x.id === id);
    if (!d || d.status === nextStatus) return;

    if (!canStaffRefund() && (nextStatus === 'returned' || d.status === 'returned')) {
      showToast('Return / ငွေပြန်အမ်း (Refund) ခွင့် ပိတ်ထားပါသည်');
      renderTable();
      return;
    }

    const prevStatus = d.status;
    const sync = await syncReturnTransition(d, prevStatus, nextStatus);
    const patch = {
      status: nextStatus,
      stockRestored: sync.stockRestored,
      retainedDeposit: nextStatus === 'returned' ? sync.retainedDeposit : 0,
      items: sync.items,
      ...sync.payment
    };
    const nextNet = nextStatus === 'returned'
      ? -(Number(d.deliFee) || 0)
      : ((sync.payment?.codAmount ?? d.codAmount) - (Number(d.deliFee) || 0));

    if (nextStatus === 'returned') {
      patch.settled = (Number(d.deliFee) || 0) === 0;
      patch.settledAt = '';
      patch.codReceived = false;
      patch.feePaid = false;
    } else if (prevStatus === 'returned') {
      patch.settled = nextNet === 0;
      patch.settledAt = '';
      patch.codReceived = nextNet === 0 && (Number(d.codAmount) || 0) > 0 && nextStatus === 'delivered';
      patch.feePaid = false;
    } else if (nextNet === 0 && (Number(d.codAmount) || 0) > 0) {
      patch.codReceived = nextStatus === 'delivered';
    }

    if (nextStatus === 'delivered' && nextNet === 0 && (patch.codAmount ?? d.codAmount) > 0) {
      patch.settledAt = getLocalTodayIso();
    }
    await DeliveryStore.update(id, patch);
    deliveries = await DeliveryStore.getAll();
    renderTable();

    if (sync.reDeducted) {
      showToast(`"${STATUS_META[nextStatus]?.text || nextStatus}" ပြန်ပြောင်းပြီး စတော့ပြန်နှုတ်ကာ အော်ဒါပြန်ဖွင့်ပြီးပါပြီ`);
    } else if (nextStatus === 'returned') {
      const depTxt = sync.retainedDeposit > 0 ? ` · စရံ ${formatShortMMK(sync.retainedDeposit)} သိမ်းပြီး` : '';
      showToast(sync.stockRestored
        ? `Return ပြောင်းပြီး စတော့ပြန်ပေါင်းပြီးပါပြီ${depTxt}`
        : `Return ပြောင်းပြီးပါပြီ (စတော့ပြန်မပေါင်းပါ)${depTxt}`);
    } else {
      showToast(`အခြေအနေ "${STATUS_META[nextStatus]?.text || nextStatus}" ပြောင်းပြီးပါပြီ`);
    }

  }

  async function toggleSettled(id) {
    deliveries = await DeliveryStore.getAll();
    const d = deliveries.find(x => x.id === id);
    if (!d) return;
    const net = getNet(d);
    if (net === 0) return;

    const nextVal = !d.settled;
    const today = getLocalTodayIso();
    await DeliveryStore.update(id, {
      settled: nextVal,
      settledAt: nextVal ? today : '',
      codReceived: net > 0 ? nextVal : false,
      codReceivedAt: (net > 0 && nextVal) ? today : '',
      feePaid: net < 0 ? nextVal : false,
      feePaidAt: (net < 0 && nextVal) ? today : ''
    });
    deliveries = await DeliveryStore.getAll();
    renderTable();
    if (net > 0) {
      showToast(nextVal ? 'Deli ဆီက ငွေရပြီးအဖြစ် မှတ်သားပြီးပါပြီ' : 'မရသေးအဖြစ် ပြန်ပြောင်းပြီးပါပြီ');
    } else {
      showToast(nextVal ? 'Deli ကို ငွေပေးပြီးအဖြစ် မှတ်သားပြီးပါပြီ' : 'မပေးသေးအဖြစ် ပြန်ပြောင်းပြီးပါပြီ');
    }
  }

  async function deleteDelivery(id) {
    deliveries = await DeliveryStore.getAll();
    const d = deliveries.find(x => x.id === id);
    if (!d) return;
    if (d.orderId && (await OrderStore.getAll()).some(o => o.id === d.orderId)) {
      showToast('ချိတ်ထားသော ဘောင်ချာရှိနေသဖြင့် Delivery ကို သီးသန့်ဖျက်၍ မရပါ။');
      return;
    }
    if (!confirm(`"${d.orderId || d.id} (${d.customerName || d.carrier})" မှတ်တမ်းကို ဖျက်မှာ သေချာပါသလား?`)) return;
    deliveries = await DeliveryStore.remove(id);
    const ovDays = DeliveryStore.getOverdueDays ? DeliveryStore.getOverdueDays() : 7;
    if (els.lblOverdueKpi) els.lblOverdueKpi.textContent = `ပို့ဆဲ / ရက်ကြာ (≥ ${ovDays} ရက်)`;
    if (els.btnOverdueChip) els.btnOverdueChip.textContent = `ရက်ကြာ (≥ ${ovDays} ရက်)`;
    QFILTER_LABELS.overdue = `ရက်ကြာ (≥ ${ovDays} ရက်)`;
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
      'Status', 'Prepaid', 'COD_Amount', 'Customer_Deli_Fee', 'Actual_Deli_Fee',
      'Net_Settlement', 'Settled', 'Complaint'
    ];

    const rows = filtered.map(d => {
      const net = getNet(d);
      return [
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
        d.paidNow || 0,
        d.codAmount || 0,
        d.customerDeliFee || 0,
        d.deliFee || 0,
        net,
        net === 0 ? 'Balanced' : (d.settled ? 'Settled' : 'Unsettled'),
        d.complaint || ''
      ];
    });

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
  /* =======================================================
     DELIVERY STICKER PREVIEW & PRINT (Printer B — ESC/POS)
     ======================================================= */
  async function renderStickerPreview() {
    if (!activeStickerRec || !window.PosPrinter || !els.stkPreviewWrap) return;
    const showShop = Boolean(els.chkStkShowShop?.checked);
    const showItems = Boolean(els.chkStkShowItems?.checked);

    const canvas = await PosPrinter.renderDeliveryStickerCanvas(activeStickerRec, undefined, {
      paperSize: stkPaperSize,
      showShop,
      showItems
    });
    canvas.className = 'sticker-preview-canvas';
    els.stkPreviewWrap.innerHTML = '';
    els.stkPreviewWrap.appendChild(canvas);
    els.stkPreviewWrap.classList.toggle('is-58', stkPaperSize === '58mm');

    if (els.stkPreviewBadge) {
      els.stkPreviewBadge.textContent = `Live Preview · ${stkPaperSize} ESC/POS (${canvas.width}×${canvas.height}px)`;
    }

    const cfg = PosPrinter.getSlotConfig('delivery', { paperSize: stkPaperSize });
    if (els.stkPrinterHint) {
      if (cfg.type === 'bluetooth') {
        els.stkPrinterHint.textContent = cfg.promptEveryTime
          ? 'Print နှိပ်တိုင်း Bluetooth Picker ပွင့်ပြီး Printer B ရွေးထုတ်ပေးပါမည်'
          : `Bluetooth Printer B: ${cfg.name || 'မရွေးရသေး'} (ပြောင်းရန် ဘယ်ဘက်ခလုတ်နှိပ်ပါ)`;
      } else if (cfg.type === 'usb') {
        els.stkPrinterHint.textContent = `USB Printer B: ${cfg.name || 'မရွေးရသေး'}`;
      } else {
        els.stkPrinterHint.textContent = 'System / AirPrint ဖြင့် Sticker စာရွက်သီးသန့် ထုတ်ပေးပါမည်';
      }
    }
  }

  async function openStickerModal(id) {
    const rec = deliveries.find(x => x.id === id);
    if (!rec) return;
    activeStickerRec = rec;

    const s = window.SettingsStore ? SettingsStore.getSync() : {};
    stkPaperSize = s.deliPaperSize === '58mm' ? '58mm' : '80mm';
    stkCopies = Number(s.deliStickerCopies) === 2 ? 2 : 1;

    els.stkPaperSegment?.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.stkPaper === stkPaperSize);
    });
    els.stkCopiesSegment?.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.stkCopies) === stkCopies);
    });
    if (els.chkStkShowShop) els.chkStkShowShop.checked = s.deliStickerShowShop !== false;
    if (els.chkStkShowItems) els.chkStkShowItems.checked = Boolean(s.deliStickerShowItems);

    await renderStickerPreview();
    els.stickerModal?.classList.add('open');
  }

  async function executeStickerPrint(forcePrompt) {
    if (!activeStickerRec || !window.PosPrinter) return;
    const opts = {
      paperSize: stkPaperSize,
      copies: stkCopies,
      showShop: Boolean(els.chkStkShowShop?.checked),
      showItems: Boolean(els.chkStkShowItems?.checked),
      allowPrompt: true,
      forcePrompt: Boolean(forcePrompt)
    };
    try {
      const res = await PosPrinter.printDeliverySticker(activeStickerRec, opts);
      if (res && res.mode === 'canceled') return;
      if (res && (res.mode === 'bluetooth' || res.mode === 'usb')) {
        showToast(`Delivery Sticker Print ထုတ်ပြီးပါပြီ${res.deviceName ? ' (' + res.deviceName + ')' : ''}`);
      }
      renderStickerPreview();
    } catch (err) {
      showToast(err?.message || 'Sticker Print ထုတ်မရပါ');
    }
  }

  function bindEvents() {
    document.addEventListener('app:rolechange', renderTable);

    // Mobile Filter Toggle
    els.btnToggleFilter?.addEventListener('click', () => {
      const isOpen = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(isOpen));
    });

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

    // Carrier Summary Strip Click
    els.carrierSummaryStrip.addEventListener('click', (e) => {
      const pill = e.target.closest('.carrier-summary-pill');
      if (!pill) return;
      const picked = pill.dataset.pickCarrier;
      els.carrierFilter.value = els.carrierFilter.value === picked ? 'ALL' : picked;
      currentPage = 1;
      renderTable();
    });

    // Delivery Sticker Modal Events
    els.btnDeliModalPrint?.addEventListener('click', () => {
      const id = els.editId.value;
      if (!id) return;
      els.modal.classList.remove('open');
      openStickerModal(id);
    });

    els.stkPaperSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      stkPaperSize = btn.dataset.stkPaper === '58mm' ? '58mm' : '80mm';
      els.stkPaperSegment.querySelectorAll('.segment-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (window.SettingsStore) await SettingsStore.save({ deliPaperSize: stkPaperSize });
      renderStickerPreview();
    });

    els.stkCopiesSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      stkCopies = Number(btn.dataset.stkCopies) === 2 ? 2 : 1;
      els.stkCopiesSegment.querySelectorAll('.segment-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (window.SettingsStore) await SettingsStore.save({ deliStickerCopies: stkCopies });
    });

    [els.chkStkShowShop, els.chkStkShowItems].forEach(chk => {
      chk?.addEventListener('change', async () => {
        if (window.SettingsStore) {
          await SettingsStore.save({
            deliStickerShowShop: Boolean(els.chkStkShowShop?.checked),
            deliStickerShowItems: Boolean(els.chkStkShowItems?.checked)
          });
        }
        renderStickerPreview();
      });
    });

    els.btnPickPrintSticker?.addEventListener('click', () => executeStickerPrint(true));
    els.btnPrintSticker?.addEventListener('click', () => executeStickerPrint(false));
    els.stickerModal?.addEventListener('click', (e) => {
      if (e.target === els.stickerModal) els.stickerModal.classList.remove('open');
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

      if (action === 'toggle-settled') PosStore.action(toggleSettled, showToast)(id);
      else if (action === 'tracking') openEditModal(id, 'tracking');
      else if (action === 'edit-fee') openEditModal(id, 'fee');
      else if (action === 'print') openStickerModal(id);
      else if (action === 'edit') openEditModal(id, '');
      else if (action === 'delete') PosStore.action(deleteDelivery, showToast)(id);
    });

    // Inline Status Select Change
    els.tableBody.addEventListener('change', (e) => {
      if (!e.target.matches('[data-deli-status]')) return;
      const tr = e.target.closest('tr[data-deli-id]');
      if (!tr) return;
      PosStore.action(handleStatusChange, message => {
        renderTable();
        showToast(message);
      })(tr.dataset.deliId, e.target.value);
    });

    els.fCustFee.addEventListener('input', () => {
      const d = editingSnapshot;
      if (!d?.orderId) return;
      els.fCod.value = Math.max(0, Number((d.codAmount + Number(els.fCustFee.value || 0) - d.customerDeliFee).toFixed(2)));
      document.getElementById('deliPrepayMethod').value = '';
      updateModalNetPreview();
    });
    // Modal live Net preview
    [els.fCod, els.fFee, els.fStatus].forEach(el => {
      el?.addEventListener('input', updateModalNetPreview);
      el?.addEventListener('change', updateModalNetPreview);
    });
    els.fSettled?.addEventListener('change', () => {
      modalSettledManuallyToggled = true;
    });

    // Modal Form Submit (Edit)
    els.form.addEventListener('submit', PosStore.action(async (e) => {
      e.preventDefault();
      const id = els.editId.value;
      if (!id) return;

      const displayed = editingSnapshot;
      deliveries = await DeliveryStore.getAll();
      const prev = deliveries.find(x => x.id === id);
      if (!prev || prev.updatedAt !== displayed?.updatedAt || prev.createdAt !== displayed?.createdAt) {
        els.modal.classList.remove('open');
        renderTable();
        showToast('Delivery မှတ်တမ်းပြောင်းထားပါသည်။ ပြန်စစ်ပါ။');
        return;
      }

      const codVal = Math.max(0, Number(els.fCod.value) || 0);
      const custFeeVal = Math.max(0, Number(els.fCustFee.value) || 0);
      const actualFeeVal = Math.max(0, Number(els.fFee.value) || 0);
      const stVal = els.fStatus.value;
      const net = stVal === 'returned' ? -actualFeeVal : (codVal - actualFeeVal);
      const nextSettled = net === 0 ? true : Boolean(els.fSettled.checked);
      const todayIso = getLocalTodayIso();

      const payload = {
        carrier: els.fCarrier.value.trim() || 'ကိုယ်ပိုင်ကား',
        handedDate: els.fDate.value || todayIso,
        trackingNo: els.fTracking.value.trim(),
        orderId: prev.orderId,
        customerName: els.fCustName.value.trim(),
        customerPhone: els.fCustPhone.value.trim(),
        deliveryCity: els.fCity.value.trim(),
        customerAddress: els.fAddress.value.trim(),
        itemsSummary: els.fItemsSummary.value.trim(),
        status: stVal,
        codAmount: codVal,
        customerDeliFee: custFeeVal,
        deliFee: actualFeeVal,
        settled: nextSettled,
        settledAt: nextSettled ? (prev.settledAt || todayIso) : '',
        codReceived: net > 0 ? nextSettled : (net === 0 && codVal > 0 && stVal === 'delivered'),
        codReceivedAt: (net > 0 && nextSettled) ? (prev.codReceivedAt || todayIso) : '',
        feePaid: net < 0 ? nextSettled : false,
        feePaidAt: (net < 0 && nextSettled) ? (prev.feePaidAt || todayIso) : '',
        complaint: els.fComplaint.value.trim()
      };

      if (!canStaffRefund() && payload.status !== prev.status && (payload.status === 'returned' || prev.status === 'returned')) {
        showToast('Return / ငွေပြန်အမ်း (Refund) ခွင့် ပိတ်ထားပါသည်');
        return;
      }

      // Validate COD against linked active order BEFORE committing changes
      let linkedOrder = null;
      let orderSyncPatch = null;
      if (prev.orderId && window.OrderStore) {
        const allOrders = await OrderStore.getAll();
        linkedOrder = allOrders.find(o => o.id === prev.orderId) || null;
        if (!linkedOrder) throw new Error('မူလအော်ဒါ မရှိတော့သဖြင့် ပြင်၍မရပါ။');
        if (linkedOrder && (payload.status === 'returned' || prev.status === 'returned') &&
            (codVal !== prev.codAmount || custFeeVal !== prev.customerDeliFee)) {
          showToast('Return နှင့် COD ငွေပြင်ခြင်းကို တစ်ကြိမ်စီ ခွဲလုပ်ပါ');
          return;
        }
        if (linkedOrder && payload.status !== 'returned') {
          const extraTotal = (linkedOrder.extraCharges || []).reduce((s, c) => s + Math.max(0, Number(c.amount) || 0), 0);
          const nextGrand = Math.max(0, (Number(linkedOrder.subtotal) || 0) - (Number(linkedOrder.discountAmount) || 0) + extraTotal + custFeeVal);
          const codOrFeeChanged = (codVal !== prev.codAmount) || (custFeeVal !== prev.customerDeliFee);
          if (codOrFeeChanged && (linkedOrder.paymentBreakdown || linkedOrder.status === 'pending')) {
            showToast('ဤဘောင်ချာအတွက် ငွေပေးချေမှုကို အော်ဒါစာရင်းတွင် ပြင်ပါ');
            return;
          }
          if (codOrFeeChanged && codVal > nextGrand) {
            window.AppSound?.play('error');
            showToast(`COD ငွေ (${formatShortMMK(codVal)}) သည် အော်ဒါစုစုပေါင်း (${formatShortMMK(nextGrand)}) ထက် မပိုရပါ`);
            els.fCod.focus();
            els.fCod.select();
            return;
          }
          if (codOrFeeChanged && prev.settled && prev.codAmount > 0 && (getNet(prev) !== 0 || prev.status === 'delivered')) {
            throw new Error('ငွေရှင်းပြီးသား COD ကို ပြင်ရန် ငွေရှင်းထားမှုကို အရင်ပြန်စစ်ပါ။');
          }
          if (codOrFeeChanged || payload.carrier !== prev.carrier || payload.deliveryCity !== prev.deliveryCity) {
            orderSyncPatch = { deliveryCarrier: payload.carrier, deliveryCity: payload.deliveryCity };
            if (codOrFeeChanged) {
              const nextPaid = nextGrand - codVal;
              if (custFeeVal !== prev.customerDeliFee && Math.abs(nextPaid - linkedOrder.paidNow) > .000001) {
                throw new Error('ပို့ခနဲ့ ကြိုငွေကို တစ်ကြိမ်စီ ခွဲပြင်ပါ။ ကြိုငွေလျှော့ရန် အော်ဒါစာရင်းမှာ ပြင်ပါ။');
              }
              const changed = Math.abs(nextPaid - linkedOrder.paidNow) > .000001;
              const method = changed ? document.getElementById('deliPrepayMethod').value : linkedOrder.paidMethod;
              const payment = OrderStore.codPayment(nextGrand, nextPaid, method);
              if (changed && !confirm('ကြိုငွေ စုစုပေါင်း ' + formatMMK(nextPaid) + '၊ COD ' + formatMMK(codVal) + ' မှန်ပါသလား။')) return;
              Object.assign(orderSyncPatch, payment, { delivery: custFeeVal, grandTotal: nextGrand });
              payload.paidNow = nextPaid;
              payload.paidMethod = payment.paidMethod;
            }
          }
        }
      }

      const sync = await syncReturnTransition(prev, prev.status, payload.status);
      payload.stockRestored = sync.stockRestored;
      payload.retainedDeposit = payload.status === 'returned' ? sync.retainedDeposit : 0;
      payload.items = sync.items;
      if (sync.payment) {
        Object.assign(payload, sync.payment);
        payload.settled = payload.codAmount === actualFeeVal;
        payload.settledAt = payload.settled && stVal === 'delivered' ? todayIso : '';
        payload.codReceivedAt = payload.feePaidAt = '';
      }
      if (payload.status === 'delivered' && prev.status !== 'delivered' && payload.codAmount > 0 &&
          payload.codAmount === payload.deliFee) payload.settledAt = todayIso;
      if (prev.status !== 'returned' && payload.status === 'returned') {
        payload.settled = actualFeeVal === 0;
        payload.settledAt = '';
        payload.codReceived = false;
        payload.feePaid = false;
      }
      await DeliveryStore.update(id, payload);
      if (linkedOrder && orderSyncPatch && window.OrderStore) {
        await OrderStore.update(linkedOrder.id, orderSyncPatch);
      }
      showToast(sync.reDeducted
        ? 'Delivery ပြင်ဆင်ပြီး စတော့ပြန်နှုတ်ကာ အော်ဒါပြန်ဖွင့်ပြီးပါပြီ'
        : 'Delivery မှတ်တမ်း ပြင်ဆင်ပြီးပါပြီ');


      deliveries = await DeliveryStore.getAll();
      carriers = await DeliveryStore.getCarriers();
      cities = await DeliveryStore.getCities();
      syncCarrierUI();
      renderTable();
      els.modal.classList.remove('open');
    }, showToast));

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
    const ovDays = DeliveryStore.getOverdueDays ? DeliveryStore.getOverdueDays() : 7;
    if (els.lblOverdueKpi) els.lblOverdueKpi.textContent = `ပို့ဆဲ / ရက်ကြာ (≥ ${ovDays} ရက်)`;
    if (els.btnOverdueChip) els.btnOverdueChip.textContent = `ရက်ကြာ (≥ ${ovDays} ရက်)`;
    QFILTER_LABELS.overdue = `ရက်ကြာ (≥ ${ovDays} ရက်)`;
    syncCarrierUI();
    renderTable();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
