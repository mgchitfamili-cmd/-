/**
 * =========================================================
 * DASHBOARD CONTROLLER (dashboard.js)
 * =========================================================
 */
(function () {
  'use strict';

  const SOLD_ITEMS_PER_PAGE = 6;
  const MASK_STORAGE_KEY = 'pos_dash_masks_v1';

  let products = [];
  let orders = [];
  let selectedDate = '';
  let soldPage = 1;
  let maskedFields = loadMasks();

  const els = {
    btnPrevDay: document.getElementById('btnDashPrevDay'),
    btnNextDay: document.getElementById('btnDashNextDay'),
    dateText: document.getElementById('dashDateText'),
    dateInput: document.getElementById('dashDateInput'),

    valTodaySales: document.getElementById('valTodaySales'),
    subTodaySales: document.getElementById('subTodaySales'),
    valTodayOrders: document.getElementById('valTodayOrders'),
    valTodayProfit: document.getElementById('valTodayProfit'),
    valTodayQty: document.getElementById('valTodayQty'),
    valNewProducts: document.getElementById('valNewProducts'),
    valLowStockCount: document.getElementById('valLowStockCount'),
    valTotalStock: document.getElementById('valTotalStock'),
    subTotalStock: document.getElementById('subTotalStock'),
    valStockBuyValue: document.getElementById('valStockBuyValue'),
    subStockSellValue: document.getElementById('subStockSellValue'),
    valCreditTotal: document.getElementById('valCreditTotal'),
    subCreditTotal: document.getElementById('subCreditTotal'),

    soldItemsBody: document.getElementById('soldItemsBody'),
    soldItemsTotalQty: document.getElementById('soldItemsTotalQty'),
    soldItemsTotalAmt: document.getElementById('soldItemsTotalAmt'),
    soldItemsCountText: document.getElementById('soldItemsCountText'),
    soldPageInfoText: document.getElementById('soldPageInfoText'),
    btnPrevSoldPage: document.getElementById('btnPrevSoldPage'),
    btnNextSoldPage: document.getElementById('btnNextSoldPage'),

    valDeliveryTotal: document.getElementById('valDeliveryTotal'),
    deliveryListBody: document.getElementById('deliveryListBody'),

    salesChartWrap: document.getElementById('salesChartWrap'),
    salesChartSvg: document.getElementById('salesChartSvg'),
    chartTooltip: document.getElementById('chartTooltip'),

    lowStockBanner: document.getElementById('lowStockBanner'),
    lowStockBannerTitle: document.getElementById('lowStockBannerTitle')
  };

  /* =======================================================
     HELPERS
     ======================================================= */
  function loadMasks() {
    try {
      return JSON.parse(localStorage.getItem(MASK_STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveMasks() {
    localStorage.setItem(MASK_STORAGE_KEY, JSON.stringify(maskedFields));
  }

  function getLocalIso(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function shiftIsoDate(isoDate, deltaDays) {
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return getLocalIso();
    d.setDate(d.getDate() + deltaDays);
    return getLocalIso(d);
  }

  function formatDisplayDate(isoDate) {
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    const day = d.getDate();
    const mon = d.toLocaleDateString('en-US', { month: 'short' });
    const year = d.getFullYear();
    return `${day} ${mon} ${year}`;
  }

  function formatDayShort(isoDate) {
    const d = new Date(isoDate + 'T00:00:00');
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('en-US', { weekday: 'short' });
  }

  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatMaskedMMK(key, val) {
    if (maskedFields[key]) return 'MMK ••••••';
    return formatMMK(val);
  }

  function escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getOrderDateIso(order) {
    if (order.saleDate) return order.saleDate;
    if (order.createdAt) return getLocalIso(new Date(order.createdAt));
    return '';
  }

  function getItemBuyPrice(item) {
    const prod = products.find(p => p.id === item.productId);
    if (!prod) return 0;
    if (item.variantId && prod.productType === 'variant' && Array.isArray(prod.variants)) {
      const v = prod.variants.find(vx => vx.id === item.variantId);
      if (v) return Number(v.buyPrice) || 0;
    }
    return Number(prod.buyPrice) || 0;
  }

  /* =======================================================
     CALCULATIONS & RENDERING
     ======================================================= */
  function renderDashboard() {
    // Active channel filter? Dashboard shows overall store overview (or all channels)
    const dayOrders = orders.filter(o => getOrderDateIso(o) === selectedDate);
    const completedDayOrders = dayOrders.filter(o => o.status === 'completed');

    // 1. Today's Sales & Count + Immediate Cash/Digital Received vs COD
    const todaySales = completedDayOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const todayPaidNow = completedDayOrders.reduce((s, o) => s + (Number(o.paidNow) || 0), 0);
    const todayCod = completedDayOrders.reduce((s, o) => s + (Number(o.codAmount) || 0), 0);
    els.valTodaySales.textContent = formatMaskedMMK('sales', todaySales);
    if (todayCod > 0 && !maskedFields.sales) {
      els.subTodaySales.textContent = `အရောင်း ${completedDayOrders.length} ကြိမ် · လက်ခံပြီး ${todayPaidNow.toLocaleString('en-US')} · COD ${todayCod.toLocaleString('en-US')}`;
    } else {
      els.subTodaySales.textContent = `အရောင်း ${completedDayOrders.length} ကြိမ်`;
    }

    // 2. Today's Completed Orders
    els.valTodayOrders.textContent = String(completedDayOrders.length);

    // 3. Today's Gross Profit & Sold Qty
    let todayProfit = 0;
    let todaySoldQty = 0;
    const soldMap = new Map();

    completedDayOrders.forEach(o => {
      let orderCost = 0;
      (o.items || []).forEach(it => {
        const qty = Number(it.qty) || 0;
        const total = Number(it.total) || 0;
        const unitBuy = getItemBuyPrice(it);
        orderCost += unitBuy * qty;
        todaySoldQty += qty;

        const key = it.name || 'ပစ္စည်း';
        if (!soldMap.has(key)) {
          soldMap.set(key, { name: key, qty: 0, amount: 0 });
        }
        const entry = soldMap.get(key);
        entry.qty += qty;
        entry.amount += total;
      });

      // Gross profit = subtotal - discount - COGS
      const netProductRevenue = Math.max(0, (Number(o.subtotal) || 0) - (Number(o.discountAmount) || 0));
      todayProfit += (netProductRevenue - orderCost);
    });

    els.valTodayProfit.textContent = formatMaskedMMK('profit', todayProfit);
    els.valTodayQty.textContent = String(todaySoldQty);

    // 5. New Products Added on Selected Date
    const newTodayCount = products.filter(p => {
      if (!p.createdAt) return false;
      return getLocalIso(new Date(p.createdAt)) === selectedDate;
    }).length;
    els.valNewProducts.textContent = String(newTodayCount);

    // 6, 7, 8. Inventory Metrics (Low Stock, Total Stock, Stock Value)
    let lowStockItems = 0;
    let totalStockUnits = 0;
    let inStockKinds = 0;
    let totalBuyValue = 0;
    let totalSellValue = 0;

    products.forEach(p => {
      if (p.productType === 'variant' && Array.isArray(p.variants) && p.variants.length) {
        let prodHasStock = false;
        p.variants.forEach(v => {
          const st = Number(v.stock) || 0;
          const low = Number(v.lowStockAt) || 0;
          totalStockUnits += st;
          totalBuyValue += st * (Number(v.buyPrice) || 0);
          totalSellValue += st * (Number(v.sellPrice) || 0);
          if (st > 0) prodHasStock = true;
          if (st <= 0 || (low > 0 && st <= low)) lowStockItems++;
        });
        if (prodHasStock) inStockKinds++;
      } else {
        const st = Number(p.stock) || 0;
        const low = Number(p.lowStockAt) || 0;
        totalStockUnits += st;
        totalBuyValue += st * (Number(p.buyPrice) || 0);
        totalSellValue += st * (Number(p.sellPrice) || 0);
        if (st > 0) inStockKinds++;
        if (st <= 0 || (low > 0 && st <= low)) lowStockItems++;
      }
    });

    els.valLowStockCount.textContent = String(lowStockItems);
    els.valTotalStock.textContent = String(totalStockUnits);
    els.subTotalStock.textContent = `ယခု လက်ကျန်ရှိသော ပစ္စည်း ${inStockKinds} မျိုး`;
    els.valStockBuyValue.textContent = formatMaskedMMK('stockVal', totalBuyValue);
    els.subStockSellValue.textContent = maskedFields.stockVal
      ? 'ဝယ်ဈေးဖြင့် · ရောင်းဈေးဖြင့် MMK ••••••'
      : `ဝယ်ဈေးဖြင့် · ရောင်းဈေးဖြင့် ${formatMMK(totalSellValue)}`;

    // 9. Outstanding Credit / Pending Orders (All-time active pending or credit)
    const unpaidOrders = orders.filter(o =>
      o.status === 'pending' || (o.status === 'completed' && o.paymentMethod === 'Credit')
    );
    const creditTotal = unpaidOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0);
    const uniqueCreditCustomers = new Set(
      unpaidOrders.map(o => (o.customer?.phone || o.customer?.name || o.id)).filter(Boolean)
    ).size;

    els.valCreditTotal.textContent = formatMaskedMMK('credit', creditTotal);
    els.subCreditTotal.textContent = `ဖောက်သည် ${uniqueCreditCustomers} ဦး · ဘောင်ချာ ${unpaidOrders.length} ခု`;

    // Bottom Low Stock Alert Banner
    if (lowStockItems > 0) {
      els.lowStockBanner.classList.remove('hidden');
      els.lowStockBannerTitle.textContent = `ကုန်ပစ္စည်း ${lowStockItems} မျိုး လက်ကျန်နည်းနေသည်`;
    } else {
      els.lowStockBanner.classList.add('hidden');
    }

    // Render Sold Items Table, Delivery Records, and 7-Day Chart
    renderSoldItemsTable([...soldMap.values()].sort((a, b) => b.amount - a.amount));
    renderDeliveryRecords(dayOrders);
    render7DayChart();
    syncEyeIcons();
  }

  function renderSoldItemsTable(items) {
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / SOLD_ITEMS_PER_PAGE));
    if (soldPage > totalPages) soldPage = totalPages;

    const start = (soldPage - 1) * SOLD_ITEMS_PER_PAGE;
    const pageItems = items.slice(start, start + SOLD_ITEMS_PER_PAGE);

    const sumQty = items.reduce((s, i) => s + i.qty, 0);
    const sumAmt = items.reduce((s, i) => s + i.amount, 0);

    els.soldItemsTotalQty.textContent = String(sumQty);
    els.soldItemsTotalAmt.textContent = formatMMK(sumAmt);
    els.soldItemsCountText.textContent = `${total} ကုန်ပစ္စည်း`;
    els.soldPageInfoText.textContent = `စာမျက်နှာ ${soldPage} / ${totalPages}`;
    els.btnPrevSoldPage.disabled = soldPage <= 1;
    els.btnNextSoldPage.disabled = soldPage >= totalPages;

    if (!pageItems.length) {
      els.soldItemsBody.innerHTML = '<tr><td colspan="3" class="empty-state dash-empty-cell">ရောင်းချမှု မရှိသေးပါ</td></tr>';
      return;
    }

    els.soldItemsBody.innerHTML = pageItems.map(it => `
      <tr>
        <td class="dash-item-name">${escapeHtml(it.name)}</td>
        <td class="text-right">${it.qty}</td>
        <td class="text-right price-sell">${formatMMK(it.amount)}</td>
      </tr>
    `).join('');
  }

  function renderDeliveryRecords(dayOrders) {
    const withDelivery = dayOrders.filter(o => o.status !== 'refunded' && (Number(o.delivery) || 0) > 0);
    const totalDelivery = withDelivery.reduce((s, o) => s + (Number(o.delivery) || 0), 0);

    els.valDeliveryTotal.textContent = formatMMK(totalDelivery);

    if (!withDelivery.length) {
      els.deliveryListBody.innerHTML = '<div class="dash-delivery-empty">ဒီနေ့ ပို့ဆောင်ခ မှတ်တမ်းမရှိပါ</div>';
      return;
    }

    els.deliveryListBody.innerHTML = withDelivery.map(o => `
      <div class="dash-delivery-row">
        <div>
          <div class="dash-delivery-id">${escapeHtml(o.id)} • ${escapeHtml(o.customer?.name || 'လက်လီဝယ်သူ')}</div>
          ${o.customer?.note ? `<div class="product-sku">${escapeHtml(o.customer.note)}</div>` : ''}
        </div>
        <strong class="price-sell">${formatMMK(o.delivery)}</strong>
      </div>
    `).join('');
  }

  /* =======================================================
     7-DAY SALES LINE CHART (Pure Interactive SVG)
     ======================================================= */
  function render7DayChart() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const iso = shiftIsoDate(selectedDate, -i);
      const sum = orders
        .filter(o => o.status === 'completed' && getOrderDateIso(o) === iso)
        .reduce((acc, o) => acc + (Number(o.grandTotal) || 0), 0);
      days.push({ iso, label: formatDayShort(iso), fullDate: formatDisplayDate(iso), value: sum });
    }

    const W = 640;
    const H = 240;
    const padL = 56;
    const padR = 24;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const rawMax = Math.max(...days.map(d => d.value), 0);
    const maxVal = rawMax > 0 ? Math.ceil(rawMax / 1000) * 1000 : 4000;
    const steps = 4;

    const points = days.map((d, idx) => {
      const x = padL + (plotW / (days.length - 1)) * idx;
      const y = padT + plotH - (d.value / maxVal) * plotH;
      return { ...d, x, y };
    });

    // Horizontal grid lines & Y labels
    let gridHtml = '';
    for (let i = 0; i <= steps; i++) {
      const val = Math.round((maxVal / steps) * i);
      const y = padT + plotH - (plotH / steps) * i;
      const label = val >= 1000 ? (val / 1000) + 'k' : String(val);
      gridHtml += `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" class="chart-grid-line" />
        <text x="${padL - 10}" y="${y + 4}" text-anchor="end" class="chart-axis-text">${label}</text>
      `;
    }

    // X-axis labels
    const xLabelsHtml = points.map(p =>
      `<text x="${p.x}" y="${H - 10}" text-anchor="middle" class="chart-axis-text">${p.label}</text>`
    ).join('');

    // Area + Line path
    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

    const dotsHtml = points.map((p, idx) => `
      <circle cx="${p.x}" cy="${p.y}" r="5" class="chart-dot" data-pt-idx="${idx}" />
      <circle cx="${p.x}" cy="${p.y}" r="18" class="chart-hit" data-pt-idx="${idx}" />
    `).join('');

    els.salesChartSvg.innerHTML = `
      <defs>
        <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2d6a3e" stop-opacity="0.24"></stop>
          <stop offset="100%" stop-color="#2d6a3e" stop-opacity="0.01"></stop>
        </linearGradient>
      </defs>
      ${gridHtml}
      <path d="${areaPath}" fill="url(#salesAreaGrad)" />
      <path d="${linePath}" fill="none" class="chart-line" />
      ${xLabelsHtml}
      ${dotsHtml}
    `;

    // Store points for tooltip lookup
    els.salesChartSvg._points = points;
    els.chartTooltip.classList.add('hidden');
  }

  function showChartTooltip(idx) {
    const points = els.salesChartSvg._points || [];
    const pt = points[idx];
    if (!pt) return;

    const svgRect = els.salesChartSvg.getBoundingClientRect();
    const pxX = (pt.x / 640) * svgRect.width;
    const pxY = (pt.y / 240) * svgRect.height;

    els.chartTooltip.innerHTML = `
      <div class="tooltip-day">${escapeHtml(pt.label)} (${escapeHtml(pt.fullDate)})</div>
      <div class="tooltip-val">အရောင်း: <strong>${formatMMK(pt.value)}</strong></div>
    `;
    els.chartTooltip.classList.remove('hidden');

    const tipW = els.chartTooltip.offsetWidth || 140;
    const clampedLeft = Math.max(8, Math.min(svgRect.width - tipW - 8, pxX - tipW / 2));
    const topPos = Math.max(8, pxY - 64);

    els.chartTooltip.style.left = `${clampedLeft}px`;
    els.chartTooltip.style.top = `${topPos}px`;
  }

  function syncEyeIcons() {
    document.querySelectorAll('.eye-toggle-btn').forEach(btn => {
      const isHidden = Boolean(maskedFields[btn.dataset.maskKey]);
      btn.classList.toggle('is-masked', isHidden);
    });
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function setDate(isoDate) {
    selectedDate = isoDate;
    els.dateInput.value = isoDate;
    els.dateText.textContent = formatDisplayDate(isoDate);
    soldPage = 1;
    renderDashboard();
  }

  function bindEvents() {
    els.btnPrevDay.addEventListener('click', () => setDate(shiftIsoDate(selectedDate, -1)));
    els.btnNextDay.addEventListener('click', () => setDate(shiftIsoDate(selectedDate, 1)));
    els.dateInput.addEventListener('change', () => {
      if (els.dateInput.value) setDate(els.dateInput.value);
    });
    els.dateInput.addEventListener('click', () => {
      if (typeof els.dateInput.showPicker === 'function') {
        try { els.dateInput.showPicker(); } catch {}
      }
    });

    // Eye toggle buttons
    document.querySelectorAll('.eye-toggle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.maskKey;
        maskedFields[key] = !maskedFields[key];
        saveMasks();
        renderDashboard();
      });
    });

    // Sold Items Pagination
    els.btnPrevSoldPage.addEventListener('click', () => {
      if (soldPage > 1) { soldPage--; renderDashboard(); }
    });
    els.btnNextSoldPage.addEventListener('click', () => {
      soldPage++;
      renderDashboard();
    });

    // Chart hover / tap tooltip
    els.salesChartSvg.addEventListener('mouseover', (e) => {
      const hit = e.target.closest('[data-pt-idx]');
      if (hit) showChartTooltip(Number(hit.dataset.ptIdx));
    });
    els.salesChartSvg.addEventListener('click', (e) => {
      const hit = e.target.closest('[data-pt-idx]');
      if (hit) showChartTooltip(Number(hit.dataset.ptIdx));
      else els.chartTooltip.classList.add('hidden');
    });
    els.salesChartWrap.addEventListener('mouseleave', () => {
      els.chartTooltip.classList.add('hidden');
    });
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    bindEvents();
    products = await ProductStore.getAll();
    orders = await OrderStore.getAll();
    setDate(getLocalIso());
  }

  document.addEventListener('DOMContentLoaded', init);
})();
