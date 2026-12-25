/**
 * =========================================================
 * MULTI-PRINTER THERMAL CONTROLLER & IN-APP PICKER (printer.js)
 * Features:
 *  - Multi-Printer Pool: Pre-connect 2, 3, or more Bluetooth/USB printers simultaneously
 *  - In-App Saved Printer Picker Modal: Choose from YOUR connected/saved printers (no noisy nearby scan on every print!)
 *  - Silent Auto-Reconnect via getDevices() + exact-name targeted reconnect if re-authorization is needed
 *  - Dual Default Slots: Receipt Default (Printer A) & Delivery Sticker Default (Printer B)
 *  - System / AirPrint Fallback (iPad Safari / Desktop Print)
 *  - Grapheme-safe Myanmar Unicode wrapping & ESC/POS raster printing
 * =========================================================
 */
(function (global) {
  'use strict';

  const BLE_PRINTER_SERVICES = [
    '000018f0-0000-1000-8000-00805f9b34fb',
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '0000ae30-0000-1000-8000-00805f9b34fb'
  ];

  // Live connection pool keyed by saved printer ID (supports 2, 3, or more printers connected simultaneously!)
  const livePool = new Map();

  function normSlot(slot) {
    return slot === 'delivery' ? 'delivery' : 'receipt';
  }

  function escapeHtmlLocal(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getSettings() {
    if (global.SettingsStore && typeof global.SettingsStore.getSync === 'function') {
      return global.SettingsStore.getSync();
    }
    return {
      shopName: 'စုံစုံမာမီ စားသောက်ကုန်',
      shopLogo: '',
      showLogoOnReceipt: true,
      shopPhone: '',
      shopAddress: '',
      receiptFooter: 'ဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်။',
      paperSize: '80mm',
      printerType: 'browser',
      printerName: '',
      receiptPrinterId: '',
      savedPrinters: [],
      autoPrint: false,
      printCopies: 1,
      btPrintSpeed: 'normal',
      receiptPromptEveryTime: true,
      deliPrinterType: '',
      deliPrinterName: '',
      deliPrinterId: '',
      deliPaperSize: '80mm',
      deliPromptEveryTime: true,
      deliStickerShowShop: true,
      deliStickerShowItems: false,
      deliStickerCopies: 1
    };
  }

  function getSavedPrinters() {
    const s = getSettings();
    return Array.isArray(s.savedPrinters) ? s.savedPrinters : [];
  }

  function findSavedPrinterById(printerId) {
    if (!printerId) return null;
    return getSavedPrinters().find(p => p.id === printerId) || null;
  }

  function resolveDefaultPrinter(slot = 'receipt') {
    const s = getSettings();
    const list = getSavedPrinters();
    const key = normSlot(slot);

    if (key === 'delivery') {
      if (s.deliPrinterId) {
        const byId = list.find(p => p.id === s.deliPrinterId);
        if (byId) return byId;
      }
      if (s.deliPrinterName && s.deliPrinterType && s.deliPrinterType !== 'browser') {
        const byName = list.find(p =>
          p.type === s.deliPrinterType &&
          (p.name.toLowerCase() === s.deliPrinterName.toLowerCase() || (p.deviceName || '').toLowerCase() === s.deliPrinterName.toLowerCase())
        );
        if (byName) return byName;
      }
      if (s.deliPrinterType === 'browser') return null;
      // Inherit Receipt default when Delivery default is "Printer A အတိုင်း"
      return resolveDefaultPrinter('receipt');
    }

    if (s.receiptPrinterId) {
      const byId = list.find(p => p.id === s.receiptPrinterId);
      if (byId) return byId;
    }
    if (s.printerName && s.printerType && s.printerType !== 'browser') {
      const byName = list.find(p =>
        p.type === s.printerType &&
        (p.name.toLowerCase() === s.printerName.toLowerCase() || (p.deviceName || '').toLowerCase() === s.printerName.toLowerCase())
      );
      if (byName) return byName;
    }
    return null;
  }

  function getSlotConfig(slot, overrideOpts = {}) {
    const s = getSettings();
    const key = normSlot(slot);
    const defPrinter = resolveDefaultPrinter(key);

    if (key === 'delivery') {
      const type = overrideOpts.printerType || (defPrinter ? defPrinter.type : (s.deliPrinterType || s.printerType || 'browser'));
      const paperSize = overrideOpts.paperSize || (defPrinter ? defPrinter.paperSize : (s.deliPaperSize || s.paperSize || '80mm'));
      const name = defPrinter ? defPrinter.name : (s.deliPrinterName || '');
      const copies = Number(overrideOpts.copies || s.deliStickerCopies) === 2 ? 2 : 1;
      const promptEveryTime = s.deliPromptEveryTime !== undefined ? Boolean(s.deliPromptEveryTime) : true;
      return {
        slot: 'delivery',
        printerId: defPrinter ? defPrinter.id : '',
        type,
        paperSize: paperSize === '58mm' ? '58mm' : '80mm',
        name,
        copies,
        promptEveryTime
      };
    }

    const type = overrideOpts.printerType || (defPrinter ? defPrinter.type : (s.printerType || 'browser'));
    const paperSize = overrideOpts.paperSize || (defPrinter ? defPrinter.paperSize : (s.paperSize || '80mm'));
    const name = defPrinter ? defPrinter.name : (s.printerName || '');
    const copies = Number(overrideOpts.copies || s.printCopies) === 2 ? 2 : 1;
    const promptEveryTime = s.receiptPromptEveryTime !== undefined ? Boolean(s.receiptPromptEveryTime) : true;
    return {
      slot: 'receipt',
      printerId: defPrinter ? defPrinter.id : '',
      type,
      paperSize: paperSize === '58mm' ? '58mm' : '80mm',
      name,
      copies,
      promptEveryTime
    };
  }

  function getCapabilities() {
    return {
      bluetooth: Boolean(navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function'),
      usb: Boolean(navigator.usb && typeof navigator.usb.requestDevice === 'function')
    };
  }

  function isEntryConnected(entry) {
    if (!entry) return false;
    if (entry.type === 'bluetooth') {
      return Boolean(entry.btDevice && entry.btDevice.gatt && entry.btDevice.gatt.connected && entry.btChar);
    }
    if (entry.type === 'usb') {
      return Boolean(entry.usbDevice && entry.usbDevice.opened && entry.usbEndpointOut !== null);
    }
    return false;
  }

  function isPrinterConnected(printerId) {
    if (!printerId) return false;
    return isEntryConnected(livePool.get(printerId));
  }

  function getPrintersWithStatus() {
    const s = getSettings();
    const defReceipt = resolveDefaultPrinter('receipt');
    const defDeli = resolveDefaultPrinter('delivery');
    return getSavedPrinters().map(p => {
      const entry = livePool.get(p.id);
      const connected = p.type === 'browser' ? true : isEntryConnected(entry);
      return {
        ...p,
        connected,
        liveName: (entry && entry.deviceName) || p.name,
        isReceiptDefault: Boolean(defReceipt && defReceipt.id === p.id),
        isDeliveryDefault: Boolean(defDeli && defDeli.id === p.id && s.deliPrinterId === p.id)
      };
    });
  }

  function isBluetoothConnected(slot = 'receipt') {
    const cfg = getSlotConfig(slot);
    if (cfg.printerId && isPrinterConnected(cfg.printerId)) {
      const entry = livePool.get(cfg.printerId);
      if (entry && entry.type === 'bluetooth') return true;
    }
    for (const entry of livePool.values()) {
      if (entry.type === 'bluetooth' && isEntryConnected(entry)) return true;
    }
    return false;
  }

  function isUsbConnected(slot = 'receipt') {
    const cfg = getSlotConfig(slot);
    if (cfg.printerId && isPrinterConnected(cfg.printerId)) {
      const entry = livePool.get(cfg.printerId);
      if (entry && entry.type === 'usb') return true;
    }
    for (const entry of livePool.values()) {
      if (entry.type === 'usb' && isEntryConnected(entry)) return true;
    }
    return false;
  }

  function getStatus(slot = 'receipt') {
    const cfg = getSlotConfig(slot);
    const printers = getPrintersWithStatus();
    const connectedCount = printers.filter(p => p.type !== 'browser' && p.connected).length;
    const savedHardwareCount = printers.filter(p => p.type !== 'browser').length;

    if (cfg.printerId) {
      const rec = printers.find(p => p.id === cfg.printerId);
      if (rec) {
        return {
          slot: cfg.slot,
          printerId: rec.id,
          type: rec.type,
          connected: rec.connected,
          deviceName: rec.name,
          connectedCount,
          savedHardwareCount
        };
      }
    }

    return {
      slot: cfg.slot,
      printerId: '',
      type: cfg.type,
      connected: cfg.type === 'browser' ? true : connectedCount > 0,
      deviceName: cfg.name || 'System / Browser Print',
      connectedCount,
      savedHardwareCount
    };
  }

  function emitStatus(slot = 'receipt') {
    document.dispatchEvent(new CustomEvent('app:printerstatus', {
      detail: {
        slot: normSlot(slot),
        printers: getPrintersWithStatus(),
        receipt: getStatus('receipt'),
        delivery: getStatus('delivery'),
        ...getStatus(slot)
      }
    }));
  }

  async function upsertSavedPrinter(meta, opts = {}) {
    if (!global.SettingsStore) {
      return {
        id: meta.id || ('prn_' + Date.now().toString(36)),
        name: meta.name || meta.deviceName || 'Printer',
        deviceName: meta.deviceName || meta.name || 'Printer',
        type: meta.type || 'bluetooth',
        paperSize: meta.paperSize === '58mm' ? '58mm' : '80mm',
        btDeviceId: meta.btDeviceId || '',
        usbVendorId: meta.usbVendorId ?? null,
        usbProductId: meta.usbProductId ?? null,
        usbSerialNumber: meta.usbSerialNumber || ''
      };
    }

    const s = getSettings();
    const list = Array.isArray(s.savedPrinters) ? [...s.savedPrinters] : [];
    const cleanDevName = String(meta.deviceName || meta.name || 'Printer').trim();
    const cleanName = String(meta.name || cleanDevName).trim();
    const type = meta.type || 'bluetooth';

    let idx = -1;
    if (meta.id) {
      idx = list.findIndex(p => p.id === meta.id);
    }
    if (idx === -1 && meta.btDeviceId) {
      idx = list.findIndex(p => p.type === 'bluetooth' && p.btDeviceId && p.btDeviceId === meta.btDeviceId);
    }
    if (idx === -1 && type === 'usb' && meta.usbVendorId != null && meta.usbProductId != null) {
      idx = list.findIndex(p =>
        p.type === 'usb' &&
        p.usbVendorId === meta.usbVendorId &&
        p.usbProductId === meta.usbProductId &&
        (!meta.usbSerialNumber || !p.usbSerialNumber || p.usbSerialNumber === meta.usbSerialNumber)
      );
    }
    if (idx === -1) {
      idx = list.findIndex(p =>
        p.type === type &&
        ((p.deviceName || p.name || '').toLowerCase() === cleanDevName.toLowerCase() || p.name.toLowerCase() === cleanName.toLowerCase())
      );
    }

    const existing = idx >= 0 ? list[idx] : null;
    const rec = {
      id: existing ? existing.id : ('prn_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 5)),
      name: existing ? existing.name : cleanName,
      deviceName: cleanDevName,
      type,
      paperSize: meta.paperSize === '58mm' ? '58mm' : (existing ? existing.paperSize : (s.paperSize || '80mm')),
      btDeviceId: meta.btDeviceId || (existing ? existing.btDeviceId : ''),
      usbVendorId: meta.usbVendorId ?? (existing ? existing.usbVendorId : null),
      usbProductId: meta.usbProductId ?? (existing ? existing.usbProductId : null),
      usbSerialNumber: meta.usbSerialNumber || (existing ? existing.usbSerialNumber : '')
    };

    if (idx >= 0) list[idx] = rec;
    else list.unshift(rec);

    const patch = { savedPrinters: list };

    // Auto-assign as Receipt default if none is set yet or explicitly requested
    if (opts.assignSlot === 'receipt' || (!s.receiptPrinterId && (!s.printerName || s.printerType === 'browser'))) {
      patch.receiptPrinterId = rec.id;
      patch.printerType = rec.type;
      patch.printerName = rec.name;
    } else if (opts.assignSlot === 'delivery') {
      patch.deliPrinterId = rec.id;
      patch.deliPrinterType = rec.type;
      patch.deliPrinterName = rec.name;
    }

    await global.SettingsStore.save(patch);
    return rec;
  }

  /* =======================================================
     BLUETOOTH POOL CONNECTION (Supports 2, 3+ Printers Simultaneously)
     ======================================================= */
  async function attachBluetoothDevice(device, opts = {}) {
    const server = await device.gatt.connect();
    let writableChar = null;

    for (const svcUuid of BLE_PRINTER_SERVICES) {
      try {
        const svc = await server.getPrimaryService(svcUuid);
        const chars = await svc.getCharacteristics();
        const found = chars.find(c => c.properties.writeWithoutResponse) || chars.find(c => c.properties.write);
        if (found) {
          writableChar = found;
          break;
        }
      } catch {
        // Service not available on this printer
      }
    }

    if (!writableChar) {
      try {
        const services = await server.getPrimaryServices();
        for (const svc of services) {
          const chars = await svc.getCharacteristics();
          const found = chars.find(c => c.properties.writeWithoutResponse) || chars.find(c => c.properties.write);
          if (found) {
            writableChar = found;
            break;
          }
        }
      } catch {
        // Ignore
      }
    }

    if (!writableChar) {
      try { device.gatt.disconnect(); } catch {}
      throw new Error('ဒီ Bluetooth စက်မှာ Print ပို့နိုင်တဲ့ Service မတွေ့ပါ (BLE Thermal Printer ဖြစ်ဖို့လိုပါသည်)');
    }

    const hwName = device.name || 'Bluetooth Printer';
    const rec = await upsertSavedPrinter({
      id: opts.printerId || '',
      name: opts.alias || hwName,
      deviceName: hwName,
      type: 'bluetooth',
      paperSize: opts.paperSize || undefined,
      btDeviceId: device.id || ''
    }, { assignSlot: opts.assignSlot || '' });

    livePool.set(rec.id, {
      id: rec.id,
      type: 'bluetooth',
      btDevice: device,
      btChar: writableChar,
      usbDevice: null,
      usbEndpointOut: null,
      deviceName: hwName
    });

    if (!device._ssmDisconnectBound) {
      device._ssmDisconnectBound = true;
      device.addEventListener('gattserverdisconnected', () => {
        for (const [pid, entry] of livePool.entries()) {
          if (entry.btDevice === device) {
            entry.btChar = null;
          }
        }
        emitStatus('receipt');
      });
    }

    emitStatus(opts.assignSlot || 'receipt');
    return rec;
  }

  async function addNewBluetoothPrinter(opts = {}) {
    if (!getCapabilities().bluetooth) {
      throw new Error('ဒီ Browser မှာ Bluetooth တိုက်ရိုက်ချိတ်မရပါ (Android/PC Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)');
    }
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_PRINTER_SERVICES
    });
    return attachBluetoothDevice(device, opts);
  }

  async function connectBluetooth(slot = 'receipt') {
    const rec = await addNewBluetoothPrinter({ assignSlot: normSlot(slot) });
    return rec.name;
  }

  /* =======================================================
     USB POOL CONNECTION (Supports 2, 3+ Printers Simultaneously)
     ======================================================= */
  async function attachUsbDevice(device, opts = {}) {
    if (!device.opened) await device.open();
    if (device.configuration === null) {
      await device.selectConfiguration(1);
    }

    let claimedInterface = null;
    let outEp = null;

    const interfaces = device.configuration?.interfaces || [];
    for (const iface of interfaces) {
      for (const alt of iface.alternates || []) {
        const ep = (alt.endpoints || []).find(e => e.direction === 'out' && e.type === 'bulk');
        if (ep) {
          claimedInterface = iface.interfaceNumber;
          outEp = ep.endpointNumber;
          break;
        }
      }
      if (outEp !== null) break;
    }

    if (outEp === null) {
      throw new Error('ဒီ USB စက်မှာ Printer Endpoint မတွေ့ပါ');
    }

    await device.claimInterface(claimedInterface);
    const hwName = device.productName || device.manufacturerName || 'USB Thermal Printer';
    const rec = await upsertSavedPrinter({
      id: opts.printerId || '',
      name: opts.alias || hwName,
      deviceName: hwName,
      type: 'usb',
      paperSize: opts.paperSize || undefined,
      usbVendorId: device.vendorId ?? null,
      usbProductId: device.productId ?? null,
      usbSerialNumber: device.serialNumber || ''
    }, { assignSlot: opts.assignSlot || '' });

    livePool.set(rec.id, {
      id: rec.id,
      type: 'usb',
      btDevice: null,
      btChar: null,
      usbDevice: device,
      usbEndpointOut: outEp,
      deviceName: hwName
    });

    emitStatus(opts.assignSlot || 'receipt');
    return rec;
  }

  async function addNewUsbPrinter(opts = {}) {
    if (!getCapabilities().usb) {
      throw new Error('ဒီ Browser မှာ USB တိုက်ရိုက်ချိတ်မရပါ (PC/Android Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)');
    }
    const device = await navigator.usb.requestDevice({ filters: [] });
    return attachUsbDevice(device, opts);
  }

  async function connectUsb(slot = 'receipt') {
    const rec = await addNewUsbPrinter({ assignSlot: normSlot(slot) });
    return rec.name;
  }

  /* =======================================================
     TARGETED RECONNECT FOR SAVED PRINTERS (NO NOISY SCAN!)
     ======================================================= */
  async function trySilentReconnectSaved(rec) {
    if (!rec) return false;
    if (rec.type === 'browser') return true;
    if (isPrinterConnected(rec.id)) return true;

    const matchName = (rec.deviceName || rec.name || '').toLowerCase();

    if (rec.type === 'bluetooth' && navigator.bluetooth && typeof navigator.bluetooth.getDevices === 'function') {
      try {
        const devices = await navigator.bluetooth.getDevices();
        const target = devices.find(d =>
          (rec.btDeviceId && d.id === rec.btDeviceId) ||
          (matchName && (d.name || '').toLowerCase() === matchName)
        );
        if (target) {
          await attachBluetoothDevice(target, { printerId: rec.id });
          return true;
        }
      } catch {
        return false;
      }
    }

    if (rec.type === 'usb' && navigator.usb && typeof navigator.usb.getDevices === 'function') {
      try {
        const devices = await navigator.usb.getDevices();
        const target = devices.find(d =>
          (rec.usbVendorId != null && rec.usbProductId != null && d.vendorId === rec.usbVendorId && d.productId === rec.usbProductId &&
            (!rec.usbSerialNumber || !d.serialNumber || d.serialNumber === rec.usbSerialNumber)) ||
          (matchName && (d.productName || '').toLowerCase() === matchName)
        );
        if (target) {
          await attachUsbDevice(target, { printerId: rec.id });
          return true;
        }
      } catch {
        return false;
      }
    }

    return false;
  }

  async function connectSavedPrinter(printerId, opts = {}) {
    const rec = findSavedPrinterById(printerId);
    if (!rec) throw new Error('သိမ်းထားသော Printer မတွေ့ပါ');
    if (rec.type === 'browser') return rec;
    if (isPrinterConnected(rec.id)) return rec;

    // 1. Try silent reconnect first (zero OS popup)
    const silentOk = await trySilentReconnectSaved(rec);
    if (silentOk) return findSavedPrinterById(rec.id) || rec;

    if (opts.allowTargetedPrompt === false) {
      throw new Error(`"${rec.name}" ချိတ်ဆက်မထားရသေးပါ`);
    }

    // 2. Targeted 1-device reconnect filter (never scans unrelated neighborhood devices!)
    if (rec.type === 'bluetooth') {
      if (!getCapabilities().bluetooth) {
        throw new Error('ဒီ Browser မှာ Bluetooth တိုက်ရိုက်ချိတ်မရပါ (Android/PC Chrome သုံးပါ)');
      }
      const targetName = (rec.deviceName || rec.name || '').trim();
      const reqOpts = targetName
        ? { filters: [{ name: targetName }], optionalServices: BLE_PRINTER_SERVICES }
        : { acceptAllDevices: true, optionalServices: BLE_PRINTER_SERVICES };
      const device = await navigator.bluetooth.requestDevice(reqOpts);
      return attachBluetoothDevice(device, { printerId: rec.id });
    }

    if (rec.type === 'usb') {
      if (!getCapabilities().usb) {
        throw new Error('ဒီ Browser မှာ USB တိုက်ရိုက်ချိတ်မရပါ (PC/Android Chrome သုံးပါ)');
      }
      const filters = (rec.usbVendorId != null && rec.usbProductId != null)
        ? [{ vendorId: rec.usbVendorId, productId: rec.usbProductId }]
        : [];
      const device = await navigator.usb.requestDevice({ filters });
      return attachUsbDevice(device, { printerId: rec.id });
    }

    return rec;
  }

  async function tryAutoReconnect(slot = 'receipt') {
    const cfg = getSlotConfig(slot);
    if (!cfg.printerId) return cfg.type === 'browser';
    const rec = findSavedPrinterById(cfg.printerId);
    return trySilentReconnectSaved(rec);
  }

  async function tryAutoReconnectAll() {
    const saved = getSavedPrinters();
    for (const rec of saved) {
      if (rec.type === 'bluetooth' || rec.type === 'usb') {
        try {
          await trySilentReconnectSaved(rec);
        } catch {
          // Ignore individual offline printers silently
        }
      }
    }
    emitStatus('receipt');
  }

  async function disconnectPrinter(printerId) {
    const entry = livePool.get(printerId);
    if (!entry) return;
    if (entry.btDevice) {
      try {
        if (entry.btDevice.gatt && entry.btDevice.gatt.connected) entry.btDevice.gatt.disconnect();
      } catch {}
    }
    if (entry.usbDevice) {
      try {
        if (entry.usbDevice.opened) await entry.usbDevice.close();
      } catch {}
    }
    livePool.delete(printerId);
    emitStatus('receipt');
  }

  async function disconnect(target = 'all') {
    if (target === 'all') {
      for (const pid of [...livePool.keys()]) {
        await disconnectPrinter(pid);
      }
      return;
    }
    if (target === 'receipt' || target === 'delivery') {
      const cfg = getSlotConfig(target);
      if (cfg.printerId) await disconnectPrinter(cfg.printerId);
      return;
    }
    await disconnectPrinter(target);
  }

  /* =======================================================
     GRAPHEME-SAFE MYANMAR TEXT WRAPPING
     Fixes clipping when Burmese addresses have NO spaces or long phone strings!
     ======================================================= */
  function splitGraphemes(text) {
    const str = String(text || '');
    if (!str) return [];
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      try {
        const seg = new Intl.Segmenter('my', { granularity: 'grapheme' });
        return Array.from(seg.segment(str), s => s.segment);
      } catch {
        // Fallback below
      }
    }
    // Myanmar Unicode combining marks / virama (္) + consonant clusters fallback
    const re = /(?:[\u1000-\u102A\u103F\u1040-\u104F](?:\u1039[\u1000-\u1021])*[\u102B-\u103E\u1056-\u1059\u105E-\u1060\u1062-\u1064\u1067-\u106D\u1071-\u1074\u1082-\u108D\u108F\u109A-\u109D\uAA7B-\uAA7D]*|.)/g;
    return str.match(re) || [...str];
  }

  function breakLongToken(ctx, token, maxWidth) {
    // First split at natural soft separators (Burmese commas, slashes, Latin commas) while keeping delimiter
    const chunks = token.split(/(?<=[၊။/,·;])/g).filter(Boolean);
    const out = [];
    let current = '';

    const pushPiece = (piece) => {
      if (ctx.measureText(piece).width <= maxWidth) {
        const test = current + piece;
        if (!current || ctx.measureText(test).width <= maxWidth) {
          current = test;
        } else {
          out.push(current);
          current = piece;
        }
        return;
      }
      // Piece itself is wider than maxWidth -> break by grapheme clusters (never split Myanmar diacritics!)
      if (current) {
        out.push(current);
        current = '';
      }
      const graphemes = splitGraphemes(piece);
      graphemes.forEach(g => {
        const test = current + g;
        if (!current || ctx.measureText(test).width <= maxWidth) {
          current = test;
        } else {
          out.push(current);
          current = g;
        }
      });
    };

    chunks.forEach(pushPiece);
    if (current) out.push(current);
    return out;
  }

  function wrapLines(ctx, text, maxWidth) {
    const raw = String(text || '').replace(/\r\n/g, '\n');
    if (!raw.trim()) return [];
    const safeMax = Math.max(40, maxWidth);
    const lines = [];

    raw.split('\n').forEach(paragraph => {
      const trimmed = paragraph.trim();
      if (!trimmed) return;
      const words = trimmed.split(/\s+/);
      let current = '';

      words.forEach(word => {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width <= safeMax) {
          current = test;
        } else {
          if (current) {
            lines.push(current);
            current = '';
          }
          if (ctx.measureText(word).width <= safeMax) {
            current = word;
          } else {
            const parts = breakLongToken(ctx, word, safeMax);
            if (parts.length > 1) {
              lines.push(...parts.slice(0, -1));
              current = parts[parts.length - 1];
            } else {
              current = parts[0] || '';
            }
          }
        }
      });
      if (current) lines.push(current);
    });

    return lines;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function formatMMKShort(val) {
    return (Number(val) || 0).toLocaleString('en-US');
  }

  /* =======================================================
     CANVAS RENDERER 1: CUSTOMER RECEIPT (Printer A)
     ======================================================= */
  async function renderReceiptCanvas(order, deliveryRec, settings) {
    const is58 = settings.paperSize === '58mm';
    const width = is58 ? 384 : 576;
    const pad = is58 ? 10 : 18;
    const contentW = width - pad * 2;
    const fontFamily = '"Noto Sans Myanmar", sans-serif';
    const scale = is58 ? 1.42 : 1.78;
    const titleSize = Math.round((Number(settings.receiptHeaderSize) || 16) * scale);
    const headerBold = settings.receiptHeaderBold !== false;
    const baseSize = Math.round((Number(settings.receiptBodySize) || 13) * scale);
    const bodyBold = Boolean(settings.receiptBodyBold);
    const smallSize = Math.max(13, Math.round(baseSize * 0.88));
    const totalSize = Math.round((Number(settings.receiptTotalSize) || 16) * scale);
    const totalBold = settings.receiptTotalBold !== false;
    const footerSize = Math.round((Number(settings.receiptFooterSize) || 12) * scale);
    const footerBold = Boolean(settings.receiptFooterBold);

    const logoImg = (settings.shopLogo && settings.showLogoOnReceipt !== false)
      ? await loadImage(settings.shopLogo)
      : null;

    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = width;
    const mctx = measureCanvas.getContext('2d');
    const ops = [];
    let y = 14;

    if (logoImg) {
      const configuredLogo = Number(settings.receiptLogoSize) || 64;
      const maxLogo = Math.min(contentW, Math.max(48, Math.round(configuredLogo * (is58 ? 1.65 : 2.15))));
      const ratio = Math.min(maxLogo / logoImg.width, maxLogo / logoImg.height, 1);
      const lw = Math.round(logoImg.width * ratio);
      const lh = Math.round(logoImg.height * ratio);
      ops.push({ type: 'img', img: logoImg, x: Math.round((width - lw) / 2), y, w: lw, h: lh });
      y += lh + 10;
    }

    const pushCenter = (text, size, bold = false) => {
      mctx.font = `${bold ? '700' : '500'} ${size}px ${fontFamily}`;
      const lines = wrapLines(mctx, text, contentW);
      lines.forEach(line => {
        ops.push({ type: 'center', text: line, y: y + size, size, bold });
        y += Math.round(size * 1.38);
      });
    };

    const pushDivider = () => {
      y += 4;
      ops.push({ type: 'divider', y });
      y += 10;
    };

    const pushRow = (left, right, size = baseSize, bold = false) => {
      mctx.font = `${bold ? '700' : '500'} ${size}px ${fontFamily}`;
      const rightW = mctx.measureText(String(right || '')).width;
      const leftMaxW = Math.max(80, contentW - rightW - 12);
      const leftLines = wrapLines(mctx, left, leftMaxW);
      if (!leftLines.length) leftLines.push('');
      leftLines.forEach((line, idx) => {
        ops.push({
          type: 'row',
          left: line,
          right: idx === 0 ? String(right || '') : '',
          y: y + size,
          size,
          bold
        });
        y += Math.round(size * 1.42);
      });
    };

    pushCenter(settings.shopName || 'စုံစုံမာမီ စားသောက်ကုန်', titleSize, headerBold);
    if (settings.shopAddress) pushCenter(settings.shopAddress, smallSize, bodyBold);
    if (settings.shopPhone) pushCenter(`Ph: ${settings.shopPhone}`, smallSize, bodyBold);

    pushDivider();

    pushRow('ဘောင်ချာ', order.id || '-', smallSize, true);
    const saleTimeStr = order.createdAt
      ? new Date(order.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : '';
    pushRow('ရက်စွဲ', [order.saleDate || '', saleTimeStr].filter(Boolean).join(' '), smallSize, bodyBold);
    pushRow('လမ်းကြောင်း', order.channel === 'online' ? 'Online အရောင်း' : 'ဆိုင်အရောင်း', smallSize, bodyBold);
    const cashierLabel = order.soldByName || (order.soldByRole === 'staff' ? 'Staff' : 'Owner');
    pushRow('ငွေကိုင်', cashierLabel, smallSize, bodyBold);
    if (order.deliveryCity) pushRow('ပို့ရန်မြို့', order.deliveryCity, smallSize, bodyBold);
    const carrier = (deliveryRec && deliveryRec.carrier) || order.deliveryCarrier;
    if (carrier) pushRow('Delivery', carrier, smallSize, bodyBold);
    const payLabel = (order.paymentMethod || 'Cash') + (order.txRef ? ` (#${order.txRef})` : '');
    pushRow('ငွေပေးချေမှု', payLabel, smallSize, bodyBold);
    if (order.customer && order.customer.name) pushRow('ဖောက်သည်', order.customer.name, smallSize, bodyBold);
    if (order.customer && order.customer.phone) pushRow('ဖုန်း', order.customer.phone, smallSize, bodyBold);
    if (order.customer && order.customer.note) pushRow('လိပ်စာ', order.customer.note, smallSize, bodyBold);

    pushDivider();

    (order.items || []).forEach(it => {
      pushRow(`${it.name} × ${it.qty}`, formatMMKShort(it.total), baseSize, bodyBold);
      if (it.note) {
        pushRow(`  • ${it.note}`, '', smallSize - 1, false);
      }
    });

    pushDivider();

    pushRow('ပစ္စည်းဖိုး', formatMMKShort(order.subtotal), smallSize, bodyBold);
    if ((Number(order.discountAmount) || 0) > 0) {
      pushRow('လျှော့ဈေး', `- ${formatMMKShort(order.discountAmount)}`, smallSize, bodyBold);
    }
    if ((Number(order.delivery) || 0) > 0) {
      pushRow('ပို့ဆောင်ခ', formatMMKShort(order.delivery), smallSize, bodyBold);
    }
    (order.extraCharges || []).filter(c => Number(c.amount) > 0).forEach(c => {
      pushRow(c.label || 'အခြားခ', formatMMKShort(c.amount), smallSize, bodyBold);
    });

    y += 4;
    pushRow('စုစုပေါင်း', `MMK ${formatMMKShort(order.grandTotal)}`, totalSize, totalBold);

    if (order.paymentBreakdown && order.paymentBreakdown.cash > 0 && order.paymentBreakdown.digital > 0) {
      pushRow('Cash ငွေသား', formatMMKShort(order.paymentBreakdown.cash), smallSize, bodyBold);
      pushRow(order.paymentBreakdown.digitalMethod || 'Online Pay', formatMMKShort(order.paymentBreakdown.digital), smallSize, bodyBold);
    } else if ((Number(order.codAmount) || 0) > 0) {
      if ((Number(order.paidNow) || 0) > 0) {
        pushRow(`ကြိုရှင်း (${order.paidMethod || ''})`, formatMMKShort(order.paidNow), smallSize, bodyBold);
      }
      pushRow('COD ငွေကောက်', formatMMKShort(order.codAmount), baseSize, true);
    } else if ((Number(order.received) || 0) > 0) {
      pushRow('လက်ခံ / ပြန်အမ်း', `${formatMMKShort(order.received)} / ${formatMMKShort(order.change)}`, smallSize, bodyBold);
    }

    if (settings.receiptFooter) {
      pushDivider();
      pushCenter(settings.receiptFooter, footerSize, footerBold);
    }

    y += 28;
    return paintOpsToCanvas(width, pad, Math.max(120, y), ops, fontFamily);
  }

  /* =======================================================
     CANVAS RENDERER 2: DYNAMIC AUTO-HEIGHT DELIVERY STICKER (Printer B — ESC/POS)
     Short customer info -> compact sticker (saves roll)
     Long multi-line Burmese address -> grows vertically cleanly (zero clipping!)
     ======================================================= */
  async function renderDeliveryStickerCanvas(deliveryRec, settings = getSettings(), opts = {}) {
    const paperSize = (opts.paperSize || settings.deliPaperSize || settings.paperSize || '80mm') === '58mm' ? '58mm' : '80mm';
    const is58 = paperSize === '58mm';
    const showShop = opts.showShop !== undefined ? Boolean(opts.showShop) : (settings.deliStickerShowShop !== false);
    const showItems = opts.showItems !== undefined ? Boolean(opts.showItems) : Boolean(settings.deliStickerShowItems);

    const width = is58 ? 384 : 576;
    const pad = is58 ? 12 : 20;
    const contentW = width - pad * 2;
    const fontFamily = '"Noto Sans Myanmar", sans-serif';

    const labelSize = is58 ? 17 : 21;
    const metaSize = is58 ? 18 : 22;
    const nameSize = is58 ? 24 : 31;
    const phoneSize = is58 ? 25 : 32;
    const addrSize = is58 ? 21 : 26;
    const bannerSize = is58 ? 24 : 31;

    const measureCanvas = document.createElement('canvas');
    measureCanvas.width = width;
    const mctx = measureCanvas.getContext('2d');
    const ops = [];
    let y = 10;

    // Outer top border bar for crisp sticker framing
    ops.push({ type: 'hline', y, thickness: 3 });
    y += 10;

    const pushLeft = (text, size, bold = false, lineGap = 1.42, maxW = contentW, xOffset = 0) => {
      mctx.font = `${bold ? '700' : '500'} ${size}px ${fontFamily}`;
      const lines = wrapLines(mctx, text, maxW);
      lines.forEach(line => {
        ops.push({ type: 'left', text: line, x: pad + xOffset, y: y + size, size, bold });
        y += Math.round(size * lineGap);
      });
    };

    const pushCenter = (text, size, bold = false, lineGap = 1.38) => {
      mctx.font = `${bold ? '700' : '500'} ${size}px ${fontFamily}`;
      const lines = wrapLines(mctx, text, contentW);
      lines.forEach(line => {
        ops.push({ type: 'center', text: line, y: y + size, size, bold });
        y += Math.round(size * lineGap);
      });
    };

    const pushDivider = (dashed = true) => {
      y += 4;
      ops.push({ type: dashed ? 'divider' : 'hline', y, thickness: dashed ? 1.5 : 2 });
      y += 10;
    };

    const pushRow = (left, right, size = metaSize, bold = false) => {
      mctx.font = `${bold ? '700' : '500'} ${size}px ${fontFamily}`;
      const rightStr = String(right || '');
      const rightW = rightStr ? mctx.measureText(rightStr).width : 0;
      const leftMaxW = rightStr ? Math.max(70, contentW - rightW - 12) : contentW;
      const leftLines = wrapLines(mctx, left, leftMaxW);
      if (!leftLines.length) leftLines.push('');
      leftLines.forEach((line, idx) => {
        ops.push({
          type: 'row',
          left: line,
          right: idx === 0 ? rightStr : '',
          y: y + size,
          size,
          bold
        });
        y += Math.round(size * 1.42);
      });
    };

    // 1. Optional Compact Sender Info (Shop Name + Phone)
    if (showShop) {
      const shopTitle = (settings.shopName || 'စုံစုံမာမီ စားသောက်ကုန်').trim();
      const senderLine = [shopTitle, settings.shopPhone ? `Ph: ${settings.shopPhone}` : ''].filter(Boolean).join(' · ');
      pushCenter(senderLine, labelSize, true, 1.32);
      pushDivider(false);
    }

    // 2. High-Contrast COD / PAID / RETURN Banner (instant courier visibility!)
    const cod = Math.max(0, Number(deliveryRec.codAmount) || 0);
    const isReturned = deliveryRec.status === 'returned';
    let bannerText = 'PAID (ငွေရှင်းပြီး)';
    let bannerInverted = false;
    if (isReturned) {
      bannerText = 'RETURN ပါဆယ်';
      bannerInverted = false;
    } else if (cod > 0) {
      bannerText = `COD: ${formatMMKShort(cod)} MMK`;
      bannerInverted = true;
    }
    mctx.font = `700 ${bannerSize}px ${fontFamily}`;
    const bannerLines = wrapLines(mctx, bannerText, contentW - 20);
    const lineH = Math.round(bannerSize * 1.36);
    const boxH = bannerLines.length * lineH + 16;
    ops.push({
      type: bannerInverted ? 'filledBox' : 'outlineBox',
      x: pad,
      y,
      w: contentW,
      h: boxH,
      lines: bannerLines,
      size: bannerSize,
      lineH
    });
    y += boxH + 12;

    // 3. Receiver Section (Dynamic — skips empty fields cleanly, wraps long Myanmar addresses!)
    const custName = String(deliveryRec.customerName || '').trim();
    const custPhone = String(deliveryRec.customerPhone || '').trim();
    const city = String(deliveryRec.deliveryCity || '').trim();
    const address = String(deliveryRec.customerAddress || '').trim();

    const hasAnyReceiver = Boolean(custName || custPhone || city || address);
    if (hasAnyReceiver) {
      pushLeft('ပေးပို့ရမည့်သူ (Receiver)', labelSize - 1, true, 1.28);
      y += 2;
      if (custName) {
        pushLeft(custName, nameSize, true, 1.36);
      }
      if (custPhone) {
        y += 2;
        pushLeft(`📞 ${custPhone}`, phoneSize, true, 1.34);
      }
      if (city) {
        y += 2;
        pushLeft(`မြို့: ${city}`, metaSize, true, 1.38);
      }
      if (address) {
        y += 2;
        pushLeft(address, addrSize, false, 1.44);
      }
      pushDivider(true);
    }

    // 4. Meta Row (Carrier, Order ID, Tracking, Date)
    const carrier = String(deliveryRec.carrier || '').trim();
    const orderId = String(deliveryRec.orderId || deliveryRec.id || '').trim();
    const tracking = String(deliveryRec.trackingNo || '').trim();
    const handedDate = String(deliveryRec.handedDate || '').trim();

    if (carrier) pushRow('Delivery', carrier, metaSize, true);
    if (orderId) pushRow('ဘောင်ချာ', orderId, labelSize, false);
    if (tracking) pushRow('Tracking', `#${tracking}`, labelSize, true);
    if (handedDate) pushRow('ရက်စွဲ', handedDate, labelSize, false);

    // 5. Optional Items Summary (only when enabled AND non-empty)
    const itemsSummary = String(deliveryRec.itemsSummary || '').trim();
    if (showItems && itemsSummary) {
      pushDivider(true);
      pushLeft('ပါဝင်ပစ္စည်း:', labelSize - 1, true, 1.28);
      pushLeft(itemsSummary, labelSize, false, 1.4);
    }

    // Crisp bottom framing line + tight tear padding
    y += 6;
    ops.push({ type: 'hline', y, thickness: 2.5 });
    y += 20;

    return paintOpsToCanvas(width, pad, Math.max(120, y), ops, fontFamily);
  }

  function paintOpsToCanvas(width, pad, height, ops, fontFamily) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000000';
    ctx.strokeStyle = '#000000';

    ops.forEach(op => {
      if (op.type === 'img') {
        ctx.drawImage(op.img, op.x, op.y, op.w, op.h);
      } else if (op.type === 'center') {
        ctx.font = `${op.bold ? '700' : '500'} ${op.size}px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.fillText(op.text, width / 2, op.y);
      } else if (op.type === 'left') {
        ctx.font = `${op.bold ? '700' : '500'} ${op.size}px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.fillText(op.text, op.x, op.y);
      } else if (op.type === 'hline') {
        ctx.save();
        ctx.lineWidth = op.thickness || 2;
        ctx.beginPath();
        ctx.moveTo(pad, op.y);
        ctx.lineTo(width - pad, op.y);
        ctx.stroke();
        ctx.restore();
      } else if (op.type === 'divider') {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = op.thickness || 1.5;
        ctx.beginPath();
        ctx.moveTo(pad, op.y);
        ctx.lineTo(width - pad, op.y);
        ctx.stroke();
        ctx.restore();
      } else if (op.type === 'row') {
        ctx.font = `${op.bold ? '700' : '500'} ${op.size}px ${fontFamily}`;
        ctx.textAlign = 'left';
        ctx.fillText(op.left, pad, op.y);
        if (op.right) {
          ctx.textAlign = 'right';
          ctx.fillText(op.right, width - pad, op.y);
        }
      } else if (op.type === 'filledBox') {
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.fillRect(op.x, op.y, op.w, op.h);
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${op.size}px ${fontFamily}`;
        ctx.textAlign = 'center';
        op.lines.forEach((line, idx) => {
          ctx.fillText(line, width / 2, op.y + 8 + idx * op.lineH + op.size * 0.94);
        });
        ctx.restore();
      } else if (op.type === 'outlineBox') {
        ctx.save();
        ctx.lineWidth = 3;
        ctx.strokeRect(op.x + 1.5, op.y + 1.5, op.w - 3, op.h - 3);
        ctx.fillStyle = '#000000';
        ctx.font = `700 ${op.size}px ${fontFamily}`;
        ctx.textAlign = 'center';
        op.lines.forEach((line, idx) => {
          ctx.fillText(line, width / 2, op.y + 8 + idx * op.lineH + op.size * 0.94);
        });
        ctx.restore();
      }
    });

    return canvas;
  }

  function encodeCanvasToEscPos(canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const bytesPerRow = Math.ceil(w / 8);
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, w, h).data;

    // 1. Convert canvas to 1-bit monochrome rows & record which rows actually contain ink
    const rawRows = new Uint8Array(bytesPerRow * h);
    const hasInk = new Uint8Array(h);
    let firstInkRow = -1;
    let lastInkRow = -1;

    for (let y = 0; y < h; y++) {
      const rowBase = y * bytesPerRow;
      let rowDirty = 0;
      for (let xb = 0; xb < bytesPerRow; xb++) {
        let byte = 0;
        const xBase = xb * 8;
        for (let bit = 0; bit < 8; bit++) {
          const x = xBase + bit;
          if (x < w) {
            const p = (y * w + x) * 4;
            const alpha = imgData[p + 3];
            if (alpha >= 60) {
              const lum = 0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2];
              if (lum < 165) {
                byte |= (0x80 >> bit);
              }
            }
          }
        }
        if (byte) {
          rawRows[rowBase + xb] = byte;
          rowDirty = 1;
        }
      }
      if (rowDirty) {
        hasInk[y] = 1;
        if (firstInkRow === -1) firstInkRow = y;
        lastInkRow = y;
      }
    }

    const parts = [new Uint8Array([0x1b, 0x40])]; // ESC @ Initialize

    // 2. Skip empty margins & large blank gaps (>= 8 rows) with 3-byte ESC J fast paper feed
    //    and send inked regions in compact GS v 0 bands (max 128 rows) so paper feeds smoothly
    if (firstInkRow !== -1) {
      const MIN_BLANK_SKIP = 8;
      const MAX_BAND_ROWS = 128;
      let y = firstInkRow;

      while (y <= lastInkRow) {
        // Count blank rows starting at y
        let blankCount = 0;
        while (y + blankCount <= lastInkRow && !hasInk[y + blankCount]) {
          blankCount++;
        }
        if (blankCount >= MIN_BLANK_SKIP) {
          let rem = blankCount;
          while (rem > 0) {
            const step = Math.min(255, rem);
            parts.push(new Uint8Array([0x1b, 0x4a, step])); // ESC J n: fast feed n dots
            rem -= step;
          }
          y += blankCount;
          continue;
        }

        // Build an inked band (stops before a blank gap >= MIN_BLANK_SKIP or at MAX_BAND_ROWS)
        const bandStart = y;
        let bandEnd = y;
        let scan = y;

        while (scan <= lastInkRow && (scan - bandStart) < MAX_BAND_ROWS) {
          if (hasInk[scan]) {
            bandEnd = scan;
            scan++;
          } else {
            let gap = 0;
            while (scan + gap <= lastInkRow && !hasInk[scan + gap]) gap++;
            if (gap >= MIN_BLANK_SKIP) break;
            if ((scan + gap - bandStart) > MAX_BAND_ROWS) break;
            scan += gap;
          }
        }

        const bandRows = bandEnd - bandStart + 1;
        const bandHeader = new Uint8Array([
          0x1d, 0x76, 0x30, 0x00,
          bytesPerRow & 0xff, (bytesPerRow >> 8) & 0xff,
          bandRows & 0xff, (bandRows >> 8) & 0xff
        ]);
        parts.push(bandHeader);
        parts.push(rawRows.subarray(bandStart * bytesPerRow, (bandEnd + 1) * bytesPerRow));
        y = bandEnd + 1;
      }
    }

    // 3. Feed 4 lines + partial cut (safely ignored if printer has no cutter)
    parts.push(new Uint8Array([0x1b, 0x64, 0x04, 0x1d, 0x56, 0x42, 0x00]));

    const totalLen = parts.reduce((sum, arr) => sum + arr.length, 0);
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const arr of parts) {
      out.set(arr, offset);
      offset += arr.length;
    }
    return out;
  }

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  async function sendRawBytesToPrinter(bytes, printerId) {
    const entry = livePool.get(printerId);
    if (!entry || !isEntryConnected(entry)) return false;

    if (entry.type === 'bluetooth') {
      const s = getSettings();
      const speed = s.btPrintSpeed || 'normal';
      const profile = speed === 'fast'
        ? { maxChunk: 244, noRespDelay: 2, respDelay: 0, pauseBytes: 6144, pauseMs: 10 }
        : (speed === 'safe'
          ? { maxChunk: 100, noRespDelay: 14, respDelay: 4, pauseBytes: 3072, pauseMs: 24 }
          : { maxChunk: 200, noRespDelay: 5, respDelay: 0, pauseBytes: 4096, pauseMs: 16 });

      const fallbacks = [profile.maxChunk, 180, 120, 64, 20].filter((v, idx, arr) => v <= profile.maxChunk && arr.indexOf(v) === idx);
      let chunkSize = (entry.negotiatedChunk && entry.negotiatedChunk <= profile.maxChunk)
        ? entry.negotiatedChunk
        : fallbacks[0];

      const useNoResp = Boolean(
        entry.btChar.properties.writeWithoutResponse &&
        typeof entry.btChar.writeValueWithoutResponse === 'function'
      );
      const delayMs = useNoResp ? profile.noRespDelay : profile.respDelay;

      let i = 0;
      let sincePause = 0;
      while (i < bytes.length) {
        const chunk = bytes.slice(i, i + chunkSize);
        try {
          if (useNoResp) {
            await entry.btChar.writeValueWithoutResponse(chunk);
          } else {
            await entry.btChar.writeValue(chunk);
          }
          entry.negotiatedChunk = chunkSize;
          i += chunk.length;
          sincePause += chunk.length;

          if (delayMs > 0) await sleep(delayMs);
          if (useNoResp && sincePause >= profile.pauseBytes) {
            sincePause = 0;
            await sleep(profile.pauseMs);
          }
        } catch (err) {
          // Auto step-down chunk size if printer MTU rejects larger packets
          const nextSmaller = fallbacks.find(sz => sz < chunkSize);
          if (nextSmaller && err && err.name !== 'NetworkError') {
            chunkSize = nextSmaller;
            entry.negotiatedChunk = chunkSize;
            continue;
          }
          throw err;
        }
      }
      return true;
    }

    if (entry.type === 'usb') {
      const chunkSize = 4096;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.slice(i, i + chunkSize);
        await entry.usbDevice.transferOut(entry.usbEndpointOut, chunk);
      }
      return true;
    }

    return false;
  }

  function openCanvasBrowserPrint(canvas, paperSize = '80mm', title = 'Print') {
    const dataUrl = canvas.toDataURL('image/png');
    const win = window.open('', '_blank', 'width=420,height=640');
    if (!win) {
      window.print();
      return false;
    }
    const mm = paperSize === '58mm' ? '58mm' : '80mm';
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>${title}</title>
        <style>
          @page { margin: 0; size: ${mm} auto; }
          body { margin: 0; padding: 2px; text-align: center; background: #fff; }
          img { width: 100%; max-width: ${mm}; height: auto; display: block; margin: 0 auto; }
        </style>
      </head>
      <body>
        <img src="${dataUrl}" onload="window.print(); setTimeout(() => window.close(), 300);" />
      </body>
      </html>
    `);
    win.document.close();
    return true;
  }

  /* =======================================================
     IN-APP SAVED / CONNECTED PRINTER PICKER MODAL
     Lets user pick directly from THEIR pre-connected / saved printers
     without triggering the OS nearby Bluetooth scanner on every print!
     ======================================================= */
  let pickerBackdrop = null;
  let activePickerResolve = null;
  let activePickerSlot = 'receipt';

  function ensurePickerModalDom() {
    if (pickerBackdrop && document.body.contains(pickerBackdrop)) return pickerBackdrop;

    const el = document.createElement('div');
    el.className = 'modal-backdrop prn-picker-backdrop';
    el.id = 'ssmPrinterPickerModal';
    el.innerHTML = `
      <div class="modal-box modal-sm prn-picker-box">
        <div class="modal-header">
          <div>
            <h2 class="modal-title" id="prnPickerTitle">Printer ရွေးချယ်ရန်</h2>
            <div class="prn-picker-sub" id="prnPickerSub">ချိတ်ထား / သိမ်းထားသော Printer များထဲမှ တစ်လုံးရွေးပါ</div>
          </div>
          <button type="button" class="modal-close" data-prn-close="1">&times;</button>
        </div>
        <div class="modal-body prn-picker-body">
          <div class="prn-picker-list" id="prnPickerList"></div>
          <div class="prn-picker-msg hidden" id="prnPickerMsg"></div>
        </div>
        <div class="modal-footer prn-picker-footer">
          <div class="prn-picker-add-row" id="prnPickerAddRow">
            <button type="button" class="prn-add-mini-btn" id="btnPrnPickerAddBt">
              <span>+ Bluetooth ရှာထည့်</span>
            </button>
            <button type="button" class="prn-add-mini-btn" id="btnPrnPickerAddUsb">
              <span>+ USB ရှာထည့်</span>
            </button>
          </div>
          <button type="button" class="receipt-btn-close" data-prn-close="1">ပိတ်မည်</button>
        </div>
      </div>
    `;
    document.body.appendChild(el);
    pickerBackdrop = el;

    const finish = (choice) => {
      el.classList.remove('open');
      const fn = activePickerResolve;
      activePickerResolve = null;
      if (typeof fn === 'function') fn(choice);
    };

    const showPickerMsg = (msg, isError = false) => {
      const box = el.querySelector('#prnPickerMsg');
      if (!box) return;
      if (!msg) {
        box.classList.add('hidden');
        box.textContent = '';
        return;
      }
      box.textContent = msg;
      box.classList.toggle('is-error', Boolean(isError));
      box.classList.remove('hidden');
    };

    el.addEventListener('click', async (e) => {
      if (e.target === el || e.target.closest('[data-prn-close]')) {
        finish(null);
        return;
      }

      // Connect / Disconnect individual printer WITHOUT closing modal (pre-connect 2-3 printers!)
      const connBtn = e.target.closest('[data-prn-conn]');
      if (connBtn) {
        e.stopPropagation();
        const pid = connBtn.dataset.prnConn;
        if (isPrinterConnected(pid)) {
          await disconnectPrinter(pid);
          renderPickerModalList(activePickerSlot);
          showPickerMsg('ချိတ်ဆက်မှု ဖြုတ်လိုက်ပါပြီ');
        } else {
          connBtn.disabled = true;
          connBtn.textContent = 'ချိတ်နေ...';
          showPickerMsg('');
          try {
            const rec = await connectSavedPrinter(pid, { allowTargetedPrompt: true });
            renderPickerModalList(activePickerSlot);
            showPickerMsg(`"${rec.name}" ချိတ်ဆက်ပြီးပါပြီ ✓`);
          } catch (err) {
            if (!(err && err.name === 'NotFoundError')) {
              showPickerMsg(err?.message || 'Printer ချိတ်ဆက်မရပါ', true);
            }
            renderPickerModalList(activePickerSlot);
          }
        }
        return;
      }

      // Select saved printer card to print immediately
      const card = e.target.closest('[data-prn-select]');
      if (card) {
        const pid = card.dataset.prnSelect;
        if (pid === '__BROWSER__') {
          finish({ type: 'browser', id: '', name: 'System / Browser Print' });
          return;
        }
        const rec = findSavedPrinterById(pid);
        if (rec) {
          finish(rec);
        }
      }
    });

    el.querySelector('#btnPrnPickerAddBt')?.addEventListener('click', async () => {
      showPickerMsg('');
      try {
        const rec = await addNewBluetoothPrinter({ assignSlot: '' });
        renderPickerModalList(activePickerSlot);
        showPickerMsg(`"${rec.name}" ချိတ်ဆက်ပြီး စာရင်းထဲသိမ်းပြီးပါပြီ ✓ — နှိပ်ပြီး Print ထုတ်နိုင်ပါသည်`);
      } catch (err) {
        if (err && err.name === 'NotFoundError') return;
        showPickerMsg(err?.message || 'Bluetooth Printer ချိတ်ဆက်မရပါ', true);
      }
    });

    el.querySelector('#btnPrnPickerAddUsb')?.addEventListener('click', async () => {
      showPickerMsg('');
      try {
        const rec = await addNewUsbPrinter({ assignSlot: '' });
        renderPickerModalList(activePickerSlot);
        showPickerMsg(`"${rec.name}" ချိတ်ဆက်ပြီး စာရင်းထဲသိမ်းပြီးပါပြီ ✓ — နှိပ်ပြီး Print ထုတ်နိုင်ပါသည်`);
      } catch (err) {
        if (err && err.name === 'NotFoundError') return;
        showPickerMsg(err?.message || 'USB Printer ချိတ်ဆက်မရပါ', true);
      }
    });

    return el;
  }

  function renderPickerModalList(slot = 'receipt') {
    if (!pickerBackdrop) return;
    const listEl = pickerBackdrop.querySelector('#prnPickerList');
    const addBtBtn = pickerBackdrop.querySelector('#btnPrnPickerAddBt');
    const addUsbBtn = pickerBackdrop.querySelector('#btnPrnPickerAddUsb');
    const caps = getCapabilities();

    if (addBtBtn) addBtBtn.classList.toggle('hidden', !caps.bluetooth);
    if (addUsbBtn) addUsbBtn.classList.toggle('hidden', !caps.usb);

    const printers = getPrintersWithStatus().filter(p => p.type !== 'browser');
    const typeLabelMap = { bluetooth: 'Bluetooth', usb: 'USB', browser: 'System' };

    let html = '';
    if (printers.length) {
      // Show live-connected printers at the top!
      const sorted = [...printers].sort((a, b) => Number(b.connected) - Number(a.connected));
      html += sorted.map(p => {
        const typeLbl = typeLabelMap[p.type] || 'Printer';
        const roleBadges = [];
        if (p.isReceiptDefault) roleBadges.push('ဘောင်ချာ');
        if (p.isDeliveryDefault) roleBadges.push('Delivery');
        const statusTxt = p.connected ? 'ချိတ်ထားပြီး · နှိပ်ပြီးထုတ်မည်' : 'သိမ်းထားပြီး · နှိပ်ချိတ်ထုတ်မည်';
        return `
          <div class="prn-pick-card ${p.connected ? 'is-live' : ''}" data-prn-select="${escapeHtmlLocal(p.id)}" role="button" tabindex="0">
            <div class="prn-pick-left">
              <span class="prn-live-dot ${p.connected ? 'is-on' : ''}"></span>
              <div class="prn-pick-meta">
                <div class="prn-pick-name">${escapeHtmlLocal(p.name)}</div>
                <div class="prn-pick-tags">
                  <span class="prn-tag">${typeLbl}</span>
                  <span class="prn-tag">${p.paperSize}</span>
                  ${roleBadges.map(rb => `<span class="prn-tag is-default">${rb}</span>`).join('')}
                </div>
                <div class="prn-pick-state ${p.connected ? 'is-on' : ''}">${statusTxt}</div>
              </div>
            </div>
            <button type="button" class="prn-conn-chip ${p.connected ? 'is-live' : ''}" data-prn-conn="${escapeHtmlLocal(p.id)}">
              ${p.connected ? 'ဖြုတ်' : 'ချိတ်'}
            </button>
          </div>
        `;
      }).join('');
    } else {
      html += `
        <div class="prn-picker-empty">
          သိမ်းထားသော Bluetooth / USB Printer မရှိသေးပါ။<br/>
          အောက်က <strong>+ Bluetooth ရှာထည့်</strong> ကိုနှိပ်ပြီး Printer ၁ လုံး၊ ၂ လုံး ကြိုချိတ်ထားနိုင်ပါသည်။
        </div>
      `;
    }

    // Always include System / AirPrint option at bottom
    html += `
      <div class="prn-pick-card is-system" data-prn-select="__BROWSER__" role="button" tabindex="0">
        <div class="prn-pick-left">
          <span class="prn-live-dot is-sys"></span>
          <div class="prn-pick-meta">
            <div class="prn-pick-name">System / Browser Print</div>
            <div class="prn-pick-state">ဖုန်း / iPad AirPrint / RawBT / ကွန်ပျူတာ Print</div>
          </div>
        </div>
        <span class="prn-tag">အသင့်</span>
      </div>
    `;

    listEl.innerHTML = html;
  }

  function openPrinterPickerModal(opts = {}) {
    const slot = normSlot(opts.slot || 'receipt');
    activePickerSlot = slot;
    const modal = ensurePickerModalDom();
    const titleEl = modal.querySelector('#prnPickerTitle');
    const msgEl = modal.querySelector('#prnPickerMsg');

    if (titleEl) {
      titleEl.textContent = opts.title || (slot === 'delivery' ? 'Delivery Sticker Printer ရွေးပါ' : 'ဘောင်ချာ Printer ရွေးပါ');
    }
    if (msgEl) {
      msgEl.classList.add('hidden');
      msgEl.textContent = '';
    }

    renderPickerModalList(slot);
    modal.classList.add('open');

    return new Promise((resolve) => {
      activePickerResolve = resolve;
    });
  }

  /* =======================================================
     UNIFIED PRINT ENTRYPOINTS (Multi-Printer Pool + In-App Picker)
     ======================================================= */
  async function executeSlotPrint(slot, renderCanvasFn, opts = {}) {
    const cfg = getSlotConfig(slot, opts);
    const shouldShowInAppPicker = !opts.printerId && (
      Boolean(opts.forcePrompt) ||
      (Boolean(opts.allowPrompt) && cfg.promptEveryTime && !opts.isAuto)
    );

    let chosen = null;

    if (opts.printerId) {
      chosen = findSavedPrinterById(opts.printerId);
      if (!chosen) throw new Error('ရွေးထားသော Printer မတွေ့ပါ');
    } else if (shouldShowInAppPicker) {
      const picked = await openPrinterPickerModal({ slot: cfg.slot });
      if (!picked) return { mode: 'canceled', slot: cfg.slot };
      chosen = picked;
    } else {
      const defPrinter = resolveDefaultPrinter(cfg.slot);
      chosen = defPrinter || { type: cfg.type || 'browser', id: '', name: 'System / Browser Print', paperSize: cfg.paperSize };
    }

    const effectivePaper = opts.paperSize || chosen.paperSize || cfg.paperSize || '80mm';
    const canvas = await renderCanvasFn(effectivePaper);

    if (!chosen || chosen.type === 'browser') {
      if (cfg.slot === 'delivery' || opts.forceCanvasBrowser) {
        openCanvasBrowserPrint(canvas, effectivePaper, cfg.slot === 'delivery' ? 'Delivery Sticker' : 'Receipt');
      } else {
        window.print();
      }
      return { mode: 'browser', slot: cfg.slot, copies: 1, deviceName: 'System / Browser Print' };
    }

    // Hardware printer (Bluetooth / USB)
    const caps = getCapabilities();
    const supported = chosen.type === 'bluetooth' ? caps.bluetooth : caps.usb;
    if (!supported) {
      if (!opts.noFallback) {
        openCanvasBrowserPrint(canvas, effectivePaper, cfg.slot === 'delivery' ? 'Delivery Sticker' : 'Receipt');
        return { mode: 'browser_fallback', slot: cfg.slot };
      }
      throw new Error(`ဒီ Browser မှာ ${chosen.type === 'bluetooth' ? 'Bluetooth' : 'USB'} တိုက်ရိုက်ချိတ်မရပါ`);
    }

    try {
      let targetRec = chosen;
      if (chosen.id) {
        targetRec = await connectSavedPrinter(chosen.id, { allowTargetedPrompt: !opts.isAuto });
      } else {
        // Legacy fallback when user selected bluetooth/usb mode without saving a printer yet
        if (opts.isAuto) throw new Error('Printer ကြိုချိတ်မထားရသေးပါ');
        targetRec = chosen.type === 'bluetooth'
          ? await addNewBluetoothPrinter({ assignSlot: cfg.slot })
          : await addNewUsbPrinter({ assignSlot: cfg.slot });
      }

      const bytes = encodeCanvasToEscPos(canvas);
      for (let c = 0; c < cfg.copies; c++) {
        const sent = await sendRawBytesToPrinter(bytes, targetRec.id);
        if (!sent) throw new Error('Printer သို့ ဒေတာပို့မရပါ');
        if (c + 1 < cfg.copies) await sleep(350);
      }

      return {
        mode: targetRec.type,
        slot: cfg.slot,
        printerId: targetRec.id,
        copies: cfg.copies,
        deviceName: targetRec.name
      };
    } catch (err) {
      if (err && err.name === 'NotFoundError') {
        return { mode: 'canceled', slot: cfg.slot };
      }
      if (!opts.noFallback && opts.isAuto) {
        openCanvasBrowserPrint(canvas, effectivePaper, cfg.slot === 'delivery' ? 'Delivery Sticker' : 'Receipt');
        return { mode: 'browser_fallback', slot: cfg.slot, error: err?.message || '' };
      }
      throw err;
    }
  }

  async function printReceipt(order, deliveryRec = null, opts = {}) {
    const s = getSettings();
    return executeSlotPrint('receipt', (paperSize) => renderReceiptCanvas(order, deliveryRec, { ...s, paperSize }), opts);
  }

  async function printDeliverySticker(deliveryRec, opts = {}) {
    const s = getSettings();
    return executeSlotPrint('delivery', (paperSize) => renderDeliveryStickerCanvas(deliveryRec, s, { ...opts, paperSize }), opts);
  }

  function buildSampleReceiptOrder() {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return {
      id: 'TEST-001',
      saleDate: todayIso,
      channel: 'shop',
      soldByName: 'Owner',
      paymentMethod: 'Cash',
      customer: { name: 'စမ်းသပ် ဘောင်ချာ', phone: '', note: '' },
      items: [{ name: 'ပုဇွန်ခြောက် (10 သား)', qty: 1, rate: 10000, total: 10000, note: '' }],
      subtotal: 10000,
      discountAmount: 0,
      delivery: 0,
      extraCharges: [],
      grandTotal: 10000,
      received: 10000,
      change: 0
    };
  }

  async function testPrintOnPrinter(printerId) {
    const sampleOrder = buildSampleReceiptOrder();
    return printReceipt(sampleOrder, null, {
      printerId,
      allowPrompt: false,
      forcePrompt: false,
      forceCanvasBrowser: true,
      noFallback: true
    });
  }

  async function testPrint() {
    const sampleOrder = buildSampleReceiptOrder();
    return printReceipt(sampleOrder, null, {
      allowPrompt: true,
      forcePrompt: true,
      forceCanvasBrowser: true,
      noFallback: false
    });
  }

  async function testDeliveryStickerPrint() {
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const sampleDelivery = {
      id: 'DEL-TEST',
      orderId: 'INV-TEST-001',
      trackingNo: 'RE-889900',
      carrier: 'Royal Express',
      handedDate: todayIso,
      customerName: 'မအေးအေးစမ်းသပ်',
      customerPhone: '09-123456789 / 09-987654321',
      deliveryCity: 'ရန်ကုန် (မြို့တွင်း)',
      customerAddress: 'အမှတ်(၁၂၃)၊သုမင်္ဂလာလမ်း၊သင်္ဃန်းကျွန်းမြို့နယ်၊ရန်ကုန်တိုင်းဒေသကြီး(ဖုန်းကြိုဆက်ပေးပါ)',
      itemsSummary: 'ပုဇွန်ခြောက် 10 သားထုပ် × 2, Lovita Coffee × 1',
      codAmount: 25000,
      status: 'handed'
    };
    return printDeliverySticker(sampleDelivery, { allowPrompt: true, forcePrompt: true, noFallback: false });
  }

  // Silently re-attach any already-permitted USB/Bluetooth printers on page load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { tryAutoReconnectAll(); }, { once: true });
  } else {
    setTimeout(() => { tryAutoReconnectAll(); }, 120);
  }

  global.PosPrinter = {
    getCapabilities,
    getSavedPrinters,
    getPrintersWithStatus,
    isPrinterConnected,
    getStatus,
    getSlotConfig,
    isBluetoothConnected,
    isUsbConnected,
    addNewBluetoothPrinter,
    addNewUsbPrinter,
    connectSavedPrinter,
    connectBluetooth,
    connectUsb,
    tryAutoReconnect,
    tryAutoReconnectAll,
    disconnectPrinter,
    disconnect,
    openPrinterPickerModal,
    wrapLines,
    renderReceiptCanvas,
    renderDeliveryStickerCanvas,
    printReceipt,
    printDeliverySticker,
    testPrintOnPrinter,
    testPrint,
    testDeliveryStickerPrint
  };
})(window);
