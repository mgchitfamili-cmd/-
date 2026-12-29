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
  let activeSoundVolume = 'normal';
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

    // Printer Setting (Multi-Printer Pool)
    printerStatusPill: document.getElementById('printerStatusPill'),
    printerStatusText: document.getElementById('printerStatusText'),
    printerTypeHint: document.getElementById('printerTypeHint'),
    btnAddBtPrinter: document.getElementById('btnAddBtPrinter'),
    btnAddUsbPrinter: document.getElementById('btnAddUsbPrinter'),
    btnTestPrint: document.getElementById('btnTestPrint'),
    savedPrintersList: document.getElementById('savedPrintersList'),
    selectReceiptPrinter: document.getElementById('selectReceiptPrinter'),
    selectDeliPrinter: document.getElementById('selectDeliPrinter'),
    paperSizeSegment: document.getElementById('paperSizeSegment'),
    printCopiesSegment: document.getElementById('printCopiesSegment'),
    btSpeedSegment: document.getElementById('btSpeedSegment'),
    toggleAutoPrint: document.getElementById('toggleAutoPrint'),
    toggleReceiptPrompt: document.getElementById('toggleReceiptPrompt'),
    deliPrinterStatusPill: document.getElementById('deliPrinterStatusPill'),
    deliPrinterStatusText: document.getElementById('deliPrinterStatusText'),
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
    toggleSoundEnabled: document.getElementById('toggleSoundEnabled'),
    soundControlsBody: document.getElementById('soundControlsBody'),
    soundVolumeSegment: document.getElementById('soundVolumeSegment'),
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
    document.getElementById('backupPanel').classList.toggle('hidden', window.AppSession?.getRole() !== 'admin');
    document.getElementById('backupPinRow').classList.toggle('hidden', !hasPin);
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
     2. PRINTER SETTING UI (Multi-Printer Pool)
     ======================================================= */
  function syncPrinterUI() {
    const caps = window.PosPrinter ? PosPrinter.getCapabilities() : { bluetooth: false, usb: false };
    const pool = window.PosPrinter ? PosPrinter.getPrintersWithStatus() : [];
    const hwPrinters = pool.filter(p => p.type !== 'browser');
    const liveCount = hwPrinters.filter(p => p.connected).length;

    if (els.btnAddBtPrinter) {
      els.btnAddBtPrinter.disabled = !caps.bluetooth;
      els.btnAddBtPrinter.title = caps.bluetooth ? 'Bluetooth Printer အသစ်ရှာချိတ်မည်' : 'Android / PC Chrome မှာပဲ Bluetooth တိုက်ရိုက်ချိတ်နိုင်ပါသည်';
    }
    if (els.btnAddUsbPrinter) {
      els.btnAddUsbPrinter.disabled = !caps.usb;
      els.btnAddUsbPrinter.title = caps.usb ? 'USB Printer အသစ်ရှာချိတ်မည်' : 'PC / Android Chrome မှာပဲ USB တိုက်ရိုက်ချိတ်နိုင်ပါသည်';
    }

    // Header Status Pill
    els.printerStatusPill.classList.remove('status-ok', 'status-low', 'status-out');
    if (liveCount > 0) {
      els.printerStatusPill.classList.add('status-ok');
      els.printerStatusText.textContent = `ချိတ်ထားပြီး ${liveCount} / ${hwPrinters.length} လုံး`;
    } else if (hwPrinters.length > 0) {
      els.printerStatusPill.classList.add('status-low');
      els.printerStatusText.textContent = `သိမ်းထားပြီး ${hwPrinters.length} လုံး`;
    } else {
      els.printerStatusPill.classList.add('status-ok');
      els.printerStatusText.textContent = 'System Print';
    }

    if (els.printerTypeHint) {
      if (!caps.bluetooth && !caps.usb) {
        els.printerTypeHint.textContent = 'iPad / Safari တွင် System / AirPrint ဖြင့် Print ထုတ်မည် (Bluetooth/USB တိုက်ရိုက်ချိတ်ရန် Android/PC Chrome သုံးပါ)';
      } else {
        els.printerTypeHint.textContent = 'Printer ၂ လုံး၊ ၃ လုံး အစောတည်းက ချိတ်သိမ်းထားပြီး Print ထုတ်ချိန်တွင် ချိတ်ထားသည့်စက်များထဲမှသာ ရွေးထုတ်နိုင်ပါသည်';
      }
    }

    // Render Saved / Connected Printer Cards
    if (els.savedPrintersList) {
      if (!hwPrinters.length) {
        els.savedPrintersList.innerHTML = `
          <div class="saved-prn-empty">
            သိမ်းထားသော Bluetooth / USB Printer မရှိသေးပါ။ အပေါ်က <strong>+ Bluetooth ရှာချိတ်</strong> (သို့) <strong>+ USB ရှာချိတ်</strong> ဖြင့် Printer များ ကြိုထည့်ထားနိုင်ပါသည်။
          </div>
        `;
      } else {
        els.savedPrintersList.innerHTML = hwPrinters.map(p => {
          const tag = PRINTER_TYPE_LABEL[p.type] || 'Printer';
          const isDefA = p.id === currentSettings.receiptPrinterId;
          const isDefB = p.id === currentSettings.deliPrinterId;
          return `
            <div class="saved-prn-card ${p.connected ? 'is-live' : ''}" data-prn-id="${escapeHtml(p.id)}">
              <div class="saved-prn-top">
                <div class="saved-prn-title-wrap">
                  <span class="prn-live-dot ${p.connected ? 'is-on' : ''}"></span>
                  <div style="min-width:0;">
                    <div class="saved-prn-name">${escapeHtml(p.name)}</div>
                    <div class="prn-pick-tags">
                      <span class="prn-tag">${tag}</span>
                      <span class="prn-tag">${p.connected ? 'ချိတ်ထားပြီး ✓' : 'မချိတ်ရသေး'}</span>
                      ${isDefA ? '<span class="prn-tag is-default">ဘောင်ချာ Default</span>' : ''}
                      ${isDefB ? '<span class="prn-tag is-default">Delivery Default</span>' : ''}
                    </div>
                  </div>
                </div>
                <button type="button" class="saved-prn-rm" data-prn-act="remove" title="ဖယ်ရှားရန်" aria-label="ဖယ်ရှားရန်">&times;</button>
              </div>
              <div class="saved-prn-actions">
                <div class="saved-prn-paper">
                  <button type="button" class="mini-paper-btn ${p.paperSize === '58mm' ? 'active' : ''}" data-prn-act="paper" data-paper="58mm">58mm</button>
                  <button type="button" class="mini-paper-btn ${p.paperSize === '80mm' ? 'active' : ''}" data-prn-act="paper" data-paper="80mm">80mm</button>
                </div>
                <div class="saved-prn-btns">
                  <button type="button" class="pill-btn pill-btn-xs ${p.connected ? 'btn-danger-outline' : 'is-connect'}" data-prn-act="toggle-conn">
                    ${p.connected ? 'ဖြုတ်မည်' : 'ချိတ်မည်'}
                  </button>
                  <button type="button" class="pill-btn pill-btn-xs" data-prn-act="test">စမ်းထုတ်</button>
                </div>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    // Default Receipt Printer (Printer A) & Delivery Printer (Printer B) Dropdowns
    if (els.selectReceiptPrinter) {
      els.selectReceiptPrinter.innerHTML =
        '<option value="">System / AirPrint</option>' +
        hwPrinters.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${PRINTER_TYPE_LABEL[p.type] || ''} · ${p.paperSize})</option>`).join('');
      els.selectReceiptPrinter.value = hwPrinters.some(p => p.id === currentSettings.receiptPrinterId)
        ? currentSettings.receiptPrinterId
        : '';
    }

    if (els.selectDeliPrinter) {
      els.selectDeliPrinter.innerHTML =
        '<option value="">Printer A အတိုင်း</option>' +
        '<option value="__BROWSER__">System / AirPrint</option>' +
        hwPrinters.map(p => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)} (${PRINTER_TYPE_LABEL[p.type] || ''} · ${p.paperSize})</option>`).join('');
      if (currentSettings.deliPrinterId && hwPrinters.some(p => p.id === currentSettings.deliPrinterId)) {
        els.selectDeliPrinter.value = currentSettings.deliPrinterId;
      } else if (currentSettings.deliPrinterType === 'browser') {
        els.selectDeliPrinter.value = '__BROWSER__';
      } else {
        els.selectDeliPrinter.value = '';
      }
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
    const activeBtSpeed = currentSettings.btPrintSpeed || 'normal';
    els.btSpeedSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.btSpeed === activeBtSpeed);
    });
    if (els.toggleAutoPrint) {
      els.toggleAutoPrint.checked = Boolean(currentSettings.autoPrint);
    }
    if (els.toggleReceiptPrompt) {
      els.toggleReceiptPrompt.checked = currentSettings.receiptPromptEveryTime !== false;
    }

    // Delivery Sticker UI
    const dPaper = currentSettings.deliPaperSize === '58mm' ? '58mm' : '80mm';
    const dCopies = Number(currentSettings.deliStickerCopies) === 2 ? 2 : 1;
    els.deliPaperSizeSegment?.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.dpaper === dPaper);
    });
    els.deliCopiesSegment?.querySelectorAll('.segment-btn').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.dcopies) === dCopies);
    });
    if (els.toggleDeliPrompt) els.toggleDeliPrompt.checked = currentSettings.deliPromptEveryTime !== false;
    if (els.chkDeliShowShop) els.chkDeliShowShop.checked = currentSettings.deliStickerShowShop !== false;
    if (els.chkDeliShowItems) els.chkDeliShowItems.checked = Boolean(currentSettings.deliStickerShowItems);

    const deliRec = hwPrinters.find(p => p.id === currentSettings.deliPrinterId);
    if (els.deliPrinterStatusText) {
      els.deliPrinterStatusText.textContent = deliRec
        ? (deliRec.connected ? 'ချိတ်ပြီး ✓' : PRINTER_TYPE_LABEL[deliRec.type])
        : (currentSettings.deliPrinterType === 'browser' ? 'System' : 'A အတိုင်း');
    }
    if (els.txtDeliPrinterName) {
      const effectiveName = deliRec
        ? deliRec.name
        : (currentSettings.deliPrinterType === 'browser' ? 'System / AirPrint' : 'Printer A အတိုင်း');
      els.txtDeliPrinterName.textContent = `Default: ${effectiveName}`;
    }
  }

  /* =======================================================
     3. OWNER PIN UI
     ======================================================= */
  function syncPinUI() {
    syncAccessLock();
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

  function syncSoundUI() {
    const enabled = currentSettings.soundEnabled !== false;
    activeSoundVolume = currentSettings.soundVolume || 'normal';
    if (els.toggleSoundEnabled) els.toggleSoundEnabled.checked = enabled;
    els.soundControlsBody?.classList.toggle('is-muted', !enabled);
    els.soundVolumeSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.soundVol === activeSoundVolume);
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
    syncSoundUI();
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
  function bindBackup() {
    const field = id => document.getElementById(id);
    const status = message => { field('backupResult').textContent = message; };
    const encode = text => new TextEncoder().encode(text);
    const decode = bytes => new TextDecoder().decode(bytes);
    const checkOwner = pin => {
      const currentPin = SettingsStore.getSync().ownerPin;
      field('backupPinRow').classList.toggle('hidden', !currentPin);
      if (window.AppSession?.getRole() !== 'admin' || (currentPin && currentPin !== pin)) {
        throw new Error('Owner PIN ကို ပြန်စစ်ပေးပါ။');
      }
    };
    async function fileKey(password, salt) {
      const material = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:600000, hash:'SHA-256'},
        material, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
    }
    const configure = (id, saving) => field(id).addEventListener('click', PosStore.action(async () => {
      if (!window.crypto?.subtle) throw new Error('Backup အတွက် HTTPS သို့မဟုတ် localhost ဖြင့် ဖွင့်ပါ။');
      const pin = field('backupOwnerPin').value;
      const password = field('backupPassword').value;
      checkOwner(pin);
      if (password.trim().length < 8) throw new Error('ဖိုင်အတွက် အနည်းဆုံး ၈ လုံးပါ စကားဝှက် ထည့်ပါ။');
      if (saving && password !== field('backupRepeat').value) throw new Error('ဖိုင်စကားဝှက် နှစ်ခု မတူပါ။');
      status('ဖိုင်စစ်ဆေးနေသည်…');
      if (saving) {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const key = await fileKey(password, salt);
        checkOwner(pin);
        const snapshot = {saved:new Date().toISOString(), data:window.PosBackup.snapshot()};
        const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv}, key, encode(JSON.stringify(snapshot)));
        checkOwner(pin);
        const blob = new Blob(['SSMPOS01', salt, iv, cipher], {type:'application/octet-stream'});
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = 'POS-' + snapshot.saved.replace(/[^0-9]/g, '').slice(0,14) + '.posbackup';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 30000);
        status('Backup ဖိုင်ကို Downloads ထဲတွင် စစ်ကြည့်ပါ။');
      } else {
        const file = field('backupFile').files[0];
        if (!file || file.size < 52 || file.size > 32*1024*1024) throw new Error('မှန်ကန်သော Backup ဖိုင်ကို ရွေးပါ။');
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (decode(bytes.slice(0,8)) !== 'SSMPOS01') throw new Error('ဤဖိုင်ကို ပြန်သွင်း၍ မရပါ။');
        const key = await fileKey(password, bytes.slice(8,24));
        let snapshot;
        try {
          const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(24,36)}, key, bytes.slice(36));
          snapshot = JSON.parse(decode(plain));
        } catch {
          throw new Error('စကားဝှက်မှားနေသည် သို့မဟုတ် ဖိုင်ပျက်နေသည်။ လက်ရှိစာရင်း မပြောင်းပါ။');
        }
        checkOwner(pin);
        window.PosBackup.verify(snapshot.data);
        const summary = new Date(snapshot.saved).toLocaleString() + ' · ပစ္စည်း ' + snapshot.data.pos_products_v3.length +
          ' မျိုး၊ ဘောင်ချာ ' + snapshot.data.pos_orders_v1.length + ' စောင်';
        if (!confirm(summary + '\nလက်ရှိ စာရင်းအားလုံးကို ဤဖိုင်ဖြင့် အစားထိုးပါမည်။ ဆက်လုပ်မလား။')) {
          status('ပြန်သွင်းခြင်းကို ပယ်ဖျက်လိုက်သည်။');
          return;
        }
        window.PosBackup.replace(snapshot.data);
        status('စာရင်း ပြန်သွင်းပြီးပါပြီ။');
        setTimeout(() => window.location.reload(), 100);
      }
      for (const name of ['backupPassword','backupRepeat','backupOwnerPin']) field(name).value = '';
    }, status));
    configure('exportBackup', true);
    configure('restoreBackup', false);
  }

  function bindEvents() {
    bindBackup();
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

    els.shopForm?.addEventListener('submit', PosStore.action(async (e) => {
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
    }, showToast));

    // 2. Printer Setting Events (Multi-Printer Pool)
    els.btnAddBtPrinter?.addEventListener('click', async () => {
      if (!window.PosPrinter) return;
      try {
        const rec = await PosPrinter.addNewBluetoothPrinter({ paperSize: activePaperSize });
        currentSettings = await SettingsStore.get();
        syncPrinterUI();
        showToast(`"${rec.name}" Bluetooth Printer ချိတ်ဆက်ပြီး စာရင်းထဲသိမ်းပြီးပါပြီ`);
      } catch (err) {
        if (err && err.name === 'NotFoundError') return;
        showToast(err?.message || 'Bluetooth Printer ချိတ်ဆက်မရပါ');
      }
    });

    els.btnAddUsbPrinter?.addEventListener('click', async () => {
      if (!window.PosPrinter) return;
      try {
        const rec = await PosPrinter.addNewUsbPrinter({ paperSize: activePaperSize });
        currentSettings = await SettingsStore.get();
        syncPrinterUI();
        showToast(`"${rec.name}" USB Printer ချိတ်ဆက်ပြီး စာရင်းထဲသိမ်းပြီးပါပြီ`);
      } catch (err) {
        if (err && err.name === 'NotFoundError') return;
        showToast(err?.message || 'USB Printer ချိတ်ဆက်မရပါ');
      }
    });

    els.btnTestPrint?.addEventListener('click', async () => {
      if (!window.PosPrinter) {
        window.print();
        return;
      }
      try {
        const res = await PosPrinter.testPrint();
        if (res && res.mode === 'canceled') return;
        if (res && (res.mode === 'bluetooth' || res.mode === 'usb')) {
          currentSettings = await SettingsStore.get();
          syncPrinterUI();
          showToast(`စမ်းသပ် Print ထုတ်ပြီးပါပြီ (${res.deviceName || ''})`);
        }
      } catch (err) {
        showToast(err?.message || 'စမ်းသပ် Print မအောင်မြင်ပါ');
      }
    });

    // Individual Saved Printer Card Actions (Connect/Disconnect, Test, Paper Size, Remove)
    els.savedPrintersList?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-prn-act]');
      if (!btn) return;
      const card = btn.closest('[data-prn-id]');
      if (!card) return;
      const pid = card.dataset.prnId;
      const act = btn.dataset.prnAct;

      if (act === 'remove') {
        const target = (currentSettings.savedPrinters || []).find(p => p.id === pid);
        if (!target) return;
        if (!confirm(`"${target.name}" ကို Printer စာရင်းမှ ဖယ်ရှားမလား?`)) return;
        if (window.PosPrinter) await PosPrinter.disconnectPrinter(pid);
        const nextList = (currentSettings.savedPrinters || []).filter(p => p.id !== pid);
        const patch = { savedPrinters: nextList };
        if (currentSettings.receiptPrinterId === pid) {
          patch.receiptPrinterId = '';
          patch.printerType = 'browser';
          patch.printerName = '';
        }
        if (currentSettings.deliPrinterId === pid) {
          patch.deliPrinterId = '';
          patch.deliPrinterType = '';
          patch.deliPrinterName = '';
        }
        currentSettings = await SettingsStore.save(patch);
        syncPrinterUI();
        showToast('Printer စာရင်းမှ ဖယ်ရှားပြီးပါပြီ');
        return;
      }

      if (act === 'paper') {
        const nextPaper = btn.dataset.paper === '58mm' ? '58mm' : '80mm';
        const nextList = (currentSettings.savedPrinters || []).map(p =>
          p.id === pid ? { ...p, paperSize: nextPaper } : p
        );
        currentSettings = await SettingsStore.save({ savedPrinters: nextList });
        syncPrinterUI();
        showToast(`စက္ကူဆိုဒ် ${nextPaper} ပြောင်းပြီးပါပြီ`);
        return;
      }

      if (act === 'toggle-conn' && window.PosPrinter) {
        if (PosPrinter.isPrinterConnected(pid)) {
          await PosPrinter.disconnectPrinter(pid);
          syncPrinterUI();
          showToast('Printer ချိတ်ဆက်မှု ဖြုတ်လိုက်ပါပြီ');
        } else {
          try {
            const rec = await PosPrinter.connectSavedPrinter(pid, { allowTargetedPrompt: true });
            currentSettings = await SettingsStore.get();
            syncPrinterUI();
            showToast(`"${rec.name}" ချိတ်ဆက်ပြီးပါပြီ ✓`);
          } catch (err) {
            if (err && err.name === 'NotFoundError') return;
            showToast(err?.message || 'Printer ချိတ်ဆက်မရပါ');
          }
        }
        return;
      }

      if (act === 'test' && window.PosPrinter) {
        try {
          const res = await PosPrinter.testPrintOnPrinter(pid);
          if (res && res.mode === 'canceled') return;
          currentSettings = await SettingsStore.get();
          syncPrinterUI();
          showToast(`"${res.deviceName || 'Printer'}" ဖြင့် စမ်းသပ် Print ထုတ်ပြီးပါပြီ`);
        } catch (err) {
          showToast(err?.message || 'စမ်းသပ် Print မအောင်မြင်ပါ');
        }
      }
    });

    // Default Receipt Printer (Printer A)
    els.selectReceiptPrinter?.addEventListener('change', async () => {
      const pid = els.selectReceiptPrinter.value;
      const found = (currentSettings.savedPrinters || []).find(p => p.id === pid);
      if (found) {
        currentSettings = await SettingsStore.save({
          receiptPrinterId: found.id,
          printerType: found.type,
          printerName: found.name,
          paperSize: found.paperSize
        });
        showToast(`ဘောင်ချာ Default ကို "${found.name}" သတ်မှတ်ပြီးပါပြီ`);
      } else {
        currentSettings = await SettingsStore.save({
          receiptPrinterId: '',
          printerType: 'browser',
          printerName: ''
        });
        showToast('ဘောင်ချာ Default ကို System / AirPrint သတ်မှတ်ပြီးပါပြီ');
      }
      syncPrinterUI();
      renderReceiptPreview();
    });

    // Default Delivery Printer (Printer B)
    els.selectDeliPrinter?.addEventListener('change', async () => {
      const val = els.selectDeliPrinter.value;
      if (val === '__BROWSER__') {
        currentSettings = await SettingsStore.save({
          deliPrinterId: '',
          deliPrinterType: 'browser',
          deliPrinterName: ''
        });
      } else if (!val) {
        currentSettings = await SettingsStore.save({
          deliPrinterId: '',
          deliPrinterType: '',
          deliPrinterName: ''
        });
      } else {
        const found = (currentSettings.savedPrinters || []).find(p => p.id === val);
        if (found) {
          currentSettings = await SettingsStore.save({
            deliPrinterId: found.id,
            deliPrinterType: found.type,
            deliPrinterName: found.name,
            deliPaperSize: found.paperSize
          });
        }
      }
      syncPrinterUI();
      showToast('Delivery Sticker Default Printer သတ်မှတ်ပြီးပါပြီ');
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

    els.btSpeedSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      const nextSpeed = ['fast', 'normal', 'safe'].includes(btn.dataset.btSpeed) ? btn.dataset.btSpeed : 'normal';
      currentSettings = await SettingsStore.save({ btPrintSpeed: nextSpeed });
      syncPrinterUI();
      const lbl = { fast: 'အမြန်ဆုံး', normal: 'ပုံမှန် (မြန်)', safe: 'စိတ်ချရ' };
      showToast(`Bluetooth Print အမြန်နှုန်း "${lbl[nextSpeed]}" ပြောင်းပြီးပါပြီ`);
    });

    els.toggleAutoPrint?.addEventListener('change', async () => {
      const next = Boolean(els.toggleAutoPrint.checked);
      currentSettings = await SettingsStore.save({ autoPrint: next });
      showToast(next ? 'Auto Print ဖွင့်ထားပြီးပါပြီ' : 'Auto Print ပိတ်ထားပြီးပါပြီ');
    });

    els.toggleReceiptPrompt?.addEventListener('change', async () => {
      const next = Boolean(els.toggleReceiptPrompt.checked);
      currentSettings = await SettingsStore.save({ receiptPromptEveryTime: next });
      showToast(next ? 'ဘောင်ချာ Print နှိပ်တိုင်း သိမ်းထားသော Printer များထဲမှ ရွေးခိုင်းပါမည်' : 'ဘောင်ချာ Default Printer ဖြင့် တန်းထုတ်ပါမည်');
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
      showToast(next ? 'Sticker Print နှိပ်တိုင်း သိမ်းထားသော Printer များထဲမှ ရွေးခိုင်းပါမည်' : 'Delivery Default Printer ဖြင့် တန်းထုတ်ပါမည်');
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
          showToast(`စမ်းသပ် Delivery Sticker Print ထုတ်ပြီးပါပြီ (${res.deviceName || ''})`);
        }
      } catch (err) {
        showToast(err?.message || 'စမ်းသပ် Sticker Print မအောင်မြင်ပါ');
      }
    });

    // 3. Owner PIN submit + remove
    els.pinForm?.addEventListener('submit', PosStore.action(async (e) => {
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
    }, showToast));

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

    // Touch Sound Toggle, Volume & Test Previews
    els.toggleSoundEnabled?.addEventListener('change', async () => {
      const next = Boolean(els.toggleSoundEnabled.checked);
      currentSettings = await SettingsStore.save({ soundEnabled: next });
      syncSoundUI();
      if (next) window.AppSound?.play('add', { force: true });
      showToast(next ? 'Touch Sound ဖွင့်ထားပြီးပါပြီ' : 'Touch Sound ပိတ်ထားပြီးပါပြီ');
    });

    els.soundVolumeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activeSoundVolume = btn.dataset.soundVol || 'normal';
      currentSettings = await SettingsStore.save({ soundVolume: activeSoundVolume });
      syncSoundUI();
      window.AppSound?.play('add', { force: true });
      const volLbl = { soft: 'တိုး', normal: 'ပုံမှန်', loud: 'ကျယ်' };
      showToast(`အသံအတိုးအကျယ် "${volLbl[activeSoundVolume] || activeSoundVolume}" ပြောင်းပြီးပါပြီ`);
    });

    els.soundControlsBody?.addEventListener('click', (e) => {
      const testBtn = e.target.closest('[data-test-sound]');
      if (!testBtn) return;
      window.AppSound?.play(testBtn.dataset.testSound, { force: true });
    });

    els.alertsDisplayForm?.addEventListener('submit', PosStore.action(async (e) => {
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
    }, showToast));

    // 5. Lists Manager
    els.listTabs?.addEventListener('click', (e) => {
      const btn = e.target.closest('.dash-ch-tab');
      if (!btn) return;
      activeListTab = btn.dataset.listTab;
      els.inputListItemName.value = '';
      renderManagedList();
    });

    els.listAddForm?.addEventListener('submit', PosStore.action(async (e) => {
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
    }, showToast));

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
