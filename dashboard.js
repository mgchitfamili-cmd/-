/**
 * =========================================================
 * DASHBOARD CONTROLLER (dashboard.js)
 * Supports Shop vs Online Shop Sales Split & Channel Filtering
 * =========================================================
 */
(function () {
  'use strict';

  const SOLD_ITEMS_PER_PAGE = 6;
  const MASK_STORAGE_KEY = 'pos_dash_masks_v1';

  let products = [];
  let orders = [];
  let deliveries = [];
  let deliveryByOrderId = new Map();
  let selectedDate = '';
  let activeChannel = 'ALL'; // 'ALL' | 'shop' | 'online'
  let soldPage = 1;
  let maskedFields = loadMasks();

  const els = {
    btnPrevDay: document.getElementById('btnDashPrevDay'),
    btnNextDay: document.getElementById('btnDashNextDay'),
    dateText: document.getElementById('dashDateText'),
    dateInput: document.getElementById('dashDateInput'),

    channelTabs: document.getElementById('dashChannelTabs'),
    channelGrid: document.getElementById('dashChannelGrid'),
    splitRatio: document.getElementById('dashSplitRatio'),
    barShopPct: document.getElementById('barShopPct'),
    barOnlinePct: document.getElementById('barOnlinePct'),
    lblShopPct: document.getElementById('lblShopPct'),
    lblOnlinePct: document.getElementById('lblOnlinePct'),

    valShopSales: document.getElementById('valShopSales'),
    pillShopOrders: document.getElementById('pillShopOrders'),
    subShopReceived: document.getElementById('subShopReceived'),
    subShopProfit: document.getElementById('subShopProfit'),

    valOnlineSales: document.getElementById('valOnlineSales'),
    pillOnlineOrders: document.getElementById('pillOnlineOrders'),
    subOnlineSplit: document.getElementById('subOnlineSplit'),
    subOnlineProfit: document.getElementById('subOnlineProfit'),

    lblTodaySales: document.getElementById('lblTodaySales'),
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

    salesChartLegend: document.getElementById('salesChartLegend'),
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

  function formatShortMMK(val) {
    return (Number(val) || 0).toLocaleString('en-US');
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
    // Prefer buyPrice snapshot captured at sale time (Bug 8 fix)
    if (item && item.buyPrice !== undefined && item.buyPrice !== null && item.buyPrice !== '') {
      return Number(item.buyPrice) || 0;
    }
    // Fallback to current product buyPrice only for legacy orders without snapshot
    const prod = products.find(p => p.id === item.productId);
    if (!prod) return 0;
    if (item.variantId && prod.productType === 'variant' && Array.isArray(prod.variants)) {
      const v = prod.variants.find(vx => vx.id === item.variantId);
      if (v) return Number(v.buyPrice) || 0;
    }
    return Number(prod.buyPrice) || 0;
  }

  function calcOrderDeliveryNet(order) {
    const deliCharged = Math.max(0, Number(order.delivery) || 0);
    const linked = deliveryByOrderId.get(order.id) || null;
    const carrierName = (linked && linked.carrier) || order.deliveryCarrier || '';
    const isOwnCar = carrierName.includes('ကိုယ်ပိုင်');
    if (isOwnCar) {
      const actualFee = linked ? Math.max(0, Number(linked.deliFee) || 0) : 0;
      return deliCharged - actualFee;
    }
    if (linked) {
      const actualFee = Math.max(0, Number(linked.deliFee) || 0);
      return deliCharged - actualFee;
    }
    return 0;
  }

  function calcOrderGrossProfit(order) {
    let orderCost = 0;
    (order.items || []).forEach(it => {
      orderCost += getItemBuyPrice(it) * (Number(it.qty) || 0);
    });
    const extraTotal = (order.extraCharges || []).reduce((s, c) => s + Math.max(0, Number(c.amount) || 0), 0);
    const deliNet = calcOrderDeliveryNet(order);
    const netRevenue = Math.max(0, (Number(order.subtotal) || 0) - (Number(order.discountAmount) || 0) + extraTotal) + deliNet;
    return netRevenue - orderCost;
  }

  function summarizeChannelOrders(list) {
    let sales = 0;
    let paidNow = 0;
    let cod = 0;
    let profit = 0;
    let qty = 0;

    list.forEach(o => {
      sales += Number(o.grandTotal) || 0;
      paidNow += Number(o.paidNow) || 0;
      cod += Number(o.codAmount) || 0;
      profit += calcOrderGrossProfit(o);
      (o.items || []).forEach(it => { qty += Number(it.qty) || 0; });
    });

    return { count: list.length, sales, paidNow, cod, profit, qty };
  }

  function syncChannelUI() {
    els.channelTabs?.querySelectorAll('.dash-ch-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.channel === activeChannel);
    });
    els.channelGrid?.querySelectorAll('.ch-split-card').forEach(card => {
      card.classList.toggle('is-selected', card.dataset.pickCh === activeChannel);
    });
  }

  /* =======================================================
     CALCULATIONS & RENDERING
     ======================================================= */
  function renderDashboard() {
    syncChannelUI();

    const allDayOrders = orders.filter(o => getOrderDateIso(o) === selectedDate);
    const allCompletedDay = allDayOrders.filter(o => o.status === 'completed');
    const allReturnedDay = allDayOrders.filter(o => o.status === 'returned');
    const orderById = new Map(orders.map(o => [o.id, o]));

    const sumRetainedFor = (ch) => allReturnedDay.reduce((sum, o) => {
      if (ch === 'shop' && o.channel === 'online') return sum;
      if (ch === 'online' && o.channel !== 'online') return sum;
      return sum + Math.max(0, Number(o.retainedDeposit) || 0);
    }, 0);

    const receivedFor = ch => orders.reduce((sum, o) => {
      if (ch !== 'ALL' && o.channel !== ch) return sum;
      if ((o.creditPaidDate || getOrderDateIso(o)) !== selectedDate) return sum;
      if (o.status === 'returned') return sum + o.retainedDeposit;
      return o.status === 'completed' ? sum + o.paidNow : sum;
    }, 0);
    const lostCostFor = ch => orders.reduce((sum, o) => {
      if ((ch !== 'ALL' && o.channel !== ch) || o.returnDisposition !== 'lost' || o.stockRestored ||
          !['returned','refunded'].includes(o.status) || (o.lossDate || getOrderDateIso(o)) !== selectedDate) return sum;
      return sum + o.items.reduce((cost,it) => cost + getItemBuyPrice(it) * it.qty, 0);
    }, 0);

    const sumReturnDeliLossFor = (ch) => deliveries.reduce((sum, d) => {
      if (d.status !== 'returned' || (Number(d.deliFee) || 0) <= 0) return sum;
      if (d.handedDate !== selectedDate) return sum;
      const linkedOrd = d.orderId ? orderById.get(d.orderId) : null;
      const dCh = linkedOrd ? (linkedOrd.channel === 'online' ? 'online' : 'shop') : 'online';
      if (ch !== 'ALL' && dCh !== ch) return sum;
      return sum + (Number(d.deliFee) || 0);
    }, 0);

    // Always compute Shop vs Online split for the selected day
    const shopCompleted = allCompletedDay.filter(o => o.channel !== 'online');
    const onlineCompleted = allCompletedDay.filter(o => o.channel === 'online');

    const shopStats = summarizeChannelOrders(shopCompleted);
    const onlineStats = summarizeChannelOrders(onlineCompleted);
    const shopRetained = sumRetainedFor('shop');
    const onlineRetained = sumRetainedFor('online');
    const shopReturnDeliLoss = sumReturnDeliLossFor('shop');
    const onlineReturnDeliLoss = sumReturnDeliLossFor('online');

    const shopNetProfit = shopStats.profit + shopRetained - shopReturnDeliLoss - lostCostFor('shop');
    const onlineNetProfit = onlineStats.profit + onlineRetained - onlineReturnDeliLoss - lostCostFor('online');

    const combinedSales = shopStats.sales + onlineStats.sales;

    const shopPct = combinedSales > 0 ? Math.round((shopStats.sales / combinedSales) * 100) : 0;
    const onlinePct = combinedSales > 0 ? (100 - shopPct) : 0;

    els.barShopPct.style.width = combinedSales > 0 ? `${shopPct}%` : '50%';
    els.barOnlinePct.style.width = combinedSales > 0 ? `${onlinePct}%` : '50%';
    els.lblShopPct.textContent = `ဆိုင် ${shopPct}%`;
    els.lblOnlinePct.textContent = `Online ${onlinePct}%`;

    // Render Shop Card
    els.valShopSales.textContent = formatMaskedMMK('sales', shopStats.sales);
    els.pillShopOrders.textContent = `${shopStats.count} ကြိမ်`;
    els.subShopReceived.textContent = maskedFields.sales
      ? 'လက်ခံပြီး ••••••'
      : `လက်ခံပြီး ${formatShortMMK(receivedFor('shop'))} MMK`;
    els.subShopProfit.textContent = maskedFields.profit
      ? 'အမြတ် ••••••'
      : `အမြတ် ${formatShortMMK(shopNetProfit)} MMK`;

    // Render Online Card
    els.valOnlineSales.textContent = formatMaskedMMK('sales', onlineStats.sales);
    els.pillOnlineOrders.textContent = `${onlineStats.count} ကြိမ်`;
    els.subOnlineSplit.textContent = maskedFields.sales
      ? 'ကြိုရှင်း ••• · COD •••'
      : `ကြိုရှင်း ${formatShortMMK(receivedFor('online'))} · COD ${formatShortMMK(onlineStats.cod)}${onlineRetained > 0 ? ' (စရံသိမ်းပါ)' : ''}`;
    els.subOnlineProfit.textContent = maskedFields.profit
      ? 'အမြတ် ••••••'
      : `အမြတ် ${formatShortMMK(onlineNetProfit)} MMK`;

    // Filter orders for main KPIs, Sold Items, Delivery list, and Chart
    const dayOrders = activeChannel === 'ALL'
      ? allDayOrders
      : allDayOrders.filter(o => (activeChannel === 'online' ? o.channel === 'online' : o.channel !== 'online'));
    const completedDayOrders = dayOrders.filter(o => o.status === 'completed');

    if (els.lblTodaySales) {
      els.lblTodaySales.textContent = activeChannel === 'shop'
        ? 'ယနေ့ ဆိုင်ရောင်းရငွေ'
        : activeChannel === 'online'
          ? 'ယနေ့ Online ရောင်းရငွေ'
          : 'ယနေ့ ရောင်းရငွေ (စုစုပေါင်း)';
    }

    // 1. Today's Sales & Count + Immediate Received vs COD + Retained Return Deposits
    const activeStats = summarizeChannelOrders(completedDayOrders);
    const activeRetained = sumRetainedFor(activeChannel);
    els.valTodaySales.textContent = formatMaskedMMK('sales', activeStats.sales);
    if (!maskedFields.sales) {
      const subParts = [`အရောင်း ${activeStats.count} ကြိမ်`];
      if (activeStats.cod > 0 || receivedFor(activeChannel) > 0) {
        subParts.push(`လက်ခံပြီး ${formatShortMMK(receivedFor(activeChannel))}`);
        if (activeStats.cod > 0) subParts.push(`COD ${formatShortMMK(activeStats.cod)}`);
      }
      if (activeRetained > 0) {
        subParts.push(`စရံသိမ်း ${formatShortMMK(activeRetained)}`);
      }
      els.subTodaySales.textContent = subParts.join(' · ');
    } else {
      els.subTodaySales.textContent = `အရောင်း ${activeStats.count} ကြိမ်`;
    }

    // 2. Today's Completed Orders
    els.valTodayOrders.textContent = String(activeStats.count);

    // 3. Today's Gross Profit & Sold Qty + Per-Channel Item Aggregation
    const soldMap = new Map();
    completedDayOrders.forEach(o => {
      const isOnline = o.channel === 'online';
      const orderItems = Array.isArray(o.items) ? o.items : [];
      const itemsGrossSum = orderItems.reduce((s, it) => s + Math.max(0, Number(it.total) || 0), 0);
      const allocatableDisc = Math.min(itemsGrossSum, Math.max(0, Number(o.discountAmount) || 0));
      let lastPosRevIdx = -1;
      orderItems.forEach((it, idx) => {
        if ((Number(it.total) || 0) > 0) lastPosRevIdx = idx;
      });
      let discAllocatedSoFar = 0;

      orderItems.forEach((it, idx) => {
        const qty = Number(it.qty) || 0;
        const grossTotal = Math.max(0, Number(it.total) || 0);
        let itemDisc = 0;
        if (allocatableDisc > 0 && itemsGrossSum > 0 && grossTotal > 0) {
          if (idx === lastPosRevIdx) {
            itemDisc = Math.max(0, allocatableDisc - discAllocatedSoFar);
          } else {
            itemDisc = Math.round(allocatableDisc * (grossTotal / itemsGrossSum));
            discAllocatedSoFar += itemDisc;
          }
        }
        const netTotal = Math.max(0, grossTotal - itemDisc);
        const key = it.name || 'ပစ္စည်း';
        if (!soldMap.has(key)) {
          soldMap.set(key, { name: key, qty: 0, shopQty: 0, onlineQty: 0, amount: 0 });
        }
        const entry = soldMap.get(key);
        entry.qty += qty;
        if (isOnline) entry.onlineQty += qty;
        else entry.shopQty += qty;
        entry.amount += netTotal;
      });
    });

    const dayReturnDeliLoss = sumReturnDeliLossFor(activeChannel);
    els.valTodayProfit.textContent = formatMaskedMMK('profit', activeStats.profit + activeRetained - dayReturnDeliLoss - lostCostFor(activeChannel));
    els.valTodayQty.textContent = String(activeStats.qty);

    // 5. New Products Added on Selected Date
    const newTodayCount = products.filter(p => {
      if (!p.createdAt) return false;
      return getLocalIso(new Date(p.createdAt)) === selectedDate;
    }).length;
    els.valNewProducts.textContent = String(newTodayCount);

    // 6, 7, 8. Inventory Metrics (Store-wide)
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

    // 9. Outstanding Credit / Pending Orders (Filtered by activeChannel if selected)
    const unpaidOrders = orders.filter(o => {
      const matchCh = activeChannel === 'ALL' || (activeChannel === 'online' ? o.channel === 'online' : o.channel !== 'online');
      return matchCh && (o.status === 'pending' || (o.status === 'completed' && o.paymentMethod === 'Credit' && o.paymentStatus !== 'paid'));
    });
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

    els.soldItemsBody.innerHTML = pageItems.map(it => {
      const splitSub = activeChannel === 'ALL'
        ? `<div class="dash-item-split">ဆိုင် ${it.shopQty} · Online ${it.onlineQty}</div>`
        : '';
      return `
        <tr>
          <td data-part="title">
            <div class="dash-item-name">${escapeHtml(it.name)}</div>
            ${splitSub}
          </td>
          <td data-field="အရေအတွက်" class="text-right">${it.qty}</td>
          <td data-field="ရောင်းရငွေ" class="text-right price-sell">${formatMMK(it.amount)}</td>
        </tr>
      `;
    }).join('');
  }

  function renderDeliveryRecords(dayOrders) {
    const withDelivery = dayOrders.filter(o => o.status !== 'refunded' && o.status !== 'returned' && (Number(o.delivery) || 0) > 0);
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
          ${o.deliveryCarrier || o.customer?.note ? `<div class="product-sku">${escapeHtml([o.deliveryCarrier, o.deliveryCity, o.customer?.note].filter(Boolean).join(' · '))}</div>` : ''}
        </div>
        <strong class="price-sell">${formatMMK(o.delivery)}</strong>
      </div>
    `).join('');
  }

  /* =======================================================
     7-DAY SALES LINE CHART (Shop vs Online Dual-Line / Single-Line)
     ======================================================= */
  function render7DayChart() {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const iso = shiftIsoDate(selectedDate, -i);
      const dayComp = orders.filter(o => o.status === 'completed' && getOrderDateIso(o) === iso);
      const shopSum = dayComp.filter(o => o.channel !== 'online').reduce((acc, o) => acc + (Number(o.grandTotal) || 0), 0);
      const onlineSum = dayComp.filter(o => o.channel === 'online').reduce((acc, o) => acc + (Number(o.grandTotal) || 0), 0);
      days.push({
        iso,
        label: formatDayShort(iso),
        fullDate: formatDisplayDate(iso),
        shop: shopSum,
        online: onlineSum,
        total: shopSum + onlineSum
      });
    }

    if (els.salesChartLegend) {
      if (activeChannel === 'ALL') {
        els.salesChartLegend.innerHTML = `
          <span class="legend-item"><span class="ch-dot dot-shop"></span>ဆိုင်</span>
          <span class="legend-item"><span class="ch-dot dot-online"></span>Online</span>
        `;
      } else if (activeChannel === 'shop') {
        els.salesChartLegend.innerHTML = '<span class="legend-item"><span class="ch-dot dot-shop"></span>ဆိုင်အရောင်း (MMK)</span>';
      } else {
        els.salesChartLegend.innerHTML = '<span class="legend-item"><span class="ch-dot dot-online"></span>Online အရောင်း (MMK)</span>';
      }
    }

    const W = 640;
    const H = 240;
    const padL = 56;
    const padR = 24;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxCandidates = activeChannel === 'ALL'
      ? days.flatMap(d => [d.shop, d.online])
      : days.map(d => (activeChannel === 'online' ? d.online : d.shop));
    const rawMax = Math.max(...maxCandidates, 0);
    const maxVal = rawMax > 0 ? Math.ceil(rawMax / 1000) * 1000 : 4000;
    const steps = 4;

    const toY = (val) => padT + plotH - (val / maxVal) * plotH;

    const points = days.map((d, idx) => {
      const x = padL + (plotW / (days.length - 1)) * idx;
      return {
        ...d,
        x,
        yShop: toY(d.shop),
        yOnline: toY(d.online)
      };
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

    const xLabelsHtml = points.map(p =>
      `<text x="${p.x}" y="${H - 10}" text-anchor="middle" class="chart-axis-text">${p.label}</text>`
    ).join('');

    const buildSeries = (yKey, lineCls, dotCls, areaGradId) => {
      const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p[yKey].toFixed(1)}`).join(' ');
      const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
      const dots = points.map((p, idx) => `<circle cx="${p.x}" cy="${p[yKey]}" r="4.5" class="${dotCls}" data-pt-idx="${idx}" />`).join('');
      return `
        <path d="${areaPath}" fill="url(#${areaGradId})" />
        <path d="${linePath}" fill="none" class="${lineCls}" />
        ${dots}
      `;
    };

    let seriesHtml = '';
    if (activeChannel === 'ALL' || activeChannel === 'shop') {
      seriesHtml += buildSeries('yShop', 'chart-line', 'chart-dot', 'salesAreaGrad');
    }
    if (activeChannel === 'ALL' || activeChannel === 'online') {
      seriesHtml += buildSeries('yOnline', 'chart-line chart-line-online', 'chart-dot chart-dot-online', 'onlineAreaGrad');
    }

    // Invisible vertical hit zones for effortless hover/tap on mobile
    const colW = plotW / (points.length - 1);
    const hitsHtml = points.map((p, idx) =>
      `<rect x="${(p.x - colW / 2).toFixed(1)}" y="${padT}" width="${colW.toFixed(1)}" height="${plotH}" class="chart-hit" data-pt-idx="${idx}" />`
    ).join('');

    const cs = getComputedStyle(document.documentElement);
    const shopGradColor = (cs.getPropertyValue('--chart-shop-color') || '#194B3B').trim();
    const onlineGradColor = (cs.getPropertyValue('--chart-online-color') || '#236780').trim();

    els.salesChartSvg.innerHTML = `
      <defs>
        <linearGradient id="salesAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${shopGradColor}" stop-opacity="0.22"></stop>
          <stop offset="100%" stop-color="${shopGradColor}" stop-opacity="0.01"></stop>
        </linearGradient>
        <linearGradient id="onlineAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${onlineGradColor}" stop-opacity="0.22"></stop>
          <stop offset="100%" stop-color="${onlineGradColor}" stop-opacity="0.01"></stop>
        </linearGradient>
      </defs>
      ${gridHtml}
      ${seriesHtml}
      ${xLabelsHtml}
      ${hitsHtml}
    `;

    els.salesChartSvg._points = points;
    els.chartTooltip.classList.add('hidden');
  }

  function showChartTooltip(idx) {
    const points = els.salesChartSvg._points || [];
    const pt = points[idx];
    if (!pt) return;

    const svgRect = els.salesChartSvg.getBoundingClientRect();
    const pxX = (pt.x / 640) * svgRect.width;
    const refY = activeChannel === 'online' ? pt.yOnline : (activeChannel === 'shop' ? pt.yShop : Math.min(pt.yShop, pt.yOnline));
    const pxY = (refY / 240) * svgRect.height;

    let bodyHtml = '';
    if (activeChannel === 'ALL') {
      bodyHtml = `
        <div class="tooltip-val">ဆိုင်: <strong>${formatMMK(pt.shop)}</strong></div>
        <div class="tooltip-val">Online: <strong>${formatMMK(pt.online)}</strong></div>
        <div class="tooltip-val tooltip-total">စုစုပေါင်း: <strong>${formatMMK(pt.total)}</strong></div>
      `;
    } else if (activeChannel === 'shop') {
      bodyHtml = `<div class="tooltip-val">ဆိုင်အရောင်း: <strong>${formatMMK(pt.shop)}</strong></div>`;
    } else {
      bodyHtml = `<div class="tooltip-val">Online အရောင်း: <strong>${formatMMK(pt.online)}</strong></div>`;
    }

    els.chartTooltip.innerHTML = `
      <div class="tooltip-day">${escapeHtml(pt.label)} (${escapeHtml(pt.fullDate)})</div>
      ${bodyHtml}
    `;
    els.chartTooltip.classList.remove('hidden');

    const tipW = els.chartTooltip.offsetWidth || 165;
    const tipH = els.chartTooltip.offsetHeight || 72;
    const clampedLeft = Math.max(8, Math.min(svgRect.width - tipW - 8, pxX - tipW / 2));
    const topPos = Math.max(6, pxY - tipH - 10);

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

  function setChannel(nextCh) {
    activeChannel = nextCh;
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

    // Channel Filter Tabs
    els.channelTabs?.addEventListener('click', (e) => {
      const btn = e.target.closest('.dash-ch-tab');
      if (!btn) return;
      setChannel(btn.dataset.channel);
    });

    // Clicking Shop or Online Breakdown Card toggles that channel filter
    els.channelGrid?.addEventListener('click', (e) => {
      const card = e.target.closest('.ch-split-card');
      if (!card) return;
      const picked = card.dataset.pickCh;
      setChannel(activeChannel === picked ? 'ALL' : picked);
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
    [products, orders, deliveries] = await Promise.all([
      ProductStore.getAll(),
      OrderStore.getAll(),
      window.DeliveryStore ? DeliveryStore.getAll() : Promise.resolve([])
    ]);
    deliveryByOrderId = new Map();
    deliveries.forEach(d => {
      if (d.orderId) deliveryByOrderId.set(d.orderId, d);
    });
    setDate(getLocalIso());
  }

  document.addEventListener('DOMContentLoaded', init);
})();
