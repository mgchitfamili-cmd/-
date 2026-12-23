/**
 * =========================================================
 * SETTINGS PAGE CONTROLLER (settings.js)
 * Manages:
 *  - Shop Info, Shop Logo Upload & Receipt Preview
 *  - Printer Setting (System / Bluetooth / USB, Select Printer, Auto Print, Paper Size, Copies, Test Print)
 *  - Owner PIN Security (Set / Change / Remove)
 *  - Alerts & Display (Overdue Days, Expiry Warn Days, Light/Dark Theme)
 *  - Lists Manager (Carriers, Cities, Expense Categories)
 * =========================================================
 */
(function () {
  'use strict';

  let currentSettings = null;
  let draftLogoDataUrl = '';
    let activePaperSize = '80mm';
  let activePrintCopies = 1;
  let activePosLayout = 'normal';
  let activeColorTheme = 'green';
  let activeTheme = 'light';
  let activeListTab = 'carriers'; // 'carriers' | 'cities' | 'expCats'
  let rcptStyle = {
    logoSize: 64,
    headerSize: 16,
    headerBold: true,
    bodySize: 13,
    bodyBold: false,
    totalSize: 16,
    totalBold: true,
    footerSize: 12,
    footerBold: false
  };
  const FONT_BOUNDS = {
    header: [12, 26],
    body: [10, 20],
    total: [12, 24],
    footer: [10, 18]
  };
  let toastTimer = null;

  const LIST_META = {
    carriers: {
      label: 'Delivery ကုမ္ပဏီ',
      placeholder: 'ဥပမာ- Royal Express, Ninja Van...'
    },
    cities: {
      label: 'ပို့ရန်မြို့',
      placeholder: 'ဥပမာ- ရန်ကုန်၊ မန္တလေး...'
    },
    expCats: {
      label: 'အသုံးစရိတ်အမျိုးအစား',
      placeholder: 'ဥပမာ- ကားဆီခ၊ ထုပ်ပိုးပစ္စည်း...'
    }
  };

  const PRINTER_TYPE_LABEL = {
    browser: 'System',
    bluetooth: 'BT',
    usb: 'USB'
  };

  const els = {
    lockedCard: document.getElementById('settingsLockedCard'),
    btnUnlockSettings: document.getElementById('btnUnlockSettings'),
    settingsContent: document.getElementById('settingsContent'),

    // Shop & Logo
    shopForm: document.getElementById('shopSettingsForm'),
    shopLogoPreview: document.getElementById('shopLogoPreview'),
    inputShopLogoFile: document.getElementById('inputShopLogoFile'),
    btnRemoveShopLogo: document.getElementById('btnRemoveShopLogo'),
    chkShowLogoOnReceipt: document.getElementById('chkShowLogoOnReceipt'),
    setShopName: document.getElementById('setShopName'),
    setShopSub: document.getElementById('setShopSub'),
    setShopPhone: document.getElementById('setShopPhone'),
    setShopAddress: document.getElementById('setShopAddress'),
    setReceiptFooter: document.getElementById('setReceiptFooter'),
    btnResetReceiptStyle: document.getElementById('btnResetReceiptStyle'),
    rangeReceiptLogoSize: document.getElementById('rangeReceiptLogoSize'),
    txtReceiptLogoSize: document.getElementById('txtReceiptLogoSize'),
    txtFontHeader: document.getElementById('txtFontHeader'),
    txtFontBody: document.getElementById('txtFontBody'),
    txtFontTotal: document.getElementById('txtFontTotal'),
    txtFontFooter: document.getElementById('txtFontFooter'),
    btnBoldHeader: document.getElementById('btnBoldHeader'),
    btnBoldBody: document.getElementById('btnBoldBody'),
    btnBoldTotal: document.getElementById('btnBoldTotal'),
    btnBoldFooter: document.getElementById('btnBoldFooter'),
    receiptLivePreview: document.getElementById('receiptLivePreview'),

    // Printer Setting
    printerStatusPill: document.getElementById('printerStatusPill'),
    printerStatusText: document.getElementById('printerStatusText'),
    printerTypeSegment: document.getElementById('printerTypeSegment'),
    printerTypeHint: document.getElementById('printerTypeHint'),
    txtActivePrinterName: document.getElementById('txtActivePrinterName'),
    btnConnectPrinter: document.getElementById('btnConnectPrinter'),
    btnDisconnectPrinter: document.getElementById('btnDisconnectPrinter'),
    btnTestPrint: document.getElementById('btnTestPrint'),
    selectSavedPrinter: document.getElementById('selectSavedPrinter'),
    savedPrintersWrap: document.getElementById('savedPrintersWrap'),
    addPrinterManualForm: document.getElementById('addPrinterManualForm'),
    inputManualPrinterName: document.getElementById('inputManualPrinterName'),
    paperSizeSegment: document.getElementById('paperSizeSegment'),
    printCopiesSegment: document.getElementById('printCopiesSegment'),
    toggleAutoPrint: document.getElementById('toggleAutoPrint'),
    toggleReceiptPrompt: document.getElementById('toggleReceiptPrompt'),
    deliPrinterStatusPill: document.getElementById('deliPrinterStatusPill'),
    deliPrinterStatusText: document.getElementById('deliPrinterStatusText'),
    deliPrinterTypeSegment: document.getElementById('deliPrinterTypeSegment'),
    deliPaperSizeSegment: document.getElementById('deliPaperSizeSegment'),
    deliCopiesSegment: document.getElementById('deliCopiesSegment'),
    toggleDeliPrompt: document.getElementById('toggleDeliPrompt'),
    chkDeliShowShop: document.getElementById('chkDeliShowShop'),
    chkDeliShowItems: document.getElementById('chkDeliShowItems'),
    txtDeliPrinterName: document.getElementById('txtDeliPrinterName'),
    btnTestDeliSticker: document.getElementById('btnTestDeliSticker'),

    // PIN
    pinForm: document.getElementById('pinSettingsForm'),
    pinStatusPill: document.getElementById('pinStatusPill'),
    pinStatusText: document.getElementById('pinStatusText'),
    currentPinGroup: document.getElementById('currentPinGroup'),
    setCurrentPin: document.getElementById('setCurrentPin'),
    setNewPin: document.getElementById('setNewPin'),
    setConfirmPin: document.getElementById('setConfirmPin'),
    btnRemovePin: document.getElementById('btnRemovePin'),
    btnSavePin: document.getElementById('btnSavePin'),

    // Alerts & Display
    alertsDisplayForm: document.getElementById('alertsDisplayForm'),
    posLayoutSegment: document.getElementById('posLayoutSegment'),
    colorThemeSegment: document.getElementById('colorThemeSegment'),
    themeSegment: document.getElementById('themeSegment'),
    toggleLiquidGlass: document.getElementById('toggleLiquidGlass'),
    setDeliOverdueDays: document.getElementById('setDeliOverdueDays'),
    setExpiryWarnDays: document.getElementById('setExpiryWarnDays'),

    // Lists Manager
    listTabs: document.getElementById('listManagerTabs'),
    listAddForm: document.getElementById('listAddForm'),
    inputListItemName: document.getElementById('inputListItemName'),
    managedTagsWrap: document.getElementById('managedTagsWrap'),
    managedListCount: document.getElementById('managedListCount'),
    btnResetActiveList: document.getElementById('btnResetActiveList'),

    toast: document.getElementById('toast')
  };

  /* =======================================================
     HELPERS
     ======================================================= */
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
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2500);
  }

  function compressLogoFile(file, maxDim = 240) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          // Preserve PNG transparency if PNG/WebP, otherwise compact JPEG
          const isPng = /png|webp|svg/i.test(file.type || '');
          const dataUrl = isPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
          resolve(dataUrl);
        };
        img.onerror = () => reject(new Error('ပုံဖတ်မရပါ'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('ဖိုင်ဖတ်မရပါ'));
      reader.readAsDataURL(file);
    });
  }

  /* =======================================================
     STAFF LOCK GUARD
     ======================================================= */
  function syncAccessLock() {
    const isStaff = window.AppSession && window.AppSession.getRole() === 'staff';
    const hasPin = Boolean(currentSettings && currentSettings.ownerPin);
    const locked = isStaff && hasPin;

    els.lockedCard?.classList.toggle('hidden', !locked);
    els.settingsContent?.classList.toggle('hidden', locked);
  }

  /* =======================================================
     1. SHOP INFO, LOGO & RECEIPT PREVIEW
     ======================================================= */
  function renderLogoPreview() {
    if (draftLogoDataUrl) {
      els.shopLogoPreview.innerHTML = `<img src="${draftLogoDataUrl}" alt="Shop Logo" />`;
      els.shopLogoPreview.classList.add('has-img');
      els.btnRemoveShopLogo.classList.remove('hidden');
    } else {
      els.shopLogoPreview.innerHTML = '<span>Logo မရှိ</span>';
      els.shopLogoPreview.classList.remove('has-img');
      els.btnRemoveShopLogo.classList.add('hidden');
    }
  }

  function syncReceiptStyleUI() {
    if (els.rangeReceiptLogoSize) els.rangeReceiptLogoSize.value = rcptStyle.logoSize;
    if (els.txtReceiptLogoSize) els.txtReceiptLogoSize.textContent = `${rcptStyle.logoSize}px`;
    if (els.txtFontHeader) els.txtFontHeader.textContent = `${rcptStyle.headerSize}px`;
    if (els.txtFontBody) els.txtFontBody.textContent = `${rcptStyle.bodySize}px`;
    if (els.txtFontTotal) els.txtFontTotal.textContent = `${rcptStyle.totalSize}px`;
    if (els.txtFontFooter) els.txtFontFooter.textContent = `${rcptStyle.footerSize}px`;

    els.btnBoldHeader?.classList.toggle('active', Boolean(rcptStyle.headerBold));
    els.btnBoldBody?.classList.toggle('active', Boolean(rcptStyle.bodyBold));
    els.btnBoldTotal?.classList.toggle('active', Boolean(rcptStyle.totalBold));
    els.btnBoldFooter?.classList.toggle('active', Boolean(rcptStyle.footerBold));
  }

  function renderReceiptPreview() {
    const name = els.setShopName.value.trim() || SettingsStore.DEFAULTS.shopName;
    const phone = els.setShopPhone.value.trim();
    const addr = els.setShopAddress.value.trim();
    const footer = els.setReceiptFooter.value.trim();
    const showLogo = Boolean(draftLogoDataUrl && els.chkShowLogoOnReceipt.checked);

    const headStyle = `font-size:${rcptStyle.headerSize}px;font-weight:${rcptStyle.headerBold ? 700 : 400};`;
    const bodyStyle = `font-size:${rcptStyle.bodySize}px;font-weight:${rcptStyle.bodyBold ? 700 : 400};`;
    const metaStyle = `font-size:${Math.max(10, rcptStyle.bodySize - 1)}px;font-weight:${rcptStyle.bodyBold ? 600 : 400};`;
    const totalStyle = `font-size:${rcptStyle.totalSize}px;font-weight:${rcptStyle.totalBold ? 700 : 500};`;
    const footStyle = `font-size:${rcptStyle.footerSize}px;font-weight:${rcptStyle.footerBold ? 700 : 400};`;
    const logoStyle = `max-width:${rcptStyle.logoSize}px;max-height:${rcptStyle.logoSize}px;`;

    els.receiptLivePreview.innerHTML = `
      <div class="rp-badge">ဘောင်ချာ နမူနာ (${activePaperSize})</div>
      <div class="rp-paper paper-${activePaperSize}">
        ${showLogo ? `<img src="${draftLogoDataUrl}" class="rp-logo" style="${logoStyle}" alt="Logo" />` : ''}
        <div class="rp-shop-name" style="${headStyle}">${escapeHtml(name)}</div>
        ${addr ? `<div class="rp-shop-meta" style="${metaStyle}">${escapeHtml(addr)}</div>` : ''}
        ${phone ? `<div class="rp-shop-meta" style="${metaStyle}">Ph: ${escapeHtml(phone)}</div>` : ''}
        <div class="rp-dash"></div>
        <div class="rp-row" style="${bodyStyle}"><span>ပုဇွန်ခြောက် (10 သား) × 1</span><span>10,000</span></div>
        <div class="rp-dash"></div>
        <div class="rp-row rp-total" style="${totalStyle}"><span>စုစုပေါင်း</span><span>MMK 10,000.00</span></div>
        ${footer ? `<div class="rp-footer" style="${footStyle}">${escapeHtml(footer)}</div>` : ''}
      </div>
    `;
  }

  function populateShopForm() {
    draftLogoDataUrl = currentSettings.shopLogo || '';
    els.chkShowLogoOnReceipt.checked = currentSettings.showLogoOnReceipt !== false;
    els.setShopName.value = currentSettings.shopName || '';
    els.setShopSub.value = currentSettings.shopSub || '';
    els.setShopPhone.value = currentSettings.shopPhone || '';
    els.setShopAddress.value = currentSettings.shopAddress || '';
    els.setReceiptFooter.value = currentSettings.receiptFooter || '';
    rcptStyle = {
      logoSize: Number(currentSettings.receiptLogoSize) || 64,
      headerSize: Number(currentSettings.receiptHeaderSize) || 16,
      headerBold: currentSettings.receiptHeaderBold !== false,
      bodySize: Number(currentSettings.receiptBodySize) || 13,
      bodyBold: Boolean(currentSettings.receiptBodyBold),
      totalSize: Number(currentSettings.receiptTotalSize) || 16,
      totalBold: currentSettings.receiptTotalBold !== false,
      footerSize: Number(currentSettings.receiptFooterSize) || 12,
      footerBold: Boolean(currentSettings.receiptFooterBold)
    };
    renderLogoPreview();
    syncReceiptStyleUI();
    renderReceiptPreview();
  }

  /* =======================================================
     2. PRINTER SETTING UI
     ======================================================= */
  function syncPrinterUI() {
    const type = currentSettings.printerType || 'browser';
    const caps = window.PosPrinter ? PosPrinter.getCapabilities() : { bluetooth: false, usb: false };
    const status = window.PosPrinter ? PosPrinter.getStatus() : { type, connected: type === 'browser', deviceName: currentSettings.printerName };

    // Mode segment buttons
    els.printerTypeSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.ptype === type);
    });

    // Status pill & hint
    els.printerStatusPill.classList.remove('status-ok', 'status-low', 'status-out');
    if (type === 'browser') {
      els.printerStatusPill.classList.add('status-ok');
      els.printerStatusText.textContent = 'System Print အသင့်';
      els.printerTypeHint.textContent = 'ဖုန်း / iPad AirPrint / Windows-Mac စနစ်ထဲက Printer ဖြင့် Print ထုတ်မည်';
      els.btnConnectPrinter.classList.add('hidden');
      els.btnDisconnectPrinter.classList.add('hidden');
    } else if (type === 'bluetooth') {
      els.btnConnectPrinter.classList.remove('hidden');
      els.btnConnectPrinter.textContent = status.connected ? 'Bluetooth ပြန်ချိတ်မည်' : 'Bluetooth Printer ချိတ်မည်';
      els.btnDisconnectPrinter.classList.toggle('hidden', !status.connected);
      if (status.connected) {
        els.printerStatusPill.classList.add('status-ok');
        els.printerStatusText.textContent = 'ချိတ်ဆက်ပြီး ✓';
      } else {
        els.printerStatusPill.classList.add('status-low');
        els.printerStatusText.textContent = 'မချိတ်ရသေး';
      }
      els.printerTypeHint.textContent = caps.bluetooth
        ? 'BLE Thermal Printer ကို တိုက်ရိုက်ချိတ်ပြီး မြန်မာစာ + Logo ပါ Print ထုတ်နိုင်သည်'
        : '⚠️ ဒီ Browser မှာ Bluetooth တိုက်ရိုက်ချိတ်မရပါ (Android/PC Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)';
    } else {
      els.btnConnectPrinter.classList.remove('hidden');
      els.btnConnectPrinter.textContent = status.connected ? 'USB ပြန်ချိတ်မည်' : 'USB Printer ချိတ်မည်';
      els.btnDisconnectPrinter.classList.toggle('hidden', !status.connected);
      if (status.connected) {
        els.printerStatusPill.classList.add('status-ok');
        els.printerStatusText.textContent = 'ချိတ်ဆက်ပြီး ✓';
      } else {
        els.printerStatusPill.classList.add('status-low');
        els.printerStatusText.textContent = 'မချိတ်ရသေး';
      }
      els.printerTypeHint.textContent = caps.usb
        ? 'USB Thermal Printer ကို ကြိုးချိတ်ပြီး တိုက်ရိုက် Print ထုတ်နိုင်သည်'
        : '⚠️ ဒီ Browser မှာ USB တိုက်ရိုက်ချိတ်မရပါ (PC/Android Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)';
    }

    els.txtActivePrinterName.textContent = status.deviceName || currentSettings.printerName || 'System / Browser Print';

    // Saved printers dropdown & removable chips
    const saved = Array.isArray(currentSettings.savedPrinters) ? currentSettings.savedPrinters : [];
    els.selectSavedPrinter.innerHTML =
      '<option value="">System / Default Printer</option>' +
      saved.map(p => {
        const tag = PRINTER_TYPE_LABEL[p.type] || 'System';
        return `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${tag} · ${p.paperSize})</option>`;
      }).join('');

    const matched = saved.find(p => p.type === type && p.name.toLowerCase() === (currentSettings.printerName || '').toLowerCase());
    els.selectSavedPrinter.value = matched ? matched.id : '';

    if (saved.length) {
      els.savedPrintersWrap.innerHTML = saved.map(p => {
        const isActive = matched && matched.id === p.id;
        const tag = PRINTER_TYPE_LABEL[p.type] || 'System';
        return `
          <span class="managed-tag-chip ${isActive ? 'is-active-printer' : ''}" data-pick-printer="${escapeHtml(p.id)}">
            <span>${escapeHtml(p.name)} <small>(${tag})</small></span>
            <button type="button" class="managed-tag-rm" data-rm-printer="${escapeHtml(p.id)}" title="ဖယ်ရန်">&times;</button>
          </span>
        `;
      }).join('');
    } else {
      els.savedPrintersWrap.innerHTML = '';
    }

    // Paper size, Copies, Auto Print
    activePaperSize = currentSettings.paperSize || '80mm';
    activePrintCopies = Number(currentSettings.printCopies) === 2 ? 2 : 1;

    els.paperSizeSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.paper === activePaperSize);
    });
    els.printCopiesSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.copies) === activePrintCopies);
    });
    if (els.toggleAutoPrint) {
      els.toggleAutoPrint.checked = Boolean(currentSettings.autoPrint);
    }
    if (els.toggleReceiptPrompt) {
      els.toggleReceiptPrompt.checked = currentSettings.receiptPromptEveryTime !== false;
    }

    // Printer B (Delivery Sticker ESC/POS) UI
    const dType = currentSettings.deliPrinterType || '';
    const dPaper = currentSettings.deliPaperSize === '58mm' ? '58mm' : '80mm';
    const dCopies = Number(currentSettings.deliStickerCopies) === 2 ? 2 : 1;
    els.deliPrinterTypeSegment?.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.dptype === dType);
    });
    els.deliPaperSizeSegment?.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.dpaper === dPaper);
    });
    els.deliCopiesSegment?.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.dcopies) === dCopies);
    });
    if (els.toggleDeliPrompt) els.toggleDeliPrompt.checked = currentSettings.deliPromptEveryTime !== false;
    if (els.chkDeliShowShop) els.chkDeliShowShop.checked = currentSettings.deliStickerShowShop !== false;
    if (els.chkDeliShowItems) els.chkDeliShowItems.checked = Boolean(currentSettings.deliStickerShowItems);
    if (els.deliPrinterStatusText) {
      els.deliPrinterStatusText.textContent = dType === 'bluetooth' ? 'Bluetooth' : dType === 'usb' ? 'USB' : dType === 'browser' ? 'System' : 'A အတိုင်း';
    }
    if (els.txtDeliPrinterName) {
      const effectiveName = currentSettings.deliPrinterName || (dType ? `${dType} (Print နှိပ်မှရွေးမည်)` : 'Printer A အတိုင်း');
      els.txtDeliPrinterName.textContent = `လက်ရှိ: ${effectiveName}`;
    }
  }

  /* =======================================================
     3. OWNER PIN UI
     ======================================================= */
  function syncPinUI() {
    const hasPin = Boolean(currentSettings.ownerPin);
    els.pinStatusPill.classList.toggle('status-ok', hasPin);
    els.pinStatusPill.classList.toggle('status-low', !hasPin);
    els.pinStatusText.textContent = hasPin ? 'PIN ဖွင့်ထားသည်' : 'PIN မထားရသေး';

    els.currentPinGroup.classList.toggle('hidden', !hasPin);
    els.btnRemovePin.classList.toggle('hidden', !hasPin);
    els.btnSavePin.textContent = hasPin ? 'PIN ပြောင်းမည်' : 'PIN သတ်မှတ်မည်';

    els.setCurrentPin.value = '';
    els.setNewPin.value = '';
    els.setConfirmPin.value = '';
  }

  /* =======================================================
     4. ALERTS & DISPLAY UI
     ======================================================= */
  function syncColorThemeSegmentUI() {
    els.colorThemeSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.colorTheme === activeColorTheme);
    });
  }

  function syncThemeSegmentUI() {
    els.themeSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === activeTheme);
    });
  }

  function syncPosLayoutSegmentUI() {
    els.posLayoutSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.posLayout === activePosLayout);
    });
  }

  function populateAlertsForm() {
    activePosLayout = currentSettings.posItemLayout || 'normal';
    activeColorTheme = currentSettings.colorTheme || 'green';
    activeTheme = currentSettings.theme || 'light';
    els.setDeliOverdueDays.value = currentSettings.deliOverdueDays || 7;
    els.setExpiryWarnDays.value = currentSettings.expiryWarnDays || 30;
    syncPosLayoutSegmentUI();
    syncColorThemeSegmentUI();
    syncThemeSegmentUI();
    if (els.toggleLiquidGlass) els.toggleLiquidGlass.checked = Boolean(currentSettings.liquidGlass);
  }

  /* =======================================================
     5. LISTS MANAGER (Carriers / Cities / Expense Categories)
     ======================================================= */
  async function getActiveListItems() {
    if (activeListTab === 'carriers') return DeliveryStore.getCarriers();
    if (activeListTab === 'cities') return DeliveryStore.getCities();
    return ExpenseStore.getCategories();
  }

  async function renderManagedList() {
    els.listTabs.querySelectorAll('.dash-ch-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.listTab === activeListTab);
    });

    const meta = LIST_META[activeListTab];
    els.inputListItemName.placeholder = meta.placeholder;

    const items = await getActiveListItems();
    els.managedListCount.textContent = `${meta.label} ${items.length} ခု`;

    if (!items.length) {
      els.managedTagsWrap.innerHTML = '<div class="tier-empty">စာရင်း မရှိသေးပါ။</div>';
      return;
    }

    els.managedTagsWrap.innerHTML = items.map(name => `
      <span class="managed-tag-chip">
        <span>${escapeHtml(name)}</span>
        <button type="button" class="managed-tag-rm" data-rm-name="${escapeHtml(name)}" title="ဖျက်ရန်">&times;</button>
      </span>
    `).join('');
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function bindEvents() {
    els.btnUnlockSettings?.addEventListener('click', () => {
      window.AppSession?.requestAdminUnlock(() => {
        syncAccessLock();
      });
    });

    document.addEventListener('app:rolechange', syncAccessLock);
    document.addEventListener('app:printerstatus', async () => {
      currentSettings = await SettingsStore.get();
      syncPrinterUI();
    });

    // 1. Shop Logo upload / remove / receipt toggle
    els.inputShopLogoFile?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        draftLogoDataUrl = await compressLogoFile(file, 240);
        renderLogoPreview();
        renderReceiptPreview();
        currentSettings = await SettingsStore.save({
          shopLogo: draftLogoDataUrl,
          showLogoOnReceipt: els.chkShowLogoOnReceipt.checked
        });
        showToast('ဆိုင် Logo တင်ပြီးပါပြီ');
      } catch (err) {
        showToast(err?.message || 'Logo တင်မရပါ');
      }
      els.inputShopLogoFile.value = '';
    });

    els.btnRemoveShopLogo?.addEventListener('click', async () => {
      draftLogoDataUrl = '';
      renderLogoPreview();
      renderReceiptPreview();
      currentSettings = await SettingsStore.save({ shopLogo: '' });
      showToast('ဆိုင် Logo ဖျက်လိုက်ပါပြီ');
    });

    els.chkShowLogoOnReceipt?.addEventListener('change', async () => {
      renderReceiptPreview();
      currentSettings = await SettingsStore.save({
        showLogoOnReceipt: els.chkShowLogoOnReceipt.checked
      });
    });

    [els.setShopName, els.setShopPhone, els.setShopAddress, els.setReceiptFooter].forEach(inp => {
      inp?.addEventListener('input', renderReceiptPreview);
    });

    async function persistReceiptStyle() {
      currentSettings = await SettingsStore.save({
        receiptLogoSize: rcptStyle.logoSize,
        receiptHeaderSize: rcptStyle.headerSize,
        receiptHeaderBold: rcptStyle.headerBold,
        receiptBodySize: rcptStyle.bodySize,
        receiptBodyBold: rcptStyle.bodyBold,
        receiptTotalSize: rcptStyle.totalSize,
        receiptTotalBold: rcptStyle.totalBold,
        receiptFooterSize: rcptStyle.footerSize,
        receiptFooterBold: rcptStyle.footerBold
      });
    }

    els.rangeReceiptLogoSize?.addEventListener('input', () => {
      rcptStyle.logoSize = Number(els.rangeReceiptLogoSize.value) || 64;
      syncReceiptStyleUI();
      renderReceiptPreview();
    });
    els.rangeReceiptLogoSize?.addEventListener('change', persistReceiptStyle);

    els.shopForm?.addEventListener('click', async (e) => {
      const stepBtn = e.target.closest('[data-fstep]');
      if (stepBtn) {
        const key = stepBtn.dataset.fstep;
        const delta = Number(stepBtn.dataset.delta) || 0;
        const bounds = FONT_BOUNDS[key];
        const field = `${key}Size`;
        if (bounds && rcptStyle[field] !== undefined) {
          rcptStyle[field] = Math.max(bounds[0], Math.min(bounds[1], rcptStyle[field] + delta));
          syncReceiptStyleUI();
          renderReceiptPreview();
          await persistReceiptStyle();
        }
        return;
      }

      const boldBtn = e.target.closest('[data-fbold]');
      if (boldBtn) {
        const key = boldBtn.dataset.fbold;
        const field = `${key}Bold`;
        if (rcptStyle[field] !== undefined) {
          rcptStyle[field] = !rcptStyle[field];
          syncReceiptStyleUI();
          renderReceiptPreview();
          await persistReceiptStyle();
        }
      }
    });

    els.btnResetReceiptStyle?.addEventListener('click', async () => {
      const d = SettingsStore.DEFAULTS;
      rcptStyle = {
        logoSize: d.receiptLogoSize,
        headerSize: d.receiptHeaderSize,
        headerBold: d.receiptHeaderBold,
        bodySize: d.receiptBodySize,
        bodyBold: d.receiptBodyBold,
        totalSize: d.receiptTotalSize,
        totalBold: d.receiptTotalBold,
        footerSize: d.receiptFooterSize,
        footerBold: d.receiptFooterBold
      };
      syncReceiptStyleUI();
      renderReceiptPreview();
      await persistReceiptStyle();
      showToast('ဘောင်ချာ Logo နှင့် စာလုံးအရွယ်အစား မူလအတိုင်း ပြန်ထားပြီးပါပြီ');
    });

    els.shopForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      currentSettings = await SettingsStore.save({
        shopName: els.setShopName.value.trim(),
        shopSub: els.setShopSub.value.trim(),
        shopLogo: draftLogoDataUrl,
        showLogoOnReceipt: els.chkShowLogoOnReceipt.checked,
        receiptLogoSize: rcptStyle.logoSize,
        receiptHeaderSize: rcptStyle.headerSize,
        receiptHeaderBold: rcptStyle.headerBold,
        receiptBodySize: rcptStyle.bodySize,
        receiptBodyBold: rcptStyle.bodyBold,
        receiptTotalSize: rcptStyle.totalSize,
        receiptTotalBold: rcptStyle.totalBold,
        receiptFooterSize: rcptStyle.footerSize,
        receiptFooterBold: rcptStyle.footerBold,
        shopPhone: els.setShopPhone.value.trim(),
        shopAddress: els.setShopAddress.value.trim(),
        receiptFooter: els.setReceiptFooter.value.trim()
      });
      populateShopForm();
      showToast('ဆိုင်အချက်အလက်နှင့် ဘောင်ချာပုံစံ သိမ်းဆည်းပြီးပါပြီ');
    });

    // 2. Printer Setting Events
    els.printerTypeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      const nextType = btn.dataset.ptype;
      currentSettings = await SettingsStore.save({ printerType: nextType });
      syncPrinterUI();
    });

    els.btnConnectPrinter?.addEventListener('click', async () => {
      if (!window.PosPrinter) return;
      const type = currentSettings.printerType;
      try {
        const name = type === 'bluetooth'
          ? await PosPrinter.connectBluetooth()
          : await PosPrinter.connectUsb();
        currentSettings = await SettingsStore.get();
        syncPrinterUI();
        showToast(`"${name}" ချိတ်ဆက်ပြီးပါပြီ`);
      } catch (err) {
        if (err && err.name === 'NotFoundError') return; // user closed picker
        showToast(err?.message || 'Printer ချိတ်ဆက်မရပါ');
      }
    });

    els.btnDisconnectPrinter?.addEventListener('click', async () => {
      if (!window.PosPrinter) return;
      await PosPrinter.disconnect();
      syncPrinterUI();
      showToast('Printer ချိတ်ဆက်မှု ဖြုတ်လိုက်ပါပြီ');
    });

    els.btnTestPrint?.addEventListener('click', async () => {
      if (!window.PosPrinter) {
        window.print();
        return;
      }
      try {
        const res = await PosPrinter.testPrint();
        if (res && (res.mode === 'bluetooth' || res.mode === 'usb')) {
          showToast('စမ်းသပ် Print ထုတ်ပြီးပါပြီ');
        }
      } catch (err) {
        showToast(err?.message || 'စမ်းသပ် Print မအောင်မြင်ပါ');
      }
    });

    els.selectSavedPrinter?.addEventListener('change', async () => {
      const pickedId = els.selectSavedPrinter.value;
      const saved = currentSettings.savedPrinters || [];
      if (!pickedId) {
        currentSettings = await SettingsStore.save({
          printerType: 'browser',
          printerName: ''
        });
      } else {
        const found = saved.find(p => p.id === pickedId);
        if (found) {
          currentSettings = await SettingsStore.save({
            printerType: found.type,
            printerName: found.name,
            paperSize: found.paperSize
          });
        }
      }
      syncPrinterUI();
      renderReceiptPreview();
      showToast('Printer ရွေးချယ်ပြီးပါပြီ');
    });

    els.savedPrintersWrap?.addEventListener('click', async (e) => {
      const rmBtn = e.target.closest('[data-rm-printer]');
      if (rmBtn) {
        const id = rmBtn.dataset.rmPrinter;
        const nextList = (currentSettings.savedPrinters || []).filter(p => p.id !== id);
        const removed = (currentSettings.savedPrinters || []).find(p => p.id === id);
        const patch = { savedPrinters: nextList };
        if (removed && removed.name === currentSettings.printerName) {
          patch.printerName = '';
        }
        currentSettings = await SettingsStore.save(patch);
        syncPrinterUI();
        showToast('Printer စာရင်းမှ ဖယ်ရှားပြီးပါပြီ');
        return;
      }

      const chip = e.target.closest('[data-pick-printer]');
      if (chip) {
        const found = (currentSettings.savedPrinters || []).find(p => p.id === chip.dataset.pickPrinter);
        if (found) {
          currentSettings = await SettingsStore.save({
            printerType: found.type,
            printerName: found.name,
            paperSize: found.paperSize
          });
          syncPrinterUI();
          renderReceiptPreview();
          showToast(`"${found.name}" ရွေးပြီးပါပြီ`);
        }
      }
    });

    els.addPrinterManualForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = els.inputManualPrinterName.value.trim();
      if (!name) {
        els.inputManualPrinterName.focus();
        return;
      }
      const list = Array.isArray(currentSettings.savedPrinters) ? [...currentSettings.savedPrinters] : [];
      list.unshift({
        id: 'prn_' + Date.now().toString(36),
        name,
        type: currentSettings.printerType || 'browser',
        paperSize: activePaperSize
      });
      currentSettings = await SettingsStore.save({
        printerName: name,
        savedPrinters: list
      });
      els.inputManualPrinterName.value = '';
      syncPrinterUI();
      showToast(`"${name}" Printer စာရင်းထဲ သိမ်းပြီးပါပြီ`);
    });

    els.paperSizeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activePaperSize = btn.dataset.paper;
      currentSettings = await SettingsStore.save({ paperSize: activePaperSize });
      syncPrinterUI();
      renderReceiptPreview();
      showToast(`စက္ကူဆိုဒ် ${activePaperSize} ပြောင်းပြီးပါပြီ`);
    });

    els.printCopiesSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activePrintCopies = Number(btn.dataset.copies) === 2 ? 2 : 1;
      currentSettings = await SettingsStore.save({ printCopies: activePrintCopies });
      syncPrinterUI();
      showToast(`Print စောင်ရေ ${activePrintCopies} စောင် သတ်မှတ်ပြီးပါပြီ`);
    });

    els.toggleAutoPrint?.addEventListener('change', async () => {
      const next = Boolean(els.toggleAutoPrint.checked);
      currentSettings = await SettingsStore.save({ autoPrint: next });
      showToast(next ? 'Auto Print ဖွင့်ထားပြီးပါပြီ' : 'Auto Print ပိတ်ထားပြီးပါပြီ');
    });

    els.toggleReceiptPrompt?.addEventListener('change', async () => {
      const next = Boolean(els.toggleReceiptPrompt.checked);
      currentSettings = await SettingsStore.save({ receiptPromptEveryTime: next });
      showToast(next ? 'ဘောင်ချာ Print နှိပ်တိုင်း Printer A ရွေးခိုင်းပါမည်' : 'Printer A ကို ချိတ်ထားသည့်အတိုင်း ဆက်သုံးပါမည်');
    });

    els.deliPrinterTypeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      currentSettings = await SettingsStore.save({ deliPrinterType: btn.dataset.dptype });
      syncPrinterUI();
    });

    els.deliPaperSizeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      currentSettings = await SettingsStore.save({ deliPaperSize: btn.dataset.dpaper === '58mm' ? '58mm' : '80mm' });
      syncPrinterUI();
      showToast(`Delivery Sticker ဆိုဒ် ${currentSettings.deliPaperSize} သတ်မှတ်ပြီးပါပြီ`);
    });

    els.deliCopiesSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      currentSettings = await SettingsStore.save({ deliStickerCopies: Number(btn.dataset.dcopies) === 2 ? 2 : 1 });
      syncPrinterUI();
    });

    els.toggleDeliPrompt?.addEventListener('change', async () => {
      const next = Boolean(els.toggleDeliPrompt.checked);
      currentSettings = await SettingsStore.save({ deliPromptEveryTime: next });
      showToast(next ? 'Sticker Print နှိပ်တိုင်း Printer B ရွေးခိုင်းပါမည်' : 'Printer B ကို ချိတ်ထားသည့်အတိုင်း ဆက်သုံးပါမည်');
    });

    [els.chkDeliShowShop, els.chkDeliShowItems].forEach(chk => {
      chk?.addEventListener('change', async () => {
        currentSettings = await SettingsStore.save({
          deliStickerShowShop: Boolean(els.chkDeliShowShop?.checked),
          deliStickerShowItems: Boolean(els.chkDeliShowItems?.checked)
        });
      });
    });

    els.btnTestDeliSticker?.addEventListener('click', async () => {
      if (!window.PosPrinter) return;
      try {
        const res = await PosPrinter.testDeliveryStickerPrint();
        if (res && res.mode === 'canceled') return;
        if (res && (res.mode === 'bluetooth' || res.mode === 'usb')) {
          currentSettings = await SettingsStore.get();
          syncPrinterUI();
          showToast('စမ်းသပ် Delivery Sticker Print ထုတ်ပြီးပါပြီ');
        }
      } catch (err) {
        showToast(err?.message || 'စမ်းသပ် Sticker Print မအောင်မြင်ပါ');
      }
    });

    // 3. Owner PIN submit + remove
    els.pinForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const hasPin = Boolean(currentSettings.ownerPin);
      const cur = els.setCurrentPin.value.replace(/\D/g, '');
      const next = els.setNewPin.value.replace(/\D/g, '');
      const confirmPin = els.setConfirmPin.value.replace(/\D/g, '');

      if (hasPin && cur !== currentSettings.ownerPin) {
        showToast('လက်ရှိ Owner PIN မှားနေပါသည်');
        els.setCurrentPin.focus();
        return;
      }

      if (next.length < 4 || next.length > 6) {
        showToast('PIN ကို ဂဏန်း ၄ လုံးမှ ၆ လုံးအတွင်း ထည့်ပါ');
        els.setNewPin.focus();
        return;
      }

      if (next !== confirmPin) {
        showToast('PIN ၂ ခု မတူညီပါ');
        els.setConfirmPin.focus();
        return;
      }

      currentSettings = await SettingsStore.save({ ownerPin: next });
      syncPinUI();
      showToast('Owner PIN သိမ်းဆည်းပြီးပါပြီ');
    });

    els.btnRemovePin?.addEventListener('click', async () => {
      const cur = els.setCurrentPin.value.replace(/\D/g, '');
      if (cur !== currentSettings.ownerPin) {
        showToast('PIN ဖြုတ်ရန် လက်ရှိ Owner PIN ကို အရင်ရိုက်ထည့်ပါ');
        els.setCurrentPin.focus();
        return;
      }
      if (!confirm('Owner PIN ကို ဖြုတ်မှာ သေချာပါသလား?')) return;
      currentSettings = await SettingsStore.save({ ownerPin: '' });
      syncPinUI();
      showToast('Owner PIN ဖြုတ်လိုက်ပါပြီ');
    });

    // 4. Alerts & Display
    els.posLayoutSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activePosLayout = btn.dataset.posLayout || 'normal';
      syncPosLayoutSegmentUI();
      currentSettings = await SettingsStore.save({ posItemLayout: activePosLayout });
      const lblMap = { normal: 'ပုံမှန်အကွက်', compact: 'အကွက်သေး', list: 'List ပုံစံ' };
      showToast(`POS ပစ္စည်းပြပုံစံ "${lblMap[activePosLayout] || activePosLayout}" ပြောင်းပြီးပါပြီ`);
    });

    els.colorThemeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activeColorTheme = btn.dataset.colorTheme === 'blue' ? 'blue' : 'green';
      syncColorThemeSegmentUI();
      currentSettings = await SettingsStore.save({ colorTheme: activeColorTheme });
      showToast(activeColorTheme === 'blue' ? 'Soft Blue Theme ပြောင်းပြီးပါပြီ' : 'Soft Green Theme ပြောင်းပြီးပါပြီ');
    });

    els.themeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activeTheme = btn.dataset.theme;
      syncThemeSegmentUI();
      currentSettings = await SettingsStore.save({ theme: activeTheme });
      showToast(activeTheme === 'dark' ? 'Dark Mode ပြောင်းပြီးပါပြီ' : 'Light Mode ပြောင်းပြီးပါပြီ');
    });

    els.toggleLiquidGlass?.addEventListener('change', async () => {
      const next = Boolean(els.toggleLiquidGlass.checked);
      currentSettings = await SettingsStore.save({ liquidGlass: next });
      showToast(next ? 'Liquid Glass Theme ဖွင့်ပြီးပါပြီ' : 'ပုံမှန် Theme ပြန်ပြောင်းပြီးပါပြီ');
    });

    els.alertsDisplayForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const overdue = Math.max(1, Math.min(90, Math.round(Number(els.setDeliOverdueDays.value) || 7)));
      const expiryWarn = Math.max(1, Math.min(365, Math.round(Number(els.setExpiryWarnDays.value) || 30)));
      currentSettings = await SettingsStore.save({
        deliOverdueDays: overdue,
        expiryWarnDays: expiryWarn,
        colorTheme: activeColorTheme,
        theme: activeTheme
      });
      populateAlertsForm();
      showToast('သတိပေးချက်နှင့် ပုံစံ သိမ်းဆည်းပြီးပါပြီ');
    });

    // 5. Lists Manager
    els.listTabs?.addEventListener('click', (e) => {
      const btn = e.target.closest('.dash-ch-tab');
      if (!btn) return;
      activeListTab = btn.dataset.listTab;
      els.inputListItemName.value = '';
      renderManagedList();
    });

    els.listAddForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = els.inputListItemName.value.trim();
      if (!val) {
        els.inputListItemName.focus();
        return;
      }
      if (activeListTab === 'carriers') await DeliveryStore.addCarrier(val);
      else if (activeListTab === 'cities') await DeliveryStore.addCity(val);
      else await ExpenseStore.addCategory(val);

      els.inputListItemName.value = '';
      await renderManagedList();
      showToast(`"${val}" ထည့်ပြီးပါပြီ`);
    });

    els.managedTagsWrap?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.managed-tag-rm');
      if (!btn) return;
      const name = btn.dataset.rmName;
      if (!name) return;

      if (activeListTab === 'carriers') await DeliveryStore.removeCarrier(name);
      else if (activeListTab === 'cities') await DeliveryStore.removeCity(name);
      else await ExpenseStore.removeCategory(name);

      await renderManagedList();
      showToast(`"${name}" ဖယ်ရှားပြီးပါပြီ`);
    });

    els.btnResetActiveList?.addEventListener('click', async () => {
      const label = LIST_META[activeListTab].label;
      if (!confirm(`${label} စာရင်းကို မူလစာရင်းအတိုင်း ပြန်ထားမလား?`)) return;
      if (activeListTab === 'carriers') await DeliveryStore.resetCarriers();
      else if (activeListTab === 'cities') await DeliveryStore.resetCities();
      else await ExpenseStore.resetCategories();

      await renderManagedList();
      showToast(`${label} မူလစာရင်း ပြန်ထားပြီးပါပြီ`);
    });
  }

  /* =======================================================
     INIT
     ======================================================= */
  async function init() {
    bindEvents();
    currentSettings = await SettingsStore.get();
    syncAccessLock();
    populateShopForm();
    syncPrinterUI();
    syncPinUI();
    populateAlertsForm();
    await renderManagedList();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
