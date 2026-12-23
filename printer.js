/**
 * =========================================================
 * RECEIPT & THERMAL PRINTER CONTROLLER (printer.js)
 * Supports:
 *  - System / Browser Print (AirPrint, Android Print, Windows/Mac)
 *  - Web Bluetooth ESC/POS Thermal Printers (Chrome Android/Desktop)
 *  - WebUSB ESC/POS Thermal Printers (Chrome Desktop/Android OTG)
 *  - Renders Myanmar Unicode + Shop Logo via Canvas -> ESC/POS Raster (GS v 0)
 * =========================================================
 */
(function (global) {
  'use strict';

  // Common GATT Service UUIDs used by BLE Thermal Printers (Xprinter, Gprinter, Rongta, PeriPage, etc.)
  const BLE_PRINTER_SERVICES = [
    '000018f0-0000-1000-8000-00805f9b34fb',
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '0000ae30-0000-1000-8000-00805f9b34fb'
  ];

  let btDevice = null;
  let btChar = null;
  let usbDevice = null;
  let usbEndpointOut = null;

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
      printCopies: 1
    };
  }

  function emitStatus() {
    document.dispatchEvent(new CustomEvent('app:printerstatus', {
      detail: getStatus()
    }));
  }

  function getCapabilities() {
    return {
      bluetooth: Boolean(navigator.bluetooth && typeof navigator.bluetooth.requestDevice === 'function'),
      usb: Boolean(navigator.usb && typeof navigator.usb.requestDevice === 'function')
    };
  }

  function isBluetoothConnected() {
    return Boolean(btDevice && btDevice.gatt && btDevice.gatt.connected && btChar);
  }

  function isUsbConnected() {
    return Boolean(usbDevice && usbDevice.opened && usbEndpointOut !== null);
  }

  function getStatus() {
    const s = getSettings();
    if (s.printerType === 'bluetooth') {
      return {
        type: 'bluetooth',
        connected: isBluetoothConnected(),
        deviceName: isBluetoothConnected() ? (btDevice.name || s.printerName || 'Bluetooth Printer') : (s.printerName || '')
      };
    }
    if (s.printerType === 'usb') {
      return {
        type: 'usb',
        connected: isUsbConnected(),
        deviceName: isUsbConnected() ? (usbDevice.productName || s.printerName || 'USB Printer') : (s.printerName || '')
      };
    }
    return {
      type: 'browser',
      connected: true,
      deviceName: s.printerName || 'System / Browser Print'
    };
  }

  async function rememberPrinter(name, type, paperSize) {
    if (!global.SettingsStore) return;
    const s = getSettings();
    const list = Array.isArray(s.savedPrinters) ? [...s.savedPrinters] : [];
    const cleanName = String(name || '').trim();
    if (cleanName) {
      const idx = list.findIndex(p => p.type === type && p.name.toLowerCase() === cleanName.toLowerCase());
      const rec = {
        id: idx >= 0 ? list[idx].id : ('prn_' + Date.now().toString(36)),
        name: cleanName,
        type,
        paperSize: paperSize === '58mm' ? '58mm' : (s.paperSize || '80mm')
      };
      if (idx >= 0) list[idx] = rec;
      else list.unshift(rec);
    }
    await global.SettingsStore.save({
      printerType: type,
      printerName: cleanName,
      savedPrinters: list
    });
  }

  /* =======================================================
     BLUETOOTH CONNECTION (Web Bluetooth)
     ======================================================= */
  async function attachBluetoothDevice(device) {
    const server = await device.gatt.connect();
    let writableChar = null;

    // 1. Try known printer services first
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
        // Service not present on this printer
      }
    }

    // 2. Fallback: scan all primary services for any writable characteristic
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

    btDevice = device;
    btChar = writableChar;

    device.addEventListener('gattserverdisconnected', () => {
      btChar = null;
      emitStatus();
    });

    const devName = device.name || 'Bluetooth Printer';
    await rememberPrinter(devName, 'bluetooth');
    emitStatus();
    return devName;
  }

  async function connectBluetooth() {
    if (!getCapabilities().bluetooth) {
      throw new Error('ဒီ Browser မှာ Bluetooth တိုက်ရိုက်ချိတ်မရပါ (Android/PC Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)');
    }
    const device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_PRINTER_SERVICES
    });
    return attachBluetoothDevice(device);
  }

  /* =======================================================
     USB CONNECTION (WebUSB)
     ======================================================= */
  async function attachUsbDevice(device) {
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
    usbDevice = device;
    usbEndpointOut = outEp;

    const devName = device.productName || device.manufacturerName || 'USB Thermal Printer';
    await rememberPrinter(devName, 'usb');
    emitStatus();
    return devName;
  }

  async function connectUsb() {
    if (!getCapabilities().usb) {
      throw new Error('ဒီ Browser မှာ USB တိုက်ရိုက်ချိတ်မရပါ (PC/Android Chrome သုံးပါ သို့မဟုတ် System Print ရွေးပါ)');
    }
    const device = await navigator.usb.requestDevice({ filters: [] });
    return attachUsbDevice(device);
  }

  async function tryAutoReconnect() {
    const s = getSettings();
    if (s.printerType === 'bluetooth') {
      if (isBluetoothConnected()) return true;
      if (navigator.bluetooth && typeof navigator.bluetooth.getDevices === 'function') {
        try {
          const devices = await navigator.bluetooth.getDevices();
          const target = devices.find(d => !s.printerName || (d.name || '').toLowerCase() === s.printerName.toLowerCase()) || devices[0];
          if (target) {
            await attachBluetoothDevice(target);
            return true;
          }
        } catch {
          return false;
        }
      }
      return false;
    }

    if (s.printerType === 'usb') {
      if (isUsbConnected()) return true;
      if (navigator.usb && typeof navigator.usb.getDevices === 'function') {
        try {
          const devices = await navigator.usb.getDevices();
          const target = devices.find(d => !s.printerName || (d.productName || '').toLowerCase() === s.printerName.toLowerCase()) || devices[0];
          if (target) {
            await attachUsbDevice(target);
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

  async function disconnect() {
    if (btDevice) {
      try {
        if (btDevice.gatt && btDevice.gatt.connected) btDevice.gatt.disconnect();
      } catch {}
    }
    btDevice = null;
    btChar = null;

    if (usbDevice) {
      try {
        if (usbDevice.opened) await usbDevice.close();
      } catch {}
    }
    usbDevice = null;
    usbEndpointOut = null;

    emitStatus();
  }

  /* =======================================================
     CANVAS RECEIPT RENDERER + ESC/POS RASTER (GS v 0)
     Renders crisp Myanmar Unicode + Shop Logo on 58mm / 80mm
     ======================================================= */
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

  function wrapLines(ctx, text, maxWidth) {
    const str = String(text || '').trim();
    if (!str) return [];
    const words = str.split(/\s+/);
    const lines = [];
    let current = '';

    words.forEach(word => {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    });
    if (current) lines.push(current);
    return lines;
  }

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

    // Build layout commands first so we know exact canvas height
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

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.max(120, y);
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
      } else if (op.type === 'divider') {
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 1.5;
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

    // ESC @ (init) + GS v 0 (raster bit image) + feed + cut
    const header = [
      0x1b, 0x40,
      0x1d, 0x76, 0x30, 0x00,
      bytesPerRow & 0xff, (bytesPerRow >> 8) & 0xff,
      h & 0xff, (h >> 8) & 0xff
    ];
    const footer = [
      0x1b, 0x64, 0x04,       // Feed 4 lines
      0x1d, 0x56, 0x42, 0x00  // Partial cut (ignored safely if printer has no cutter)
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
            // Luminance with white background blending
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

  async function sendRawBytes(bytes) {
    const s = getSettings();
    if (s.printerType === 'bluetooth' && isBluetoothConnected()) {
      const chunkSize = 100;
      const useNoResp = Boolean(btChar.properties.writeWithoutResponse);
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.slice(i, i + chunkSize);
        if (useNoResp && typeof btChar.writeValueWithoutResponse === 'function') {
          await btChar.writeValueWithoutResponse(chunk);
        } else {
          await btChar.writeValue(chunk);
        }
        await sleep(18);
      }
      return true;
    }

    if (s.printerType === 'usb' && isUsbConnected()) {
      const chunkSize = 4096;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.slice(i, i + chunkSize);
        await usbDevice.transferOut(usbEndpointOut, chunk);
      }
      return true;
    }

    return false;
  }

  /* =======================================================
     UNIFIED PRINT ENTRYPOINTS
     ======================================================= */
  async function printReceipt(order, deliveryRec = null, opts = {}) {
    const s = getSettings();
    const copies = Number(s.printCopies) === 2 ? 2 : 1;

    if (s.printerType === 'bluetooth' || s.printerType === 'usb') {
      let ready = await tryAutoReconnect();

      if (!ready && opts.allowPrompt) {
        try {
          if (s.printerType === 'bluetooth') await connectBluetooth();
          else await connectUsb();
          ready = true;
        } catch (err) {
          // User canceled picker or unsupported -> fall back smoothly to System Print
          if (!opts.noFallback) {
            window.print();
            return { mode: 'browser_fallback', error: err?.message || '' };
          }
          throw err;
        }
      }

      if (ready && order) {
        const canvas = await renderReceiptCanvas(order, deliveryRec, s);
        const bytes = encodeCanvasToEscPos(canvas);
        for (let c = 0; c < copies; c++) {
          await sendRawBytes(bytes);
          if (c + 1 < copies) await sleep(350);
        }
        return { mode: s.printerType, copies };
      }

      // If auto-print triggered on a fresh page without active BT/USB session, fall back to Browser Print
      if (!opts.noFallback) {
        window.print();
        return { mode: 'browser_fallback' };
      }
      throw new Error('Printer မချိတ်ဆက်ရသေးပါ');
    }

    // Default: System / Browser Print
    window.print();
    return { mode: 'browser', copies: 1 };
  }

  async function testPrint() {
    const s = getSettings();
    const now = new Date();
    const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const sampleOrder = {
      id: 'TEST-001',
      saleDate: todayIso,
      channel: 'shop',
      paymentMethod: 'Cash',
      customer: { name: 'စမ်းသပ် Print', phone: '', note: '' },
      items: [
        { name: 'ပုဇွန်ခြောက် (10 သား)', qty: 1, rate: 10000, total: 10000, note: '' }
      ],
      subtotal: 10000,
      discountAmount: 0,
      delivery: 0,
      extraCharges: [],
      grandTotal: 10000,
      received: 10000,
      change: 0
    };

    if (s.printerType === 'bluetooth' || s.printerType === 'usb') {
      return printReceipt(sampleOrder, null, { allowPrompt: true, noFallback: false });
    }

    // For System / Browser print on settings.html, open a temporary clean print modal or print preview
    const canvas = await renderReceiptCanvas(sampleOrder, null, s);
    const dataUrl = canvas.toDataURL('image/png');
    const win = window.open('', '_blank', 'width=420,height=640');
    if (win) {
      const mm = s.paperSize === '58mm' ? '58mm' : '80mm';
      win.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8" />
          <title>Test Print</title>
          <style>
            @page { margin: 0; size: ${mm} auto; }
            body { margin: 0; padding: 6px; text-align: center; background: #fff; }
            img { width: 100%; max-width: ${mm}; height: auto; display: block; margin: 0 auto; }
          </style>
        </head>
        <body>
          <img src="${dataUrl}" onload="window.print(); setTimeout(() => window.close(), 300);" />
        </body>
        </html>
      `);
      win.document.close();
      return { mode: 'browser' };
    } else {
      window.print();
      return { mode: 'browser' };
    }
  }

  global.PosPrinter = {
    getCapabilities,
    getStatus,
    isBluetoothConnected,
    isUsbConnected,
    connectBluetooth,
    connectUsb,
    tryAutoReconnect,
    disconnect,
    printReceipt,
    testPrint
  };
})(window);
