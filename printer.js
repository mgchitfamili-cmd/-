/**
 * =========================================================
 * RECEIPT & DELIVERY STICKER THERMAL PRINTER CONTROLLER (printer.js)
 * Dual ESC/POS Slots:
 *  - 'receipt'  -> Printer A (Customer Receipts, 58mm / 80mm)
 *  - 'delivery' -> Printer B (Delivery Stickers, 58mm / 80mm, auto-height!)
 * Features:
 *  - Web Bluetooth ESC/POS Thermal Printers (Chrome Android/Desktop)
 *  - WebUSB ESC/POS Thermal Printers (Chrome Desktop/Android OTG)
 *  - System / AirPrint Fallback (iPad Safari / Desktop Print)
 *  - Grapheme-safe Myanmar Unicode wrapping (no clipping on spaceless addresses!)
 *  - Always-prompt picker support so users pick Printer A for receipts & Printer B for stickers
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

  // Independent connection handles for Printer A ('receipt') and Printer B ('delivery')
  const slots = {
    receipt: { btDevice: null, btChar: null, usbDevice: null, usbEndpointOut: null },
    delivery: { btDevice: null, btChar: null, usbDevice: null, usbEndpointOut: null }
  };

  function normSlot(slot) {
    return slot === 'delivery' ? 'delivery' : 'receipt';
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
      savedPrinters: [],
      autoPrint: false,
      printCopies: 1,
      receiptPromptEveryTime: true,
      deliPrinterType: '',
      deliPrinterName: '',
      deliPaperSize: '80mm',
      deliPromptEveryTime: true,
      deliStickerShowShop: true,
      deliStickerShowItems: false,
      deliStickerCopies: 1
    };
  }

  function getSlotConfig(slot, overrideOpts = {}) {
    const s = getSettings();
    const key = normSlot(slot);
    if (key === 'delivery') {
      const type = overrideOpts.printerType || s.deliPrinterType || s.printerType || 'browser';
      const paperSize = overrideOpts.paperSize || s.deliPaperSize || s.paperSize || '80mm';
      const name = s.deliPrinterName || '';
      const copies = Number(overrideOpts.copies || s.deliStickerCopies) === 2 ? 2 : 1;
      const promptEveryTime = s.deliPromptEveryTime !== undefined ? Boolean(s.deliPromptEveryTime) : true;
      return { slot: 'delivery', type, paperSize: paperSize === '58mm' ? '58mm' : '80mm', name, copies, promptEveryTime };
    }
    const type = overrideOpts.printerType || s.printerType || 'browser';
    const paperSize = overrideOpts.paperSize || s.paperSize || '80mm';
    const name = s.printerName || '';
    const copies = Number(overrideOpts.copies || s.printCopies) === 2 ? 2 : 1;
    const promptEveryTime = s.receiptPromptEveryTime !== undefined ? Boolean(s.receiptPromptEveryTime) : true;
    return { slot: 'receipt', type, paperSize: paperSize === '58mm' ? '58mm' : '80mm', name, copies, promptEveryTime };
  }

  function emitStatus(slot = 'receipt') {
    document.dispatchEvent(new CustomEvent('app:printerstatus', {
      detail: {
        slot: normSlot(slot),
        receipt: getStatus('receipt'),
        delivery: getStatus('delivery'),
        ...getStatus(slot)
      }
    }));
  }

  function getCapabilities() {
    return {
      bluetooth: Boolean(navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function'),
      usb: Boolean(navigator.usb && typeof navigator.usb.requestDevice === 'function')
    };
  }

  function isBluetoothConnected(slot = 'receipt') {
    const st = slots[normSlot(slot)];
    return Boolean(st.btDevice && st.btDevice.gatt && st.btDevice.gatt.connected && st.btChar);
  }

  function isUsbConnected(slot = 'receipt') {
    const st = slots[normSlot(slot)];
    return Boolean(st.usbDevice && st.usbDevice.opened && st.usbEndpointOut !== null);
  }

  function getStatus(slot = 'receipt') {
    const cfg = getSlotConfig(slot);
    const st = slots[cfg.slot];
    if (cfg.type === 'bluetooth') {
      const ok = isBluetoothConnected(cfg.slot);
      return {
        slot: cfg.slot,
        type: 'bluetooth',
        connected: ok,
        deviceName: ok ? (st.btDevice.name || cfg.name || 'Bluetooth Printer') : (cfg.name || '')
      };
    }
    if (cfg.type === 'usb') {
      const ok = isUsbConnected(cfg.slot);
      return {
        slot: cfg.slot,
        type: 'usb',
        connected: ok,
        deviceName: ok ? (st.usbDevice.productName || cfg.name || 'USB Printer') : (cfg.name || '')
      };
    }
    return {
      slot: cfg.slot,
      type: 'browser',
      connected: true,
      deviceName: cfg.name || 'System / Browser Print'
    };
  }

  async function rememberPrinter(name, type, paperSize, slot = 'receipt') {
    if (!global.SettingsStore) return;
    const s = getSettings();
    const key = normSlot(slot);
    const list = Array.isArray(s.savedPrinters) ? [...s.savedPrinters] : [];
    const cleanName = String(name || '').trim();
    const resolvedPaper = paperSize === '58mm' ? '58mm' : (key === 'delivery' ? (s.deliPaperSize || '80mm') : (s.paperSize || '80mm'));

    if (cleanName) {
      const idx = list.findIndex(p => p.type === type && p.name.toLowerCase() === cleanName.toLowerCase());
      const rec = {
        id: idx >= 0 ? list[idx].id : ('prn_' + Date.now().toString(36)),
        name: cleanName,
        type,
        paperSize: resolvedPaper
      };
      if (idx >= 0) list[idx] = rec;
      else list.unshift(rec);
    }

    if (key === 'delivery') {
      await global.SettingsStore.save({
        deliPrinterType: type,
        deliPrinterName: cleanName,
        savedPrinters: list
      });
    } else {
      await global.SettingsStore.save({
        printerType: type,
        printerName: cleanName,
        savedPrinters: list
      });
    }
  }

  /* =======================================================
     BLUETOOTH CONNECTION (Web Bluetooth — Slot-Aware)
     ======================================================= */
  async function attachBluetoothDevice(device, slot = 'receipt') {
    const key = normSlot(slot);
    const st = slots[key];

    const server = await device.gatt.connect();
    let writableChar = null;

    for (const svcUuid of BLE_PRINTER_SERVICES) {
      try {
        const svc = await server.getPrimaryService(svcUuid);
        const chars = await svc.getCharacteristics();
        const found = chars.find(c => c.properties.writeWithoutResponse || c.properties.write);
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
          const found = chars.find(c => c.properties.writeWithoutResponse || c.properties.write);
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

    st.btDevice = device;
    st.btChar = writableChar;

    device.addEventListener('gattserverdisconnected', () => {
      if (slots[key].btDevice === device) {
        slots[key].btChar = null;
        emitStatus(key);
      }
    });

    const devName = device.name || 'Bluetooth Printer';
    await rememberPrinter(devName, 'bluetooth', null, key);
    emitStatus(key);
    return devName;
  }

  async function connectBluetooth(slot = 'receipt') {
    const key = normSlot(slot);
    if (!getCapabilities().bluetooth) {
      throw new Error('ဒီ Browser မှာ Bluetooth တိုက်ရိုက်ချိတ်မရပါ (Android/PC Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)');
    }
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_PRINTER_SERVICES
    });
    return attachBluetoothDevice(device, key);
  }

  /* =======================================================
     USB CONNECTION (WebUSB — Slot-Aware)
     ======================================================= */
  async function attachUsbDevice(device, slot = 'receipt') {
    const key = normSlot(slot);
    const st = slots[key];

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
    st.usbDevice = device;
    st.usbEndpointOut = outEp;

    const devName = device.productName || device.manufacturerName || 'USB Thermal Printer';
    await rememberPrinter(devName, 'usb', null, key);
    emitStatus(key);
    return devName;
  }

  async function connectUsb(slot = 'receipt') {
    const key = normSlot(slot);
    if (!getCapabilities().usb) {
      throw new Error('ဒီ Browser မှာ USB တိုက်ရိုက်ချိတ်မရပါ (PC/Android Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)');
    }
    const device = await navigator.usb.requestDevice({ filters: [] });
    return attachUsbDevice(device, key);
  }

  async function tryAutoReconnect(slot = 'receipt') {
    const cfg = getSlotConfig(slot);
    if (cfg.type === 'bluetooth') {
      if (isBluetoothConnected(cfg.slot)) return true;
      if (navigator.bluetooth && typeof navigator.bluetooth.getDevices === 'function') {
        try {
          const devices = await navigator.bluetooth.getDevices();
          const target = cfg.name
            ? devices.find(d => (d.name || '').toLowerCase() === cfg.name.toLowerCase())
            : null;
          if (target) {
            await attachBluetoothDevice(target, cfg.slot);
            return true;
          }
        } catch {
          return false;
        }
      }
      return false;
    }

    if (cfg.type === 'usb') {
      if (isUsbConnected(cfg.slot)) return true;
      if (navigator.usb && typeof navigator.usb.getDevices === 'function') {
        try {
          const devices = await navigator.usb.getDevices();
          const target = cfg.name
            ? devices.find(d => (d.productName || '').toLowerCase() === cfg.name.toLowerCase())
            : null;
          if (target) {
            await attachUsbDevice(target, cfg.slot);
            return true;
          }
        } catch {
          return false;
        }
      }
      return false;
    }

    return true;
  }

  async function disconnectSlot(key) {
    const st = slots[key];
    if (st.btDevice) {
      try {
        if (st.btDevice.gatt && st.btDevice.gatt.connected) st.btDevice.gatt.disconnect();
      } catch {}
    }
    st.btDevice = null;
    st.btChar = null;

    if (st.usbDevice) {
      try {
        if (st.usbDevice.opened) await st.usbDevice.close();
      } catch {}
    }
    st.usbDevice = null;
    st.usbEndpointOut = null;
    emitStatus(key);
  }

  async function disconnect(slot = 'receipt') {
    if (slot === 'all') {
      await disconnectSlot('receipt');
      await disconnectSlot('delivery');
      return;
    }
    await disconnectSlot(normSlot(slot));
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

    const header = [
      0x1b, 0x40,
      0x1d, 0x76, 0x30, 0x00,
      bytesPerRow & 0xff, (bytesPerRow >> 8) & 0xff,
      h & 0xff, (h >> 8) & 0xff
    ];
    const footer = [
      0x1b, 0x64, 0x04,       // Feed 4 lines
      0x1d, 0x56, 0x42, 0x00  // Partial cut (safely ignored if printer has no cutter)
    ];

    const out = new Uint8Array(header.length + bytesPerRow * h + footer.length);
    out.set(header, 0);

    let offset = header.length;
    for (let y = 0; y < h; y++) {
      for (let xb = 0; xb < bytesPerRow; xb++) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = xb * 8 + bit;
          if (x < w) {
            const p = (y * w + x) * 4;
            const alpha = imgData[p + 3];
            const lum = alpha < 60
              ? 255
              : (0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2]);
            if (lum < 165) {
              byte |= (0x80 >> bit);
            }
          }
        }
        out[offset++] = byte;
      }
    }

    out.set(footer, offset);
    return out;
  }

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  async function sendRawBytes(bytes, slot = 'receipt', printerType = 'bluetooth') {
    const key = normSlot(slot);
    const st = slots[key];

    if (printerType === 'bluetooth' && isBluetoothConnected(key)) {
      const chunkSize = 100;
      const useNoResp = Boolean(st.btChar.properties.writeWithoutResponse);
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.slice(i, i + chunkSize);
        if (useNoResp && typeof st.btChar.writeValueWithoutResponse === 'function') {
          await st.btChar.writeValueWithoutResponse(chunk);
        } else {
          await st.btChar.writeValue(chunk);
        }
        await sleep(18);
      }
      return true;
    }

    if (printerType === 'usb' && isUsbConnected(key)) {
      const chunkSize = 4096;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.slice(i, i + chunkSize);
        await st.usbDevice.transferOut(st.usbEndpointOut, chunk);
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
     UNIFIED PRINT ENTRYPOINTS (Printer A & Printer B)
     ======================================================= */
  async function executeSlotPrint(slot, canvas, opts = {}) {
    const cfg = getSlotConfig(slot, opts);
    const shouldPrompt = Boolean(opts.forcePrompt) || (Boolean(opts.allowPrompt) && cfg.promptEveryTime && !opts.isAuto);

    if (cfg.type === 'bluetooth' || cfg.type === 'usb') {
      const caps = getCapabilities();
      const supported = cfg.type === 'bluetooth' ? caps.bluetooth : caps.usb;
      if (!supported) {
        if (!opts.noFallback) {
          openCanvasBrowserPrint(canvas, cfg.paperSize, cfg.slot === 'delivery' ? 'Delivery Sticker' : 'Receipt');
          return { mode: 'browser_fallback', slot: cfg.slot };
        }
        throw new Error(`ဒီ Browser မှာ ${cfg.type === 'bluetooth' ? 'Bluetooth' : 'USB'} တိုက်ရိုက်ချိတ်မရပါ`);
      }

      let ready = false;
      if (shouldPrompt) {
        // Explicit picker so user selects Printer A (receipt) or Printer B (delivery) cleanly
        try {
          if (cfg.type === 'bluetooth') await connectBluetooth(cfg.slot);
          else await connectUsb(cfg.slot);
          ready = true;
        } catch (err) {
          if (err && err.name === 'NotFoundError') {
            return { mode: 'canceled', slot: cfg.slot };
          }
          if (!opts.noFallback) {
            openCanvasBrowserPrint(canvas, cfg.paperSize, cfg.slot === 'delivery' ? 'Delivery Sticker' : 'Receipt');
            return { mode: 'browser_fallback', slot: cfg.slot, error: err?.message || '' };
          }
          throw err;
        }
      } else {
        ready = cfg.type === 'bluetooth' ? isBluetoothConnected(cfg.slot) : isUsbConnected(cfg.slot);
        if (!ready) ready = await tryAutoReconnect(cfg.slot);
        if (!ready && opts.allowPrompt) {
          try {
            if (cfg.type === 'bluetooth') await connectBluetooth(cfg.slot);
            else await connectUsb(cfg.slot);
            ready = true;
          } catch (err) {
            if (err && err.name === 'NotFoundError') {
              return { mode: 'canceled', slot: cfg.slot };
            }
            if (!opts.noFallback) {
              openCanvasBrowserPrint(canvas, cfg.paperSize, cfg.slot === 'delivery' ? 'Delivery Sticker' : 'Receipt');
              return { mode: 'browser_fallback', slot: cfg.slot, error: err?.message || '' };
            }
            throw err;
          }
        }
      }

      if (ready) {
        const bytes = encodeCanvasToEscPos(canvas);
        for (let c = 0; c < cfg.copies; c++) {
          await sendRawBytes(bytes, cfg.slot, cfg.type);
          if (c + 1 < cfg.copies) await sleep(350);
        }
        return { mode: cfg.type, slot: cfg.slot, copies: cfg.copies, deviceName: getStatus(cfg.slot).deviceName };
      }

      if (!opts.noFallback) {
        openCanvasBrowserPrint(canvas, cfg.paperSize, cfg.slot === 'delivery' ? 'Delivery Sticker' : 'Receipt');
        return { mode: 'browser_fallback', slot: cfg.slot };
      }
      throw new Error('Printer မချိတ်ဆက်ရသေးပါ');
    }

    // System / Browser Print
    if (cfg.slot === 'delivery') {
      openCanvasBrowserPrint(canvas, cfg.paperSize, 'Delivery Sticker');
    } else {
      window.print();
    }
    return { mode: 'browser', slot: cfg.slot, copies: 1 };
  }

  async function printReceipt(order, deliveryRec = null, opts = {}) {
    const s = getSettings();
    const cfg = getSlotConfig('receipt', opts);
    const canvas = await renderReceiptCanvas(order, deliveryRec, { ...s, paperSize: cfg.paperSize });
    return executeSlotPrint('receipt', canvas, opts);
  }

  async function printDeliverySticker(deliveryRec, opts = {}) {
    const s = getSettings();
    const canvas = await renderDeliveryStickerCanvas(deliveryRec, s, opts);
    return executeSlotPrint('delivery', canvas, opts);
  }

  async function testPrint() {
    const s = getSettings();
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const sampleOrder = {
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
    if (s.printerType === 'bluetooth' || s.printerType === 'usb') {
      return printReceipt(sampleOrder, null, { allowPrompt: true, forcePrompt: false, noFallback: false });
    }
    const canvas = await renderReceiptCanvas(sampleOrder, null, s);
    openCanvasBrowserPrint(canvas, s.paperSize, 'Test Receipt');
    return { mode: 'browser', slot: 'receipt' };
  }

  async function testDeliveryStickerPrint() {
    const s = getSettings();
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
    return printDeliverySticker(sampleDelivery, { allowPrompt: true, noFallback: false });
  }

  global.PosPrinter = {
    getCapabilities,
    getStatus,
    getSlotConfig,
    isBluetoothConnected,
    isUsbConnected,
    connectBluetooth,
    connectUsb,
    tryAutoReconnect,
    disconnect,
    wrapLines,
    renderReceiptCanvas,
    renderDeliveryStickerCanvas,
    printReceipt,
    printDeliverySticker,
    testPrint,
    testDeliveryStickerPrint
  };
})(window);
