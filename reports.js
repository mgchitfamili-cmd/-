/**
 * =========================================================
 * FINANCIAL REPORTS (P&L) CONTROLLER (reports.js)
 * - Monthly / Weekly / Yearly / Custom Date Range P&L Statement
 * - Revenue, COGS (using sale-time buyPrice snapshot), Gross Profit, Operating Expenses, Stock Waste & Net Profit
 * - Payment Method Reconciliation (splits Cash + Digital & Online Paid + COD accurately)
 * - Expense Category Breakdown, Top 10 Products & Supplier Payable Summary
 * =========================================================
 */
(function () {
  'use strict';

  let orders = [];
  let products = [];
  let expenses = [];
  let purchases = [];
  let stockAdjusts = [];
  let deliveries = [];
  let period = 'month'; // 'today' | 'week' | 'month' | 'prev_month' | 'year' | 'custom'
  let channel = 'ALL';  // 'ALL' | 'shop' | 'online'
  let topSort = 'revenue'; // 'revenue' | 'profit' | 'qty'
  let lastSummary = null;
  let toastTimer = null;

  const els = {
    lockedCard: document.getElementById('reportsLockedCard'),
    btnUnlock: document.getElementById('btnUnlockReports'),
    content: document.getElementById('reportsContent'),
    subtitle: document.getElementById('rptPeriodSubtitle'),
    btnExportCsv: document.getElementById('btnExportRptCsv'),
    btnPrint: document.getElementById('btnPrintReport'),

    filterCard: document.getElementById('rptFilterCard'),
    btnToggleFilter: document.getElementById('btnToggleRptFilter'),
    filterSummary: document.getElementById('rptFilterSummary'),

    periodBar: document.getElementById('rptPeriodBar'),
    channelTabs: document.getElementById('rptChannelTabs'),
    customRange: document.getElementById('rptCustomRange'),
    startDate: document.getElementById('rptStartDate'),
    endDate: document.getElementById('rptEndDate'),

    printShopName: document.getElementById('rptPrintShopName'),
    printMeta: document.getElementById('rptPrintMeta'),

    kpiRevenue: document.getElementById('kpiRptRevenue'),
    subOrders: document.getElementById('subRptOrders'),
    kpiGrossProfit: document.getElementById('kpiRptGrossProfit'),
    subGrossMargin: document.getElementById('subRptGrossMargin'),
    kpiExpenses: document.getElementById('kpiRptExpenses'),
    subExpenseCount: document.getElementById('subRptExpenseCount'),
    kpiNetProfit: document.getElementById('kpiRptNetProfit'),
    subNetMargin: document.getElementById('subRptNetMargin'),

    pnlList: document.getElementById('rptPnlList'),
    paymentList: document.getElementById('rptPaymentList'),
    expenseBars: document.getElementById('rptExpenseBars'),
    supStockSummary: document.getElementById('rptSupStockSummary'),
    topSortTabs: document.getElementById('rptTopSortTabs'),
    topProductsBody: document.getElementById('rptTopProductsBody'),

    toast: document.getElementById('toast')
  };

  function toIso(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getPeriodRange() {
    const now = new Date();
    const todayIso = toIso(now);
    if (period === 'today') {
      return { start: todayIso, end: todayIso, label: `ယနေ့ (${todayIso})` };
    }
    if (period === 'week') {
      const start = new Date(now);
      const day = start.getDay();
      const diff = (day === 0 ? 6 : day - 1);
      start.setDate(start.getDate() - diff);
      return { start: toIso(start), end: todayIso, label: `ဤအပတ် (${toIso(start)} – ${todayIso})` };
    }
    if (period === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: toIso(start), end: todayIso, label: `ဤလ (${toIso(start)} – ${todayIso})` };
    }
    if (period === 'prev_month') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { start: toIso(start), end: toIso(end), label: `ယခင်လ (${toIso(start)} – ${toIso(end)})` };
    }
    if (period === 'year') {
      const start = new Date(now.getFullYear(), 0, 1);
      return { start: toIso(start), end: todayIso, label: `ဤနှစ် (${now.getFullYear()})` };
    }
    const s = els.startDate.value || todayIso;
    const e = els.endDate.value || todayIso;
    return { start: s <= e ? s : e, end: s <= e ? e : s, label: `${s} – ${e}` };
  }

  function formatMMK(val) {
    const num = Number(val) || 0;
    const sign = num < 0 ? '-' : '';
    return `${sign}MMK ${Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function formatShortMMK(val) {
    const num = Number(val) || 0;
    const sign = num < 0 ? '-' : '';
    return `${sign}${Math.abs(num).toLocaleString('en-US')}`;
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
    els.lockedCard?.classList.toggle('hidden', !isStaff);
    els.content?.classList.toggle('hidden', isStaff);
    els.btnExportCsv?.classList.toggle('hidden', isStaff);
    els.btnPrint?.classList.toggle('hidden', isStaff);
  }

  function getOrderDateIso(o) {
    if (o.saleDate) return o.saleDate;
    if (o.createdAt) return toIso(new Date(o.createdAt));
    return '';
  }

  function getItemBuyPrice(item) {
    if (item && item.buyPrice !== undefined && item.buyPrice !== null && item.buyPrice !== '') {
      return Number(item.buyPrice) || 0;
    }
    const prod = products.find(p => p.id === item.productId);
    if (!prod) return 0;
    if (item.variantId && prod.productType === 'variant' && Array.isArray(prod.variants)) {
      const v = prod.variants.find(vx => vx.id === item.variantId);
      if (v) return Number(v.buyPrice) || 0;
    }
    return Number(prod.buyPrice) || 0;
  }

  /* =======================================================
     CALCULATE FULL P&L, PAYMENT RECONCILIATION & TOP PRODUCTS
     ======================================================= */
  function computeReport() {
    const range = getPeriodRange();
    const inRange = (iso) => Boolean(iso && iso >= range.start && iso <= range.end);

    const orderById = new Map(orders.map(o => [o.id, o]));
    const deliveryByOrderId = new Map();
    deliveries.forEach(d => {
      if (d.orderId) deliveryByOrderId.set(d.orderId, d);
    });

    const periodOrders = orders.filter(o => {
      if (!inRange(getOrderDateIso(o))) return false;
      if (channel === 'shop' && o.channel === 'online') return false;
      if (channel === 'online' && o.channel !== 'online') return false;
      return true;
    });

    const completedOrders = periodOrders.filter(o => o.status === 'completed');
    const pendingOrders = periodOrders.filter(o => o.status === 'pending');
    const returnedOrders = periodOrders.filter(o => o.status === 'returned');
    const refundedOrders = periodOrders.filter(o => o.status === 'refunded');

    let grossItemsSales = 0;
    let totalDiscount = 0;
    let totalExtraCharges = 0;
    let totalDeliveryCharged = 0;
    let totalDeliveryRevenue = 0; // Own car delivery fees + positive delivery margin
    let totalDeliverySubsidy = 0; // Extra carrier fee absorbed by shop on completed orders
    let totalGrandTotal = 0;
    let totalCogs = 0;

    // Payment method reconciliation buckets
    const payMap = new Map();
    const addPayBucket = (label, amt, countInc = 1) => {
      if (amt <= 0) return;
      const cur = payMap.get(label) || { label, amount: 0, count: 0 };
      cur.amount += amt;
      cur.count += countInc;
      payMap.set(label, cur);
    };

    // Product performance map
    const prodMap = new Map();

    completedOrders.forEach(o => {
      const sub = Number(o.subtotal) || 0;
      const disc = Number(o.discountAmount) || 0;
      const extra = (o.extraCharges || []).reduce((s, c) => s + Math.max(0, Number(c.amount) || 0), 0);
      const deli = Math.max(0, Number(o.delivery) || 0);
      const grand = Number(o.grandTotal) || 0;

      grossItemsSales += sub;
      totalDiscount += disc;
      totalExtraCharges += extra;
      totalDeliveryCharged += deli;
      totalGrandTotal += grand;

      // Delivery income/subsidy (Own car delivery fee & actual carrier fee diff)
      const linkedDeli = deliveryByOrderId.get(o.id) || null;
      const carrierName = (linkedDeli && linkedDeli.carrier) || o.deliveryCarrier || '';
      const isOwnCar = carrierName.includes('ကိုယ်ပိုင်');
      let deliNet = 0;
      if (isOwnCar) {
        const actualFee = linkedDeli ? Math.max(0, Number(linkedDeli.deliFee) || 0) : 0;
        deliNet = deli - actualFee;
      } else if (linkedDeli) {
        const actualFee = Math.max(0, Number(linkedDeli.deliFee) || 0);
        deliNet = deli - actualFee;
      }
      if (deliNet > 0) totalDeliveryRevenue += deliNet;
      else if (deliNet < 0) totalDeliverySubsidy += Math.abs(deliNet);

      // COGS & Per-Product breakdown (with proportional order discount allocation so item profits match P&L)
      const orderItems = Array.isArray(o.items) ? o.items : [];
      const itemsGrossSum = orderItems.reduce((s, it) => s + Math.max(0, Number(it.total) || 0), 0);
      const allocatableDisc = Math.min(itemsGrossSum, Math.max(0, disc));
      let lastPosRevIdx = -1;
      orderItems.forEach((it, idx) => {
        if ((Number(it.total) || 0) > 0) lastPosRevIdx = idx;
      });
      let discAllocatedSoFar = 0;
      let cumulativeRevenue = 0;

      orderItems.forEach((it, idx) => {
        const qty = Number(it.qty) || 0;
        const unitBuy = getItemBuyPrice(it);
        const itemCost = unitBuy * qty;
        const grossItemRev = Math.max(0, Number(it.total) || 0);
        let itemDisc = 0;
        if (allocatableDisc > 0 && itemsGrossSum > 0 && grossItemRev > 0) {
          if (idx === lastPosRevIdx) {
            itemDisc = Math.max(0, allocatableDisc - discAllocatedSoFar);
          } else {
            cumulativeRevenue += grossItemRev;
            const target = Math.min(allocatableDisc, Math.round(allocatableDisc * cumulativeRevenue / itemsGrossSum));
            itemDisc = target - discAllocatedSoFar;
            discAllocatedSoFar += itemDisc;
          }
        }
        const netItemRev = Math.max(0, grossItemRev - itemDisc);
        totalCogs += itemCost;

        const key = it.name || it.productId || 'ပစ္စည်း';
        const entry = prodMap.get(key) || { name: key, qty: 0, revenue: 0, cost: 0, profit: 0 };
        entry.qty += qty;
        entry.revenue += netItemRev;
        entry.cost += itemCost;
        entry.profit += (netItemRev - itemCost);
        prodMap.set(key, entry);
      });

    });

    // Sale-date P&L and receipts have independent date filters.
    const inChannel = o => channel === 'ALL' || o.channel === channel;
    let codOutstanding = 0;
    let pendingCreditTotal = 0;
    orders.filter(inChannel).forEach(o => {
      const sale = getOrderDateIso(o);
      const received = inRange(o.creditPaidDate || sale);
      if (o.status === 'pending' || (o.status === 'completed' && o.paymentMethod === 'Credit' && o.paymentStatus !== 'paid')) {
        if (inRange(sale)) pendingCreditTotal += o.grandTotal;
        return;
      }
      if (o.status !== 'completed') return;
      if (received) {
        const split = o.paymentBreakdown;
        if (split && (split.cash > 0 || split.digital > 0)) {
          addPayBucket('Cash', split.cash);
          addPayBucket(split.digitalMethod || 'Online Pay', split.digital);
        } else {
          const label = (o.paidMethod || o.paymentMethod || 'Cash').replace(/\s*\(Paid\)$|\s*\+\s*COD$/i, '').trim();
          addPayBucket(/^(Credit|Cash on Delivery|COD)$/i.test(label) ? 'နည်းလမ်း စစ်ရန်' : label, o.paidNow);
        }
      }
      if (!o.codAmount) return;
      const d = deliveryByOrderId.get(o.id);
      if (d && d.status !== 'returned' && d.settled &&
          (DeliveryStore.getNetSettlement(d) !== 0 || d.status === 'delivered')) {
        if (inRange(d.settledAt || d.codReceivedAt || sale)) addPayBucket('COD ရပြီး (Deli ရှင်းပြီး)', o.codAmount);
      } else if (inRange(sale)) codOutstanding += o.codAmount;
    });

    // Retained deposits from Returned orders (non-refundable စရံ kept by shop -> add to real Payment bucket & P&L)
    let totalRetainedDeposits = 0;
    let retainedDepositCount = 0;
    orders.filter(o => o.status === 'returned' && inChannel(o)).forEach(o => {
      const dep = Math.max(0, Number(o.retainedDeposit) || 0);
      if (dep <= 0) return;
      if (inRange(getOrderDateIso(o))) {
        totalRetainedDeposits += dep;
        retainedDepositCount += 1;
      }
      const rawMethod = o.retainedDepositMethod || o.paidMethod || o.paymentMethod || 'Cash';
      const cleanMethod = String(rawMethod)
        .replace(/\s*\+\s*COD$/i, '')
        .replace(/\s*\(Paid\)$/i, '')
        .trim();
      const targetBucket = (!cleanMethod || /^Cash on Delivery$/i.test(cleanMethod) || /^COD$/i.test(cleanMethod) || /^Credit$/i.test(cleanMethod))
        ? 'Cash'
        : cleanMethod;
      if (inRange(o.creditPaidDate || getOrderDateIso(o))) addPayBucket(targetBucket, dep, 1);
    });

    const netProductRevenue = Math.max(0, grossItemsSales - totalDiscount + totalExtraCharges);
    const totalRevenue = netProductRevenue + totalDeliveryRevenue + totalRetainedDeposits;
    const grossProfit = totalRevenue - totalCogs - totalDeliverySubsidy;
    const grossMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

    // Operating Expenses in period
    const periodExpenses = expenses.filter(e => inRange(e.date) && (channel === 'ALL' || e.channel === channel));
    const totalExpenses = periodExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const expCatMap = new Map();
    periodExpenses.forEach(e => {
      const cat = e.category || 'အထွေထွေ';
      const cur = expCatMap.get(cat) || { category: cat, amount: 0, count: 0 };
      cur.amount += Number(e.amount) || 0;
      cur.count += 1;
      expCatMap.set(cat, cur);
    });

    // Stock Waste / Deduct losses in period
    const periodAdjusts = stockAdjusts.filter(a => channel === 'ALL' && inRange(a.date));
    const wasteAdjusts = periodAdjusts.filter(a => a.type === 'deduct');
    const lostReturns = orders.filter(o => inChannel(o) && (o.status === 'returned' || o.status === 'refunded') &&
      !o.stockRestored && o.returnDisposition === 'lost' && inRange(o.lossDate || getOrderDateIso(o)));
    const returnLoss = lostReturns.reduce((sum, o) => sum + o.items.reduce((cost, it) =>
      cost + getItemBuyPrice(it) * Math.max(0, Number(it.qty) || 0), 0), 0);
    const totalWasteLoss = returnLoss + wasteAdjusts.reduce((s, a) => s + (Number(a.costImpact) || 0), 0);

    // Returned Delivery Fee Losses in period (Bug #2)
    let returnedDeliLoss = 0;
    let returnedDeliCount = 0;
    deliveries.forEach(d => {
      if (d.status !== 'returned' || (Number(d.deliFee) || 0) <= 0) return;
      if (!inRange(d.handedDate)) return;
      const linkedOrd = d.orderId ? orderById.get(d.orderId) : null;
      const dCh = linkedOrd ? (linkedOrd.channel === 'online' ? 'online' : 'shop') : 'online';
      if (channel === 'shop' && dCh === 'online') return;
      if (channel === 'online' && dCh !== 'online') return;
      returnedDeliLoss += Number(d.deliFee) || 0;
      returnedDeliCount += 1;
    });

    // Purchases & Self-Production Summary + Unallocated Purchase Freight/Discount
    const periodPurchases = purchases.filter(p => inRange(p.purchaseDate));
    const supplierPeriodPurchases = periodPurchases.filter(p => p.entryType !== 'production');
    const productionPeriodBatches = periodPurchases.filter(p => p.entryType === 'production');

    const periodPurchaseTotal = supplierPeriodPurchases.reduce((s, p) => s + (Number(p.grandTotal) || 0), 0);
    const periodPurchasePaid = supplierPeriodPurchases.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
    const periodProductionTotal = productionPeriodBatches.reduce((s, p) => s + (Number(p.grandTotal) || 0), 0);
    const allTimeSupplierDue = purchases
      .filter(p => p.entryType !== 'production')
      .reduce((s, p) => s + (Number(p.dueAmount) || 0), 0);

    let unallocatedPurchaseTransport = 0;
    let unallocatedPurchaseDiscount = 0;
    periodPurchases.forEach(p => {
      if (channel === 'ALL' && !p.landedCostApplied) {
        unallocatedPurchaseTransport += Math.max(0, Number(p.transportFee) || 0);
        unallocatedPurchaseDiscount += Math.max(0, Number(p.discount) || 0);
      }
    });
    const purchaseFreightNet = unallocatedPurchaseTransport - unallocatedPurchaseDiscount;

    // Net Profit = Gross Profit - Operating Expenses - Stock Waste - Return Delivery Fees - Unallocated Purchase Freight/Discount
    const netProfit = grossProfit - totalExpenses - totalWasteLoss - returnedDeliLoss - purchaseFreightNet;
    const netMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    return {
      range,
      completedCount: completedOrders.length,
      pendingCount: pendingOrders.length,
      returnedCount: returnedOrders.length,
      refundedCount: refundedOrders.length,
      refundedTotal: refundedOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0),
      totalRetainedDeposits,
      retainedDepositCount,
      grossItemsSales,
      totalDiscount,
      totalExtraCharges,
      totalDeliveryCharged,
      totalDeliveryRevenue,
      totalDeliverySubsidy,
      totalGrandTotal,
      netProductRevenue,
      totalRevenue,
      totalCogs,
      grossProfit,
      grossMargin,
      totalExpenses,
      expenseCount: periodExpenses.length,
      expenseCats: [...expCatMap.values()].sort((a, b) => b.amount - a.amount),
      totalWasteLoss,
      pendingCreditTotal, codOutstanding, returnLoss,
      wasteCount: wasteAdjusts.length + lostReturns.length,
      repackCount: periodAdjusts.filter(a => a.type === 'repack').length,
      returnedDeliLoss,
      returnedDeliCount,
      unallocatedPurchaseTransport,
      unallocatedPurchaseDiscount,
      purchaseFreightNet,
      netProfit,
      netMargin,
      paymentBuckets: [...payMap.values()].sort((a, b) => b.amount - a.amount),
      topProducts: [...prodMap.values()],
      periodPurchaseCount: supplierPeriodPurchases.length,
      periodPurchaseTotal,
      periodPurchasePaid,
      periodProductionCount: productionPeriodBatches.length,
      periodProductionTotal,
      allTimeSupplierDue
    };
  }

  function renderReport() {
    const s = computeReport();
    lastSummary = s;

    const chLabel = channel === 'shop' ? 'ဆိုင်အရောင်း' : (channel === 'online' ? 'Online အရောင်း' : 'အရောင်းအားလုံး');
    const shopName = window.SettingsStore ? SettingsStore.getSync().shopName : 'စုံစုံမာမီ စားသောက်ကုန်';
    if (els.subtitle) els.subtitle.textContent = `${s.range.label} · ${chLabel}`;
    if (els.filterSummary) els.filterSummary.textContent = `${s.range.label} · ${chLabel}`;
    if (els.printShopName) els.printShopName.textContent = shopName;
    if (els.printMeta) els.printMeta.textContent = `အရှုံးအမြတ် အစီရင်ခံစာ (P&L) · ${s.range.label} · ${chLabel}`;

    // 4 Hero KPIs
    els.kpiRevenue.textContent = formatMMK(s.totalRevenue);
    els.subOrders.textContent = `ပြီးဆုံး ${s.completedCount} · Pending ${s.pendingCount} · Return ${s.returnedCount} · Refund ${s.refundedCount}`;

    els.kpiGrossProfit.textContent = formatMMK(s.grossProfit);
    els.subGrossMargin.textContent = `Margin ${s.grossMargin.toFixed(1)}% · အရင်း ${formatShortMMK(s.totalCogs)}`;

    const otherLossParts = [];
    if (s.totalWasteLoss > 0) otherLossParts.push(`အလေအလွင့် ${formatShortMMK(s.totalWasteLoss)}`);
    if (s.returnedDeliLoss > 0) otherLossParts.push(`Return Deli ${formatShortMMK(s.returnedDeliLoss)}`);
    if (s.purchaseFreightNet > 0) otherLossParts.push(`အဝယ်ကားခ ${formatShortMMK(s.purchaseFreightNet)}`);
    els.kpiExpenses.textContent = formatMMK(s.totalExpenses);
    els.subExpenseCount.textContent = `${s.expenseCount} ကြိမ်${otherLossParts.length ? ' · ' + otherLossParts.join(' · ') : ''}`;

    els.kpiNetProfit.textContent = formatMMK(s.netProfit);
    els.kpiNetProfit.classList.toggle('net-neg', s.netProfit < 0);
    els.kpiNetProfit.classList.toggle('net-pos', s.netProfit > 0);
    els.subNetMargin.textContent = `Net Margin ${s.netMargin.toFixed(1)}%`;

    // 1. P&L Statement
    els.pnlList.innerHTML = `
      <div class="rpt-pnl-row">
        <span>ပစ္စည်းအရောင်း စုစုပေါင်း (Gross Sales)</span>
        <strong>${formatMMK(s.grossItemsSales)}</strong>
      </div>
      <div class="rpt-pnl-row is-sub">
        <span>(−) လျှော့ဈေး (Discounts)</span>
        <span class="${s.totalDiscount > 0 ? 'net-neg' : ''}">- ${formatMMK(s.totalDiscount)}</span>
      </div>
      ${s.totalExtraCharges > 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>(+) အခြားကောက်ခံငွေ (Extra Charges)</span>
        <span>+ ${formatMMK(s.totalExtraCharges)}</span>
      </div>` : ''}
      ${s.totalDeliveryRevenue > 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>(+) ကိုယ်ပိုင်ကား / ပို့ဆောင်ခ ဝင်ငွေ</span>
        <span class="net-pos">+ ${formatMMK(s.totalDeliveryRevenue)}</span>
      </div>` : ''}
      ${s.totalRetainedDeposits > 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>(+) Return စရံသိမ်းငွေ (${s.retainedDepositCount} ခု)</span>
        <span class="net-pos">+ ${formatMMK(s.totalRetainedDeposits)}</span>
      </div>` : ''}
      <div class="rpt-pnl-row is-divider">
        <span>အသားတင် ဝင်ငွေ (Net Revenue)</span>
        <strong>${formatMMK(s.totalRevenue)}</strong>
      </div>
      <div class="rpt-pnl-row is-sub">
        <span>(−) ရောင်းချကုန်ပစ္စည်း အရင်း (COGS)</span>
        <span class="net-neg">- ${formatMMK(s.totalCogs)}</span>
      </div>
      ${s.totalDeliverySubsidy > 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>(−) ပို့ဆောင်ခ စိုက်ပေးရငွေ</span>
        <span class="net-neg">- ${formatMMK(s.totalDeliverySubsidy)}</span>
      </div>` : ''}
      <div class="rpt-pnl-row is-highlight">
        <span>အကြမ်းအမြတ် (Gross Profit · ${s.grossMargin.toFixed(1)}%)</span>
        <strong class="${s.grossProfit >= 0 ? 'net-pos' : 'net-neg'}">${formatMMK(s.grossProfit)}</strong>
      </div>
      <div class="rpt-pnl-row is-sub">
        <span>(−) လုပ်ငန်းအသုံးစရိတ် (Operating Expenses)</span>
        <span class="${s.totalExpenses > 0 ? 'net-neg' : ''}">- ${formatMMK(s.totalExpenses)}</span>
      </div>
      ${s.totalWasteLoss > 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>(−) ပျက်စီး / အလေအလွင့် (Stock Loss)</span>
        <span class="net-neg">- ${formatMMK(s.totalWasteLoss)}</span>
      </div>` : ''}
      ${s.returnedDeliLoss > 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>(−) Return ပါဆယ် Deli ပို့ခအရှုံး (${s.returnedDeliCount} ပါဆယ်)</span>
        <span class="net-neg">- ${formatMMK(s.returnedDeliLoss)}</span>
      </div>` : ''}
      ${s.purchaseFreightNet !== 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>${s.purchaseFreightNet > 0 ? '(−) ဝယ်ယူမှု ကားခ / လျှော့ဈေး' : '(+) ဝယ်ယူမှု လျှော့ဈေး အသားတင်'}</span>
        <span class="${s.purchaseFreightNet > 0 ? 'net-neg' : 'net-pos'}">${s.purchaseFreightNet > 0 ? '- ' : '+ '}${formatMMK(Math.abs(s.purchaseFreightNet))}</span>
      </div>` : ''}
      <div class="rpt-pnl-row is-grand">
        <span>အသားတင်အမြတ် (Net Profit · ${s.netMargin.toFixed(1)}%)</span>
        <strong class="${s.netProfit >= 0 ? 'net-pos' : 'net-neg'}">${formatMMK(s.netProfit)}</strong>
      </div>
      <div class="rpt-pnl-footnote">
        ပို့ဆောင်ခ ကောက်ခံမှု: ${formatMMK(s.totalDeliveryCharged)} · Return: ${s.returnedCount} ခု · Refund စုစုပေါင်း: ${formatMMK(s.refundedTotal)}
      </div>
    `;

    // 2. Payment Method Reconciliation
    if (!s.paymentBuckets.length) {
      els.paymentList.innerHTML = '<div class="empty-state" style="padding:28px 16px;">ရွေးထားသော ကာလအတွင်း အရောင်းငွေဝင် မရှိသေးပါ။</div>';
    } else {
      const payTotal = s.paymentBuckets.reduce((acc, b) => acc + b.amount, 0);
      els.paymentList.innerHTML = s.paymentBuckets.map(b => {
        const pct = payTotal > 0 ? Math.round((b.amount / payTotal) * 100) : 0;
        const isPending = (b.label.includes('COD') && !b.label.includes('ရပြီး')) || b.label.includes('Credit') || b.label.includes('Pending');
        return `
          <div class="rpt-pay-item">
            <div class="rpt-pay-top">
              <div>
                <strong class="rpt-pay-name">${escapeHtml(b.label)}</strong>
                <span class="product-sku">(${b.count} ကြိမ် · ${pct}%)</span>
              </div>
              <strong class="${isPending ? 'kpi-warn' : 'price-sell'}">${formatMMK(b.amount)}</strong>
            </div>
            <div class="rpt-bar-track">
              <div class="rpt-bar-fill ${isPending ? 'is-warn' : ''}" style="width: ${Math.max(2, pct)}%"></div>
            </div>
          </div>
        `;
      }).join('') + `
        <div class="rpt-pnl-row is-divider" style="margin-top:8px;">
          <span>စုစုပေါင်း (ပို့ဆောင်ခ အပါအဝင်)</span>
          <strong>${formatMMK(payTotal)}</strong>
        </div>
      `;
    }

    if (s.pendingCreditTotal || s.codOutstanding) {
      els.paymentList.insertAdjacentHTML('beforeend', `<div class="rpt-pnl-row is-divider">
        <span>ရွေးထားသော ဘောင်ချာများမှ ရရန်ကျန်ငွေ (ငွေဝင်ထဲ မပါ)</span>
        <strong class="kpi-warn">Credit ${formatMMK(s.pendingCreditTotal)} · COD ${formatMMK(s.codOutstanding)}</strong>
      </div>`);
    }
    if (s.returnLoss) els.pnlList.insertAdjacentHTML('beforeend',
      `<p class="dash-panel-sub">အလေအလွင့်ထဲတွင် Return ဆုံးရှုံးမှု ${formatMMK(s.returnLoss)} ပါဝင်သည်။</p>`);

    // 3. Expense Breakdown by Category
    if (!s.expenseCats.length) {
      els.expenseBars.innerHTML = '<div class="empty-state" style="padding:28px 16px;">ရွေးထားသော ကာလအတွင်း အသုံးစရိတ် မရှိသေးပါ။</div>';
    } else {
      els.expenseBars.innerHTML = s.expenseCats.map(c => {
        const pct = s.totalExpenses > 0 ? Math.round((c.amount / s.totalExpenses) * 100) : 0;
        return `
          <div class="rpt-pay-item">
            <div class="rpt-pay-top">
              <div>
                <strong class="rpt-pay-name">${escapeHtml(c.category)}</strong>
                <span class="product-sku">(${c.count} ကြိမ် · ${pct}%)</span>
              </div>
              <strong class="price-sell">${formatMMK(c.amount)}</strong>
            </div>
            <div class="rpt-bar-track">
              <div class="rpt-bar-fill is-expense" style="width: ${Math.max(2, pct)}%"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // 4. Purchases, Supplier Debt & Stock Adjust Summary
    els.supStockSummary.innerHTML = `
      <div class="rpt-pnl-row">
        <span>Supplier ဝယ်ယူမှု (${s.periodPurchaseCount} ဘောင်ချာ)</span>
        <strong>${formatMMK(s.periodPurchaseTotal)}</strong>
      </div>
      <div class="rpt-pnl-row is-sub">
        <span>Supplier ပေးချေပြီးငွေ</span>
        <span class="net-pos">${formatMMK(s.periodPurchasePaid)}</span>
      </div>
      ${s.periodProductionCount > 0 ? `
      <div class="rpt-pnl-row">
        <span>ကိုယ်တိုင်ထုတ်လုပ် / ကြော်လှော် (${s.periodProductionCount} ကြိမ်)</span>
        <strong>${formatMMK(s.periodProductionTotal)}</strong>
      </div>` : ''}
      <div class="rpt-pnl-row is-divider">
        <span>လက်ရှိ Supplier အကြွေးကျန် (စုစုပေါင်း)</span>
        <strong class="${s.allTimeSupplierDue > 0 ? 'net-neg' : 'net-pos'}">${formatMMK(s.allTimeSupplierDue)}</strong>
      </div>
      <div class="rpt-pnl-row">
        <span>ပျက်စီး / အလေအလွင့် (${s.wasteCount} ကြိမ်)</span>
        <strong class="${s.totalWasteLoss > 0 ? 'net-neg' : ''}">${formatMMK(s.totalWasteLoss)}</strong>
      </div>
      <div class="rpt-pnl-row is-sub">
        <span>အထုပ်ခွဲ / ပြန်ထုပ် မှတ်တမ်း</span>
        <span>${s.repackCount} ကြိမ်</span>
      </div>
      <div class="rpt-pnl-row is-sub">
        <span>Return ပါဆယ် Deli ပို့ခအရှုံး (${s.returnedDeliCount} ပါဆယ်)</span>
        <strong class="${s.returnedDeliLoss > 0 ? 'net-neg' : ''}">${formatMMK(s.returnedDeliLoss)}</strong>
      </div>
      ${s.totalRetainedDeposits > 0 ? `
      <div class="rpt-pnl-row is-sub">
        <span>Return စရံသိမ်းငွေ (${s.retainedDepositCount} ခု)</span>
        <strong class="net-pos">+ ${formatMMK(s.totalRetainedDeposits)}</strong>
      </div>` : ''}
    `;

    // 5. Top 10 Products
    renderTopProducts(s.topProducts);
  }

  function renderTopProducts(list) {
    const sorted = [...list].sort((a, b) => {
      if (topSort === 'profit') return b.profit - a.profit;
      if (topSort === 'qty') return b.qty - a.qty;
      return b.revenue - a.revenue;
    }).slice(0, 10);

    if (!sorted.length) {
      els.topProductsBody.innerHTML = '<tr><td colspan="7" class="empty-state dash-empty-cell">ရွေးထားသော ကာလအတွင်း အရောင်းမရှိသေးပါ။</td></tr>';
      return;
    }

    els.topProductsBody.innerHTML = sorted.map((p, idx) => {
      const margin = p.revenue > 0 ? (p.profit / p.revenue) * 100 : 0;
      return `
        <tr>
          <td data-part="rank"><span class="cashier-pill">${idx + 1}</span></td>
          <td data-part="name"><div class="dash-item-name">${escapeHtml(p.name)}</div></td>
          <td data-field="အရေအတွက်" class="text-right">${Number(p.qty.toFixed(2))}</td>
          <td data-field="ရောင်းရငွေ" class="text-right price-sell">${formatMMK(p.revenue)}</td>
          <td data-field="အရင်း" class="text-right price-buy">${formatMMK(p.cost)}</td>
          <td data-field="အမြတ်" class="text-right ${p.profit >= 0 ? 'net-pos' : 'net-neg'}" style="font-weight:700;">${formatMMK(p.profit)}</td>
          <td data-part="full" data-field="အမြတ်ရာခိုင်နှုန်း" class="text-right"><span class="cat-badge badge-sm">${margin.toFixed(1)}%</span></td>
        </tr>
      `;
    }).join('');
  }

  function exportCsv() {
    if (!lastSummary) return;
    const s = lastSummary;
    const rows = [
      ['Section', 'Item', 'Amount_MMK', 'Meta'],
      ['P&L', 'Gross Product Sales', s.grossItemsSales, `${s.completedCount} orders`],
      ['P&L', 'Discounts', -s.totalDiscount, ''],
      ['P&L', 'Extra Charges', s.totalExtraCharges, ''],
      ['P&L', 'Own Car / Net Delivery Income', s.totalDeliveryRevenue, ''],
      ['P&L', 'Retained Return Deposits', s.totalRetainedDeposits, `${s.retainedDepositCount} orders`],
      ['P&L', 'Net Total Revenue', s.totalRevenue, ''],
      ['P&L', 'Cost of Goods Sold (COGS)', -s.totalCogs, ''],
      ['P&L', 'Delivery Fee Subsidy', -s.totalDeliverySubsidy, ''],
      ['P&L', 'Gross Profit', s.grossProfit, `${s.grossMargin.toFixed(1)}%`],
      ['P&L', 'Operating Expenses', -s.totalExpenses, `${s.expenseCount} records`],
      ['P&L', 'Stock Waste / Loss', -s.totalWasteLoss, `${s.wasteCount} records`],
      ['P&L', 'Return Delivery Fee Loss', -s.returnedDeliLoss, `${s.returnedDeliCount} parcels`],
      ['P&L', 'Unallocated Purchase Freight/Disc', -s.purchaseFreightNet, ''],
      ['P&L', 'Net Profit', s.netProfit, `${s.netMargin.toFixed(1)}%`],
      ['P&L', 'Delivery Fees Collected', s.totalDeliveryCharged, ''],
      ['StockIn', 'Supplier Purchases', s.periodPurchaseTotal, `${s.periodPurchaseCount} bills`],
      ['StockIn', 'Self-Production Raw Costs', s.periodProductionTotal, `${s.periodProductionCount} batches`],
      ['Receivable', 'Credit', s.pendingCreditTotal, 'Outstanding'],
      ['Receivable', 'COD', s.codOutstanding, 'Outstanding'],
      ...s.paymentBuckets.map(b => ['Payment', b.label, b.amount, `${b.count} txns`]),
      ...s.expenseCats.map(c => ['Expense', c.category, c.amount, `${c.count} records`]),
      ...s.topProducts.slice(0, 20).map(p => ['TopProduct', p.name, p.revenue, `Qty:${p.qty} Profit:${p.profit}`])
    ];
    const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pnl_report_${s.range.start}_to_${s.range.end}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('အစီရင်ခံစာ CSV ထုတ်ယူပြီးပါပြီ');
  }

  function bindEvents() {
    els.btnUnlock?.addEventListener('click', () => {
      window.AppSession?.requestAdminUnlock(syncAccessLock);
    });
    document.addEventListener('app:rolechange', syncAccessLock);

    els.btnToggleFilter?.addEventListener('click', () => {
      const isOpen = els.filterCard.classList.toggle('is-open');
      els.btnToggleFilter.setAttribute('aria-expanded', String(isOpen));
    });

    els.periodBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.exp-period-btn');
      if (!btn) return;
      period = btn.dataset.period;
      els.periodBar.querySelectorAll('.exp-period-btn').forEach(b => b.classList.toggle('active', b === btn));
      els.customRange.classList.toggle('hidden', period !== 'custom');
      renderReport();
    });

    els.channelTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.dash-ch-tab');
      if (!btn) return;
      channel = btn.dataset.ch;
      els.channelTabs.querySelectorAll('.dash-ch-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderReport();
    });

    [els.startDate, els.endDate].forEach(el => el.addEventListener('change', renderReport));

    els.topSortTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.dash-ch-tab');
      if (!btn) return;
      topSort = btn.dataset.tsort;
      els.topSortTabs.querySelectorAll('.dash-ch-tab').forEach(b => b.classList.toggle('active', b === btn));
      if (lastSummary) renderTopProducts(lastSummary.topProducts);
    });

    els.btnExportCsv.addEventListener('click', exportCsv);
    els.btnPrint.addEventListener('click', () => window.print());
  }

  async function init() {
    const now = new Date();
    els.startDate.value = toIso(new Date(now.getFullYear(), now.getMonth(), 1));
    els.endDate.value = toIso(now);

    bindEvents();
    syncAccessLock();

    [orders, products, expenses, purchases, stockAdjusts, deliveries] = await Promise.all([
      OrderStore.getAll(),
      ProductStore.getAll(),
      ExpenseStore.getAll(),
      PurchaseStore.getAll(),
      StockAdjustStore.getAll(),
      window.DeliveryStore ? DeliveryStore.getAll() : Promise.resolve([])
    ]);

    renderReport();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
