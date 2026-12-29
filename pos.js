/**
 * =========================================================
 * POS CHECKOUT CONTROLLER (pos.js)
 * - Shop Mode: Cash / Single Pay + Optional Split Payment (Cash + Online Banking/Pay)
 *   (NEVER shows Online COD/Paid panel)
 * - Online Mode: Paid Now + Auto COD (Full COD / Items Paid / Paid Full / Deposit)
 * - Global Bluetooth Barcode Scanner (no input focus required)
 * =========================================================
 */
(function () {
  'use strict';

  const DIGITAL_PAYMENTS = ['KBZ Pay', 'Wave Pay', 'AYA Pay', 'CB Pay', 'Bank Transfer'];
  const allComboBoxes = [];
  let customerCombo = null;
  let cityCombo = null;
  let carrierCombo = null;
  let pickedSavedCustomerId = '';
  let restoredHoldId = '';

  let products = [];
  let customers = [];
  let heldCarts = [];
  let cart = []; // { key, productId, variantId, qty, note, editingNote }
  let extraCharges = []; // { id, label, amount }
  let discountType = 'mmk';
  let paymentMethod = 'Cash';
  let splitDigitalMethod = 'KBZ Pay';
  let splitLastEdited = 'cash'; // 'cash' | 'digital'
  let onlinePayPreset = 'cod_full'; // 'cod_full' | 'items_paid' | 'full_paid' | 'custom'
  let activeVariantProduct = null;
  let lastReceiptOrder = null;
  let lastReceiptDelivery = null;
  let receivedManuallyEdited = false;
  let mobileTab = 'catalog'; // 'catalog' | 'cart'
  let savedCatalogScrollY = 0;
  let mobBumpTimer = null;
  let toastTimer = null;
  let isCheckingOut = false;

  const els = {
    btnMobBackToCatalog: document.getElementById('btnMobBackToCatalog'),
    mobileCartBar: document.getElementById('posMobileCartBar'),
    btnMobOpenHeld: document.getElementById('btnMobOpenHeld'),
    mobBarHeldCount: document.getElementById('mobBarHeldCount'),
    mobBarHeldSub: document.getElementById('mobBarHeldSub'),
    btnMobOpenCart: document.getElementById('btnMobOpenCart'),
    mobBarCartCount: document.getElementById('mobBarCartCount'),
    mobBarCartSub: document.getElementById('mobBarCartSub'),
    mobBarCartTotal: document.getElementById('mobBarCartTotal'),

    searchInput: document.getElementById('posSearchInput'),
    categoryFilter: document.getElementById('posCategoryFilter'),
    productGrid: document.getElementById('posProductGrid'),

    btnClearCart: document.getElementById('btnClearCart'),
    toggleWholesale: document.getElementById('toggleWholesale'),
    cartItems: document.getElementById('posCartItems'),

    txtSubtotal: document.getElementById('txtSubtotal'),
    discountTypeToggle: document.getElementById('discountTypeToggle'),
    inputDiscount: document.getElementById('inputDiscount'),
    cartDeliveryRow: document.getElementById('cartDeliveryRow'),
    inputDelivery: document.getElementById('inputDelivery'),
    extraChargesList: document.getElementById('extraChargesList'),
    btnAddExtraCharge: document.getElementById('btnAddExtraCharge'),
    txtGrandTotal: document.getElementById('txtGrandTotal'),

    customerCard: document.getElementById('posCustomerCard'),
    btnToggleCustomerCard: document.getElementById('btnToggleCustomerCard'),
    customerCardBody: document.getElementById('posCustomerBody'),
    custTitleText: document.getElementById('custTitleText'),
    custSummaryText: document.getElementById('custSummaryText'),

    comboCustomerWrap: document.getElementById('comboCustomerWrap'),
    savedCustomerSelect: document.getElementById('savedCustomerSelect'),
    btnSaveCustomer: document.getElementById('btnSaveCustomer'),
    custName: document.getElementById('custName'),
    custPhone: document.getElementById('custPhone'),
    custNote: document.getElementById('custNote'),

    comboCityWrap: document.getElementById('comboCityWrap'),
    deliveryCity: document.getElementById('posDeliveryCity'),
    comboCarrierWrap: document.getElementById('comboCarrierWrap'),
    deliCarrierSelect: document.getElementById('posDeliCarrierSelect'),
    posPayModeBadge: document.getElementById('posPayModeBadge'),

    shopSplitToggleRow: document.getElementById('shopSplitToggleRow'),
    toggleShopSplit: document.getElementById('toggleShopSplit'),
    shopSplitPanel: document.getElementById('shopSplitPanel'),
    inputSplitCash: document.getElementById('inputSplitCash'),
    inputSplitDigital: document.getElementById('inputSplitDigital'),
    splitDigitalMethodGrid: document.getElementById('splitDigitalMethodGrid'),
    shopSplitSummaryBar: document.getElementById('shopSplitSummaryBar'),
    txtShopSplitCheck: document.getElementById('txtShopSplitCheck'),

    onlinePayPanel: document.getElementById('onlinePayPanel'),
    onlinePayPresets: document.getElementById('onlinePayPresets'),
    inputPaidNow: document.getElementById('inputPaidNow'),
    codReadoutBox: document.getElementById('codReadoutBox'),
    codReadoutLabel: document.getElementById('codReadoutLabel'),
    txtCodReadout: document.getElementById('txtCodReadout'),
    codOnlyHint: document.getElementById('codOnlyHint'),

    paymentMethodWrap: document.getElementById('paymentMethodWrap'),
    prepaidMethodLabel: document.getElementById('prepaidMethodLabel'),
    paymentMethodGrid: document.getElementById('paymentMethodGrid'),
    txRefGroup: document.getElementById('txRefGroup'),
    inputTxRef: document.getElementById('inputTxRef'),

    shopCashCalcBlock: document.getElementById('shopCashCalcBlock'),
    inputReceived: document.getElementById('inputReceived'),
    txtChange: document.getElementById('txtChange'),
    posStickyCheckout: document.getElementById('posStickyCheckout'),
    txtStickyCartMeta: document.getElementById('txtStickyCartMeta'),
    txtStickyGrandTotal: document.getElementById('txtStickyGrandTotal'),
    btnOpenPayModal: document.getElementById('btnOpenPayModal'),

    paymentModal: document.getElementById('paymentModal'),
    txtPayModalTotal: document.getElementById('txtPayModalTotal'),
    txtPayModalSub: document.getElementById('txtPayModalSub'),

    btnCheckout: document.getElementById('btnCheckout'),
    btnHoldCart: document.getElementById('btnHoldCart'),

    heldModal: document.getElementById('heldModal'),
    heldModalBody: document.getElementById('heldModalBody'),

    variantModal: document.getElementById('variantModal'),
    variantModalTitle: document.getElementById('variantModalTitle'),
    variantPickerList: document.getElementById('variantPickerList'),

    receiptModal: document.getElementById('receiptModal'),
    receiptModalBody: document.getElementById('receiptModalBody'),
    btnPickPrintReceipt: document.getElementById('btnPickPrintReceipt'),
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

  function formatShortMMK(val) {
    return (Number(val) || 0).toLocaleString('en-US');
  }

  function formatCardPrice(val) {
    return Math.round(Number(val) || 0).toLocaleString('en-US');
  }

  function formatPriceRange(prices) {
    const nums = prices.map(n => Number(n) || 0);
    if (!nums.length) return formatCardPrice(0);
    const min = Math.min(...nums);
    const max = Math.max(...nums);
    if (min === max) return formatCardPrice(min);
    return `${formatCardPrice(min)} – ${formatCardPrice(max)}`;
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

  function makeCartKey(productId, variantId) {
    return variantId ? `${productId}__${variantId}` : productId;
  }

  function getActiveChannel() {
    return window.AppSession ? window.AppSession.getChannel() : 'shop';
  }

  function isOnlineMode() {
    return getActiveChannel() === 'online';
  }

  function isShopSplitActive() {
    return !isOnlineMode() && Boolean(els.toggleShopSplit && els.toggleShopSplit.checked);
  }

  function getSelectedDeliveryCity() {
    return els.deliveryCity ? els.deliveryCity.value.trim() : '';
  }

  function getSelectedDeliveryCarrier() {
    return els.deliCarrierSelect ? els.deliCarrierSelect.value.trim() : '';
  }

  function selectPaymentMethod(method) {
    paymentMethod = method;
    els.paymentMethodGrid.querySelectorAll('.pay-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.method === method);
    });
  }

  function selectSplitDigitalMethod(method) {
    splitDigitalMethod = method;
    els.splitDigitalMethodGrid?.querySelectorAll('.pay-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.splitMethod === method);
    });
  }

  function updatePresetButtonsUI() {
    if (!els.onlinePayPresets) return;
    els.onlinePayPresets.querySelectorAll('.pay-preset-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === onlinePayPreset);
    });
  }

  /* =======================================================
     STICKY CHECKOUT BAR & SINGLE PAYMENT MODAL
     ======================================================= */
  function syncStickyCheckoutBar(t) {
    if (!t) return;
    const itemTypes = cart.length;
    const totalQty = cart.reduce((sum, c) => sum + (Number(c.qty) || 0), 0);
    const metaStr = itemTypes === 0
      ? '0 မျိုး'
      : (itemTypes === totalQty ? `${itemTypes} မျိုး` : `${itemTypes} မျိုး · ${totalQty} ခု`);

    if (els.txtStickyCartMeta) els.txtStickyCartMeta.textContent = metaStr;
    if (els.txtStickyGrandTotal) els.txtStickyGrandTotal.textContent = formatCardPrice(t.grandTotal);
    if (els.txtPayModalTotal) els.txtPayModalTotal.textContent = formatCardPrice(t.grandTotal);

    if (els.txtPayModalSub) {
      const chLbl = t.onlineMode ? 'Online အရောင်း' : 'ဆိုင်အရောင်း';
      const custName = els.custName ? els.custName.value.trim() : '';
      const carrier = getSelectedDeliveryCarrier();
      const parts = [chLbl, metaStr];
      if (custName) parts.push(custName);
      if (t.onlineMode && carrier) parts.push(carrier);
      els.txtPayModalSub.textContent = parts.join(' · ');
    }
  }

  function openPaymentModal() {
    if (!cart.length) {
      window.AppSound?.play('error');
      showToast('ဈေးခြင်းထဲ ကုန်ပစ္စည်း အရင်ထည့်ပါ');
      return;
    }
    allComboBoxes.forEach(cb => cb.close(true));
    renderTotalsOnly();
    openModal('paymentModal');
  }

  /* =======================================================
     MOBILE 2-TAB SWITCHER & FLOATING CART BAR (< 1024px)
     ======================================================= */
  function isMobileViewport() {
    return window.innerWidth < 1024;
  }

  function syncStickyOffsets() {
    if (!isMobileViewport()) return;
    const root = document.documentElement;
    const topNav = document.getElementById('appTopNav');
    if (topNav) {
      const navH = Math.floor(topNav.getBoundingClientRect().height);
      if (navH > 0) root.style.setProperty('--pos-nav-h', navH + 'px');
    }
  }

  function updateMobileCartBar(totalsObj = null) {
    const itemTypes = cart.length;
    const totalQty = cart.reduce((sum, c) => sum + (Number(c.qty) || 0), 0);
    const heldCount = heldCarts.length;
    const grandTotal = totalsObj ? totalsObj.grandTotal : 0;

    if (els.mobBarCartCount) els.mobBarCartCount.textContent = String(totalQty);
    if (els.mobBarCartSub) {
      els.mobBarCartSub.textContent = itemTypes === totalQty
        ? `${itemTypes} မျိုး`
        : `${itemTypes} မျိုး • ${totalQty} ခု`;
    }
    if (els.mobBarCartTotal) {
      els.mobBarCartTotal.textContent = formatCardPrice(grandTotal);
    }

    if (els.mobBarHeldCount) els.mobBarHeldCount.textContent = String(heldCount);
    if (els.mobBarHeldSub) els.mobBarHeldSub.textContent = `${heldCount} စောင်`;

    const hasCart = totalQty > 0;
    const hasHeld = heldCount > 0;
    const showBar = (hasCart || hasHeld) && mobileTab === 'catalog';

    els.btnMobOpenCart?.classList.toggle('hidden', !hasCart);
    els.btnMobOpenHeld?.classList.toggle('hidden', !hasHeld);
    els.btnMobOpenHeld?.classList.toggle('is-compact', hasCart && hasHeld);

    els.mobileCartBar?.classList.toggle('hidden', !showBar);
    document.body.classList.toggle('pos-has-mob-bar', showBar);
  }

  function pulseMobileCartBar() {
    if (!els.mobileCartBar || mobileTab !== 'catalog') return;
    els.mobileCartBar.classList.remove('is-bump');
    void els.mobileCartBar.offsetWidth;
    els.mobileCartBar.classList.add('is-bump');
    clearTimeout(mobBumpTimer);
    mobBumpTimer = setTimeout(() => {
      els.mobileCartBar?.classList.remove('is-bump');
    }, 280);
  }

  function setMobileTab(nextTab, opts = {}) {
    const target = nextTab === 'cart' ? 'cart' : 'catalog';
    if (mobileTab === 'catalog' && target === 'cart' && isMobileViewport()) {
      savedCatalogScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    }

    mobileTab = target;
    closeModal('paymentModal');
    document.body.classList.toggle('pos-mob-tab-catalog', target === 'catalog');
    document.body.classList.toggle('pos-mob-tab-cart', target === 'cart');



    const t = calculateTotals();
    updateMobileCartBar(t);
    requestAnimationFrame(syncStickyOffsets);

    if (!opts.skipScroll && isMobileViewport()) {
      if (target === 'cart') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      } else {
        const destY = opts.resetScroll ? 0 : savedCatalogScrollY;
        window.scrollTo({ top: destY, behavior: 'auto' });
      }
    }
  }

  function getCartQtyMap() {
    const map = new Map();
    cart.forEach(c => {
      const prev = map.get(c.productId) || 0;
      map.set(c.productId, prev + (Number(c.qty) || 0));
    });
    return map;
  }

  function syncCatalogInCartBadges() {
    if (!els.productGrid) return;
    const qtyMap = getCartQtyMap();
    els.productGrid.querySelectorAll('[data-badge-prod]').forEach(badge => {
      const qty = qtyMap.get(badge.dataset.badgeProd) || 0;
      badge.textContent = String(qty);
      badge.classList.toggle('hidden', qty <= 0);
    });
  }

  /* =======================================================
     COLLAPSIBLE CUSTOMER CARD & CHANNEL-AWARE LAYOUT
     ======================================================= */
  function setCustomerCardOpen(isOpen) {
    if (!els.customerCard || !els.customerCardBody || !els.btnToggleCustomerCard) return;
    els.customerCard.classList.toggle('is-open', Boolean(isOpen));
    els.customerCardBody.classList.toggle('hidden', !isOpen);
    els.btnToggleCustomerCard.setAttribute('aria-expanded', String(Boolean(isOpen)));
  }

  function hasCustomerOrDeliveryData() {
    return Boolean(
      (els.custName && els.custName.value.trim()) ||
      (els.custPhone && els.custPhone.value.trim()) ||
      getSelectedDeliveryCity() ||
      getSelectedDeliveryCarrier()
    );
  }

  function updateCustomerSummary() {
    if (!els.custSummaryText || !els.customerCard) return;
    const name = els.custName.value.trim();
    const phone = els.custPhone.value.trim();
    const city = getSelectedDeliveryCity();
    const carrier = getSelectedDeliveryCarrier();

    const titleLabel = name || phone || '';
    const deliveryParts = [];
    if (city) deliveryParts.push(city);
    if (carrier) deliveryParts.push(carrier);

    const hasData = Boolean(titleLabel || deliveryParts.length);
    els.customerCard.classList.toggle('has-data', hasData);

    if (els.custTitleText) {
      els.custTitleText.textContent = titleLabel || 'ဖောက်သည် နှင့် Delivery';
    }

    if (deliveryParts.length) {
      els.custSummaryText.textContent = deliveryParts.join(' · ');
    } else if (titleLabel) {
      els.custSummaryText.textContent = (name && phone)
        ? phone
        : (isOnlineMode() ? 'ပို့ရန်မြို့ နှင့် Delivery ရွေးရန်' : 'ဖောက်သည် ထည့်ပြီး');
    } else {
      els.custSummaryText.textContent = isOnlineMode()
        ? 'အွန်လိုင်းဝယ်သူ အချက်အလက် ထည့်ရန်'
        : 'လိုအပ်မှ နှိပ်ထည့်ရန်';
    }
  }

  function applyChannelLayout(channel, forceResetOpen = true) {
    const isOnline = channel === 'online';
    document.body.classList.toggle('channel-online', isOnline);
    document.body.classList.toggle('channel-shop', !isOnline);

    if (!isOnline) {
      // Switching to Shop mode: clean out Online-only delivery state
      els.inputDelivery.value = 0;
      if (carrierCombo) {
        carrierCombo.setValue('');
      } else if (els.deliCarrierSelect) {
        els.deliCarrierSelect.value = '';
      }
      selectPaymentMethod('Cash');
    } else {
      // Switching to Online mode: disable Shop split toggle
      if (els.toggleShopSplit) els.toggleShopSplit.checked = false;
      if (paymentMethod === 'Cash') {
        selectPaymentMethod('KBZ Pay');
      }
    }

    if (forceResetOpen) {
      if (isOnline) {
        setCustomerCardOpen(true);
      } else {
        setCustomerCardOpen(hasCustomerOrDeliveryData());
      }
    }

    renderTotalsOnly();
  }

  /* =======================================================
     SEARCHABLE COMBOBOX ENGINE (Dropdown + Type Search + Free Text)
     ======================================================= */
  function syncCustomerCardComboLayer() {
    const anyOpen = allComboBoxes.some(cb => cb.isOpen());
    els.customerCard?.classList.toggle('has-combo-open', anyOpen);
  }

  function createComboBox({ wrapEl, inputEl, emptyText = 'စာရင်းမရှိသေးပါ', onSelect, onCustom, onClear, onInput }) {
    if (!wrapEl || !inputEl) return null;
    const clearBtn = wrapEl.querySelector('.combo-clear');
    const toggleBtn = wrapEl.querySelector('.combo-toggle');
    const menuEl = wrapEl.querySelector('.combo-menu');

    let items = [];
    let openState = false;
    let isFiltering = false;
    let renderedMatches = [];

    function syncClearBtn() {
      const hasVal = Boolean(inputEl.value.trim());
      clearBtn?.classList.toggle('hidden', !hasVal);
      wrapEl.classList.toggle('has-value', hasVal);
    }

    function renderMenu(showAll = false) {
      const rawVal = inputEl.value.trim();
      const q = showAll ? '' : rawVal.toLowerCase();

      let matches = items;
      if (q) {
        const starts = [];
        const contains = [];
        items.forEach(it => {
          const hay = (it.searchText || it.label || '').toLowerCase();
          const lbl = (it.label || '').toLowerCase();
          if (lbl.startsWith(q) || hay.startsWith(q)) starts.push(it);
          else if (hay.includes(q)) contains.push(it);
        });
        matches = [...starts, ...contains];
      }
      renderedMatches = matches;

      const exactMatch = rawVal
        ? items.some(it =>
            (it.label || '').toLowerCase() === rawVal.toLowerCase() ||
            (it.value || '').toLowerCase() === rawVal.toLowerCase()
          )
        : false;

      let html = '';
      if (rawVal && !exactMatch) {
        html += `
          <button type="button" class="combo-item combo-item-custom" data-combo-custom="1" role="option">
            <span class="combo-custom-text">「${escapeHtml(rawVal)}」 ဒီအတိုင်း သုံးမည်</span>
          </button>
        `;
      }

      if (matches.length) {
        html += matches.map((it, idx) => {
          const isSelected = rawVal && (
            (it.label || '').toLowerCase() === rawVal.toLowerCase() ||
            (it.value || '').toLowerCase() === rawVal.toLowerCase()
          );
          return `
            <button type="button" class="combo-item ${isSelected ? 'is-selected' : ''}" data-combo-idx="${idx}" role="option" aria-selected="${isSelected}">
              <div class="combo-item-main">
                <span class="combo-item-label">${escapeHtml(it.label)}</span>
                ${it.sub ? `<span class="combo-item-sub">${escapeHtml(it.sub)}</span>` : ''}
              </div>
              ${isSelected ? '<span class="combo-item-check">✓</span>' : ''}
            </button>
          `;
        }).join('');
      } else if (!rawVal) {
        html += `<div class="combo-empty">${escapeHtml(emptyText)}</div>`;
      }

      menuEl.innerHTML = html;
    }

    let layoutRaf = 0;
    let outsideTap = null;

    function updateMenuLayout() {
      if (!openState) return;
      const vv = window.visualViewport;
      const vpTop = vv ? vv.offsetTop : 0;
      const vpHeight = vv ? vv.height : window.innerHeight;
      const vpBottom = vpTop + vpHeight;
      const navEl = document.getElementById('appTopNav');
      const navBottom = navEl ? Math.max(vpTop, navEl.getBoundingClientRect().bottom) : vpTop + 52;

      const rect = inputEl.getBoundingClientRect();
      const spaceBelow = Math.floor(vpBottom - rect.bottom - 10);
      const spaceAbove = Math.floor(rect.top - navBottom - 10);

      const openUp = spaceBelow < 135 && spaceAbove > spaceBelow + 24;
      wrapEl.classList.toggle('open-up', openUp);

      const avail = openUp ? spaceAbove : spaceBelow;
      const maxH = Math.max(110, Math.min(248, avail));
      menuEl.style.maxHeight = `${maxH}px`;
    }

    function scheduleMenuLayout() {
      if (!openState) return;
      cancelAnimationFrame(layoutRaf);
      layoutRaf = requestAnimationFrame(updateMenuLayout);
    }

    function open(showAll = false) {
      allComboBoxes.forEach(other => {
        if (other !== api && other.isOpen()) other.close(true);
      });
      openState = true;
      renderMenu(showAll);
      menuEl.classList.remove('hidden');
      wrapEl.classList.add('is-open');
      syncCustomerCardComboLayer();
      updateMenuLayout();
      setTimeout(updateMenuLayout, 280);
    }

    function close(commitFreeText = false) {
      if (!openState) return;
      openState = false;
      outsideTap = null;
      cancelAnimationFrame(layoutRaf);
      menuEl.classList.add('hidden');
      menuEl.style.maxHeight = '';
      wrapEl.classList.remove('is-open', 'open-up');
      syncCustomerCardComboLayer();
      if (commitFreeText && isFiltering) {
        isFiltering = false;
        const val = inputEl.value.trim();
        if (val && typeof onCustom === 'function') {
          onCustom(val);
        }
      } else {
        isFiltering = false;
      }
    }

    inputEl.addEventListener('focus', () => {
      const val = inputEl.value.trim();
      const isExact = !val || items.some(it =>
        (it.label || '').toLowerCase() === val.toLowerCase() ||
        (it.value || '').toLowerCase() === val.toLowerCase()
      );
      open(isExact);
    });

    inputEl.addEventListener('click', () => {
      if (!openState) {
        const val = inputEl.value.trim();
        const isExact = !val || items.some(it =>
          (it.label || '').toLowerCase() === val.toLowerCase() ||
          (it.value || '').toLowerCase() === val.toLowerCase()
        );
        open(isExact);
      }
    });

    inputEl.addEventListener('input', () => {
      isFiltering = true;
      syncClearBtn();
      open(false);
      if (typeof onInput === 'function') onInput(inputEl.value.trim());
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        close(false);
        inputEl.blur();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const val = inputEl.value.trim();
        const exact = val
          ? items.find(it =>
              (it.label || '').toLowerCase() === val.toLowerCase() ||
              (it.value || '').toLowerCase() === val.toLowerCase()
            )
          : null;
        isFiltering = false;
        close(false);
        if (exact) {
          inputEl.value = exact.label;
          syncClearBtn();
          if (typeof onSelect === 'function') onSelect(exact);
        } else if (val && typeof onCustom === 'function') {
          onCustom(val);
        }
        inputEl.blur();
      } else if (e.key === 'Tab') {
        close(true);
      }
    });

    // Tapping the dropdown arrow opens/closes without forcing the mobile keyboard up
    toggleBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (openState) {
        close(false);
      } else {
        open(true);
      }
    });

    clearBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      inputEl.value = '';
      isFiltering = false;
      syncClearBtn();
      close(false);
      if (typeof onClear === 'function') onClear();
    });

    menuEl.addEventListener('click', (e) => {
      const customBtn = e.target.closest('[data-combo-custom]');
      if (customBtn) {
        e.preventDefault();
        e.stopPropagation();
        const val = inputEl.value.trim();
        isFiltering = false;
        syncClearBtn();
        close(false);
        if (typeof onCustom === 'function') onCustom(val);
        return;
      }
      const itemBtn = e.target.closest('[data-combo-idx]');
      if (!itemBtn) return;
      e.preventDefault();
      e.stopPropagation();
      const idx = Number(itemBtn.dataset.comboIdx);
      const picked = renderedMatches[idx];
      if (!picked) return;
      inputEl.value = picked.label;
      isFiltering = false;
      syncClearBtn();
      close(false);
      if (typeof onSelect === 'function') onSelect(picked);
    });

    // Close ONLY on an actual outside tap — NEVER when the user swipes/scrolls the page!
    document.addEventListener('pointerdown', (e) => {
      if (!openState || wrapEl.contains(e.target)) {
        outsideTap = null;
        return;
      }
      outsideTap = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        scrollY: window.scrollY || document.documentElement.scrollTop || 0,
        moved: false
      };
    }, true);

    document.addEventListener('pointermove', (e) => {
      if (!outsideTap || e.pointerId !== outsideTap.id) return;
      if (Math.abs(e.clientX - outsideTap.x) > 8 || Math.abs(e.clientY - outsideTap.y) > 8) {
        outsideTap.moved = true;
      }
    }, { passive: true });

    document.addEventListener('pointerup', (e) => {
      if (!outsideTap || e.pointerId !== outsideTap.id) return;
      const tap = outsideTap;
      outsideTap = null;
      const curScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      if (!tap.moved && Math.abs(curScrollY - tap.scrollY) <= 4 && openState && !wrapEl.contains(e.target)) {
        close(true);
      }
    });

    document.addEventListener('pointercancel', () => {
      outsideTap = null;
    });

    document.addEventListener('focusin', (e) => {
      if (openState && !wrapEl.contains(e.target)) {
        close(true);
      }
    });

    window.addEventListener('scroll', () => {
      if (outsideTap) outsideTap.moved = true;
      scheduleMenuLayout();
    }, { passive: true });

    window.addEventListener('resize', scheduleMenuLayout, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleMenuLayout, { passive: true });
      window.visualViewport.addEventListener('scroll', scheduleMenuLayout, { passive: true });
    }

    const api = {
      setItems(nextList) {
        items = Array.isArray(nextList) ? nextList : [];
        if (openState) renderMenu(!isFiltering);
      },
      setValue(val) {
        inputEl.value = val || '';
        isFiltering = false;
        syncClearBtn();
      },
      getValue() {
        return inputEl.value.trim();
      },
      open,
      close,
      isOpen() {
        return openState;
      }
    };

    syncClearBtn();
    allComboBoxes.push(api);
    return api;
  }

  function initCustomerAndDeliveryCombos() {
    customerCombo = createComboBox({
      wrapEl: els.comboCustomerWrap,
      inputEl: els.savedCustomerSelect,
      emptyText: 'သိမ်းထားသော ဖောက်သည် မရှိသေးပါ',
      onSelect(item) {
        const c = item.raw;
        if (!c) return;
        pickedSavedCustomerId = c.id;
        els.custName.value = c.name || '';
        els.custPhone.value = c.phone || '';
        els.custNote.value = c.note || '';
        updateCustomerSummary();
      },
      onCustom(val) {
        if (!val) return;
        const wasSaved = Boolean(pickedSavedCustomerId);
        pickedSavedCustomerId = '';
        const isPhoneLike = /^[+\d][\d\s\-]{5,}$/.test(val);
        if (isPhoneLike) {
          els.custPhone.value = val;
          if (wasSaved) {
            els.custName.value = '';
            els.custNote.value = '';
          }
        } else {
          els.custName.value = val;
          if (wasSaved) {
            els.custPhone.value = '';
            els.custNote.value = '';
          }
        }
        updateCustomerSummary();
      },
      onClear() {
        pickedSavedCustomerId = '';
        els.custName.value = '';
        els.custPhone.value = '';
        els.custNote.value = '';
        updateCustomerSummary();
      },
      onInput() {
        updateCustomerSummary();
      }
    });

    cityCombo = createComboBox({
      wrapEl: els.comboCityWrap,
      inputEl: els.deliveryCity,
      emptyText: 'မြို့စာရင်း မရှိသေးပါ',
      onSelect() { updateCustomerSummary(); },
      onCustom() { updateCustomerSummary(); },
      onClear() { updateCustomerSummary(); },
      onInput() { updateCustomerSummary(); }
    });

    carrierCombo = createComboBox({
      wrapEl: els.comboCarrierWrap,
      inputEl: els.deliCarrierSelect,
      emptyText: 'Delivery စာရင်း မရှိသေးပါ',
      onSelect() { syncDeliveryBoxVisibility(); },
      onCustom() { syncDeliveryBoxVisibility(); },
      onClear() { syncDeliveryBoxVisibility(); },
      onInput() { syncDeliveryBoxVisibility(); }
    });
  }

  /* =======================================================
     DELIVERY CITY & CARRIER DROPDOWNS
     ======================================================= */
  async function loadDeliveryDropdowns() {
    if (!window.DeliveryStore) return;

    const cities = await DeliveryStore.getCities();
    if (cityCombo) {
      cityCombo.setItems(cities.map(c => ({ value: c, label: c, searchText: c })));
    }

    const carriers = await DeliveryStore.getCarriers();
    if (carrierCombo) {
      carrierCombo.setItems(carriers.map(c => ({ value: c, label: c, searchText: c })));
    }
  }

  function syncDeliveryBoxVisibility() {
    receivedManuallyEdited = false;
    renderTotalsOnly();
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

  function applyPosItemLayout(layout) {
    const mode = ['normal', 'compact', 'list'].includes(layout)
      ? layout
      : (window.SettingsStore ? SettingsStore.getSync().posItemLayout : 'normal');
    if (!els.productGrid) return;
    els.productGrid.classList.remove('layout-normal', 'layout-compact', 'layout-list');
    els.productGrid.classList.add(`layout-${mode}`);
  }

  function renderCatalog() {
    applyPosItemLayout();
    const q = els.searchInput.value.trim().toLowerCase();
    const cat = els.categoryFilter.value;
    const isWholesale = els.toggleWholesale.checked;

    const filtered = products.filter(p => {
      const matchCat = cat === 'ALL' || p.category === cat;
      const variantMatch = Array.isArray(p.variants) && p.variants.some(v =>
        (v.label || '').toLowerCase().includes(q) ||
        (v.barcode || '').toLowerCase().includes(q) ||
        (v.sku || '').toLowerCase().includes(q)
      );
      const matchQ = !q ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        variantMatch;
      return matchCat && matchQ;
    });

    if (!filtered.length) {
      els.productGrid.innerHTML = '<div class="empty-state pos-grid-empty">ကုန်ပစ္စည်း မတွေ့ပါ။</div>';
      return;
    }

    const qtyMap = getCartQtyMap();

    els.productGrid.innerHTML = filtered.map(p => {
      const isVariant = p.productType === 'variant';
      const inCartQty = qtyMap.get(p.id) || 0;
      const initial = (p.name || '?').charAt(0).toUpperCase();
      const imgHtml = p.image
        ? `<img src="${p.image}" alt="${escapeHtml(p.name)}" />`
        : `<span>${escapeHtml(initial)}</span>`;

      let priceText = '';
      if (isVariant) {
        const prices = p.variants.map(v => (isWholesale && v.wholesalePrice > 0) ? v.wholesalePrice : v.sellPrice);
        priceText = formatPriceRange(prices);
      } else {
        const displayRate = (isWholesale && p.wholesalePrice > 0) ? p.wholesalePrice : p.sellPrice;
        priceText = formatCardPrice(displayRate);
      }

      const stockTitle = isVariant ? `${p.stock} ထုပ် ကျန်` : `${p.stock} ခု ကျန်`;
      let stockBadgeCls = '';
      if (p.stock <= 0) {
        stockBadgeCls = 'is-out';
      } else if (isVariant) {
        if (p.variants.some(v => v.stock <= 0 || (v.lowStockAt > 0 && v.stock <= v.lowStockAt))) {
          stockBadgeCls = 'is-low';
        }
      } else if (p.lowStockAt > 0 && p.stock <= p.lowStockAt) {
        stockBadgeCls = 'is-low';
      }

      const isOut = p.stock <= 0;
      const isAtMax = !isVariant && !isOut && inCartQty >= p.stock;

      return `
        <button type="button" class="pos-prod-card ${isOut ? 'out-of-stock' : (isAtMax ? 'at-max-stock' : '')}" data-prod-id="${escapeHtml(p.id)}" ${isOut ? 'aria-disabled="true"' : ''}>
          <span class="pos-stock-badge ${stockBadgeCls}" title="${escapeHtml(stockTitle)}">${escapeHtml(String(p.stock))}</span>
          <div class="pos-prod-img">
            ${imgHtml}
            <span class="pos-incart-badge ${inCartQty > 0 ? '' : 'hidden'}" data-badge-prod="${escapeHtml(p.id)}">${inCartQty}</span>
            ${isVariant ? `<span class="pos-weight-pill">အထုပ်ခွဲ (${p.variants.length})</span>` : ''}
          </div>
          <div class="pos-prod-info">
            <div class="pos-prod-name">${escapeHtml(p.name)}</div>
            ${isVariant ? `<div class="pos-prod-sub"><span class="pos-list-vtag">အထုပ်ခွဲ (${p.variants.length})</span></div>` : ''}
          </div>
          <div class="pos-prod-price">${escapeHtml(priceText)}</div>
        </button>
      `;
    }).join('');
  }

  /* =======================================================
     CART & VARIANT PICKER LOGIC (Strict Stock Guard)
     ======================================================= */
  function getStockInfo(productId, variantId = null) {
    const product = products.find(p => p.id === productId);
    if (!product || Boolean(variantId) !== (product.productType === 'variant')) return { product: null, variant: null, avail: 0, label: 'ကုန်ပစ္စည်း', unitWord: 'ခု' };
    if (product.productType === 'variant' && variantId) {
      const variant = (product.variants || []).find(v => v.id === variantId) || null;
      const avail = variant ? Math.max(0, Number(variant.stock) || 0) : 0;
      const label = variant ? `${product.name} (${variant.label})` : product.name;
      return { product, variant, avail, label, unitWord: 'ထုပ်' };
    }
    const avail = Math.max(0, Number(product.stock) || 0);
    return { product, variant: null, avail, label: product.name, unitWord: 'ခု' };
  }

  function addToCart(productId, variantId = null, qtyToAdd = 1) {
    const { product, avail, label, unitWord } = getStockInfo(productId, variantId);
    if (!product) return false;

    if (avail <= 0) {
      window.AppSound?.play('error');
      showToast(`"${label}" လက်ကျန်ကုန်နေပါပြီ`);
      return false;
    }

    const key = makeCartKey(productId, variantId);
    const existing = cart.find(c => c.key === key);
    const currentQty = existing ? (Number(existing.qty) || 0) : 0;

    if (currentQty >= avail) {
      window.AppSound?.play('error');
      showToast(`"${label}" လက်ကျန် ${avail} ${unitWord} သာ ရှိပါသည်`);
      return false;
    }

    const nextQty = Math.min(avail, Number((currentQty + qtyToAdd).toFixed(2)));
    if (existing) {
      existing.qty = nextQty;
    } else {
      cart.push({
        key,
        productId,
        variantId,
        qty: nextQty,
        flavor: '',
        note: '',
        editingNote: false
      });
    }
    renderCart();
    pulseMobileCartBar();
    window.AppSound?.play('add');
    return true;
  }

  function renderVariantPickerList() {
    if (!activeVariantProduct) return;
    const fresh = products.find(p => p.id === activeVariantProduct.id) || activeVariantProduct;
    activeVariantProduct = fresh;
    els.variantModalTitle.textContent = fresh.name;
    const isWholesale = els.toggleWholesale.checked;

    els.variantPickerList.innerHTML = (fresh.variants || []).map(v => {
      const rate = (isWholesale && v.wholesalePrice > 0) ? v.wholesalePrice : v.sellPrice;
      const avail = Math.max(0, Number(v.stock) || 0);
      const inCartItem = cart.find(c => c.key === makeCartKey(fresh.id, v.id));
      const inCartQty = inCartItem ? (Number(inCartItem.qty) || 0) : 0;
      const isOut = avail <= 0;
      const isMaxed = !isOut && inCartQty >= avail;
      const whTag = (isWholesale && v.wholesalePrice > 0 && inCartQty <= 0)
        ? '<span class="variant-pick-wh">လက်ကား</span>'
        : '';
      const counterHtml = inCartQty > 0
        ? `
          <div class="variant-pick-counter">
            <button type="button" class="variant-pick-dec" data-variant-dec="${escapeHtml(v.id)}" aria-label="လျှော့ရန်">−</button>
            <span class="variant-pick-qty">${inCartQty}</span>
          </div>
        `
        : whTag;
      const stockLabel = isOut
        ? 'ကုန်'
        : (isMaxed ? `ပြည့် (${inCartQty}/${avail})` : `ကျန် ${avail}`);
      const clsList = ['variant-pick-btn'];
      if (isOut) clsList.push('is-out');
      else if (isMaxed) clsList.push('is-maxed');
      if (inCartQty > 0) clsList.push('is-in-cart');
      return `
        <div class="${clsList.join(' ')}" role="button" tabindex="0" data-variant-id="${escapeHtml(v.id)}" ${(isOut || isMaxed) ? 'aria-disabled="true"' : ''}>
          <div class="variant-pick-top">
            <span class="variant-pick-name">${escapeHtml(v.label)}</span>
            ${counterHtml}
          </div>
          <div class="variant-pick-bottom">
            <strong class="variant-pick-price">${formatShortMMK(rate)}</strong>
            <span class="variant-pick-stock ${(isOut || isMaxed) ? 'is-zero' : ''}">${stockLabel}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function openVariantModal(product) {
    activeVariantProduct = product;
    renderVariantPickerList();
    openModal('variantModal');
  }

  function handleProductTap(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    if ((Number(product.stock) || 0) <= 0) {
      window.AppSound?.play('error');
      showToast(`"${product.name}" လက်ကျန်ကုန်နေပါပြီ`);
      return;
    }

    if (product.productType === 'variant' && product.variants.length) {
      window.AppSound?.play('tap');
      openVariantModal(product);
    } else {
      addToCart(product.id, null, 1);
    }
  }

  /* =======================================================
     TOTALS & PAYMENT LOGIC
     - Shop Mode: Cash / Single Pay OR Split (Cash + Online/Banking)
     - Online Mode: Paid Now + Auto COD
     ======================================================= */
  function calculateTotals() {
    const isWholesale = els.toggleWholesale.checked;
    let subtotal = 0;

    const detailedItems = cart.map(ci => {
      const product = products.find(p => p.id === ci.productId);
      if (!product || Boolean(ci.variantId) !== (product.productType === 'variant')) return null;

      let variant = null;
      let priceTarget = product;
      if (ci.variantId && product.productType === 'variant') {
        variant = product.variants.find(v => v.id === ci.variantId) || null;
        if (!variant) return null;
        priceTarget = variant;
      }

      const calc = ProductStore.calculateItemPrice(priceTarget, ci.qty, isWholesale);
      subtotal += calc.total;

      const unitBuyPrice = Number(priceTarget.buyPrice) || 0;
      const availStock = Number(priceTarget.stock) || 0;

      return {
        ...ci,
        product,
        variant,
        displayName: variant ? `${product.name} (${variant.label})` : product.name,
        rate: calc.rate,
        buyPrice: unitBuyPrice,
        availStock,
        total: calc.total,
        priceSource: calc.source
      };
    }).filter(Boolean);

    const canGiveDiscount = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canDiscount');
    if (!canGiveDiscount && (Number(els.inputDiscount.value) || 0) > 0) {
      els.inputDiscount.value = 0;
    }
    const rawDiscount = canGiveDiscount ? Math.max(0, Number(els.inputDiscount.value) || 0) : 0;
    const discountAmount = discountType === 'percent'
      ? Math.round(subtotal * (Math.min(100, rawDiscount) / 100))
      : Math.min(subtotal, rawDiscount);

    const onlineMode = isOnlineMode();
    const creditButton = els.paymentMethodGrid.querySelector('[data-method="Credit"]');
    creditButton?.classList.toggle('hidden', onlineMode);
    if (onlineMode && paymentMethod === 'Credit') selectPaymentMethod('KBZ Pay');
    const shopSplit = isShopSplitActive();

    els.cartDeliveryRow?.classList.toggle('hidden', !onlineMode);

    const delivery = onlineMode ? Math.max(0, Number(els.inputDelivery.value) || 0) : 0;
    const extraTotal = extraCharges.reduce((sum, ch) => sum + (Math.max(0, Number(ch.amount) || 0)), 0);
    const itemsNet = Math.max(0, subtotal - discountAmount + extraTotal);
    const grandTotal = Math.max(0, itemsNet + delivery);

    let paidNow = grandTotal;
    let codAmount = 0;
    let splitCash = 0;
    let splitDigital = 0;

    if (onlineMode) {
      // ONLINE MODE: Show COD / Paid panel, hide Shop split toggle & cash change block
      els.shopSplitToggleRow?.classList.add('hidden');
      els.shopSplitPanel?.classList.add('hidden');
      els.onlinePayPanel?.classList.remove('hidden');
      els.shopCashCalcBlock?.classList.add('hidden');

      if (onlinePayPreset === 'cod_full') {
        paidNow = 0;
        if (document.activeElement !== els.inputPaidNow) els.inputPaidNow.value = 0;
      } else if (onlinePayPreset === 'items_paid') {
        paidNow = itemsNet;
        if (document.activeElement !== els.inputPaidNow) els.inputPaidNow.value = itemsNet;
      } else if (onlinePayPreset === 'full_paid') {
        paidNow = grandTotal;
        if (document.activeElement !== els.inputPaidNow) els.inputPaidNow.value = grandTotal;
      } else {
        paidNow = Math.min(grandTotal, Math.max(0, Number(els.inputPaidNow.value) || 0));
      }

      codAmount = Math.max(0, grandTotal - paidNow);

      const hasPrepaid = paidNow > 0;
      els.paymentMethodWrap?.classList.toggle('hidden', !hasPrepaid);
      els.prepaidMethodLabel?.classList.toggle('hidden', !hasPrepaid);
      els.codOnlyHint?.classList.toggle('hidden', hasPrepaid);
      els.txRefGroup?.classList.toggle('hidden', !(hasPrepaid && DIGITAL_PAYMENTS.includes(paymentMethod)));

      let badgeText = 'Cash on Delivery';
      let badgeCls = 'badge-cod';
      if (codAmount <= 0) {
        badgeText = 'Paid (ပေးပြီး)';
        badgeCls = 'badge-paid';
      } else if (paidNow > 0) {
        badgeText = paidNow === itemsNet && delivery > 0
          ? 'ပစ္စည်းဖိုး Paid · ပို့ခ COD'
          : 'စရန် Paid · ကျန် COD';
        badgeCls = 'badge-partial';
      }

      if (els.posPayModeBadge) {
        els.posPayModeBadge.textContent = badgeText;
        els.posPayModeBadge.className = 'deli-pay-badge ' + badgeCls;
      }

      if (els.codReadoutBox) {
        els.codReadoutBox.classList.toggle('is-cod', codAmount > 0);
        els.codReadoutBox.classList.toggle('is-paid', codAmount <= 0);
      }
      if (els.codReadoutLabel) {
        els.codReadoutLabel.textContent = codAmount > 0 ? 'Deli ကောက်ရမည့် COD' : 'COD ငွေကောက် (ပေးပြီး)';
      }
      if (els.txtCodReadout) {
        els.txtCodReadout.textContent = formatCardPrice(codAmount);
      }
    } else {
      // SHOP MODE: NEVER show Online COD/Paid panel or badge
      els.onlinePayPanel?.classList.add('hidden');
      els.posPayModeBadge?.classList.add('hidden');
      els.shopSplitToggleRow?.classList.remove('hidden');
      els.prepaidMethodLabel?.classList.add('hidden');
      codAmount = 0;

      if (shopSplit) {
        // Shop Split Payment: Cash + Online Banking / Digital Pay
        els.shopSplitPanel?.classList.remove('hidden');
        els.paymentMethodWrap?.classList.add('hidden');
        els.shopCashCalcBlock?.classList.add('hidden');

        if (splitLastEdited === 'digital') {
          splitDigital = Math.min(grandTotal, Math.max(0, Number(els.inputSplitDigital.value) || 0));
          splitCash = Math.max(0, grandTotal - splitDigital);
          if (document.activeElement !== els.inputSplitCash) {
            els.inputSplitCash.value = splitCash;
          }
        } else {
          splitCash = Math.min(grandTotal, Math.max(0, Number(els.inputSplitCash.value) || 0));
          splitDigital = Math.max(0, grandTotal - splitCash);
          if (document.activeElement !== els.inputSplitDigital) {
            els.inputSplitDigital.value = splitDigital;
          }
        }

        paidNow = splitCash + splitDigital;
        els.txRefGroup?.classList.toggle('hidden', !(splitDigital > 0 && DIGITAL_PAYMENTS.includes(splitDigitalMethod)));

        if (els.shopSplitSummaryBar && els.txtShopSplitCheck) {
          const lblSpan = els.shopSplitSummaryBar.querySelector('span');
          if (lblSpan) {
            lblSpan.textContent = `Cash ${formatShortMMK(splitCash)} + ${splitDigitalMethod} ${formatShortMMK(splitDigital)}`;
          }
          els.txtShopSplitCheck.textContent = formatCardPrice(paidNow);
        }
      } else {
        // Shop Single Payment (Cash / KBZ Pay / Wave Pay / etc.)
        els.shopSplitPanel?.classList.add('hidden');
        els.paymentMethodWrap?.classList.remove('hidden');
        els.shopCashCalcBlock?.classList.toggle('hidden', paymentMethod === 'Credit');
        els.txRefGroup?.classList.toggle('hidden', !DIGITAL_PAYMENTS.includes(paymentMethod));

        paidNow = paymentMethod === 'Credit' ? 0 : grandTotal;
        if (!receivedManuallyEdited) {
          els.inputReceived.value = grandTotal;
        }
      }
    }

    const received = (onlineMode || shopSplit || paymentMethod === 'Credit')
      ? paidNow
      : Math.max(0, Number(els.inputReceived.value) || 0);
    const change = (onlineMode || shopSplit || paymentMethod === 'Credit')
      ? 0
      : Math.max(0, received - grandTotal);

    return {
      detailedItems,
      subtotal,
      discountAmount,
      delivery,
      extraTotal,
      itemsNet,
      grandTotal,
      paidNow,
      codAmount,
      received,
      change,
      onlineMode,
      shopSplit,
      splitCash,
      splitDigital
    };
  }

  function renderTotalsOnly() {
    const t = calculateTotals();
    els.txtSubtotal.textContent = formatCardPrice(t.subtotal);
    els.txtGrandTotal.textContent = formatCardPrice(t.grandTotal);
    els.txtChange.textContent = formatCardPrice(t.change);
    updatePresetButtonsUI();
    updateCustomerSummary(t);
    updateMobileCartBar(t);
    syncStickyCheckoutBar(t);
    syncCatalogInCartBadges();
  }

  function renderCart(focusNoteForKey = null) {
    const t = calculateTotals();

    if (!t.detailedItems.length) {
      els.cartItems.innerHTML = `
        <div class="cart-empty-box">
          ဈေးခြင်းထဲ ဘာမှ မရှိသေးပါ။ ရောင်းမည့် ကုန်ပစ္စည်းကို ရွေးပါ။
        </div>
      `;
    } else {
      els.cartItems.innerHTML = t.detailedItems.map(item => {
        const badgeText = item.priceSource === 'wholesale'
          ? ' • ဖောက်သည်ဈေး'
          : item.priceSource === 'tier'
            ? ' • အဆင့်ဈေး'
            : '';

        const hasNote = Boolean((item.note || '').trim());
        const noteSectionHtml = item.editingNote
          ? `
            <div class="cart-note-editor">
              <input type="text" class="cart-note-input" placeholder="မှတ်ချက်ထည့်ရန်..." value="${escapeHtml(item.note || '')}" />
              <button type="button" class="cart-note-done-btn" data-cart-action="save-note">သိမ်း</button>
            </div>
          `
          : (hasNote ? `<div class="cart-item-note-preview">${escapeHtml(item.note)}</div>` : '');

        const unitWord = item.variant ? 'ထုပ်' : 'ခု';
        const flavor = item.flavor || '';

        return `
          <div class="cart-item-row" data-cart-key="${escapeHtml(item.key)}">
            <div class="cart-item-top">
              <div>
                <div class="cart-item-name">${escapeHtml(item.displayName)}</div>
                <div class="cart-item-rate">${formatCardPrice(item.rate)}${badgeText}${item.qty > item.availStock ? ` <span class="cart-stock-warn">• လက်ကျန် ${item.availStock} ပဲရှိ</span>` : ''}</div>
              </div>
              <button type="button" class="cart-item-remove" data-cart-action="remove" title="ဖယ်ရန်" aria-label="ဖယ်ရန်">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"></line><line x1="18" y1="6" x2="6" y2="18"></line></svg>
              </button>
            </div>
            <div class="cart-item-bottom">
              <div class="qty-stepper">
                <button type="button" class="qty-btn qty-btn-dec" data-cart-action="dec" aria-label="လျှော့ရန်">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><line x1="6" y1="12" x2="18" y2="12"></line></svg>
                </button>
                <span class="qty-val-pill">${item.qty} ${unitWord}</span>
                <button type="button" class="qty-btn qty-btn-inc ${(item.availStock <= 0 || item.qty >= item.availStock) ? 'is-maxed' : ''}" data-cart-action="inc" aria-label="တိုးရန်" ${(item.availStock <= 0 || item.qty >= item.availStock) ? 'aria-disabled="true"' : ''}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><line x1="12" y1="6" x2="12" y2="18"></line><line x1="6" y1="12" x2="18" y2="12"></line></svg>
                </button>
              </div>
              <div class="cart-item-total">${formatCardPrice(item.total)}</div>
            </div>
            <div class="cart-item-note-bar">
              <button type="button" class="cart-note-btn ${hasNote ? 'has-note' : ''}" data-cart-action="toggle-note">
                ${hasNote ? '✎ Note ပြင်ရန်' : '+ Note'}
              </button>
              <div class="cart-flavor-switch" role="group" aria-label="အချို / အစပ် ရွေးရန်">
                <button type="button" class="cart-flavor-btn is-sweet ${flavor === 'အချို' ? 'active' : ''}" data-cart-action="flavor" data-flavor="အချို" aria-pressed="${flavor === 'အချို'}">အချို</button>
                <button type="button" class="cart-flavor-btn is-spicy ${flavor === 'အစပ်' ? 'active' : ''}" data-cart-action="flavor" data-flavor="အစပ်" aria-pressed="${flavor === 'အစပ်'}">အစပ်</button>
              </div>
            </div>
            ${noteSectionHtml}
          </div>
        `;
      }).join('');
    }

    renderTotalsOnly();

    if (focusNoteForKey) {
      const targetRow = els.cartItems.querySelector(`.cart-item-row[data-cart-key="${CSS.escape(focusNoteForKey)}"]`);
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
        <button type="button" class="cart-item-remove charge-rm" aria-label="ဖယ်ရန်"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="6" y1="6" x2="18" y2="18"></line><line x1="18" y1="6" x2="6" y2="18"></line></svg></button>
      </div>
    `).join('');
  }

  /* =======================================================
     CUSTOMERS & HELD CARTS
     ======================================================= */
  function formatCustomerLabel(c) {
    if (!c) return '';
    return `${c.name || ''}${c.phone ? ' (' + c.phone + ')' : ''}`.trim();
  }

  function renderCustomerDropdown() {
    if (!customerCombo) return;
    customerCombo.setItems(customers.map(c => ({
      value: c.id,
      label: formatCustomerLabel(c),
      sub: [c.phone, c.note].filter(Boolean).join(' · '),
      searchText: [c.name, c.phone, c.note].filter(Boolean).join(' '),
      raw: c
    })));
  }

  function updateHeldBadge() {
    if (els.btnHoldCart) {
      els.btnHoldCart.textContent = heldCarts.length > 0
        ? `ခေတ္တသိမ်း (${heldCarts.length})`
        : 'ခေတ္တသိမ်း';
    }
    updateMobileCartBar(calculateTotals());
  }

  function renderHeldModal() {
    if (!heldCarts.length) {
      els.heldModalBody.innerHTML = '<div class="empty-state">ခေတ္တသိမ်းထားသော ဘောင်ချာ မရှိပါ။</div>';
      return;
    }
    els.heldModalBody.innerHTML = heldCarts.map(h => `
      <div class="held-item" data-held-id="${escapeHtml(h.id)}">
        <div>
          <div class="held-name">${escapeHtml(h.customerName || 'ဖောက်သည်အမည်မရှိ')}</div>
          <div class="held-sub">${h.cart.length} မျိုး • ${formatMMK(h.grandTotal)}</div>
        </div>
        <div class="held-actions">
          <button type="button" class="pill-btn pill-btn-xs" data-held-action="restore">ပြန်ယူမည်</button>
          <button type="button" class="pill-btn pill-btn-xs" data-held-action="delete">ဖျက်</button>
        </div>
      </div>
    `).join('');
  }

  function setDiscountTypeUI(nextType) {
    discountType = nextType === 'percent' ? 'percent' : 'mmk';
    els.discountTypeToggle?.querySelectorAll('.mini-toggle-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.dtype === discountType);
    });
  }

  function resetPosForm() {
    restoredHoldId = '';
    cart = [];
    extraCharges = [];
    setDiscountTypeUI('mmk');
    els.inputDiscount.value = 0;
    els.inputDelivery.value = 0;
    receivedManuallyEdited = false;
    els.inputReceived.value = 0;
    els.inputTxRef.value = '';

    onlinePayPreset = 'cod_full';
    els.inputPaidNow.value = 0;

    if (els.toggleShopSplit) els.toggleShopSplit.checked = false;
    if (els.inputSplitCash) els.inputSplitCash.value = 0;
    if (els.inputSplitDigital) els.inputSplitDigital.value = 0;
    splitLastEdited = 'cash';

    pickedSavedCustomerId = '';
    customerCombo?.setValue('');
    els.custName.value = '';
    els.custPhone.value = '';
    els.custNote.value = '';

    cityCombo?.setValue('');
    carrierCombo?.setValue('');

    renderExtraCharges();
    renderCart();
    applyChannelLayout(getActiveChannel(), true);
    savedCatalogScrollY = 0;
    setMobileTab('catalog', { resetScroll: true });
  }

  /* =======================================================
     CHECKOUT & RECEIPT
     ======================================================= */
  async function handleCheckout() {
    if (isCheckingOut) return;
    const displayed = calculateTotals();
    products = await ProductStore.getAll();
    const t = calculateTotals();
    if (t.detailedItems.length !== cart.length || t.grandTotal !== displayed.grandTotal ||
        t.detailedItems.some((it, i) => it.rate !== displayed.detailedItems[i]?.rate)) {
      cart = cart.filter(ci => getStockInfo(ci.productId, ci.variantId).product);
      closeModal('paymentModal');
      renderCart();
      renderCatalog();
      showToast('ကုန်ပစ္စည်း သို့မဟုတ် ဈေးနှုန်း ပြောင်းထားပါသည်။ ဈေးခြင်းကို ပြန်စစ်ပါ။');
      return;
    }
    if (!t.detailedItems.length) {
      window.AppSound?.play('error');
      showToast('ဈေးခြင်းထဲ ကုန်ပစ္စည်း အရင်ထည့်ပါ');
      return;
    }

    allComboBoxes.forEach(cb => cb.close(true));
    const chosenCity = getSelectedDeliveryCity();
    const chosenCarrier = getSelectedDeliveryCarrier();
    const custNameVal = els.custName.value.trim();
    const custPhoneVal = els.custPhone.value.trim();

    const isCreditSale = !t.onlineMode && !t.shopSplit && paymentMethod === 'Credit';

    // Validation 1 (Bug 6): Credit sale requires customer name or phone
    if (isCreditSale && !custNameVal && !custPhoneVal) {
      window.AppSound?.play('error');
      closeModal('paymentModal');
      showToast('အကြွေး (Credit) ရောင်းရန် ဖောက်သည်အမည် သို့မဟုတ် ဖုန်းနံပါတ် ထည့်ပါ');
      setCustomerCardOpen(true);
      els.custName.focus();
      return;
    }

    // Validation 2 (Bug 4): Online COD > 0 requires selecting Delivery carrier so COD is never lost
    if (t.onlineMode && t.codAmount > 0 && !chosenCarrier) {
      window.AppSound?.play('error');
      closeModal('paymentModal');
      showToast('COD အော်ဒါအတွက် Delivery ကုမ္ပဏီ (သို့) ကိုယ်ပိုင်ကား ရွေးပေးပါ');
      setCustomerCardOpen(true);
      els.deliCarrierSelect.focus();
      return;
    }

    // Validation 3 (Bug 6): Shop cash/single payment must cover grand total
    if (!t.onlineMode && !t.shopSplit && !isCreditSale && t.received < t.grandTotal) {
      window.AppSound?.play('error');
      showToast(`လက်ခံရရှိငွေ မလောက်ပါ (လိုငွေ ${formatShortMMK(t.grandTotal - t.received)} MMK)`);
      els.inputReceived.focus();
      els.inputReceived.select();
      return;
    }

    if (t.onlineMode && onlinePayPreset === 'custom' &&
        (els.inputPaidNow.validity.badInput || Number(els.inputPaidNow.value) < 0 || Number(els.inputPaidNow.value) > t.grandTotal)) {
      showToast('ကြိုတင်လက်ခံငွေကို 0 မှ ' + formatShortMMK(t.grandTotal) + ' အတွင်း ထည့်ပါ။');
      return;
    }
    if (t.shopSplit && [els.inputSplitCash, els.inputSplitDigital].some(el =>
      el.validity.badInput || Number(el.value) < 0 || Number(el.value) > t.grandTotal)) {
      showToast('ခွဲရှင်းငွေ တစ်ခုစီကို 0 မှ ' + formatShortMMK(t.grandTotal) + ' အတွင်း ထည့်ပါ။');
      return;
    }
    if (t.shopSplit && Math.abs(Number(els.inputSplitCash.value) + Number(els.inputSplitDigital.value) - t.grandTotal) > 0.000001) {
      window.AppSound?.play('error');
      showToast('ခွဲရှင်းငွေ စုစုပေါင်း မကိုက်ပါ');
      els.inputSplitCash.focus();
      return;
    }

    // Validation 4: Hard-block checkout if any item is out of stock or exceeds latest available stock
    const overStockItems = t.detailedItems.filter(it => it.availStock <= 0 || it.qty > it.availStock);
    if (overStockItems.length > 0) {
      renderCatalog();
      renderCart();
      const first = overStockItems[0];
      const msg = first.availStock <= 0
        ? `"${first.displayName}" လက်ကျန်ကုန်နေပါပြီ — ဈေးခြင်းမှ ဖယ်ပြီးမှ ငွေရှင်းပါ`
        : `"${first.displayName}" လက်ကျန် ${first.availStock} ပဲ ရှိပါသည် (ဈေးခြင်းထဲ ${first.qty}) — အရေအတွက် လျှော့ပြီးမှ ငွေရှင်းပါ`;
      window.AppSound?.play('error');
      closeModal('paymentModal');
      showToast(msg);
      return;
    }

    const activeChannel = getActiveChannel();
    const activeRole = window.AppSession ? window.AppSession.getRole() : 'admin';
    const activeStaff = window.AppSession && window.AppSession.getActiveStaff ? window.AppSession.getActiveStaff() : null;
    const activeActorName = window.AppSession && window.AppSession.getActorName ? window.AppSession.getActorName() : (activeRole === 'staff' ? 'Staff' : 'Owner');

    let finalPaymentMethod = paymentMethod;
    let paymentStatus = isCreditSale ? 'unpaid' : 'paid';
    let paidMethod = t.paidNow > 0 ? paymentMethod : '';
    let paymentBreakdown = null;

    if (t.onlineMode) {
      if (t.codAmount > 0 && t.paidNow > 0) {
        finalPaymentMethod = `${paymentMethod} + COD`;
        paymentStatus = 'partial_cod';
      } else if (t.codAmount > 0) {
        finalPaymentMethod = 'Cash on Delivery';
        paymentStatus = 'cod';
        paidMethod = '';
      } else {
        finalPaymentMethod = `${paymentMethod} (Paid)`;
        paymentStatus = 'paid';
      }
    } else if (t.shopSplit) {
      if (t.splitCash > 0 && t.splitDigital > 0) {
        finalPaymentMethod = `Cash + ${splitDigitalMethod}`;
        paidMethod = finalPaymentMethod;
        paymentStatus = 'paid';
        paymentBreakdown = {
          cash: t.splitCash,
          digital: t.splitDigital,
          digitalMethod: splitDigitalMethod
        };
      } else if (t.splitDigital > 0) {
        finalPaymentMethod = splitDigitalMethod;
        paidMethod = splitDigitalMethod;
        paymentStatus = 'paid';
      } else {
        finalPaymentMethod = 'Cash';
        paidMethod = 'Cash';
        paymentStatus = 'paid';
      }
    }

    const orderPayload = {
      saleDate: getLocalTodayIso(),
      holdId: restoredHoldId,
      channel: activeChannel,
      soldByRole: activeRole,
      soldByName: activeActorName,
      soldByStaffId: (activeStaff && activeStaff.id) || '',
      isWholesale: els.toggleWholesale.checked,
      isPending: isCreditSale,
      status: isCreditSale ? 'pending' : 'completed',
      paymentMethod: finalPaymentMethod,
      paidMethod,
      paymentStatus,
      paymentBreakdown,
      paidNow: t.paidNow,
      codAmount: t.codAmount,
      txRef: (t.paidNow > 0 && !els.txRefGroup.classList.contains('hidden')) ? els.inputTxRef.value.trim() : '',
      deliveryCity: chosenCity,
      deliveryCarrier: chosenCarrier,
      customer: {
        name: els.custName.value.trim(),
        phone: els.custPhone.value.trim(),
        note: els.custNote.value.trim()
      },
      items: t.detailedItems.map(i => {
        const cleanNote = (i.note || '').trim();
        const combinedNote = [i.flavor || '', cleanNote].filter(Boolean).join(' · ');
        return {
          productId: i.productId,
          variantId: i.variantId || null,
          name: i.displayName,
          qty: i.qty,
          rate: i.rate,
          buyPrice: i.buyPrice,
          total: i.total,
          flavor: i.flavor || '',
          note: combinedNote
        };
      }),
      subtotal: t.subtotal,
      discountAmount: t.discountAmount,
      delivery: t.delivery,
      extraCharges: [...extraCharges],
      grandTotal: t.grandTotal,
      received: t.received,
      change: t.change
    };

    isCheckingOut = true;
    if (els.btnCheckout) els.btnCheckout.disabled = true;

    let savedOrder = null;
    let savedDelivery = null;
    let secondaryWarn = '';

    try {
      const sale = await ProductStore.reconcileOrderStock([], orderPayload.items, {
        restorePrev: false, enforceStock: true
      });
      orderPayload.items = sale.items;
      if (custNameVal || custPhoneVal) {
        const saved = await CustomerStore.save({ ...orderPayload.customer, id: pickedSavedCustomerId || undefined });
        orderPayload.customerId = saved.id;
      }
      savedOrder = await OrderStore.add(orderPayload);

      // COD and its delivery must be saved together with the sale.
      if (chosenCarrier && window.DeliveryStore) {
        const isOwnCar = chosenCarrier.includes('ကိုယ်ပိုင်');
        const customerDeliFee = Math.max(0, Number(orderPayload.delivery) || 0);
        const actualDeliFee = isOwnCar ? 0 : customerDeliFee;
        const itemsSummary = orderPayload.items.map(i => `${i.name}${i.flavor ? ' (' + i.flavor + ')' : ''} × ${i.qty}`).join(', ');
        const net = t.codAmount - actualDeliFee;
        savedDelivery = await DeliveryStore.add({
          orderId: savedOrder.id,
          trackingNo: '',
          carrier: chosenCarrier,
          deliveryCity: chosenCity,
          handedDate: orderPayload.saleDate,
          customerName: orderPayload.customer.name || 'လက်လီဝယ်သူ',
          customerPhone: orderPayload.customer.phone,
          customerAddress: orderPayload.customer.note,
          itemsSummary,
          items: orderPayload.items,
          paidNow: t.paidNow,
          paidMethod,
          codAmount: t.codAmount,
          customerDeliFee,
          deliFee: actualDeliFee,
          settled: net === 0,
          status: 'handed'
        });
        await loadDeliveryDropdowns();
      } else if (chosenCity && window.DeliveryStore) {
        try {
          await DeliveryStore.addCity(chosenCity);
          await loadDeliveryDropdowns();
        } catch {}
      }

      products = sale.products;
      if (orderPayload.customer.name || orderPayload.customer.phone) {
        try {
          customers = await CustomerStore.getAll();
          renderCustomerDropdown();
        } catch (error) {
          secondaryWarn = error.message || 'ဖောက်သည်စာရင်း သိမ်းမရပါ';
        }
      }

      closeModal('paymentModal');
      window.AppSound?.play('checkout');
      showReceiptModal(savedOrder, savedDelivery);
      resetPosForm();
      renderCatalog();
      if (secondaryWarn) {
        showToast(`ဘောင်ချာသိမ်းပြီးသော်လည်း: ${secondaryWarn}`);
      } else {
        showToast(savedDelivery ? 'ငွေရှင်းပြီး Delivery စာရင်းထဲ ထည့်ပြီးပါပြီ' : 'ငွေရှင်းပြီးပါပြီ');
      }
    } finally {
      isCheckingOut = false;
      if (els.btnCheckout) els.btnCheckout.disabled = false;
    }

    const prnSettings = window.SettingsStore ? SettingsStore.getSync() : {};
    if (prnSettings.autoPrint) {
      setTimeout(() => {
        if (window.PosPrinter) {
          PosPrinter.printReceipt(savedOrder, savedDelivery, { allowPrompt: false, isAuto: true }).catch(() => {});
        } else {
          window.print();
        }
      }, 240);
    }
  }

  function showReceiptModal(order, deliveryRec = null) {
    lastReceiptOrder = order;
    lastReceiptDelivery = deliveryRec;
    const itemsHtml = order.items.map(i => `
      <div class="receipt-row">
        <span>${escapeHtml(i.name)} × ${i.qty}</span>
        <strong>${formatMMK(i.total)}</strong>
      </div>
      ${i.note ? `<div class="receipt-item-note">• ${escapeHtml(i.note)}</div>` : ''}
    `).join('');

    let paymentDetailHtml = '';
    if (order.paymentBreakdown && order.paymentBreakdown.cash > 0 && order.paymentBreakdown.digital > 0) {
      paymentDetailHtml = `
        <div class="receipt-row"><span>Cash ငွေသား</span><span>${formatMMK(order.paymentBreakdown.cash)}</span></div>
        <div class="receipt-row"><span>${escapeHtml(order.paymentBreakdown.digitalMethod || 'Online Pay')}</span><span>${formatMMK(order.paymentBreakdown.digital)}</span></div>
      `;
    } else if (order.codAmount > 0) {
      paymentDetailHtml = `
        ${order.paidNow > 0 ? `<div class="receipt-row"><span>ကြိုရှင်းပြီး (${escapeHtml(order.paidMethod || '')})</span><span>${formatMMK(order.paidNow)}</span></div>` : ''}
        <div class="receipt-row"><span>Deli ကောက်ရမည့် COD</span><strong>${formatMMK(order.codAmount)}</strong></div>
      `;
    } else if (order.received > 0) {
      paymentDetailHtml = `<div class="receipt-row"><span>လက်ခံငွေ / ပြန်အမ်း</span><span>${formatMMK(order.received)} / ${formatMMK(order.change)}</span></div>`;
    }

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

    els.receiptModalBody.innerHTML = `
      <div class="receipt-box">
        ${shopHeaderHtml}
        <div class="receipt-row"><span>ဘောင်ချာနံပါတ်</span><strong>${escapeHtml(order.id)}</strong></div>
        <div class="receipt-row"><span>ရက်စွဲ</span><span>${escapeHtml(formatDisplayDate(order.saleDate))}</span></div>
        <div class="receipt-row"><span>အရောင်းလမ်းကြောင်း</span><span>${order.channel === 'online' ? 'Online အရောင်း' : 'ဆိုင်အရောင်း'}</span></div>
        <div class="receipt-row"><span>ငွေကိုင်</span><span>${escapeHtml(order.soldByName || (order.soldByRole === 'staff' ? 'Staff' : 'Owner'))}</span></div>
        ${order.deliveryCity ? `<div class="receipt-row"><span>ပို့ရန်မြို့</span><span>${escapeHtml(order.deliveryCity)}</span></div>` : ''}
        ${deliveryRec ? `<div class="receipt-row"><span>Delivery</span><span>${escapeHtml(deliveryRec.carrier)}</span></div>` : ''}
        <div class="receipt-row"><span>ငွေပေးချေမှု</span><span>${escapeHtml(order.paymentMethod)}${order.txRef ? ' (#' + escapeHtml(order.txRef) + ')' : ''}</span></div>
        ${order.customer.name ? `<div class="receipt-row"><span>ဖောက်သည်</span><span>${escapeHtml(order.customer.name)}</span></div>` : ''}
        ${order.customer.note ? `<div class="receipt-row"><span>လိပ်စာ</span><span>${escapeHtml(order.customer.note)}</span></div>` : ''}
        <div class="receipt-divider"></div>
        ${itemsHtml}
        <div class="receipt-divider"></div>
        <div class="receipt-row"><span>ပစ္စည်းဖိုး</span><span>${formatMMK(order.subtotal)}</span></div>
        ${order.discountAmount > 0 ? `<div class="receipt-row"><span>လျှော့ဈေး</span><span>- ${formatMMK(order.discountAmount)}</span></div>` : ''}
        ${order.delivery > 0 ? `<div class="receipt-row"><span>ပို့ဆောင်ခ</span><span>${formatMMK(order.delivery)}</span></div>` : ''}
        ${(order.extraCharges || []).filter(c => Number(c.amount) > 0).map(c => `<div class="receipt-row"><span>${escapeHtml(c.label || 'အခြားကောက်ခံငွေ')}</span><span>${formatMMK(c.amount)}</span></div>`).join('')}
        <div class="receipt-row receipt-grand-row">
          <span>စုစုပေါင်း</span>
          <span>${formatMMK(order.grandTotal)}</span>
        </div>
        ${paymentDetailHtml}
        ${receiptFooterHtml}
      </div>
    `;
    openModal('receiptModal');
  }

  /* =======================================================
     GLOBAL BLUETOOTH BARCODE SCANNER (No input focus needed)
     ======================================================= */
  let scanBuffer = '';
  let scanLastTime = 0;
  let scanClearTimer = null;
  const SCAN_MAX_GAP_MS = 180;

  function scanBarcode(rawCode) {
    const code = String(rawCode || '').trim();
    if (!code) return false;
    const match = ProductStore.findByBarcodeOrSku(products, code);
    if (!match) {
      window.AppSound?.play('error');
      showToast(`ဘားကုဒ် "${code}" နဲ့ ပစ္စည်းမတွေ့ပါ`);
      return false;
    }
    if (match.variant) {
      const added = addToCart(match.product.id, match.variant.id, 1);
      if (added) showToast(`"${match.product.name} (${match.variant.label})" ထည့်ပြီးပါပြီ`);
      return added;
    } else {
      const added = addToCart(match.product.id, null, 1);
      if (added) showToast(`"${match.product.name}" ထည့်ပြီးပါပြီ`);
      return added;
    }
  }

  function isAnyModalOpen() {
    return (
      els.variantModal.classList.contains('open') ||
      els.heldModal.classList.contains('open') ||
      els.receiptModal.classList.contains('open')
    );
  }

  function handleGlobalScannerKeydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (isAnyModalOpen()) return;

    const target = e.target;
    const tag = target ? target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
      return;
    }

    const now = Date.now();

    if (e.key === 'Enter' || (e.key === 'Tab' && scanBuffer.length >= 4)) {
      if (scanBuffer.length >= 3) {
        e.preventDefault();
        e.stopPropagation();
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
          document.activeElement.blur();
        }
        const scannedCode = scanBuffer;
        scanBuffer = '';
        clearTimeout(scanClearTimer);
        scanBarcode(scannedCode);
      }
      return;
    }

    if (e.key.length === 1) {
      if (e.key === ' ' && scanBuffer.length === 0) return;
      if (now - scanLastTime > SCAN_MAX_GAP_MS) {
        scanBuffer = '';
      }
      scanBuffer += e.key;
      scanLastTime = now;
      clearTimeout(scanClearTimer);
      scanClearTimer = setTimeout(() => {
        scanBuffer = '';
      }, 300);
    }
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.btnMobOpenHeld?.addEventListener('click', () => {
      renderHeldModal();
      openModal('heldModal');
    });

    els.btnMobOpenCart?.addEventListener('click', () => {
      setMobileTab('cart');
    });

    els.btnMobBackToCatalog?.addEventListener('click', () => {
      setMobileTab('catalog');
    });

    els.searchInput.addEventListener('input', renderCatalog);
    els.searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = els.searchInput.value.trim();
        if (!val) return;
        const match = ProductStore.findByBarcodeOrSku(products, val);
        if (match) {
          e.preventDefault();
          scanBarcode(val);
          els.searchInput.value = '';
          renderCatalog();
        }
      }
    });
    els.categoryFilter.addEventListener('change', renderCatalog);
    document.addEventListener('keydown', handleGlobalScannerKeydown, true);

    // Product Grid Click
    els.productGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.pos-prod-card');
      if (!card) return;
      handleProductTap(card.dataset.prodId);
    });

    // Variant Picker Click (Stays open for fast multi-tap; close via × or outside tap)
    els.variantPickerList.addEventListener('click', (e) => {
      if (!activeVariantProduct) return;

      const decBtn = e.target.closest('[data-variant-dec]');
      if (decBtn) {
        e.stopPropagation();
        const vid = decBtn.dataset.variantDec;
        const key = makeCartKey(activeVariantProduct.id, vid);
        const existing = cart.find(c => c.key === key);
        if (!existing) return;
        const nextQty = Number(((Number(existing.qty) || 0) - 1).toFixed(2));
        if (nextQty <= 0) {
          cart = cart.filter(c => c.key !== key);
          window.AppSound?.play('remove');
        } else {
          existing.qty = nextQty;
          window.AppSound?.play('minus');
        }
        renderCart();
        pulseMobileCartBar();
        renderVariantPickerList();
        return;
      }

      const btn = e.target.closest('.variant-pick-btn');
      if (!btn) return;
      addToCart(activeVariantProduct.id, btn.dataset.variantId, 1);
      renderVariantPickerList();
    });

    // Cart Actions
    els.cartItems.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cart-action]');
      if (!btn) return;
      const row = btn.closest('.cart-item-row');
      if (!row) return;
      const key = row.dataset.cartKey;
      const item = cart.find(c => c.key === key);
      if (!item) return;

      const action = btn.dataset.cartAction;
      if (action === 'inc') {
        const { avail, label, unitWord } = getStockInfo(item.productId, item.variantId);
        if (avail <= 0) {
          window.AppSound?.play('error');
          showToast(`"${label}" လက်ကျန်ကုန်နေပါပြီ`);
          return;
        }
        if ((Number(item.qty) || 0) >= avail) {
          window.AppSound?.play('error');
          showToast(`"${label}" လက်ကျန် ${avail} ${unitWord} သာ ရှိပါသည်`);
          return;
        }
        item.qty = Math.min(avail, Number(((Number(item.qty) || 0) + 1).toFixed(2)));
        window.AppSound?.play('add');
        renderCart();
      } else if (action === 'dec') {
        item.qty -= 1;
        if (item.qty <= 0) {
          cart = cart.filter(c => c.key !== key);
          window.AppSound?.play('remove');
        } else {
          window.AppSound?.play('minus');
        }
        renderCart();
      } else if (action === 'remove') {
        cart = cart.filter(c => c.key !== key);
        window.AppSound?.play('remove');
        renderCart();
      } else if (action === 'toggle-note') {
        item.editingNote = !item.editingNote;
        renderCart(item.editingNote ? key : null);
      } else if (action === 'save-note') {
        const inp = row.querySelector('.cart-note-input');
        if (inp) item.note = inp.value.trim();
        item.editingNote = false;
        renderCart();
      } else if (action === 'flavor') {
        const picked = btn.dataset.flavor || '';
        item.flavor = item.flavor === picked ? '' : picked;
        renderCart();
      }
    });

    els.cartItems.addEventListener('input', (e) => {
      if (!e.target.matches('.cart-note-input')) return;
      const row = e.target.closest('.cart-item-row');
      const item = cart.find(c => c.key === row?.dataset.cartKey);
      if (item) item.note = e.target.value;
    });

    els.cartItems.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.cart-note-input')) {
        e.preventDefault();
        const row = e.target.closest('.cart-item-row');
        const item = cart.find(c => c.key === row?.dataset.cartKey);
        if (item) {
          item.note = e.target.value.trim();
          item.editingNote = false;
          renderCart();
        }
      }
    });

    els.btnClearCart.addEventListener('click', () => {
      if (!cart.length) {
        window.AppSound?.play('error');
        return;
      }
      restoredHoldId = '';
      cart = [];
      receivedManuallyEdited = false;
      window.AppSound?.play('remove');
      renderCart();
    });

    els.toggleWholesale.addEventListener('change', () => {
      renderCatalog();
      renderCart();
    });

    // Discount, Delivery, Received
    els.discountTypeToggle.addEventListener('click', (e) => {
      if (window.AppSession && typeof window.AppSession.can === 'function' && !window.AppSession.can('canDiscount')) {
        showToast('လက်ရှိဝန်ထမ်းအကောင့်တွင် လျှော့ဈေးပေးခွင့် ပိတ်ထားပါသည်');
        return;
      }
      const btn = e.target.closest('.mini-toggle-btn');
      if (!btn) return;
      discountType = btn.dataset.dtype;
      els.discountTypeToggle.querySelectorAll('.mini-toggle-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
      });
      renderTotalsOnly();
    });

    els.inputDiscount.addEventListener('input', renderTotalsOnly);
    els.inputDelivery.addEventListener('focus', () => els.inputDelivery.select());
    els.inputDelivery.addEventListener('input', renderTotalsOnly);

    els.inputReceived.addEventListener('focus', () => els.inputReceived.select());
    els.inputReceived.addEventListener('input', () => {
      receivedManuallyEdited = true;
      renderTotalsOnly();
    });

    // Shop Split Payment Toggle & Inputs (Cash + Online Banking / Pay)
    els.toggleShopSplit?.addEventListener('change', () => {
      if (els.toggleShopSplit.checked) {
        splitLastEdited = 'cash';
        els.inputSplitCash.value = 0;
      }
      renderTotalsOnly();
      if (els.toggleShopSplit.checked) {
        setTimeout(() => {
          els.inputSplitCash.focus();
          els.inputSplitCash.select();
        }, 40);
      }
    });

    els.inputSplitCash?.addEventListener('focus', () => els.inputSplitCash.select());
    els.inputSplitCash?.addEventListener('input', () => {
      splitLastEdited = 'cash';
      renderTotalsOnly();
    });

    els.inputSplitDigital?.addEventListener('focus', () => els.inputSplitDigital.select());
    els.inputSplitDigital?.addEventListener('input', () => {
      splitLastEdited = 'digital';
      renderTotalsOnly();
    });

    els.splitDigitalMethodGrid?.addEventListener('click', (e) => {
      const btn = e.target.closest('.pay-btn');
      if (!btn) return;
      selectSplitDigitalMethod(btn.dataset.splitMethod);
      renderTotalsOnly();
    });

    // Online Mode Paid Now Presets & Input
    els.onlinePayPresets?.addEventListener('click', (e) => {
      const btn = e.target.closest('.pay-preset-btn');
      if (!btn) return;
      onlinePayPreset = btn.dataset.preset;
      if (onlinePayPreset !== 'cod_full' && paymentMethod === 'Cash') {
        selectPaymentMethod('KBZ Pay');
      }
      renderTotalsOnly();
    });

    els.inputPaidNow?.addEventListener('focus', () => els.inputPaidNow.select());
    els.inputPaidNow?.addEventListener('input', () => {
      onlinePayPreset = 'custom';
      const val = Math.max(0, Number(els.inputPaidNow.value) || 0);
      if (val > 0 && paymentMethod === 'Cash') {
        selectPaymentMethod('KBZ Pay');
      }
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
      if (!e.target.closest('.charge-rm')) return;
      const row = e.target.closest('.extra-charge-row');
      extraCharges = extraCharges.filter(x => x.id !== row.dataset.chargeId);
      renderExtraCharges();
      renderTotalsOnly();
    });

    // Collapsible Customer & Delivery Card Toggle + Channel Switch Listener
    els.btnToggleCustomerCard?.addEventListener('click', () => {
      const isCurrentlyOpen = els.customerCard.classList.contains('is-open');
      setCustomerCardOpen(!isCurrentlyOpen);
    });

    function syncPosPermissionsUI() {
      const canDisc = !window.AppSession || typeof window.AppSession.can !== 'function' || window.AppSession.can('canDiscount');
      if (els.inputDiscount) {
        els.inputDiscount.disabled = !canDisc;
        els.inputDiscount.title = canDisc ? '' : 'လျှော့ဈေးပေးခွင့် ပိတ်ထားသည်';
        if (!canDisc) els.inputDiscount.value = 0;
      }
      if (els.discountTypeToggle) {
        els.discountTypeToggle.classList.toggle('is-disabled', !canDisc);
      }
      renderTotalsOnly();
    }

    document.addEventListener('app:rolechange', syncPosPermissionsUI);

    document.addEventListener('app:channelchange', (e) => {
      applyChannelLayout(e.detail?.channel || 'shop', true);
    });

    document.addEventListener('app:settingschange', (e) => {
      applyPosItemLayout(e.detail?.settings?.posItemLayout);
    });

    [els.custName, els.custPhone].forEach(inp => {
      inp?.addEventListener('input', () => updateCustomerSummary());
    });

    // Customer Save Button
    els.btnSaveCustomer.addEventListener('click', PosStore.action(async () => {
      allComboBoxes.forEach(cb => cb.close(true));
      const saved = await CustomerStore.save({
        id: pickedSavedCustomerId || undefined,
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
      pickedSavedCustomerId = saved.id;
      customerCombo?.setValue(formatCustomerLabel(saved));
      showToast('ဖောက်သည် သိမ်းဆည်းပြီးပါပြီ');
    }, showToast));

    // Single Payment Method Grid
    els.paymentMethodGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.pay-btn');
      if (!btn) return;
      selectPaymentMethod(btn.dataset.method);
      renderTotalsOnly();
    });

    // Sticky Bar: Open Single Payment Modal & Confirm Checkout
    els.btnOpenPayModal?.addEventListener('click', openPaymentModal);
    els.btnCheckout?.addEventListener('click', PosStore.action(handleCheckout, showToast));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal('paymentModal');
        closeModal('variantModal');
      }
    });

    els.btnHoldCart.addEventListener('click', PosStore.action(async () => {
      heldCarts = await HoldStore.getAll();
      if (!cart.length) {
        if (heldCarts.length) {
          window.AppSound?.play('tap');
          renderHeldModal();
          openModal('heldModal');
        } else {
          window.AppSound?.play('error');
          showToast('သိမ်းစရာ ပစ္စည်းမရှိပါ');
        }
        return;
      }
      await holdCurrentCart();
      resetPosForm();
      window.AppSound?.play('hold');
      showToast('ဘောင်ချာ ခေတ္တသိမ်းထားပြီးပါပြီ');
    }, showToast));

    async function holdCurrentCart() {
      const t = calculateTotals();
      heldCarts = await HoldStore.add({
        customerId: pickedSavedCustomerId,
        channel: getActiveChannel(),
        cart: cart.map(c => ({
          key: c.key,
          productId: c.productId,
          variantId: c.variantId || null,
          qty: c.qty,
          flavor: c.flavor || '',
          note: c.note || ''
        })),
        discountType,
        discountValue: Number(els.inputDiscount.value) || 0,
        extraCharges: extraCharges.map(ec => ({
          id: ec.id,
          label: ec.label || '',
          amount: Number(ec.amount) || 0
        })),
        paymentMethod,
        txRef: els.inputTxRef.value.trim(),
        shopSplit: Boolean(els.toggleShopSplit?.checked),
        splitCash: Number(els.inputSplitCash?.value) || 0,
        splitDigital: Number(els.inputSplitDigital?.value) || 0,
        splitDigitalMethod,
        customerName: els.custName.value.trim(),
        customerPhone: els.custPhone.value.trim(),
        customerNote: els.custNote.value.trim(),
        deliveryCity: getSelectedDeliveryCity(),
        deliveryCarrier: getSelectedDeliveryCarrier(),
        delivery: t.delivery,
        paidNow: t.paidNow,
        onlinePayPreset,
        isWholesale: els.toggleWholesale.checked,
        grandTotal: t.grandTotal
      });
      updateHeldBadge();
    }

    els.heldModalBody.addEventListener('click', PosStore.action(async (e) => {
      const btn = e.target.closest('[data-held-action]');
      if (!btn) return;
      const itemEl = btn.closest('.held-item');
      const id = itemEl.dataset.heldId;
      heldCarts = await HoldStore.getAll();
      if (!heldCarts.some(x => x.id === id)) {
        renderHeldModal();
        updateHeldBadge();
        showToast('ဤဘောင်ချာကို ပြန်ယူပြီး သို့မဟုတ် ဖျက်ပြီးပါပြီ။');
        return;
      }

      if (btn.dataset.heldAction === 'restore') {
        if (cart.length && !confirm('လက်ရှိဈေးခြင်းကို အရင်ခေတ္တသိမ်းပြီး ရွေးထားသော ဘောင်ချာကို ပြန်ယူမလား။')) return;
        const h = await HoldStore.take(id);
        products = await ProductStore.getAll();
        if (!h.cart?.some(it => getStockInfo(it.productId, it.variantId).avail > 0)) {
          throw new Error('ပစ္စည်းလက်ကျန် မရှိသေးလို့ ဘောင်ချာကို ဆက်သိမ်းထားပါတယ်။');
        }
        if (cart.length) await holdCurrentCart();
        restoredHoldId = id;
        if (h.channel && h.channel !== getActiveChannel()) {
          window.AppSession?.setChannel(h.channel);
          const channel = document.querySelector('#channelSelect');
          if (channel) channel.value = h.channel;
        }
        products = await ProductStore.getAll();
        let stockAdjustedCount = 0;
        let stockRemovedCount = 0;
        cart = [];
        (h.cart || []).forEach(c => {
          const { product, avail } = getStockInfo(c.productId, c.variantId || null);
          if (!product || avail <= 0) {
            stockRemovedCount++;
            return;
          }
          const reqQty = Number(c.qty) > 0 ? Number(c.qty) : 1;
          const safeQty = Math.min(avail, reqQty);
          if (safeQty < reqQty) stockAdjustedCount++;
          cart.push({
            key: c.key || makeCartKey(c.productId, c.variantId),
            productId: c.productId,
            variantId: c.variantId || null,
            qty: safeQty,
            flavor: c.flavor || '',
            note: c.note || '',
            editingNote: false
          });
        });
        els.custName.value = h.customerName || '';
        els.custPhone.value = h.customerPhone || '';
        els.custNote.value = h.customerNote || '';
        setDiscountTypeUI(h.discountType || 'mmk');
        els.inputDiscount.value = h.discountValue || 0;
        extraCharges = Array.isArray(h.extraCharges)
          ? h.extraCharges.map((ec, idx) => ({
              id: ec.id || ('ec_' + Date.now() + '_' + idx),
              label: ec.label || '',
              amount: Number(ec.amount) || 0
            }))
          : [];
        renderExtraCharges();
        if (h.paymentMethod) selectPaymentMethod(h.paymentMethod);
        els.inputTxRef.value = h.txRef || '';
        if (els.toggleShopSplit) els.toggleShopSplit.checked = Boolean(h.shopSplit);
        if (els.inputSplitCash) els.inputSplitCash.value = h.splitCash || 0;
        if (els.inputSplitDigital) els.inputSplitDigital.value = h.splitDigital || 0;
        if (h.splitDigitalMethod) selectSplitDigitalMethod(h.splitDigitalMethod);
        els.inputDelivery.value = h.delivery || 0;
        els.toggleWholesale.checked = Boolean(h.isWholesale);
        onlinePayPreset = h.onlinePayPreset || 'cod_full';
        els.inputPaidNow.value = h.paidNow || 0;

        pickedSavedCustomerId = h.customerId || '';
        const restoredCustLabel = h.customerName
          ? `${h.customerName}${h.customerPhone ? ' (' + h.customerPhone + ')' : ''}`
          : (h.customerPhone || '');
        customerCombo?.setValue(restoredCustLabel);
        cityCombo?.setValue(h.deliveryCity || '');
        carrierCombo?.setValue(h.deliveryCarrier || '');
        if (h.deliveryCarrier) syncDeliveryBoxVisibility();

        heldCarts = await HoldStore.getAll();
        updateHeldBadge();
        setCustomerCardOpen(hasCustomerOrDeliveryData() || isOnlineMode());
        renderCatalog();
        receivedManuallyEdited = false;
        renderCart();
        closeModal('heldModal');
        setMobileTab('cart');
        window.AppSound?.play('hold');
        if (stockRemovedCount > 0 || stockAdjustedCount > 0) {
          showToast(`ဘောင်ချာ ပြန်ယူပြီး (လက်ကျန်မလောက်၍ ဖယ် ${stockRemovedCount} / လျှော့ ${stockAdjustedCount})`);
        } else {
          showToast('ဘောင်ချာ ပြန်ယူပြီးပါပြီ');
        }
      } else if (btn.dataset.heldAction === 'delete') {
        heldCarts = await HoldStore.remove(id);
        updateHeldBadge();
        renderHeldModal();
      }
    }, showToast));

    async function doReceiptPrint(forcePrompt) {
      if (window.PosPrinter && lastReceiptOrder) {
        try {
          const res = await PosPrinter.printReceipt(lastReceiptOrder, lastReceiptDelivery, { allowPrompt: true, forcePrompt: Boolean(forcePrompt) });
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
    els.btnPickPrintReceipt?.addEventListener('click', () => doReceiptPrint(true));
    els.btnPrintReceipt.addEventListener('click', () => doReceiptPrint(false));

    // Close Modals
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    [els.variantModal, els.heldModal, els.receiptModal, els.paymentModal].forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });
    });
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    initCustomerAndDeliveryCombos();
    bindEvents();
    products = await ProductStore.getAll();
    customers = await CustomerStore.getAll();
    heldCarts = await HoldStore.getAll();

    await loadDeliveryDropdowns();
    updateCategoryOptions();
    renderCustomerDropdown();
    updateHeldBadge();
    renderCatalog();
    renderCart();
    applyChannelLayout(getActiveChannel(), true);
    setMobileTab('catalog', { skipScroll: true });
    syncStickyOffsets();
    requestAnimationFrame(syncStickyOffsets);
    window.addEventListener('resize', syncStickyOffsets);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(syncStickyOffsets).catch(() => {});
    }
    document.dispatchEvent(new CustomEvent('app:rolechange', { detail: { role: window.AppSession ? window.AppSession.getRole() : 'admin' } }));

    // Auto-sync POS catalog when another tab edits products, records purchases, or edits/refunds orders
    window.addEventListener('storage', async (e) => {
      if (e.key === 'pos_held_carts_v1') {
        heldCarts = await HoldStore.getAll();
        updateHeldBadge();
        if (els.heldModal.classList.contains('open')) renderHeldModal();
        return;
      }
      if (e.key === 'pos_channel_v1') {
        const channel = getActiveChannel();
        const select = document.getElementById('channelSelect');
        if (select) select.value = channel;
        closeModal('paymentModal');
        applyChannelLayout(channel, true);
        return;
      }
      if (e.key !== 'pos_products_v3') return;
      const before = calculateTotals();
      products = await ProductStore.getAll();
      const after = calculateTotals();
      if (cart.length && (after.detailedItems.length !== cart.length ||
          after.detailedItems.some((it, i) => it.rate !== before.detailedItems[i]?.rate || it.qty > it.availStock))) {
        closeModal('paymentModal');
        cart = cart.filter(ci => getStockInfo(ci.productId, ci.variantId).product);
        showToast('လက်ကျန် သို့မဟုတ် ဈေးနှုန်းပြောင်းထားပါသည်။ ဈေးခြင်းကို စစ်ဆေးပါ။');
      }
      updateCategoryOptions();
      renderCatalog();
      renderCart();
      if (els.variantModal?.classList.contains('open') && activeVariantProduct) {
        renderVariantPickerList();
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
