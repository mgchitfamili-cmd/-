/**
 * =========================================================
 * POS CHECKOUT CONTROLLER (pos.js)
 * =========================================================
 */
(function () {
  'use strict';

  let products = [];
  let customers = [];
  let heldCarts = [];
  let cart = []; // { productId, qty, note, editingNote }
  let extraCharges = []; // { id, label, amount }
  let discountType = 'mmk'; // 'mmk' | 'percent'
  let paymentMethod = 'Cash';
  let activeWeightProduct = null;
  let editingCartProductId = null;
  let receivedManuallyEdited = false;
  let toastTimer = null;

  const DIGITAL_PAYMENTS = ['KBZ Pay', 'Wave Pay', 'AYA Pay', 'CB Pay', 'Bank Transfer'];

  const els = {
    searchInput: document.getElementById('posSearchInput'),
    categoryFilter: document.getElementById('posCategoryFilter'),
    barcodeInput: document.getElementById('posBarcodeInput'),
    btnScanBarcode: document.getElementById('btnScanBarcode'),
    productGrid: document.getElementById('posProductGrid'),

    btnClearCart: document.getElementById('btnClearCart'),
    toggleWholesale: document.getElementById('toggleWholesale'),
    cartItems: document.getElementById('posCartItems'),

    txtSubtotal: document.getElementById('txtSubtotal'),
    discountTypeToggle: document.getElementById('discountTypeToggle'),
    inputDiscount: document.getElementById('inputDiscount'),
    inputDelivery: document.getElementById('inputDelivery'),
    extraChargesList: document.getElementById('extraChargesList'),
    btnAddExtraCharge: document.getElementById('btnAddExtraCharge'),
    txtGrandTotal: document.getElementById('txtGrandTotal'),

    savedCustomerSelect: document.getElementById('savedCustomerSelect'),
    btnSaveCustomer: document.getElementById('btnSaveCustomer'),
    custName: document.getElementById('custName'),
    custPhone: document.getElementById('custPhone'),
    custNote: document.getElementById('custNote'),

    paymentMethodGrid: document.getElementById('paymentMethodGrid'),
    txRefGroup: document.getElementById('txRefGroup'),
    inputTxRef: document.getElementById('inputTxRef'),
    togglePending: document.getElementById('togglePending'),
    inputReceived: document.getElementById('inputReceived'),
    txtChange: document.getElementById('txtChange'),
    btnCheckout: document.getElementById('btnCheckout'),
    btnHoldCart: document.getElementById('btnHoldCart'),

    btnOpenHeld: document.getElementById('btnOpenHeld'),
    heldCountBadge: document.getElementById('heldCountBadge'),
    heldModal: document.getElementById('heldModal'),
    heldModalBody: document.getElementById('heldModalBody'),

    weightModal: document.getElementById('weightModal'),
    weightModalTitle: document.getElementById('weightModalTitle'),
    weightProdSummary: document.getElementById('weightProdSummary'),
    weightPresetGrid: document.getElementById('weightPresetGrid'),
    customWeightInput: document.getElementById('customWeightInput'),
    btnConfirmCustomWeight: document.getElementById('btnConfirmCustomWeight'),

    receiptModal: document.getElementById('receiptModal'),
    receiptModalBody: document.getElementById('receiptModalBody'),
    btnPrintReceipt: document.getElementById('btnPrintReceipt'),
    toast: document.getElementById('toast')
  };

  /* =======================================================
     HELPERS
     ======================================================= */
  function formatMMK(val) {
    const num = Number(val) || 0;
    return 'MMK ' + num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatQty(qty, saleType) {
    const num = Number(qty) || 0;
    if (saleType !== 'weight') return `${num} ခု`;
    if (num >= 100) {
      const viss = Math.floor(num / 100);
      const rem = Number((num % 100).toFixed(2));
      return rem > 0 ? `${viss} ပိဿာ ${rem} သား` : `${viss} ပိဿာ`;
    }
    return `${num} သား`;
  }

  function getLocalTodayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return '';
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
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
  }

  function openModal(id) {
    document.getElementById(id).classList.add('open');
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove('open');
  }

  /* =======================================================
     CATALOG RENDERING
     ======================================================= */
  function updateCategoryOptions() {
    const current = els.categoryFilter.value;
    const cats = [...new Set(products.map(p => (p.category || '').trim()).filter(Boolean))];
    els.categoryFilter.innerHTML = '<option value="ALL">အားလုံး</option>' +
      cats.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (cats.includes(current)) els.categoryFilter.value = current;
  }

  function renderCatalog() {
    const q = els.searchInput.value.trim().toLowerCase();
    const cat = els.categoryFilter.value;
    const isWholesale = els.toggleWholesale.checked;

    const filtered = products.filter(p => {
      const matchCat = cat === 'ALL' || p.category === cat;
      const matchQ = !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q);
      return matchCat && matchQ;
    });

    if (!filtered.length) {
      els.productGrid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1;">ကုန်ပစ္စည်း မတွေ့ပါ။</div>';
      return;
    }

    els.productGrid.innerHTML = filtered.map(p => {
      const isWeight = p.saleType === 'weight';
      const displayRate = (isWholesale && p.wholesalePrice > 0) ? p.wholesalePrice : p.sellPrice;
      const initial = (p.name || '?').charAt(0).toUpperCase();
      const imgHtml = p.image
        ? `<img src="${p.image}" alt="${escapeHtml(p.name)}" />`
        : `<span>${escapeHtml(initial)}</span>`;

      return `
        <button type="button" class="pos-prod-card ${p.stock <= 0 ? 'out-of-stock' : ''}" data-prod-id="${escapeHtml(p.id)}">
          <div class="pos-prod-img">
            ${imgHtml}
            ${isWeight ? '<span class="pos-weight-pill">အလေးချိန်</span>' : ''}
          </div>
          <div class="pos-prod-name">${escapeHtml(p.name)}</div>
          <div class="pos-prod-price">${formatMMK(displayRate)}${isWeight ? ' / ၁၀ သား' : ''}</div>
          <div class="pos-prod-stock">${escapeHtml(formatQty(p.stock, p.saleType))} ကျန်</div>
        </button>
      `;
    }).join('');
  }

  /* =======================================================
     CART & WEIGHT PICKER LOGIC
     ======================================================= */
  function addOrUpdateCart(product, qtyToAdd, replaceQty = false) {
    if (!product) return;
    const existing = cart.find(c => c.productId === product.id);
    if (existing) {
      existing.qty = replaceQty ? qtyToAdd : Number((existing.qty + qtyToAdd).toFixed(2));
    } else {
      cart.push({ productId: product.id, qty: qtyToAdd, note: '', editingNote: false });
    }
    renderCart();
  }

  function openWeightModal(product, isEditing = false) {
    activeWeightProduct = product;
    editingCartProductId = isEditing ? product.id : null;
    els.weightModalTitle.textContent = product.name;

    const isWholesale = els.toggleWholesale.checked;
    const rate = (isWholesale && product.wholesalePrice > 0) ? product.wholesalePrice : product.sellPrice;
    const tierNote = (!isWholesale && product.tiers && product.tiers.length)
      ? '<br/>' + product.tiers.map(t => `${t.minQty} သားအထက် → ${formatMMK(t.price)}`).join(' | ')
      : '';

    els.weightProdSummary.innerHTML = `
      <strong>${formatMMK(rate)}</strong> (၁၀ သားနှုန်း) • လက်ကျန်: ${escapeHtml(formatQty(product.stock, 'weight'))}
      ${tierNote}
    `;
    els.customWeightInput.value = '';
    openModal('weightModal');
  }

  function handleProductTap(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    if (product.saleType === 'weight') {
      openWeightModal(product, false);
    } else {
      addOrUpdateCart(product, 1, false);
    }
  }

  function calculateTotals() {
    const isWholesale = els.toggleWholesale.checked;
    let subtotal = 0;

    const detailedItems = cart.map(ci => {
      const product = products.find(p => p.id === ci.productId);
      if (!product) return null;
      const calc = ProductStore.calculateItemPrice(product, ci.qty, isWholesale);
      subtotal += calc.total;
      return {
        ...ci,
        product,
        rate: calc.rate,
        total: calc.total,
        priceSource: calc.source
      };
    }).filter(Boolean);

    const rawDiscount = Math.max(0, Number(els.inputDiscount.value) || 0);
    const discountAmount = discountType === 'percent'
      ? Math.round(subtotal * (Math.min(100, rawDiscount) / 100))
      : Math.min(subtotal, rawDiscount);

    const delivery = Math.max(0, Number(els.inputDelivery.value) || 0);
    const extraTotal = extraCharges.reduce((sum, ch) => sum + (Math.max(0, Number(ch.amount) || 0)), 0);
    const grandTotal = Math.max(0, subtotal - discountAmount + delivery + extraTotal);

    if (!receivedManuallyEdited) {
      els.inputReceived.value = grandTotal;
    }

    const received = Math.max(0, Number(els.inputReceived.value) || 0);
    const change = Math.max(0, received - grandTotal);

    return {
      detailedItems,
      subtotal,
      discountAmount,
      delivery,
      extraTotal,
      grandTotal,
      received,
      change
    };
  }

  function renderTotalsOnly() {
    const t = calculateTotals();
    els.txtSubtotal.textContent = formatMMK(t.subtotal);
    els.txtGrandTotal.textContent = formatMMK(t.grandTotal);
    els.txtChange.textContent = formatMMK(t.change);
  }

  function renderCart(focusNoteForId = null) {
    const t = calculateTotals();

    if (!t.detailedItems.length) {
      els.cartItems.innerHTML = `
        <div class="cart-empty-box">
          ဈေးခြင်းထဲ ဘာမှ မရှိသေးပါ။ ရောင်းမည့် ကုန်ပစ္စည်းကို ရွေးပါ။
        </div>
      `;
    } else {
      els.cartItems.innerHTML = t.detailedItems.map(item => {
        const isWeight = item.product.saleType === 'weight';
        const badgeText = item.priceSource === 'wholesale'
          ? ' • ဖောက်သည်ဈေး'
          : item.priceSource === 'tier'
            ? ' • အဆင့်ဈေး'
            : '';

        const hasNote = Boolean((item.note || '').trim());
        const noteSectionHtml = item.editingNote
          ? `
            <div class="cart-note-editor">
              <input type="text" class="cart-note-input" data-note-input="true" placeholder="မှတ်ချက်ထည့်ရန်..." value="${escapeHtml(item.note || '')}" />
              <button type="button" class="cart-note-done-btn" data-cart-action="save-note">သိမ်း</button>
            </div>
          `
          : (hasNote ? `<div class="cart-item-note-preview">${escapeHtml(item.note)}</div>` : '');

        return `
          <div class="cart-item-row" data-cart-id="${escapeHtml(item.productId)}">
            <div class="cart-item-top">
              <div>
                <div class="cart-item-name">${escapeHtml(item.product.name)}</div>
                <div class="cart-item-rate">${formatMMK(item.rate)}${isWeight ? ' / ၁၀ သား' : ''}${badgeText}</div>
              </div>
              <button type="button" class="cart-item-remove" data-cart-action="remove" title="ဖယ်ရန်">&times;</button>
            </div>
            <div class="cart-item-bottom">
              <div class="qty-stepper">
                <button type="button" class="qty-btn" data-cart-action="dec">−</button>
                <button type="button" class="qty-val-btn" data-cart-action="edit-qty">${escapeHtml(formatQty(item.qty, item.product.saleType))}</button>
                <button type="button" class="qty-btn" data-cart-action="inc">+</button>
              </div>
              <div class="cart-item-total">${formatMMK(item.total)}</div>
            </div>
            <div class="cart-item-note-bar">
              <button type="button" class="cart-note-btn ${hasNote ? 'has-note' : ''}" data-cart-action="toggle-note">
                ${hasNote ? '✎ Note ပြင်ရန်' : '+ Note'}
              </button>
            </div>
            ${noteSectionHtml}
          </div>
        `;
      }).join('');
    }

    renderTotalsOnly();

    if (focusNoteForId) {
      const targetRow = els.cartItems.querySelector(`.cart-item-row[data-cart-id="${CSS.escape(focusNoteForId)}"]`);
      const noteInput = targetRow?.querySelector('.cart-note-input');
      if (noteInput) {
        noteInput.focus();
        noteInput.setSelectionRange(noteInput.value.length, noteInput.value.length);
      }
    }
  }

  function renderExtraCharges() {
    els.extraChargesList.innerHTML = extraCharges.map(ch => `
      <div class="extra-charge-row" data-charge-id="${escapeHtml(ch.id)}">
        <input type="text" class="tier-input charge-label" placeholder="ခေါင်းစဉ် (ဥပမာ- ပါကင်ခ)" value="${escapeHtml(ch.label)}" />
        <input type="number" class="compact-num-input charge-amount" min="0" step="any" value="${ch.amount}" />
        <button type="button" class="cart-item-remove charge-rm">&times;</button>
      </div>
    `).join('');
  }

  /* =======================================================
     CUSTOMERS & HELD CARTS
     ======================================================= */
  function renderCustomerDropdown() {
    els.savedCustomerSelect.innerHTML = '<option value="">သိမ်းထားသော ဖောက်သည်...</option>' +
      customers.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}${c.phone ? ' (' + escapeHtml(c.phone) + ')' : ''}</option>`).join('');
  }

  function updateHeldBadge() {
    els.heldCountBadge.textContent = String(heldCarts.length);
  }

  function renderHeldModal() {
    if (!heldCarts.length) {
      els.heldModalBody.innerHTML = '<div class="empty-state">ခေတ္တသိမ်းထားသော ဘောင်ချာ မရှိပါ။</div>';
      return;
    }
    els.heldModalBody.innerHTML = heldCarts.map(h => `
      <div class="held-item" data-held-id="${escapeHtml(h.id)}">
        <div>
          <div style="font-weight: 700; color: var(--text-primary);">${escapeHtml(h.customerName || 'ဖောက်သည်အမည်မရှိ')}</div>
          <div style="font-size: 12.5px; color: var(--text-muted);">${h.cart.length} မျိုး • ${formatMMK(h.grandTotal)}</div>
        </div>
        <div style="display: flex; gap: 6px;">
          <button type="button" class="pill-btn pill-btn-xs" data-held-action="restore">ပြန်ယူမည်</button>
          <button type="button" class="pill-btn pill-btn-xs" data-held-action="delete">ဖျက်</button>
        </div>
      </div>
    `).join('');
  }

  function resetPosForm() {
    cart = [];
    extraCharges = [];
    els.inputDiscount.value = 0;
    els.inputDelivery.value = 0;
    receivedManuallyEdited = false;
    els.inputReceived.value = 0;
    els.inputTxRef.value = '';
    els.togglePending.checked = false;
    els.savedCustomerSelect.value = '';
    els.custName.value = '';
    els.custPhone.value = '';
    els.custNote.value = '';
    renderExtraCharges();
    renderCart();
  }

  /* =======================================================
     CHECKOUT & RECEIPT
     ======================================================= */
  async function handleCheckout() {
    const t = calculateTotals();
    if (!t.detailedItems.length) {
      showToast('ဈေးခြင်းထဲ ကုန်ပစ္စည်း အရင်ထည့်ပါ');
      return;
    }

    const orderPayload = {
      saleDate: getLocalTodayIso(),
      isWholesale: els.toggleWholesale.checked,
      isPending: els.togglePending.checked,
      paymentMethod,
      txRef: els.inputTxRef.value.trim(),
      customer: {
        name: els.custName.value.trim(),
        phone: els.custPhone.value.trim(),
        note: els.custNote.value.trim()
      },
      items: t.detailedItems.map(i => ({
        productId: i.productId,
        name: i.product.name,
        saleType: i.product.saleType,
        qty: i.qty,
        rate: i.rate,
        total: i.total,
        note: (i.note || '').trim()
      })),
      subtotal: t.subtotal,
      discountAmount: t.discountAmount,
      delivery: t.delivery,
      extraCharges: [...extraCharges],
      grandTotal: t.grandTotal,
      received: t.received,
      change: t.change
    };

    const savedOrder = await OrderStore.add(orderPayload);
    products = await ProductStore.deductStock(cart);

    if (orderPayload.customer.name || orderPayload.customer.phone) {
      await CustomerStore.save(orderPayload.customer);
      customers = await CustomerStore.getAll();
      renderCustomerDropdown();
    }

    showReceiptModal(savedOrder);
    resetPosForm();
    renderCatalog();
    showToast(orderPayload.isPending ? 'Pending ဘောင်ချာ သိမ်းပြီးပါပြီ' : 'ငွေရှင်းပြီးပါပြီ');
  }

  function showReceiptModal(order) {
    const itemsHtml = order.items.map(i => `
      <div class="receipt-row">
        <span>${escapeHtml(i.name)} (${escapeHtml(formatQty(i.qty, i.saleType))})</span>
        <strong>${formatMMK(i.total)}</strong>
      </div>
      ${i.note ? `<div class="receipt-item-note">• ${escapeHtml(i.note)}</div>` : ''}
    `).join('');

    els.receiptModalBody.innerHTML = `
      <div class="receipt-box">
        <div class="receipt-row"><span>ဘောင်ချာနံပါတ်</span><strong>${escapeHtml(order.id)}</strong></div>
        <div class="receipt-row"><span>ရက်စွဲ</span><span>${escapeHtml(formatDisplayDate(order.saleDate))}</span></div>
        <div class="receipt-row"><span>ငွေပေးချေမှု</span><span>${escapeHtml(order.paymentMethod)}${order.isPending ? ' (Pending)' : ''}</span></div>
        ${order.customer.name ? `<div class="receipt-row"><span>ဖောက်သည်</span><span>${escapeHtml(order.customer.name)}</span></div>` : ''}
        ${order.customer.note ? `<div class="receipt-row"><span>လိပ်စာ/မှတ်ချက်</span><span>${escapeHtml(order.customer.note)}</span></div>` : ''}
        <div class="receipt-divider"></div>
        ${itemsHtml}
        <div class="receipt-divider"></div>
        <div class="receipt-row"><span>ပစ္စည်းဖိုး</span><span>${formatMMK(order.subtotal)}</span></div>
        ${order.discountAmount > 0 ? `<div class="receipt-row"><span>လျှော့ဈေး</span><span>- ${formatMMK(order.discountAmount)}</span></div>` : ''}
        ${order.delivery > 0 ? `<div class="receipt-row"><span>ပို့ဆောင်ခ</span><span>${formatMMK(order.delivery)}</span></div>` : ''}
        <div class="receipt-row" style="font-size: 16px; font-weight: 700; color: var(--text-primary);">
          <span>စုစုပေါင်း</span>
          <span>${formatMMK(order.grandTotal)}</span>
        </div>
        ${order.received > 0 ? `<div class="receipt-row"><span>လက်ခံငွေ / ပြန်အမ်း</span><span>${formatMMK(order.received)} / ${formatMMK(order.change)}</span></div>` : ''}
      </div>
    `;
    openModal('receiptModal');
  }

  /* =======================================================
     BARCODE SCANNER INPUT
     ======================================================= */
  function scanBarcode() {
    const code = els.barcodeInput.value.trim();
    if (!code) return;
    const found = products.find(p => p.barcode === code || p.sku === code);
    if (!found) {
      showToast('ဒီဘားကုဒ်နဲ့ ပစ္စည်းမတွေ့ပါ');
      return;
    }
    els.barcodeInput.value = '';
    handleProductTap(found.id);
    showToast(`"${found.name}" ထည့်ပြီးပါပြီ`);
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.searchInput.addEventListener('input', renderCatalog);
    els.categoryFilter.addEventListener('change', renderCatalog);
    els.btnScanBarcode.addEventListener('click', scanBarcode);
    els.barcodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        scanBarcode();
      }
    });

    // Product Grid Click
    els.productGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.pos-prod-card');
      if (!card) return;
      handleProductTap(card.dataset.prodId);
    });

    // Weight Modal Presets
    els.weightPresetGrid.addEventListener('click', (e) => {
      const chip = e.target.closest('.weight-chip');
      if (!chip || !activeWeightProduct) return;
      const kyattha = Number(chip.dataset.kyattha);
      addOrUpdateCart(activeWeightProduct, kyattha, Boolean(editingCartProductId));
      closeModal('weightModal');
    });

    els.btnConfirmCustomWeight.addEventListener('click', () => {
      const val = Number(els.customWeightInput.value) || 0;
      if (val <= 0 || !activeWeightProduct) {
        showToast('ကျပ်သား မှန်ကန်စွာ ထည့်ပါ');
        return;
      }
      addOrUpdateCart(activeWeightProduct, val, Boolean(editingCartProductId));
      closeModal('weightModal');
    });

    // Cart Actions (Qty, Remove, + Note)
    els.cartItems.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cart-action]');
      if (!btn) return;
      const row = btn.closest('.cart-item-row');
      if (!row) return;
      const pid = row.dataset.cartId;
      const item = cart.find(c => c.productId === pid);
      const product = products.find(p => p.id === pid);
      if (!item || !product) return;

      const step = product.saleType === 'weight' ? 5 : 1;
      const action = btn.dataset.cartAction;

      if (action === 'inc') {
        item.qty = Number((item.qty + step).toFixed(2));
        renderCart();
      } else if (action === 'dec') {
        item.qty = Number((item.qty - step).toFixed(2));
        if (item.qty <= 0) cart = cart.filter(c => c.productId !== pid);
        renderCart();
      } else if (action === 'remove') {
        cart = cart.filter(c => c.productId !== pid);
        renderCart();
      } else if (action === 'edit-qty' && product.saleType === 'weight') {
        openWeightModal(product, true);
      } else if (action === 'toggle-note') {
        item.editingNote = !item.editingNote;
        renderCart(item.editingNote ? pid : null);
      } else if (action === 'save-note') {
        const inp = row.querySelector('.cart-note-input');
        if (inp) item.note = inp.value.trim();
        item.editingNote = false;
        renderCart();
      }
    });

    // Save note on typing or Enter key
    els.cartItems.addEventListener('input', (e) => {
      if (!e.target.matches('.cart-note-input')) return;
      const row = e.target.closest('.cart-item-row');
      const item = cart.find(c => c.productId === row?.dataset.cartId);
      if (item) item.note = e.target.value;
    });

    els.cartItems.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.cart-note-input')) {
        e.preventDefault();
        const row = e.target.closest('.cart-item-row');
        const item = cart.find(c => c.productId === row?.dataset.cartId);
        if (item) {
          item.note = e.target.value.trim();
          item.editingNote = false;
          renderCart();
        }
      }
    });

    els.btnClearCart.addEventListener('click', () => {
      if (!cart.length) return;
      cart = [];
      receivedManuallyEdited = false;
      renderCart();
    });

    els.toggleWholesale.addEventListener('change', () => {
      renderCatalog();
      renderCart();
    });

    // Discount, Delivery, Received
    els.discountTypeToggle.addEventListener('click', (e) => {
      const btn = e.target.closest('.mini-toggle-btn');
      if (!btn) return;
      discountType = btn.dataset.dtype;
      els.discountTypeToggle.querySelectorAll('.mini-toggle-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      renderTotalsOnly();
    });

    [els.inputDiscount, els.inputDelivery].forEach(inp => {
      inp.addEventListener('input', renderTotalsOnly);
    });

    els.inputReceived.addEventListener('focus', () => {
      els.inputReceived.select();
    });

    els.inputReceived.addEventListener('input', () => {
      receivedManuallyEdited = true;
      renderTotalsOnly();
    });

    // Extra Charges
    els.btnAddExtraCharge.addEventListener('click', () => {
      extraCharges.push({ id: 'ec_' + Date.now(), label: '', amount: 0 });
      renderExtraCharges();
    });

    els.extraChargesList.addEventListener('input', (e) => {
      const row = e.target.closest('.extra-charge-row');
      if (!row) return;
      const ch = extraCharges.find(x => x.id === row.dataset.chargeId);
      if (!ch) return;
      ch.label = row.querySelector('.charge-label').value;
      ch.amount = Number(row.querySelector('.charge-amount').value) || 0;
      renderTotalsOnly();
    });

    els.extraChargesList.addEventListener('click', (e) => {
      if (!e.target.classList.contains('charge-rm')) return;
      const row = e.target.closest('.extra-charge-row');
      extraCharges = extraCharges.filter(x => x.id !== row.dataset.chargeId);
      renderExtraCharges();
      renderTotalsOnly();
    });

    // Customer Save & Select
    els.savedCustomerSelect.addEventListener('change', () => {
      const c = customers.find(x => x.id === els.savedCustomerSelect.value);
      if (!c) return;
      els.custName.value = c.name || '';
      els.custPhone.value = c.phone || '';
      els.custNote.value = c.note || '';
    });

    els.btnSaveCustomer.addEventListener('click', async () => {
      const saved = await CustomerStore.save({
        name: els.custName.value,
        phone: els.custPhone.value,
        note: els.custNote.value
      });
      if (!saved) {
        showToast('ဖောက်သည်အမည် သို့မဟုတ် ဖုန်းနံပါတ် ထည့်ပါ');
        return;
      }
      customers = await CustomerStore.getAll();
      renderCustomerDropdown();
      els.savedCustomerSelect.value = saved.id;
      showToast('ဖောက်သည် သိမ်းဆည်းပြီးပါပြီ');
    });

    // Payment Method Selection
    els.paymentMethodGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.pay-btn');
      if (!btn) return;
      paymentMethod = btn.dataset.method;
      els.paymentMethodGrid.querySelectorAll('.pay-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      els.txRefGroup.classList.toggle('hidden', !DIGITAL_PAYMENTS.includes(paymentMethod));
    });

    // Checkout & Hold
    els.btnCheckout.addEventListener('click', handleCheckout);
    els.btnHoldCart.addEventListener('click', async () => {
      if (!cart.length) {
        showToast('သိမ်းစရာ ပစ္စည်းမရှိပါ');
        return;
      }
      const t = calculateTotals();
      heldCarts = await HoldStore.add({
        cart: cart.map(c => ({ productId: c.productId, qty: c.qty, note: c.note || '' })),
        customerName: els.custName.value.trim(),
        customerPhone: els.custPhone.value.trim(),
        customerNote: els.custNote.value.trim(),
        isWholesale: els.toggleWholesale.checked,
        grandTotal: t.grandTotal
      });
      updateHeldBadge();
      resetPosForm();
      showToast('ဘောင်ချာ ခေတ္တသိမ်းထားပြီးပါပြီ');
    });

    // Held Modal
    els.btnOpenHeld.addEventListener('click', () => {
      renderHeldModal();
      openModal('heldModal');
    });

    els.heldModalBody.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-held-action]');
      if (!btn) return;
      const itemEl = btn.closest('.held-item');
      const id = itemEl.dataset.heldId;
      const h = heldCarts.find(x => x.id === id);
      if (!h) return;

      if (btn.dataset.heldAction === 'restore') {
        cart = h.cart.map(c => ({ productId: c.productId, qty: c.qty, note: c.note || '', editingNote: false }));
        els.custName.value = h.customerName || '';
        els.custPhone.value = h.customerPhone || '';
        els.custNote.value = h.customerNote || '';
        els.toggleWholesale.checked = Boolean(h.isWholesale);
        heldCarts = await HoldStore.remove(id);
        updateHeldBadge();
        renderCatalog();
        receivedManuallyEdited = false;
        renderCart();
        closeModal('heldModal');
        showToast('ဘောင်ချာ ပြန်ယူပြီးပါပြီ');
      } else if (btn.dataset.heldAction === 'delete') {
        heldCarts = await HoldStore.remove(id);
        updateHeldBadge();
        renderHeldModal();
      }
    });

    els.btnPrintReceipt.addEventListener('click', () => window.print());

    // Close Modals
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    [els.weightModal, els.heldModal, els.receiptModal].forEach(modal => {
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
    products = await ProductStore.getAll();
    customers = await CustomerStore.getAll();
    heldCarts = await HoldStore.getAll();

    updateCategoryOptions();
    renderCustomerDropdown();
    updateHeldBadge();
    renderCatalog();
    renderCart();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
