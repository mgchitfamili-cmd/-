/**
 * =========================================================
 * DATA LAYER (store.js)
 * LocalStorage now -> Swap only this file when moving to Firebase
 * =========================================================
 */
(function (global) {
  'use strict';

  const KEYS = {
    SEQUENCES: 'pos_sequences_v1',
    PRODUCTS: 'pos_products_v3',
    ORDERS: 'pos_orders_v1',
    CUSTOMERS: 'pos_customers_v1',
    HELD: 'pos_held_carts_v1',
    DELIVERIES: 'pos_deliveries_v1',
    CARRIERS: 'pos_carriers_v1',
    EXPENSES: 'pos_expenses_v1',
    EXPENSE_CATS: 'pos_expense_cats_v1',
    CITIES: 'pos_cities_v1',
    SETTINGS: 'pos_settings_v1',
    ACTIVITY: 'pos_activity_v1',
    STAFF: 'pos_staff_v1',
    SUPPLIERS: 'pos_suppliers_v1',
    PURCHASES: 'pos_purchases_v1',
    STOCK_ADJUST: 'pos_stock_adjust_v1'
  };

  const DEFAULT_CITIES = [
    'ရန်ကုန် (မြို့တွင်း)',
    'သန်လျင်',
    'မန္တလေး',
    'နေပြည်တော်',
    'ပဲခူး',
    'တောင်ကြီး',
    'မော်လမြိုင်',
    'ပုသိမ်',
    'ပြည်',
    'မကွေး',
    'မုံရွာ',
    'မြစ်ကြီးနား',
    'ထားဝယ်',
    'မြိတ်',
    'လားရှိုး'
  ];

  const SHARED_PROD_EXP_CAT = 'ဆီ / ဟင်းခတ် / ဂတ်စ် (မျှသုံး)';
  const SHARED_PROD_EXP_MIG_KEY = 'pos_exp_cat_shared_v1';

  const DEFAULT_EXPENSE_CATS = [
    SHARED_PROD_EXP_CAT,
    'ထုပ်ပိုးပစ္စည်း (အိတ် / စတစ်ကာ)',
    'ကုန်ကြမ်း / ဈေးဝယ်စရိတ်',
    'ပို့ဆောင်ခ / ကားဆီခ',
    'ဝန်ထမ်းလစာ',
    'ဆိုင်ခန်းငှားခ',
    'မီတာခ / ရေဖိုး / အင်တာနက်',
    'ကြော်ငြာခ / Boost',
    'စားသောက်စရိတ်',
    'အထွေထွေ'
  ];

  const DEFAULT_CARRIERS = [
    'ကိုယ်ပိုင်ကား',
    'Royal Express',
    'Ninja Van',
    'J&T Express',
    'YGN Express'
  ];

  const DEFAULT_SETTINGS = {
    shopName: 'စုံစုံမာမီ စားသောက်ကုန်',
    shopSub: 'STORE LEDGER',
    shopLogo: '',
    showLogoOnReceipt: true,
    receiptLogoSize: 64,
    receiptHeaderSize: 16,
    receiptHeaderBold: true,
    receiptBodySize: 13,
    receiptBodyBold: false,
    receiptTotalSize: 16,
    receiptTotalBold: true,
    receiptFooterSize: 12,
    receiptFooterBold: false,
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
    deliStickerCopies: 1,
    ownerPin: '',
    deliOverdueDays: 7,
    expiryWarnDays: 30,
    posItemLayout: 'normal',
    soundEnabled: true,
    soundVolume: 'normal',
    colorTheme: 'green',
    theme: 'light'
  };

  const DEFAULT_PRODUCTS = [
    {
      id: 'p_v1',
      name: 'ပုဇွန်ခြောက် (ရှယ်)',
      productType: 'variant',
      category: 'ရေထွက်',
      expiryDate: '2027-06-30',
      image: '',
      variants: [
        {
          id: 'v_101',
          label: '500 တန်ထုပ်',
          barcode: '8830001000014',
          sku: 'PZ-500',
          stock: 20,
          lowStockAt: 5,
          buyPrice: 350,
          sellPrice: 500,
          wholesalePrice: 450,
          tiers: []
        },
        {
          id: 'v_102',
          label: '10 သားထုပ်',
          barcode: '8830001000021',
          sku: 'PZ-10',
          stock: 15,
          lowStockAt: 3,
          buyPrice: 7000,
          sellPrice: 10000,
          wholesalePrice: 8000,
          tiers: []
        },
        {
          id: 'v_103',
          label: '20 သားထုပ်',
          barcode: '8830001000038',
          sku: 'PZ-20',
          stock: 10,
          lowStockAt: 2,
          buyPrice: 13500,
          sellPrice: 19000,
          wholesalePrice: 16000,
          tiers: []
        }
      ],
      createdAt: 1733800010000
    },
    {
      id: 'p_s1',
      name: 'Lovita (coffee mix)',
      productType: 'simple',
      sku: '',
      barcode: '8830000015306',
      expiryDate: '2027-05-15',
      category: 'မုန့်',
      stock: 10,
      lowStockAt: 2,
      buyPrice: 17000,
      sellPrice: 18000,
      wholesalePrice: 17500,
      tiers: [],
      image: '',
      createdAt: 1733800008000
    },
    {
      id: 'p_s2',
      name: 'SUNDAY (coffee mix)',
      productType: 'simple',
      sku: '',
      barcode: '8834000004193',
      expiryDate: '2026-12-28',
      category: 'မုန့်',
      stock: 8,
      lowStockAt: 2,
      buyPrice: 22000,
      sellPrice: 23000,
      wholesalePrice: 0,
      tiers: [],
      image: '',
      createdAt: 1733800007000
    },
    {
      id: 'p_s3',
      name: 'Best (ထိုင်းတီး)',
      productType: 'simple',
      sku: '',
      barcode: '',
      expiryDate: '',
      category: 'မုန့်',
      stock: 5,
      lowStockAt: 1,
      buyPrice: 20000,
      sellPrice: 21000,
      wholesalePrice: 0,
      tiers: [],
      image: '',
      createdAt: 1733800006000
    },
    {
      id: 'p_s4',
      name: 'SP cookie',
      productType: 'simple',
      sku: '',
      barcode: '50412000513158',
      expiryDate: '',
      category: 'မုန့်',
      stock: 12,
      lowStockAt: 2,
      buyPrice: 6000,
      sellPrice: 7000,
      wholesalePrice: 0,
      tiers: [],
      image: '',
      createdAt: 1733800002000
    }
  ];

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  // A single user action can touch several localStorage keys. Serialize cooperating
  // tabs and undo this action's writes on failure, without overwriting a newer edit.
  let actionBusy = false;
  let journal = null;
  function guardedAction(handler, onError) {
    return async function (...args) {
      args[0]?.preventDefault?.();
      if (actionBusy) return;
      actionBusy = true;
      const run = async () => {
        journal = new Map();
        try {
          return await handler(...args);
        } catch (error) {
          let incomplete = false;
          for (const [key, { before, written }] of [...journal].reverse()) {
            try {
              if (localStorage.getItem(key) !== written) {
                incomplete = true;
              } else if (before === null) {
                localStorage.removeItem(key);
              } else {
                localStorage.setItem(key, before);
              }
            } catch {
              incomplete = true;
            }
          }
          if (incomplete) throw new Error('စာရင်းပြန်ပြင်မရပါ။ ထပ်မသိမ်းမီ လက်ကျန်နှင့် မှတ်တမ်းများကို စစ်ဆေးပါ။');
          throw error;
        } finally {
          journal = null;
        }
      };
      try {
        if (global.navigator?.locks) return await global.navigator.locks.request('ssm-pos-inventory', run);
        return await run();
      } catch (error) {
        global.AppSound?.play('error');
        onError(error.message || 'သိမ်းဆည်းမရပါ');
      } finally {
        actionBusy = false;
      }
    };
  }

  function writeJson(key, value) {
    try {
      const written = JSON.stringify(value);
      const entry = journal && (journal.get(key) || { before: localStorage.getItem(key) });
      localStorage.setItem(key, written);
      if (journal) journal.set(key, { before: entry.before, written });
    } catch (err) {
      const isQuota = err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014);
      throw new Error(isQuota
        ? 'Storage ပြည့်နေသောကြောင့် သိမ်းဆည်းမရပါ — မှတ်တမ်းအဟောင်းအချို့ ရှင်းလင်းပါ'
        : 'ဒေတာသိမ်းဆည်းရာတွင် အမှားဖြစ်နေပါသည်');
    }
  }

  function getCompactDateStamp(dateObj = new Date()) {
    const yy = String(dateObj.getFullYear()).slice(-2);
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    return `${yy}${mm}${dd}`;
  }

  function generateUniqueCode(prefix, existingList) {
    const stamp = getCompactDateStamp();
    const base = `${prefix}-${stamp}-`;
    const existingIds = new Set((existingList || []).map(x => String(x?.id || '')));
    const seqs = readJson(KEYS.SEQUENCES, {});
    let maxSeq = Number(seqs[base]) || 0;
    // v88 installations may have deleted their latest document already.
    if (!maxSeq) (readJson(KEYS.ACTIVITY, []) || []).forEach(log => {
      if (log.refId) existingIds.add(String(log.refId));
    });
    existingIds.forEach(id => {
      if (id.startsWith(base)) {
        const tail = Number(id.slice(base.length));
        if (Number.isFinite(tail) && tail > maxSeq) maxSeq = tail;
      }
    });
    let seq = maxSeq + 1;
    let candidate = `${base}${String(seq).padStart(3, '0')}`;
    while (existingIds.has(candidate)) {
      seq += 1;
      candidate = `${base}${String(seq).padStart(3, '0')}`;
    }
    seqs[base] = seq;
    writeJson(KEYS.SEQUENCES, seqs);
    return candidate;
  }

  function getCurrentActorInfo() {
    try {
      const role = localStorage.getItem('pos_role_v1') === 'staff' ? 'staff' : 'admin';
      if (role === 'admin') return { name: 'Owner', role: 'admin', staffId: '' };
      const rawStaff = localStorage.getItem('pos_active_staff_v1');
      if (rawStaff) {
        const parsed = JSON.parse(rawStaff);
        if (parsed && parsed.name) {
          return { name: String(parsed.name), role: 'staff', staffId: String(parsed.id || '') };
        }
      }
      return { name: 'Staff', role: 'staff', staffId: '' };
    } catch {
      return { name: 'Owner', role: 'admin', staffId: '' };
    }
  }

  function fmtLogNum(val) {
    return (Number(val) || 0).toLocaleString('en-US');
  }

  function normalizeActivity(item) {
    const validModules = ['order', 'product', 'delivery', 'customer', 'expense', 'staff', 'barcode', 'purchase', 'supplier', 'stock', 'system'];
    const validActions = ['create', 'update', 'delete', 'alert', 'auth', 'print'];
    const ts = Number(item.timestamp) || Date.now();
    const d = new Date(ts);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return {
      id: item.id || ('ACT-' + ts.toString(36) + '-' + Math.random().toString(36).slice(2, 5)),
      timestamp: ts,
      date: item.date || iso,
      module: validModules.includes(item.module) ? item.module : 'system',
      action: validActions.includes(item.action) ? item.action : 'update',
      unusual: Boolean(item.unusual),
      actorName: String(item.actorName || 'Owner').trim(),
      actorRole: item.actorRole === 'staff' ? 'staff' : 'admin',
      staffId: String(item.staffId || '').trim(),
      title: String(item.title || '').trim(),
      detail: String(item.detail || '').trim(),
      refId: String(item.refId || '').trim()
    };
  }

  const ActivityStore = {
    MAX_LOGS: 1000,

    log(entry) {
      if (!entry || !entry.title) return null;
      const actor = getCurrentActorInfo();
      const record = normalizeActivity({
        ...entry,
        actorName: entry.actorName || actor.name,
        actorRole: entry.actorRole || actor.role,
        staffId: entry.staffId !== undefined ? entry.staffId : actor.staffId,
        timestamp: Date.now()
      });
      const list = readJson(KEYS.ACTIVITY, []);
      const arr = Array.isArray(list) ? list : [];
      arr.unshift(record);
      if (arr.length > this.MAX_LOGS) arr.length = this.MAX_LOGS;
      try {
        writeJson(KEYS.ACTIVITY, arr);
      } catch {
        // Secondary log must never abort a primary sale/stock save; trim and retry once
        try {
          arr.length = Math.min(arr.length, 200);
          writeJson(KEYS.ACTIVITY, arr);
        } catch {
          // Ignore if storage is completely full
        }
      }
      return record;
    },

    async getAll() {
      const list = readJson(KEYS.ACTIVITY, []);
      return Array.isArray(list) ? list.map(normalizeActivity) : [];
    },

    async clear() {
      const actor = getCurrentActorInfo();
      const kept = [normalizeActivity({
        module: 'system',
        action: 'delete',
        unusual: true,
        actorName: actor.name,
        actorRole: actor.role,
        title: 'လုပ်ဆောင်မှုမှတ်တမ်းများ ရှင်းလင်းခဲ့သည်',
        detail: 'မှတ်တမ်းအဟောင်းများကို ဖျက်လိုက်သည်'
      })];
      writeJson(KEYS.ACTIVITY, kept);
      return kept;
    }
  };

  function normalizeSavedPrinters(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set();
    const out = [];
    list.forEach((p, idx) => {
      if (!p || typeof p !== 'object') return;
      const name = String(p.name || '').trim();
      if (!name) return;
      const type = ['bluetooth', 'usb', 'browser'].includes(p.type) ? p.type : 'browser';
      const btDeviceId = String(p.btDeviceId || '').trim();
      const deviceName = String(p.deviceName || name).trim();
      const usbVendorId = p.usbVendorId !== undefined && p.usbVendorId !== null && p.usbVendorId !== '' ? Number(p.usbVendorId) : null;
      const usbProductId = p.usbProductId !== undefined && p.usbProductId !== null && p.usbProductId !== '' ? Number(p.usbProductId) : null;
      const usbSerialNumber = String(p.usbSerialNumber || '').trim();
      const key = btDeviceId
        ? `${type}__id__${btDeviceId}`
        : `${type}__${name.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        id: String(p.id || ('prn_' + idx + '_' + name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8))),
        name,
        deviceName,
        type,
        paperSize: p.paperSize === '58mm' ? '58mm' : '80mm',
        btDeviceId,
        usbVendorId,
        usbProductId,
        usbSerialNumber
      });
    });
    return out;
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.round(n)));
  }

  function normalizeSettings(raw) {
    const s = raw && typeof raw === 'object' ? raw : {};
    const overdue = clampNum(s.deliOverdueDays, 1, 90, DEFAULT_SETTINGS.deliOverdueDays);
    const expiryWarn = clampNum(s.expiryWarnDays, 1, 365, DEFAULT_SETTINGS.expiryWarnDays);
    const rawPin = String(s.ownerPin || '').replace(/\D/g, '').slice(0, 6);
    const printerType = ['bluetooth', 'usb', 'browser'].includes(s.printerType) ? s.printerType : 'browser';
    const printCopies = Number(s.printCopies) === 2 ? 2 : 1;
    const deliPrinterType = ['bluetooth', 'usb', 'browser'].includes(s.deliPrinterType) ? s.deliPrinterType : '';
    const deliStickerCopies = Number(s.deliStickerCopies) === 2 ? 2 : 1;
    const posItemLayout = ['normal', 'compact', 'list'].includes(s.posItemLayout) ? s.posItemLayout : 'normal';
    return {
      shopName: String(s.shopName || '').trim() || DEFAULT_SETTINGS.shopName,
      shopSub: String(s.shopSub !== undefined ? s.shopSub : DEFAULT_SETTINGS.shopSub).trim() || DEFAULT_SETTINGS.shopSub,
      shopLogo: typeof s.shopLogo === 'string' ? s.shopLogo : '',
      showLogoOnReceipt: s.showLogoOnReceipt !== undefined ? Boolean(s.showLogoOnReceipt) : true,
      receiptLogoSize: clampNum(s.receiptLogoSize, 28, 140, DEFAULT_SETTINGS.receiptLogoSize),
      receiptHeaderSize: clampNum(s.receiptHeaderSize, 12, 26, DEFAULT_SETTINGS.receiptHeaderSize),
      receiptHeaderBold: s.receiptHeaderBold !== undefined ? Boolean(s.receiptHeaderBold) : DEFAULT_SETTINGS.receiptHeaderBold,
      receiptBodySize: clampNum(s.receiptBodySize, 10, 20, DEFAULT_SETTINGS.receiptBodySize),
      receiptBodyBold: s.receiptBodyBold !== undefined ? Boolean(s.receiptBodyBold) : DEFAULT_SETTINGS.receiptBodyBold,
      receiptTotalSize: clampNum(s.receiptTotalSize, 12, 24, DEFAULT_SETTINGS.receiptTotalSize),
      receiptTotalBold: s.receiptTotalBold !== undefined ? Boolean(s.receiptTotalBold) : DEFAULT_SETTINGS.receiptTotalBold,
      receiptFooterSize: clampNum(s.receiptFooterSize, 10, 18, DEFAULT_SETTINGS.receiptFooterSize),
      receiptFooterBold: s.receiptFooterBold !== undefined ? Boolean(s.receiptFooterBold) : DEFAULT_SETTINGS.receiptFooterBold,
      shopPhone: String(s.shopPhone || '').trim(),
      shopAddress: String(s.shopAddress || '').trim(),
      receiptFooter: String(s.receiptFooter !== undefined ? s.receiptFooter : DEFAULT_SETTINGS.receiptFooter).trim(),
      paperSize: s.paperSize === '58mm' ? '58mm' : '80mm',
      printerType,
      printerName: String(s.printerName || '').trim(),
      receiptPrinterId: String(s.receiptPrinterId || '').trim(),
      savedPrinters: normalizeSavedPrinters(s.savedPrinters),
      autoPrint: Boolean(s.autoPrint),
      printCopies,
      btPrintSpeed: ['fast', 'normal', 'safe'].includes(s.btPrintSpeed) ? s.btPrintSpeed : 'normal',
      receiptPromptEveryTime: s.receiptPromptEveryTime !== undefined ? Boolean(s.receiptPromptEveryTime) : DEFAULT_SETTINGS.receiptPromptEveryTime,
      deliPrinterType,
      deliPrinterName: String(s.deliPrinterName || '').trim(),
      deliPrinterId: String(s.deliPrinterId || '').trim(),
      deliPaperSize: s.deliPaperSize === '58mm' ? '58mm' : '80mm',
      deliPromptEveryTime: s.deliPromptEveryTime !== undefined ? Boolean(s.deliPromptEveryTime) : DEFAULT_SETTINGS.deliPromptEveryTime,
      deliStickerShowShop: s.deliStickerShowShop !== undefined ? Boolean(s.deliStickerShowShop) : DEFAULT_SETTINGS.deliStickerShowShop,
      deliStickerShowItems: s.deliStickerShowItems !== undefined ? Boolean(s.deliStickerShowItems) : DEFAULT_SETTINGS.deliStickerShowItems,
      deliStickerCopies,
      ownerPin: rawPin,
      deliOverdueDays: overdue,
      expiryWarnDays: expiryWarn,
      posItemLayout,
      soundEnabled: s.soundEnabled !== undefined ? Boolean(s.soundEnabled) : true,
      soundVolume: ['soft', 'normal', 'loud'].includes(s.soundVolume) ? s.soundVolume : 'normal',
      colorTheme: s.colorTheme === 'blue' ? 'blue' : 'green',
      theme: s.theme === 'dark' ? 'dark' : 'light'
    };
  }

  const SettingsStore = {
    DEFAULTS: { ...DEFAULT_SETTINGS },

    getSync() {
      const saved = readJson(KEYS.SETTINGS, null);
      return normalizeSettings(saved);
    },

    async get() {
      return this.getSync();
    },

    async save(patch) {
      const current = this.getSync();
      const next = normalizeSettings({ ...current, ...(patch || {}) });
      writeJson(KEYS.SETTINGS, next);
      if (patch && typeof patch === 'object') {
        const keys = Object.keys(patch);
        if (keys.includes('ownerPin') && patch.ownerPin !== current.ownerPin) {
          ActivityStore.log({
            module: 'system',
            action: 'auth',
            unusual: true,
            title: next.ownerPin ? (current.ownerPin ? 'Owner PIN ပြောင်းလဲခဲ့သည်' : 'Owner PIN သတ်မှတ်ခဲ့သည်') : 'Owner PIN ဖြုတ်လိုက်သည်',
            detail: next.ownerPin ? 'လုံခြုံရေး PIN ဖွင့်ထားသည်' : 'Owner PIN ပိတ်ထားသည်'
          });
        } else if (keys.some(k => ['shopName', 'shopPhone', 'shopAddress', 'receiptFooter', 'shopLogo'].includes(k))) {
          ActivityStore.log({
            module: 'system',
            action: 'update',
            unusual: false,
            title: 'ဆိုင်အချက်အလက် / Logo ပြင်ဆင်ခဲ့သည်',
            detail: next.shopName
          });
        } else if (keys.some(k => ['printerType', 'printerName', 'autoPrint', 'paperSize', 'printCopies', 'receiptPromptEveryTime', 'deliPrinterType', 'deliPrinterName', 'deliPaperSize', 'deliPromptEveryTime', 'deliStickerShowShop', 'deliStickerShowItems', 'deliStickerCopies'].includes(k))) {
          ActivityStore.log({
            module: 'system',
            action: 'update',
            unusual: false,
            title: 'Printer Setting ပြင်ဆင်ခဲ့သည်',
            detail: `${next.printerName || next.printerType} · ${next.paperSize} · Auto Print: ${next.autoPrint ? 'ON' : 'OFF'}`
          });
        } else if (keys.some(k => ['deliOverdueDays', 'expiryWarnDays', 'posItemLayout', 'colorTheme', 'theme'].includes(k))) {
          ActivityStore.log({
            module: 'system',
            action: 'update',
            unusual: false,
            title: 'မျက်နှာပြင် / သတိပေးချက် Setting ပြင်ဆင်ခဲ့သည်',
            detail: `Theme: ${next.colorTheme}/${next.theme} · POS: ${next.posItemLayout} · Deli ≥ ${next.deliOverdueDays}ရက်`
          });
        }
      }
      document.dispatchEvent(new CustomEvent('app:settingschange', { detail: { settings: next } }));
      return next;
    },

    async reset() {
      const fresh = normalizeSettings(DEFAULT_SETTINGS);
      writeJson(KEYS.SETTINGS, fresh);
      ActivityStore.log({
        module: 'system',
        action: 'delete',
        unusual: true,
        title: 'Setting များ မူလအတိုင်း ပြန်ထားခဲ့သည်',
        detail: 'Default Settings Reset'
      });
      document.dispatchEvent(new CustomEvent('app:settingschange', { detail: { settings: fresh } }));
      return fresh;
    }
  };

  function normalizeTiers(tiers) {
    if (!Array.isArray(tiers)) return [];
    return tiers
      .map(t => ({
        minQty: Number(t.minQty) || 0,
        price: Number(t.price) || 0
      }))
      .filter(t => t.minQty > 0 && t.price > 0)
      .sort((a, b) => a.minQty - b.minQty);
  }

  function normalizeVariant(v, idx = 0) {
    return {
      id: v.id || ('v_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 5)),
      label: String(v.label || '').trim() || `အထုပ် ${idx + 1}`,
      barcode: String(v.barcode || '').trim(),
      sku: String(v.sku || '').trim(),
      stock: Math.max(0, Number(v.stock) || 0),
      lowStockAt: Math.max(0, Number(v.lowStockAt) || 0),
      buyPrice: Math.max(0, Number(v.buyPrice) || 0),
      sellPrice: Math.max(0, Number(v.sellPrice) || 0),
      wholesalePrice: Math.max(0, Number(v.wholesalePrice) || 0),
      tiers: normalizeTiers(v.tiers)
    };
  }

  function normalizeProduct(item) {
    const isVariant = item.productType === 'variant' && Array.isArray(item.variants) && item.variants.length > 0;
    const variants = isVariant ? item.variants.map((v, idx) => normalizeVariant(v, idx)) : [];

    return {
      id: item.id || ('p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
      name: String(item.name || '').trim(),
      productType: isVariant ? 'variant' : 'simple',
      sku: isVariant ? '' : String(item.sku || '').trim(),
      barcode: isVariant ? '' : String(item.barcode || '').trim(),
      expiryDate: String(item.expiryDate || '').trim(),
      category: String(item.category || 'အထွေထွေ').trim(),
      stock: isVariant ? variants.reduce((s, v) => s + v.stock, 0) : Math.max(0, Number(item.stock) || 0),
      lowStockAt: Math.max(0, Number(item.lowStockAt) || 0),
      buyPrice: isVariant ? (variants[0]?.buyPrice || 0) : Math.max(0, Number(item.buyPrice) || 0),
      sellPrice: isVariant ? (variants[0]?.sellPrice || 0) : Math.max(0, Number(item.sellPrice) || 0),
      wholesalePrice: isVariant ? (variants[0]?.wholesalePrice || 0) : Math.max(0, Number(item.wholesalePrice) || 0),
      tiers: isVariant ? [] : normalizeTiers(item.tiers),
      variants,
      image: item.image || '',
      createdAt: Number(item.createdAt) || Date.now()
    };
  }

  /**
   * Shared Pricing Engine (Works for both Simple Product and Variant)
   */
  function calculateItemPrice(itemOrVariant, qty, isWholesale = false) {
    const amount = Number(qty) || 0;
    if (!itemOrVariant || amount <= 0) return { rate: 0, total: 0, source: 'regular' };

    let rate = Number(itemOrVariant.sellPrice) || 0;
    let source = 'regular';

    if (isWholesale && Number(itemOrVariant.wholesalePrice) > 0) {
      rate = Number(itemOrVariant.wholesalePrice);
      source = 'wholesale';
    } else if (Array.isArray(itemOrVariant.tiers) && itemOrVariant.tiers.length > 0) {
      const sortedDesc = [...itemOrVariant.tiers].sort((a, b) => b.minQty - a.minQty);
      const matched = sortedDesc.find(t => amount >= t.minQty);
      if (matched) {
        rate = Number(matched.price);
        source = 'tier';
      }
    }

    return {
      rate,
      total: Math.round(amount * rate),
      source
    };
  }

  function findByBarcodeOrSku(list, code) {
    const q = String(code || '').trim().toLowerCase();
    if (!q) return null;

    for (const product of list) {
      if (product.productType === 'variant' && Array.isArray(product.variants)) {
        for (const variant of product.variants) {
          if (
            (variant.barcode && variant.barcode.toLowerCase() === q) ||
            (variant.sku && variant.sku.toLowerCase() === q)
          ) {
            return { product, variant };
          }
        }
      } else {
        if (
          (product.barcode && product.barcode.toLowerCase() === q) ||
          (product.sku && product.sku.toLowerCase() === q)
        ) {
          return { product, variant: null };
        }
      }
    }
    return null;
  }

  function collectAllBarcodes(list) {
    const set = new Set();
    list.forEach(p => {
      if (p.barcode) set.add(p.barcode);
      if (Array.isArray(p.variants)) {
        p.variants.forEach(v => {
          if (v.barcode) set.add(v.barcode);
        });
      }
    });
    return set;
  }

  function validateStockTargets(products, items) {
    const byId = new Map(products.map(p => [p.id, p]));
    for (const item of items || []) {
      const p = byId.get(item.productId);
      const valid = p && (p.productType === 'variant'
        ? p.variants.some(v => v.id === item.variantId)
        : !item.variantId);
      if (!valid) throw new Error('ကုန်ပစ္စည်း သို့မဟုတ် အထုပ်ခွဲ ပြောင်းထားပါသည်။ စာရင်းပြန်စစ်ပါ။');
    }
  }

  // ISO calendar dates, inclusive of today, independent of DST.
  function inRecentDays(date, today, preset) {
    const days = preset === '7DAYS' ? 7 : preset === '30DAYS' ? 30 : 0;
    if (!days) return true;
    const age = (Date.parse(today) - Date.parse(date)) / 86400000;
    return age >= 0 && age < days;
  }

  global.PosStore = { action: guardedAction, inRecentDays };

  const ProductStore = {
    async getAll() {
      const raw = localStorage.getItem(KEYS.PRODUCTS);
      if (!raw) {
        const seeded = DEFAULT_PRODUCTS.map(normalizeProduct);
        writeJson(KEYS.PRODUCTS, seeded);
        return seeded;
      }
      const parsed = readJson(KEYS.PRODUCTS, []);
      return Array.isArray(parsed) ? parsed.map(normalizeProduct) : [];
    },

    async saveAll(list, opts = {}) {
      const prevRaw = readJson(KEYS.PRODUCTS, []);
      const prev = Array.isArray(prevRaw) ? prevRaw.map(normalizeProduct) : [];
      const clean = list.map(normalizeProduct);
      if (!opts.silent) {
        const nextById = new Map(clean.map(p => [p.id, p]));
        const changed = new Set(prev.filter(p => {
          const n = nextById.get(p.id);
          return !n || p.productType !== n.productType ||
            p.variants.some(v => !n.variants.some(q => q.id === v.id));
        }).map(p => p.id));
        if (changed.size) {
          const affected = [KEYS.ORDERS, KEYS.PURCHASES, KEYS.STOCK_ADJUST, KEYS.DELIVERIES, KEYS.HELD]
            .some(key => readJson(key, []).some(row => (row.items || row.cart || []).some(it => {
              if (!changed.has(it.productId)) return false;
              const p = nextById.get(it.productId);
              return !p || (it.variantId ? !p.variants.some(v => v.id === it.variantId) : p.productType === 'variant');
            })));
          if (affected) throw new Error('ယခင်စာရင်းမှာ သုံးထားသောပစ္စည်း သို့မဟုတ် အထုပ်ခွဲကို ဖျက်၍မရပါ။');
        }
      }
      writeJson(KEYS.PRODUCTS, clean);

      if (!opts.silent && prev.length > 0) {
        const prevMap = new Map(prev.map(p => [p.id, p]));
        const nextMap = new Map(clean.map(p => [p.id, p]));

        // Added products
        const added = clean.filter(p => !prevMap.has(p.id));
        if (added.length === 1) {
          const p = added[0];
          ActivityStore.log({
            module: 'product',
            action: 'create',
            unusual: false,
            refId: p.id,
            title: `ကုန်ပစ္စည်းအသစ် ထည့်သည် — ${p.name}`,
            detail: `${p.category} · လက်ကျန် ${p.stock} · ရောင်းဈေး ${fmtLogNum(p.sellPrice)}`
          });
        } else if (added.length > 1) {
          ActivityStore.log({
            module: 'product',
            action: 'create',
            unusual: false,
            title: `ကုန်ပစ္စည်း ${added.length} မျိုး ထည့်သွင်းခဲ့သည်`,
            detail: added.slice(0, 3).map(p => p.name).join(', ') + (added.length > 3 ? '...' : '')
          });
        }

        // Deleted products (unusual!)
        const removed = prev.filter(p => !nextMap.has(p.id));
        removed.forEach(p => {
          ActivityStore.log({
            module: 'product',
            action: 'delete',
            unusual: true,
            refId: p.id,
            title: `ကုန်ပစ္စည်း ဖျက်လိုက်သည် — ${p.name}`,
            detail: `${p.category} · ဖျက်ချိန်လက်ကျန် ${p.stock}`
          });
        });

        // Modified products (price/stock/name/barcode)
        clean.forEach(p => {
          const old = prevMap.get(p.id);
          if (!old) return;
          const diffs = [];
          let unusual = false;
          if (old.name !== p.name) diffs.push(`အမည်: ${old.name} → ${p.name}`);
          if (old.sellPrice !== p.sellPrice) {
            diffs.push(`ရောင်းဈေး: ${fmtLogNum(old.sellPrice)} → ${fmtLogNum(p.sellPrice)}`);
            unusual = true;
          }
          if (old.buyPrice !== p.buyPrice) {
            diffs.push(`ဝယ်ဈေး: ${fmtLogNum(old.buyPrice)} → ${fmtLogNum(p.buyPrice)}`);
            unusual = true;
          }
          if (old.stock !== p.stock) {
            diffs.push(`လက်ကျန်: ${old.stock} → ${p.stock}`);
            unusual = true;
          }
          if (old.barcode !== p.barcode) diffs.push(`Barcode: ${old.barcode || '-'} → ${p.barcode || '-'}`);
          if (old.productType === 'variant' && p.productType === 'variant') {
            const oldV = JSON.stringify(old.variants.map(v => [v.label, v.stock, v.sellPrice, v.buyPrice, v.barcode]));
            const newV = JSON.stringify(p.variants.map(v => [v.label, v.stock, v.sellPrice, v.buyPrice, v.barcode]));
            if (oldV !== newV && !diffs.length) {
              diffs.push(`အထုပ်ခွဲ (${p.variants.length} မျိုး) ပြင်ဆင်`);
              unusual = true;
            }
          }
          if (diffs.length) {
            ActivityStore.log({
              module: 'product',
              action: 'update',
              unusual,
              refId: p.id,
              title: `ကုန်ပစ္စည်း ပြင်ဆင်သည် — ${p.name}`,
              detail: diffs.join(' · ')
            });
          }
        });
      }
      return clean;
    },

    computeDeductedItems(productsList, items) {
      const stockMap = new Map();
      (productsList || []).forEach(p => {
        if (p.productType === 'variant' && Array.isArray(p.variants)) {
          p.variants.forEach(v => {
            stockMap.set(`${p.id}__${v.id}`, Math.max(0, Number(v.stock) || 0));
          });
        } else {
          stockMap.set(p.id, Math.max(0, Number(p.stock) || 0));
        }
      });

      return (items || []).map(ci => {
        const qty = Math.max(0, Number(ci.qty) || 0);
        const key = ci.variantId ? `${ci.productId}__${ci.variantId}` : ci.productId;
        let deductedQty = 0;
        if (stockMap.has(key) && qty > 0) {
          const before = stockMap.get(key);
          const after = Math.max(0, Number((before - qty).toFixed(2)));
          deductedQty = Number((before - after).toFixed(2));
          stockMap.set(key, after);
        }
        return { ...ci, deductedQty };
      });
    },

    async deductStockWithReport(cartItems) {
      const all = await this.getAll();
      const updatedItems = (cartItems || []).map(ci => {
        const qty = Math.max(0, Number(ci.qty) || 0);
        let deductedQty = 0;
        const p = all.find(x => x.id === ci.productId);
        if (p && qty > 0) {
          if (p.productType === 'variant' && ci.variantId) {
            const v = p.variants.find(vx => vx.id === ci.variantId);
            if (v) {
              const before = Math.max(0, Number(v.stock) || 0);
              const after = Math.max(0, Number((before - qty).toFixed(2)));
              deductedQty = Number((before - after).toFixed(2));
              v.stock = after;
            }
            p.stock = p.variants.reduce((sum, vx) => sum + vx.stock, 0);
          } else {
            const before = Math.max(0, Number(p.stock) || 0);
            const after = Math.max(0, Number((before - qty).toFixed(2)));
            deductedQty = Number((before - after).toFixed(2));
            p.stock = after;
          }
        }
        return { ...ci, deductedQty };
      });
      const savedProducts = await this.saveAll(all, { silent: true });
      return { products: savedProducts, items: updatedItems };
    },

    async deductStock(cartItems) {
      const res = await this.deductStockWithReport(cartItems);
      return res.products;
    },

    async restoreStock(orderItems) {
      const all = await this.getAll();
      validateStockTargets(all, orderItems);
      (orderItems || []).forEach(ci => {
        const p = all.find(x => x.id === ci.productId);
        if (!p) return;
        const qty = (ci.deductedQty !== undefined && ci.deductedQty !== null)
          ? Math.max(0, Number(ci.deductedQty) || 0)
          : Math.max(0, Number(ci.qty) || 0);
        if (qty <= 0) return;
        if (p.productType === 'variant' && ci.variantId) {
          const v = p.variants.find(vx => vx.id === ci.variantId);
          if (v) {
            v.stock = Math.max(0, Number((v.stock + qty).toFixed(2)));
          }
          p.stock = p.variants.reduce((sum, vx) => sum + vx.stock, 0);
        } else {
          p.stock = Math.max(0, Number((p.stock + qty).toFixed(2)));
        }
      });
      return this.saveAll(all, { silent: true });
    },

    async reconcileOrderStock(prevItems, nextItems, opts = {}) {
      const restorePrev = opts.restorePrev !== false;
      const deductNext = opts.deductNext !== false;
      const all = await this.getAll();

      // 1. Restore previously deducted quantities in memory
      if (restorePrev) {
        validateStockTargets(all, prevItems);
        (prevItems || []).forEach(ci => {
          const p = all.find(x => x.id === ci.productId);
          if (!p) return;
          const qty = (ci.deductedQty !== undefined && ci.deductedQty !== null)
            ? Math.max(0, Number(ci.deductedQty) || 0)
            : Math.max(0, Number(ci.qty) || 0);
          if (qty <= 0) return;
          if (p.productType === 'variant' && ci.variantId) {
            const v = p.variants.find(vx => vx.id === ci.variantId);
            if (v) v.stock = Math.max(0, Number((v.stock + qty).toFixed(2)));
            p.stock = p.variants.reduce((sum, vx) => sum + vx.stock, 0);
          } else {
            p.stock = Math.max(0, Number((p.stock + qty).toFixed(2)));
          }
        });
      }

      if (deductNext) validateStockTargets(all, nextItems);

      // 2. Validate nextItems total qty per product/variant against available stock pool
      if (deductNext && opts.enforceStock) {
        const needed = new Map();
        const labelMap = new Map();
        (nextItems || []).forEach(ci => {
          const qty = Math.max(0, Number(ci.qty) || 0);
          if (!ci.productId || qty <= 0) return;
          const key = ci.variantId ? `${ci.productId}__${ci.variantId}` : ci.productId;
          needed.set(key, Number(((needed.get(key) || 0) + qty).toFixed(2)));
          if (!labelMap.has(key)) labelMap.set(key, ci.name || 'ကုန်ပစ္စည်း');
        });

        for (const [key, reqQty] of needed.entries()) {
          const [pid, vid] = key.split('__');
          const p = all.find(x => x.id === pid);
          if (!p) continue;
          let avail = 0;
          if (p.productType === 'variant' && vid) {
            const v = p.variants.find(vx => vx.id === vid);
            avail = v ? Math.max(0, Number(v.stock) || 0) : 0;
          } else {
            avail = Math.max(0, Number(p.stock) || 0);
          }
          if (reqQty > avail) {
            const err = new Error(`"${labelMap.get(key)}" လက်ကျန်မလောက်ပါ (အများဆုံး ${avail} သာ ထည့်နိုင်သည်)`);
            err.code = 'INSUFFICIENT_STOCK';
            throw err;
          }
        }
      }

      // 3. Deduct nextItems and record exact deductedQty
      let updatedItems = (nextItems || []).map(ci => ({ ...ci }));
      if (deductNext) {
        updatedItems = updatedItems.map(ci => {
          const qty = Math.max(0, Number(ci.qty) || 0);
          let deductedQty = 0;
          const p = all.find(x => x.id === ci.productId);
          if (p && qty > 0) {
            if (p.productType === 'variant' && ci.variantId) {
              const v = p.variants.find(vx => vx.id === ci.variantId);
              if (v) {
                const before = Math.max(0, Number(v.stock) || 0);
                const after = Math.max(0, Number((before - qty).toFixed(2)));
                deductedQty = Number((before - after).toFixed(2));
                v.stock = after;
              }
              p.stock = p.variants.reduce((sum, vx) => sum + vx.stock, 0);
            } else {
              const before = Math.max(0, Number(p.stock) || 0);
              const after = Math.max(0, Number((before - qty).toFixed(2)));
              deductedQty = Number((before - after).toFixed(2));
              p.stock = after;
            }
          }
          return { ...ci, deductedQty };
        });
      }

      const savedProducts = await this.saveAll(all, { silent: true });
      return { products: savedProducts, items: updatedItems };
    },

    async checkPurchaseReversalShortages(purchaseItems) {
      const all = await this.getAll();
      const neededMap = new Map();
      const labelMap = new Map();

      (purchaseItems || []).forEach(pi => {
        if (!pi || !pi.productId) return;
        const qty = Math.max(0, Number(pi.qty) || 0);
        if (qty <= 0) return;
        const key = pi.variantId ? `${pi.productId}__${pi.variantId}` : String(pi.productId);
        neededMap.set(key, Number(((neededMap.get(key) || 0) + qty).toFixed(2)));
        if (!labelMap.has(key)) {
          labelMap.set(key, pi.name || 'ကုန်ပစ္စည်း');
        }
      });

      const shortages = [];
      for (const [key, purchasedQty] of neededMap.entries()) {
        const [pid, vid] = key.split('__');
        const p = all.find(x => x.id === pid);
        let currentStock = 0;
        let displayName = labelMap.get(key) || 'ကုန်ပစ္စည်း';
        if (p) {
          if (p.productType === 'variant' && vid) {
            const v = (p.variants || []).find(vx => vx.id === vid);
            currentStock = v ? Math.max(0, Number(v.stock) || 0) : 0;
            displayName = v ? `${p.name} (${v.label})` : p.name;
          } else {
            currentStock = Math.max(0, Number(p.stock) || 0);
            displayName = p.name;
          }
        }
        if (currentStock < purchasedQty) {
          shortages.push({
            productId: pid,
            variantId: vid || null,
            name: displayName,
            purchasedQty,
            currentStock,
            soldOrUsedQty: Number((purchasedQty - currentStock).toFixed(2))
          });
        }
      }
      return shortages;
    },

    async applyPurchaseStock(purchaseItems, opts = {}) {
      const direction = opts.direction === -1 ? -1 : 1;
      const updateBuyPrice = Boolean(opts.updateBuyPrice) && direction === 1;

      if (direction === -1 && opts.enforceStock) {
        const shortages = await this.checkPurchaseReversalShortages(purchaseItems);
        if (shortages.length > 0) {
          const lines = shortages
            .map(s => `• ${s.name}: ဝယ် ${s.purchasedQty} / လက်ရှိကျန် ${s.currentStock}`)
            .join('\n');
          const err = new Error(`ရောင်း/သုံးပြီးသား ပစ္စည်းပါနေ၍ Stock ပြန်နှုတ်မရပါ:\n${lines}`);
          err.code = 'PURCHASE_STOCK_SOLD';
          err.shortages = shortages;
          throw err;
        }
      }

      const all = await this.getAll();

      validateStockTargets(all, purchaseItems);
      (purchaseItems || []).forEach(pi => {
        const p = all.find(x => x.id === pi.productId);
        if (!p) return;
        const qty = Math.max(0, Number(pi.qty) || 0);
        const rawCost = Math.max(0, Number(pi.unitCost) || 0);
        const landedCost = (pi.effectiveUnitCost !== undefined && pi.effectiveUnitCost !== null && Number(pi.effectiveUnitCost) >= 0)
          ? Number(pi.effectiveUnitCost)
          : rawCost;
        const cost = landedCost;

        if (p.productType === 'variant' && pi.variantId) {
          const v = p.variants.find(vx => vx.id === pi.variantId);
          if (v) {
            v.stock = Math.max(0, Number((v.stock + direction * qty).toFixed(2)));
            if (updateBuyPrice) {
              v.buyPrice = cost;
            }
          }
          p.stock = p.variants.reduce((sum, vx) => sum + vx.stock, 0);
          if (updateBuyPrice && p.variants.length) {
            p.buyPrice = p.variants[0].buyPrice;
          }
        } else {
          p.stock = Math.max(0, Number((p.stock + direction * qty).toFixed(2)));
          if (updateBuyPrice) {
            p.buyPrice = cost;
          }
        }
      });

      return this.saveAll(all, { silent: true });
    },

    async revertPurchaseBuyPrices(deletedPurchase, remainingPurchases = []) {
      if (!deletedPurchase || !deletedPurchase.updateBuyPrice || !Array.isArray(deletedPurchase.items) || !deletedPurchase.items.length) {
        return this.getAll();
      }
      const all = await this.getAll();
      const delTs = Number(deletedPurchase.createdAt) || 0;
      const others = (remainingPurchases || [])
        .filter(p => p && p.id !== deletedPurchase.id && p.updateBuyPrice && Array.isArray(p.items))
        .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));

      deletedPurchase.items.forEach(pi => {
        const p = all.find(x => x.id === pi.productId);
        if (!p) return;
        const targetObj = (p.productType === 'variant' && pi.variantId && Array.isArray(p.variants))
          ? p.variants.find(vx => vx.id === pi.variantId)
          : p;
        if (!targetObj) return;

        // If a newer purchase already updated this item's buyPrice, keep the newer price
        const hasNewer = others.some(po =>
          (Number(po.createdAt) || 0) > delTs &&
          po.items.some(x => x.productId === pi.productId && (x.variantId || null) === (pi.variantId || null))
        );
        if (hasNewer) return;

        const setCost = Number(pi.effectiveUnitCost ?? pi.unitCost);
        if (Math.abs(Number(targetObj.buyPrice) - setCost) > 0.000001) return;
        const older = others.flatMap(po => po.items).find(x =>
          x.productId === pi.productId && (x.variantId || null) === (pi.variantId || null));
        const restoredPrice = pi.prevBuyPrice ?? older?.effectiveUnitCost ?? older?.unitCost ?? null;
        if (restoredPrice !== null) {
          targetObj.buyPrice = restoredPrice;
          if (p.productType === 'variant' && Array.isArray(p.variants) && p.variants.length) {
            p.buyPrice = p.variants[0].buyPrice;
          }
        }
      });

      return this.saveAll(all, { silent: true });
    },

    async applyStockDeltas(deltas, opts = {}) {
      const all = await this.getAll();
      validateStockTargets(all, deltas);
      const enforceStock = Boolean(opts && opts.enforceStock);

      if (enforceStock) {
        const netMap = new Map();
        const nameMap = new Map();
        (deltas || []).forEach(d => {
          if (!d || !d.productId) return;
          const delta = Number(d.delta) || 0;
          if (!delta) return;
          const key = d.variantId ? `${d.productId}__${d.variantId}` : String(d.productId);
          netMap.set(key, Number(((netMap.get(key) || 0) + delta).toFixed(2)));
          if (d.name && !nameMap.has(key)) nameMap.set(key, d.name);
        });

        const shortages = [];
        for (const [key, netDelta] of netMap.entries()) {
          if (netDelta >= 0) continue;
          const reqDeduct = Math.abs(netDelta);
          const [pid, vid] = key.split('__');
          const p = all.find(x => x.id === pid);
          let currentStock = 0;
          let displayName = nameMap.get(key) || 'ကုန်ပစ္စည်း';
          if (p) {
            if (p.productType === 'variant' && vid) {
              const v = (p.variants || []).find(vx => vx.id === vid);
              currentStock = v ? Math.max(0, Number(v.stock) || 0) : 0;
              displayName = v ? `${p.name} (${v.label})` : p.name;
            } else {
              currentStock = Math.max(0, Number(p.stock) || 0);
              displayName = p.name;
            }
          }
          if (currentStock < reqDeduct) {
            shortages.push({
              productId: pid,
              variantId: vid || null,
              name: displayName,
              requiredQty: reqDeduct,
              currentStock,
              shortQty: Number((reqDeduct - currentStock).toFixed(2))
            });
          }
        }

        if (shortages.length > 0) {
          const first = shortages[0];
          const err = new Error(
            `"${first.name}" လက်ကျန်မလောက်ပါ (ပြန်နှုတ်ရန် ${first.requiredQty} / လက်ရှိကျန် ${first.currentStock})`
          );
          err.code = 'INSUFFICIENT_STOCK';
          err.shortages = shortages;
          throw err;
        }
      }

      (deltas || []).forEach(d => {
        const p = all.find(x => x.id === d.productId);
        if (!p) return;
        const delta = Number(d.delta) || 0;
        if (!delta) return;
        if (p.productType === 'variant' && d.variantId) {
          const v = p.variants.find(vx => vx.id === d.variantId);
          if (v) {
            v.stock = Math.max(0, Number((v.stock + delta).toFixed(2)));
          }
          p.stock = p.variants.reduce((sum, vx) => sum + vx.stock, 0);
        } else {
          p.stock = Math.max(0, Number((p.stock + delta).toFixed(2)));
        }
      });
      return this.saveAll(all, { silent: true });
    },

    normalizeProduct,
    normalizeVariant,
    calculateItemPrice,
    findByBarcodeOrSku,
    collectAllBarcodes
  };

  function normalizeCustomer(c) {
    return {
      id: c.id || ('c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
      name: String(c.name || '').trim(),
      phone: String(c.phone || '').trim(),
      note: String(c.note || c.address || '').trim(),
      birthday: String(c.birthday || '').trim(),
      createdAt: Number(c.createdAt) || Number(c.updatedAt) || Date.now(),
      updatedAt: Number(c.updatedAt) || Date.now()
    };
  }

  function matchesCustomer(c, snapshot) {
    const phone = String(snapshot?.phone || '').trim();
    if (phone || c.phone) return Boolean(phone && c.phone === phone);
    const name = String(snapshot?.name || '').trim().toLowerCase();
    return Boolean(name && name === c.name.trim().toLowerCase());
  }

  const CustomerStore = {
    matches: matchesCustomer,
    async getAll() {
      const list = readJson(KEYS.CUSTOMERS, []);
      return Array.isArray(list) ? list.map(normalizeCustomer) : [];
    },
    async save(customer) {
      const name = String(customer.name || '').trim();
      const phone = String(customer.phone || '').trim();
      if (!name && !phone) return null;

      const list = await this.getAll();
      let existingIdx = -1;
      if (customer.id) {
        existingIdx = list.findIndex(c => c.id === customer.id);
      }
      if (existingIdx === -1) {
        existingIdx = phone
          ? list.findIndex(c => c.phone === phone)
          : list.findIndex(c => !c.phone && name && c.name.toLowerCase() === name.toLowerCase());
      }

      const prev = existingIdx >= 0 ? list[existingIdx] : {};
      if (phone && list.some((c, i) => i !== existingIdx && c.phone === phone)) {
        throw new Error('ဤဖုန်းနံပါတ်ဖြင့် အခြားဖောက်သည် ရှိပြီးသားဖြစ်ပါသည်။');
      }
      if (prev.id && (prev.phone !== phone || prev.name !== name)) {
        const orders = readJson(KEYS.ORDERS, []);
        let changed = false;
        for (const o of orders) {
          if (!o.customerId && matchesCustomer(prev, o.customer) &&
              list.filter(c => matchesCustomer(c, o.customer)).length === 1) {
            o.customerId = prev.id;
            changed = true;
          }
        }
        if (changed) writeJson(KEYS.ORDERS, orders);
      }
      const record = normalizeCustomer({
        ...prev,
        ...customer,
        id: prev.id || customer.id || ('c_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5)),
        name: name || phone,
        phone,
        note: customer.note !== undefined ? String(customer.note).trim() : (prev.note || ''),
        birthday: customer.birthday !== undefined ? String(customer.birthday).trim() : (prev.birthday || ''),
        createdAt: prev.createdAt || Date.now(),
        updatedAt: Date.now()
      });

      const isEdit = existingIdx >= 0;
      if (isEdit) list[existingIdx] = record;
      else list.unshift(record);

      writeJson(KEYS.CUSTOMERS, list);
      ActivityStore.log({
        module: 'customer',
        action: isEdit ? 'update' : 'create',
        unusual: false,
        refId: record.id,
        title: isEdit ? `ဖောက်သည် ပြင်ဆင်သည် — ${record.name}` : `ဖောက်သည်အသစ် ထည့်သည် — ${record.name}`,
        detail: [record.phone, record.note].filter(Boolean).join(' · ')
      });
      return record;
    },
    async remove(id) {
      const all = await this.getAll();
      const target = all.find(c => c.id === id);
      const list = all.filter(c => c.id !== id);
      if (target && (await OrderStore.getAll()).some(o =>
          (o.status === 'pending' || (o.status === 'completed' && o.paymentMethod === 'Credit' && o.paymentStatus !== 'paid')) &&
          (o.customerId ? o.customerId === id : matchesCustomer(target, o.customer)))) {
        throw new Error('အကြွေးကျန်နေသော ဖောက်သည်ကို ဖျက်၍မရပါ။');
      }
      writeJson(KEYS.CUSTOMERS, list);
      if (target) {
        ActivityStore.log({
          module: 'customer',
          action: 'delete',
          unusual: true,
          refId: id,
          title: `ဖောက်သည် ဖျက်လိုက်သည် — ${target.name}`,
          detail: target.phone || ''
        });
      }
      return list;
    }
  };

  function normalizeOrder(o) {
    const status = o.status || (o.isPending ? 'pending' : 'completed');
    const grandTotal = Math.max(0, Number(o.grandTotal) || 0);
    const codAmount = Math.max(0, Number(o.codAmount) || 0);
    let paidNow;
    if (o.paidNow !== undefined && o.paidNow !== null) {
      paidNow = Math.max(0, Number(o.paidNow) || 0);
    } else if (o.paymentStatus === 'cod' || o.paymentMethod === 'Cash on Delivery') {
      paidNow = Math.max(0, grandTotal - (codAmount || grandTotal));
    } else if (o.paymentMethod === 'Credit' || status === 'pending') {
      paidNow = 0;
    } else {
      paidNow = grandTotal;
    }
    let paymentStatus = o.paymentStatus;
    if (!paymentStatus) {
      if (codAmount > 0 && paidNow > 0) paymentStatus = 'partial_cod';
      else if (codAmount > 0) paymentStatus = 'cod';
      else if (o.paymentMethod === 'Credit' || status === 'pending') paymentStatus = 'unpaid';
      else paymentStatus = 'paid';
    }
    return {
      ...o,
      status,
      isPending: status === 'pending',
      channel: o.channel === 'online' ? 'online' : 'shop',
      soldByRole: o.soldByRole === 'staff' ? 'staff' : 'admin',
      soldByName: String(o.soldByName || (o.soldByRole === 'staff' ? 'Staff' : 'Owner')).trim(),
      soldByStaffId: String(o.soldByStaffId || '').trim(),
      grandTotal,
      paidNow,
      codAmount,
      paymentStatus,
      paidMethod: String(o.paidMethod || (paidNow > 0 ? (o.paymentMethod || 'Cash') : '')).trim(),
      paymentBreakdown: o.paymentBreakdown && typeof o.paymentBreakdown === 'object' ? {
        cash: Math.max(0, Number(o.paymentBreakdown.cash) || 0),
        digital: Math.max(0, Number(o.paymentBreakdown.digital) || 0),
        digitalMethod: String(o.paymentBreakdown.digitalMethod || '').trim()
      } : null,
      stockRestored: Boolean(o.stockRestored),
      retainedDeposit: status === 'returned' ? Math.min(grandTotal, paidNow, Math.max(0, Number(o.retainedDeposit) || 0)) : 0,
      retainedDepositMethod: status === 'returned'
        ? String(o.retainedDepositMethod || o.paidMethod || '').replace(/\s*\+\s*COD$/i, '').replace(/\s*\(Paid\)$/i, '').trim()
        : '',
      customer: o.customer || { name: '', phone: '', note: '' },
      items: Array.isArray(o.items) ? o.items : []
    };
  }

  function availableDeposit(order) {
    if (!order || order.status === 'refunded' || order.status === 'pending') return 0;
    const paid = Math.min(order.grandTotal, order.paidNow);
    return order.status === 'returned' ? Math.min(paid, order.retainedDeposit) : paid;
  }

  function codPayment(total, paid, method) {
    if (!(paid >= 0 && paid <= total)) throw new Error('ကြိုငွေက စုစုပေါင်းထက် မပိုရပါ။');
    const due = total - paid;
    const label = String(method || '').replace(/\s*\+\s*COD$|\s*\(Paid\)$/i, '').trim();
    if (paid && (!label || /^(cash on delivery|cod|credit)$/i.test(label))) {
      throw new Error('ကြိုလက်ခံငွေအတွက် Cash သို့မဟုတ် ငွေလက်ခံနည်း တစ်ခုကို ရွေးပါ။');
    }
    return {
      paidNow: paid, received: paid, change: 0, codAmount: due, paymentBreakdown: null,
      paidMethod: paid ? label : '',
      paymentMethod: due ? (paid ? label + ' + COD' : 'Cash on Delivery') : (label || 'Cash') + ' (Paid)',
      paymentStatus: due ? (paid ? 'partial_cod' : 'cod') : 'paid'
    };
  }

  const OrderStore = {
    availableDeposit, codPayment,
    async getAll() {
      const list = readJson(KEYS.ORDERS, []);
      return Array.isArray(list) ? list.map(normalizeOrder) : [];
    },
    async add(order) {
      const list = await this.getAll();
      if (order.id && list.some(o => o.id === order.id)) throw new Error('ဘောင်ချာနံပါတ် ရှိပြီးသားဖြစ်ပါသည်။');
      const status = order.status || (order.isPending ? 'pending' : 'completed');
      if (order.holdId && list.some(o => o.holdId === order.holdId)) {
        throw new Error('ဤခေတ္တသိမ်းဘောင်ချာကို ငွေရှင်းပြီးပါပြီ။');
      }
      // A deleted invoice may still have a delivery linked to its number.
      const linkedIds = (await DeliveryStore.getAll()).map(d => ({ id: d.orderId }));
      const newOrder = normalizeOrder({
        ...order,
        id: order.id || generateUniqueCode('INV', list.concat(linkedIds)),
        createdAt: order.createdAt || Date.now(),
        status,
        isPending: status === 'pending'
      });
      list.unshift(newOrder);
      writeJson(KEYS.ORDERS, list);
      const hasDiscount = (Number(newOrder.discountAmount) || 0) > 0;
      const isCredit = newOrder.paymentMethod === 'Credit' || newOrder.status === 'pending';
      ActivityStore.log({
        module: 'order',
        action: 'create',
        unusual: hasDiscount || isCredit,
        refId: newOrder.id,
        title: `အရောင်းအသစ် ${newOrder.id} — MMK ${fmtLogNum(newOrder.grandTotal)}`,
        detail: [
          newOrder.channel === 'online' ? 'Online' : 'ဆိုင်',
          newOrder.paymentMethod,
          newOrder.customer?.name || 'လက်လီဝယ်သူ',
          hasDiscount ? `လျှော့ဈေး -${fmtLogNum(newOrder.discountAmount)}` : ''
        ].filter(Boolean).join(' · ')
      });
      return newOrder;
    },
    async updateStatus(id, nextStatus, extraPatch = {}) {
      const list = await this.getAll();
      const idx = list.findIndex(o => o.id === id);
      if (idx === -1) return null;
      const prev = list[idx];
      const prevStatus = prev.status;
      const autoPatch = {};
      if (nextStatus === 'completed' && (prevStatus === 'pending' || prev.paymentMethod === 'Credit')) {
        if ((Number(prev.codAmount) || 0) <= 0) {
          autoPatch.creditPaidDate = getLocalIsoDate();
          autoPatch.paidNow = prev.grandTotal;
          autoPatch.received = prev.grandTotal;
          autoPatch.change = 0;
          autoPatch.paymentStatus = 'paid';
          if (prev.paymentMethod === 'Credit' || prev.paymentMethod === 'Credit (Paid)') {
            autoPatch.paymentMethod = 'Credit (Paid)';
            const prevValidMethod = (prev.paidMethod && !/^Credit\b/i.test(prev.paidMethod)) ? prev.paidMethod : 'Cash';
            autoPatch.paidMethod = (extraPatch && extraPatch.paidMethod && !/^Credit\b/i.test(extraPatch.paidMethod))
              ? extraPatch.paidMethod
              : prevValidMethod;
          }
        }
      }
      list[idx] = normalizeOrder({
        ...prev,
        ...autoPatch,
        ...(extraPatch || {}),
        status: nextStatus,
        isPending: nextStatus === 'pending',
        updatedAt: Date.now()
      });
      writeJson(KEYS.ORDERS, list);
      const isRefund = nextStatus === 'refunded';
      const isReturn = nextStatus === 'returned';
      const depNote = (isReturn && list[idx].retainedDeposit > 0)
        ? ` · စရံသိမ်း MMK ${fmtLogNum(list[idx].retainedDeposit)}`
        : '';
      ActivityStore.log({
        module: 'order',
        action: (isRefund || isReturn) ? 'alert' : 'update',
        unusual: isRefund || isReturn,
        refId: id,
        title: isRefund
          ? `ငွေပြန်အမ်း (Refund) — ${id}`
          : (isReturn ? `Return ဖြစ် — ${id}` : `အော်ဒါအခြေအနေပြောင်း — ${id}`),
        detail: `${prevStatus} → ${nextStatus} · MMK ${fmtLogNum(list[idx].grandTotal)}${depNote}`
      });
      return list[idx];
    },
    async update(id, patch) {
      const list = await this.getAll();
      const idx = list.findIndex(o => o.id === id);
      if (idx === -1) return null;
      const prev = list[idx];
      const mergedCustomer = patch.customer
        ? { ...(prev.customer || {}), ...patch.customer }
        : prev.customer;
      const nextStatus = patch.status || prev.status;
      list[idx] = normalizeOrder({
        ...prev,
        ...patch,
        id: prev.id,
        createdAt: prev.createdAt,
        customer: mergedCustomer,
        status: nextStatus,
        isPending: nextStatus === 'pending',
        updatedAt: Date.now()
      });
      writeJson(KEYS.ORDERS, list);
      const diffs = [];
      if (prev.grandTotal !== list[idx].grandTotal) diffs.push(`စုစုပေါင်း: ${fmtLogNum(prev.grandTotal)} → ${fmtLogNum(list[idx].grandTotal)}`);
      if (prev.status !== list[idx].status) diffs.push(`အခြေအနေ: ${prev.status} → ${list[idx].status}`);
      if (prev.paymentMethod !== list[idx].paymentMethod) diffs.push(`ငွေပေးချေမှု: ${prev.paymentMethod} → ${list[idx].paymentMethod}`);
      if (prev.discountAmount !== list[idx].discountAmount) diffs.push(`လျှော့ဈေး: ${fmtLogNum(prev.discountAmount)} → ${fmtLogNum(list[idx].discountAmount)}`);
      ActivityStore.log({
        module: 'order',
        action: 'update',
        unusual: true,
        refId: id,
        title: `အော်ဒါ ပြင်ဆင်ခဲ့သည် — ${id}`,
        detail: diffs.length ? diffs.join(' · ') : (list[idx].customer?.name || 'အချက်အလက် ပြင်ဆင်')
      });
      return list[idx];
    },
    async remove(id, opts = {}) {
      const all = await this.getAll();
      const target = all.find(o => o.id === id);
      const list = all.filter(o => o.id !== id);
      if (target) {
        const match = /^(INV-\d+-)(\d+)$/.exec(id);
        if (match) {
          const seqs = readJson(KEYS.SEQUENCES, {});
          seqs[match[1]] = Math.max(Number(seqs[match[1]]) || 0, Number(match[2]));
          writeJson(KEYS.SEQUENCES, seqs);
        }
      }
      writeJson(KEYS.ORDERS, list);
      if (target && !opts.silent) {
        ActivityStore.log({
          module: 'order',
          action: 'delete',
          unusual: true,
          refId: id,
          title: `အော်ဒါ ဖျက်လိုက်သည် — ${id}`,
          detail: `MMK ${fmtLogNum(target.grandTotal)} · ${target.customer?.name || 'လက်လီဝယ်သူ'}`
        });
      }
      return list;
    }
  };

  const HoldStore = {
    async getAll() {
      return readJson(KEYS.HELD, []);
    },
    async take(id) {
      // Read and consume in one synchronous operation under the same lock as checkout.
      const list = readJson(KEYS.HELD, []);
      const at = list.findIndex(h => h.id === id);
      if (at < 0) throw new Error('ဤဘောင်ချာကို ပြန်ယူပြီး သို့မဟုတ် ဖျက်ပြီးပါပြီ။');
      const [held] = list.splice(at, 1);
      writeJson(KEYS.HELD, list);
      return held;
    },
    async add(heldObj) {
      const list = await this.getAll();
      list.unshift({
        id: 'H_' + Date.now() + '_' + Math.random().toString(36).slice(2),
        savedAt: Date.now(),
        ...heldObj
      });
      writeJson(KEYS.HELD, list);
      return list;
    },
    async remove(id) {
      const list = (await this.getAll()).filter(h => h.id !== id);
      writeJson(KEYS.HELD, list);
      return list;
    }
  };


  const OVERDUE_DAYS = 7;

  function getLocalIsoDate(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function calcDaysSince(isoDate) {
    if (!isoDate) return 0;
    const start = new Date(isoDate + 'T00:00:00');
    if (isNaN(start.getTime())) return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.max(0, Math.floor((today - start) / (1000 * 60 * 60 * 24)));
  }

  function calcNetSettlement(d) {
    if (!d) return 0;
    const cod = Math.max(0, Number(d.codAmount) || 0);
    const actualFee = Math.max(0, Number(d.deliFee) || 0);
    if (d.status === 'returned') {
      return -actualFee;
    }
    return cod - actualFee;
  }

  function normalizeDelivery(d) {
    const validStatuses = ['handed', 'delivering', 'delivered', 'returned'];
    const status = validStatuses.includes(d.status) ? d.status : 'handed';
    const codAmount = Math.max(0, Number(d.codAmount) || 0);
    const deliFee = Math.max(0, Number(d.deliFee) || 0);
    const customerDeliFee = d.customerDeliFee !== undefined
      ? Math.max(0, Number(d.customerDeliFee) || 0)
      : deliFee;
    const paidNow = Math.max(0, Number(d.paidNow) || 0);
    const net = status === 'returned' ? -deliFee : (codAmount - deliFee);

    let settled;
    if (d.settled !== undefined) {
      settled = Boolean(d.settled);
    } else if (net > 0) {
      settled = Boolean(d.codReceived);
    } else if (net < 0) {
      settled = Boolean(d.feePaid);
    } else {
      settled = true;
    }

    return {
      id: d.id || ('DEL-' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 10)),
      orderId: String(d.orderId || '').trim(),
      trackingNo: String(d.trackingNo || '').trim(),
      carrier: String(d.carrier || '').trim() || 'ကိုယ်ပိုင်ကား',
      handedDate: String(d.handedDate || getLocalIsoDate()).trim(),
      customerName: String(d.customerName || '').trim(),
      customerPhone: String(d.customerPhone || '').trim(),
      deliveryCity: String(d.deliveryCity || '').trim(),
      customerAddress: String(d.customerAddress || '').trim(),
      itemsSummary: String(d.itemsSummary || '').trim(),
      items: Array.isArray(d.items) ? d.items : [],
      paidNow,
      paidMethod: String(d.paidMethod || '').trim(),
      codAmount,
      customerDeliFee,
      deliFee,
      settled,
      settledAt: settled ? (d.settledAt || d.codReceivedAt || d.feePaidAt || '') : '',
      codReceived: net > 0 ? settled : (net === 0 && codAmount > 0 && status === 'delivered'),
      codReceivedAt: (net > 0 && settled) ? (d.codReceivedAt || d.settledAt || '') : '',
      feePaid: net < 0 ? settled : false,
      feePaidAt: (net < 0 && settled) ? (d.feePaidAt || d.settledAt || '') : '',
      status,
      stockRestored: Boolean(d.stockRestored),
      retainedDeposit: status === 'returned' ? Math.max(0, Number(d.retainedDeposit) || 0) : 0,
      complaint: String(d.complaint || '').trim(),
      createdAt: Number(d.createdAt) || Date.now(),
      updatedAt: Number(d.updatedAt) || Date.now()
    };
  }

  const DeliveryStore = {
    OVERDUE_DAYS,

    getOverdueDays() {
      return SettingsStore.getSync().deliOverdueDays || OVERDUE_DAYS;
    },

    getDaysSince: calcDaysSince,

    getNetSettlement: calcNetSettlement,

    isOverdue(delivery) {
      if (!delivery) return false;
      if (delivery.status === 'delivered' || delivery.status === 'returned') return false;
      return calcDaysSince(delivery.handedDate) >= this.getOverdueDays();
    },

    async getCities() {
      const raw = localStorage.getItem(KEYS.CITIES);
      if (!raw) {
        writeJson(KEYS.CITIES, DEFAULT_CITIES);
        return [...DEFAULT_CITIES];
      }
      const parsed = readJson(KEYS.CITIES, DEFAULT_CITIES);
      return Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_CITIES];
    },

    async addCity(name) {
      const clean = String(name || '').trim();
      if (!clean) return this.getCities();
      const list = await this.getCities();
      if (!list.some(c => c.toLowerCase() === clean.toLowerCase())) {
        list.push(clean);
        writeJson(KEYS.CITIES, list);
      }
      return list;
    },

    async removeCity(name) {
      const target = String(name || '').trim().toLowerCase();
      const list = (await this.getCities()).filter(c => c.toLowerCase() !== target);
      writeJson(KEYS.CITIES, list);
      return list;
    },

    async resetCities() {
      writeJson(KEYS.CITIES, [...DEFAULT_CITIES]);
      return [...DEFAULT_CITIES];
    },

    async getCarriers() {
      const raw = localStorage.getItem(KEYS.CARRIERS);
      if (!raw) {
        writeJson(KEYS.CARRIERS, DEFAULT_CARRIERS);
        return [...DEFAULT_CARRIERS];
      }
      const parsed = readJson(KEYS.CARRIERS, DEFAULT_CARRIERS);
      return Array.isArray(parsed) && parsed.length ? parsed : [...DEFAULT_CARRIERS];
    },

    async addCarrier(name) {
      const clean = String(name || '').trim();
      if (!clean) return this.getCarriers();
      const list = await this.getCarriers();
      if (!list.some(c => c.toLowerCase() === clean.toLowerCase())) {
        list.push(clean);
        writeJson(KEYS.CARRIERS, list);
      }
      return list;
    },

    async removeCarrier(name) {
      const target = String(name || '').trim().toLowerCase();
      const list = (await this.getCarriers()).filter(c => c.toLowerCase() !== target);
      writeJson(KEYS.CARRIERS, list);
      return list;
    },

    async resetCarriers() {
      writeJson(KEYS.CARRIERS, [...DEFAULT_CARRIERS]);
      return [...DEFAULT_CARRIERS];
    },

    async getAll() {
      const list = readJson(KEYS.DELIVERIES, []);
      return Array.isArray(list) ? list.map(normalizeDelivery) : [];
    },

    async add(payload) {
      const list = await this.getAll();
      const record = normalizeDelivery({
        ...payload,
        id: payload.id || generateUniqueCode('DEL', list),
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      list.unshift(record);
      writeJson(KEYS.DELIVERIES, list);
      if (record.carrier) await this.addCarrier(record.carrier);
      if (record.deliveryCity) await this.addCity(record.deliveryCity);
      return record;
    },

    async update(id, patch) {
      const list = await this.getAll();
      const idx = list.findIndex(d => d.id === id);
      if (idx === -1) return null;
      const updated = normalizeDelivery({
        ...list[idx],
        ...patch,
        id: list[idx].id,
        createdAt: list[idx].createdAt,
        updatedAt: Date.now()
      });
      const prev = list[idx];
      list[idx] = updated;
      writeJson(KEYS.DELIVERIES, list);
      if (updated.carrier) await this.addCarrier(updated.carrier);
      if (updated.deliveryCity) await this.addCity(updated.deliveryCity);

      const dDiffs = [];
      let unusual = false;
      if (prev.status !== updated.status) {
        dDiffs.push(`အခြေအနေ: ${prev.status} → ${updated.status}`);
        if (updated.status === 'returned') unusual = true;
      }
      if (prev.deliFee !== updated.deliFee) {
        dDiffs.push(`Deli ခ: ${fmtLogNum(prev.deliFee)} → ${fmtLogNum(updated.deliFee)}`);
        unusual = true;
      }
      if (prev.codAmount !== updated.codAmount) {
        dDiffs.push(`COD: ${fmtLogNum(prev.codAmount)} → ${fmtLogNum(updated.codAmount)}`);
        unusual = true;
      }
      if (prev.settled !== updated.settled) dDiffs.push(updated.settled ? 'ငွေရှင်းပြီး ✓' : 'မရှင်းသေး ပြန်ပြောင်း');
      if (prev.trackingNo !== updated.trackingNo && updated.trackingNo) dDiffs.push(`Tracking #${updated.trackingNo}`);
      if (prev.complaint !== updated.complaint && updated.complaint) {
        dDiffs.push(`Complaint: ${updated.complaint}`);
        unusual = true;
      }
      if (dDiffs.length) {
        ActivityStore.log({
          module: 'delivery',
          action: updated.status === 'returned' ? 'alert' : 'update',
          unusual,
          refId: updated.orderId || updated.id,
          title: `Delivery ပြင်ဆင် — ${updated.carrier} (${updated.customerName || updated.id})`,
          detail: dDiffs.join(' · ')
        });
      }
      return updated;
    },

    async remove(id, opts = {}) {
      const all = await this.getAll();
      const target = all.find(d => d.id === id);
      const list = all.filter(d => d.id !== id);
      if (target?.orderId && !opts.cascade && (await OrderStore.getAll()).some(o => o.id === target.orderId)) {
        throw new Error('ဘောင်ချာနှင့် ချိတ်ထားသော Delivery ကို သီးသန့်ဖျက်၍ မရပါ။');
      }
      writeJson(KEYS.DELIVERIES, list);
      if (target) {
        ActivityStore.log({
          module: 'delivery',
          action: 'delete',
          unusual: true,
          refId: target.orderId || id,
          title: `Delivery မှတ်တမ်း ဖျက်လိုက်သည် — ${target.carrier}`,
          detail: `${target.customerName || target.id} · COD ${fmtLogNum(target.codAmount)}`
        });
      }
      return list;
    }
  };

  global.ProductStore = ProductStore;
  global.CustomerStore = CustomerStore;
  global.OrderStore = OrderStore;
  global.HoldStore = HoldStore;

  function normalizeExpense(e) {
    return {
      id: e.id || ('EXP-' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 10)),
      date: String(e.date || getLocalIsoDate()).trim(),
      amount: Math.max(0, Number(e.amount) || 0),
      category: String(e.category || 'အထွေထွေ').trim(),
      note: String(e.note || '').trim(),
      channel: e.channel === 'online' ? 'online' : 'shop',
      recordedBy: e.recordedBy === 'staff' ? 'staff' : 'admin',
      createdAt: Number(e.createdAt) || Date.now(),
      updatedAt: Number(e.updatedAt) || Date.now()
    };
  }

  const ExpenseStore = {
    async getCategories() {
      const raw = localStorage.getItem(KEYS.EXPENSE_CATS);
      if (!raw) {
        writeJson(KEYS.EXPENSE_CATS, DEFAULT_EXPENSE_CATS);
        try { localStorage.setItem(SHARED_PROD_EXP_MIG_KEY, '1'); } catch {}
        return [...DEFAULT_EXPENSE_CATS];
      }
      const parsed = readJson(KEYS.EXPENSE_CATS, DEFAULT_EXPENSE_CATS);
      const list = Array.isArray(parsed) && parsed.length ? [...parsed] : [...DEFAULT_EXPENSE_CATS];
      if (!localStorage.getItem(SHARED_PROD_EXP_MIG_KEY)) {
        if (!list.some(c => String(c).trim().toLowerCase() === SHARED_PROD_EXP_CAT.toLowerCase())) {
          list.unshift(SHARED_PROD_EXP_CAT);
          writeJson(KEYS.EXPENSE_CATS, list);
        }
        try { localStorage.setItem(SHARED_PROD_EXP_MIG_KEY, '1'); } catch {}
      }
      return list;
    },

    async addCategory(name) {
      const clean = String(name || '').trim();
      if (!clean) return this.getCategories();
      const list = await this.getCategories();
      if (!list.some(c => c.toLowerCase() === clean.toLowerCase())) {
        list.push(clean);
        writeJson(KEYS.EXPENSE_CATS, list);
      }
      return list;
    },

    async removeCategory(name) {
      const target = String(name || '').trim().toLowerCase();
      const list = (await this.getCategories()).filter(c => c.toLowerCase() !== target);
      writeJson(KEYS.EXPENSE_CATS, list);
      return list;
    },

    async resetCategories() {
      writeJson(KEYS.EXPENSE_CATS, [...DEFAULT_EXPENSE_CATS]);
      return [...DEFAULT_EXPENSE_CATS];
    },

    async getAll() {
      const list = readJson(KEYS.EXPENSES, []);
      return Array.isArray(list) ? list.map(normalizeExpense) : [];
    },

    async add(payload) {
      const list = await this.getAll();
      const record = normalizeExpense({
        ...payload,
        id: payload.id || generateUniqueCode('EXP', list),
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      list.unshift(record);
      writeJson(KEYS.EXPENSES, list);
      if (record.category) await this.addCategory(record.category);
      ActivityStore.log({
        module: 'expense',
        action: 'create',
        unusual: false,
        refId: record.id,
        title: `အသုံးစရိတ် ထည့်သည် — MMK ${fmtLogNum(record.amount)}`,
        detail: [record.category, record.note].filter(Boolean).join(' · ')
      });
      return record;
    },

    async update(id, patch) {
      const list = await this.getAll();
      const idx = list.findIndex(e => e.id === id);
      if (idx === -1) return null;
      const prev = list[idx];
      const updated = normalizeExpense({
        ...prev,
        ...patch,
        id: prev.id,
        createdAt: prev.createdAt,
        updatedAt: Date.now()
      });
      list[idx] = updated;
      writeJson(KEYS.EXPENSES, list);
      if (updated.category) await this.addCategory(updated.category);
      ActivityStore.log({
        module: 'expense',
        action: 'update',
        unusual: prev.amount !== updated.amount,
        refId: updated.id,
        title: `အသုံးစရိတ် ပြင်ဆင်သည် — ${updated.category}`,
        detail: `MMK ${fmtLogNum(prev.amount)} → ${fmtLogNum(updated.amount)}${updated.note ? ' · ' + updated.note : ''}`
      });
      return updated;
    },

    async remove(id) {
      const all = await this.getAll();
      const target = all.find(e => e.id === id);
      const list = all.filter(e => e.id !== id);
      writeJson(KEYS.EXPENSES, list);
      if (target) {
        ActivityStore.log({
          module: 'expense',
          action: 'delete',
          unusual: true,
          refId: id,
          title: `အသုံးစရိတ် ဖျက်လိုက်သည် — ${target.category}`,
          detail: `MMK ${fmtLogNum(target.amount)}${target.note ? ' · ' + target.note : ''}`
        });
      }
      return list;
    }
  };

  /* =======================================================
     STAFF STORE (ဝန်ထမ်းများ)
     ======================================================= */
  const DEFAULT_STAFF_POSITIONS = [
    'ငွေကိုင် (Cashier)',
    'အရောင်းဝန်ထမ်း',
    'ကားဆရာ (Delivery)',
    'အကူ (Helper)',
    'မန်နေဂျာ',
    'စာရင်းကိုင်'
  ];

  function normalizeStaff(s) {
    const perms = s.permissions && typeof s.permissions === 'object' ? s.permissions : {};
    return {
      id: s.id || ('STF-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase()),
      name: String(s.name || '').trim(),
      phone: String(s.phone || '').trim(),
      position: String(s.position || 'အရောင်းဝန်ထမ်း').trim(),
      role: s.role === 'admin' ? 'admin' : 'staff',
      pin: String(s.pin || '').replace(/\D/g, '').slice(0, 6),
      salary: Math.max(0, Number(s.salary) || 0),
      joinDate: String(s.joinDate || getLocalIsoDate()).trim(),
      status: s.status === 'inactive' ? 'inactive' : 'active',
      permissions: {
        canDiscount: perms.canDiscount !== undefined ? Boolean(perms.canDiscount) : true,
        canRefund: Boolean(perms.canRefund),
        canEditOrder: Boolean(perms.canEditOrder),
        canViewExpense: Boolean(perms.canViewExpense)
      },
      note: String(s.note || '').trim(),
      createdAt: Number(s.createdAt) || Date.now(),
      updatedAt: Number(s.updatedAt) || Date.now()
    };
  }

  const StaffStore = {
    DEFAULT_POSITIONS: [...DEFAULT_STAFF_POSITIONS],

    getAllSync() {
      const list = readJson(KEYS.STAFF, []);
      return Array.isArray(list) ? list.map(normalizeStaff) : [];
    },

    async getAll() {
      return this.getAllSync();
    },

    async getActive() {
      return this.getAllSync().filter(s => s.status === 'active');
    },

    async add(payload) {
      const list = this.getAllSync();
      const rec = normalizeStaff({
        ...payload,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
      list.unshift(rec);
      writeJson(KEYS.STAFF, list);
      ActivityStore.log({
        module: 'staff',
        action: 'create',
        unusual: false,
        refId: rec.id,
        title: `ဝန်ထမ်းအသစ် ထည့်သည် — ${rec.name}`,
        detail: `${rec.position} · ${rec.role === 'admin' ? 'Admin' : 'Staff'}${rec.phone ? ' · ' + rec.phone : ''}`
      });
      return rec;
    },

    async update(id, patch) {
      const list = this.getAllSync();
      const idx = list.findIndex(s => s.id === id);
      if (idx === -1) return null;
      const prev = list[idx];
      const updated = normalizeStaff({
        ...prev,
        ...patch,
        id: prev.id,
        permissions: patch.permissions ? { ...prev.permissions, ...patch.permissions } : prev.permissions,
        createdAt: prev.createdAt,
        updatedAt: Date.now()
      });
      list[idx] = updated;
      writeJson(KEYS.STAFF, list);
      const statusChanged = prev.status !== updated.status;
      ActivityStore.log({
        module: 'staff',
        action: 'update',
        unusual: statusChanged || prev.role !== updated.role || prev.pin !== updated.pin,
        refId: updated.id,
        title: `ဝန်ထမ်း ပြင်ဆင်သည် — ${updated.name}`,
        detail: statusChanged
          ? `အခြေအနေ: ${updated.status === 'active' ? 'တာဝန်ထမ်း (Active)' : 'နားထား (Inactive)'}`
          : `${updated.position} · ${updated.role === 'admin' ? 'Admin' : 'Staff'}`
      });
      return updated;
    },

    async remove(id) {
      const all = this.getAllSync();
      const target = all.find(s => s.id === id);
      const list = all.filter(s => s.id !== id);
      writeJson(KEYS.STAFF, list);
      if (target) {
        ActivityStore.log({
          module: 'staff',
          action: 'delete',
          unusual: true,
          refId: id,
          title: `ဝန်ထမ်း ဖျက်လိုက်သည် — ${target.name}`,
          detail: target.position
        });
      }
      return list;
    }
  };

  /* =======================================================
     SUPPLIER STORE (Supplier များ / ပင်ရင်းဒိုင်များ)
     ======================================================= */
  const DEFAULT_SUPPLIER_CATS = [
    'ပင်လယ်စာ / ငါးခြောက်',
    'အသားခြောက် / အခြောက်အခြမ်း',
    'မုန့် / စားသောက်ကုန်',
    'နို့မှုန့် / ကလေးပစ္စည်း',
    'ထုပ်ပိုးပစ္စည်း (အိတ် / ဘူး)',
    'အထွေထွေ လက်ကားဒိုင်'
  ];

  function normalizeSupplier(s) {
    return {
      id: s.id || ('SUP-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 4).toUpperCase()),
      name: String(s.name || '').trim(),
      phone: String(s.phone || '').trim(),
      address: String(s.address || '').trim(),
      category: String(s.category || '').trim(),
      note: String(s.note || '').trim(),
      createdAt: Number(s.createdAt) || Date.now(),
      updatedAt: Number(s.updatedAt) || Date.now()
    };
  }

  const SupplierStore = {
    DEFAULT_CATEGORIES: [...DEFAULT_SUPPLIER_CATS],

    async getAll() {
      const list = readJson(KEYS.SUPPLIERS, []);
      return Array.isArray(list) ? list.map(normalizeSupplier) : [];
    },

    async save(supplier) {
      const name = String(supplier.name || '').trim();
      const phone = String(supplier.phone || '').trim();
      if (!name && !phone) return null;

      const list = await this.getAll();
      let existingIdx = -1;
      if (supplier.id) {
        existingIdx = list.findIndex(x => x.id === supplier.id);
      }
      if (existingIdx === -1) {
        existingIdx = list.findIndex(x =>
          (phone && x.phone === phone) || (name && x.name.toLowerCase() === name.toLowerCase())
        );
      }

      const prev = existingIdx >= 0 ? list[existingIdx] : {};
      const record = normalizeSupplier({
        ...prev,
        ...supplier,
        id: prev.id || supplier.id || generateUniqueCode('SUP', list),
        name: name || phone,
        phone,
        address: supplier.address !== undefined ? String(supplier.address).trim() : (prev.address || ''),
        category: supplier.category !== undefined ? String(supplier.category).trim() : (prev.category || ''),
        note: supplier.note !== undefined ? String(supplier.note).trim() : (prev.note || ''),
        createdAt: prev.createdAt || Date.now(),
        updatedAt: Date.now()
      });

      const isEdit = existingIdx >= 0;
      if (isEdit) list[existingIdx] = record;
      else list.unshift(record);

      writeJson(KEYS.SUPPLIERS, list);
      ActivityStore.log({
        module: 'supplier',
        action: isEdit ? 'update' : 'create',
        unusual: false,
        refId: record.id,
        title: isEdit ? `Supplier ပြင်ဆင်သည် — ${record.name}` : `Supplier အသစ်ထည့်သည် — ${record.name}`,
        detail: [record.category, record.phone, record.address].filter(Boolean).join(' · ')
      });
      return record;
    },

    async remove(id) {
      const all = await this.getAll();
      const target = all.find(x => x.id === id);
      const list = all.filter(x => x.id !== id);
      if (target && (await PurchaseStore.getAll()).some(p => p.entryType !== 'production' && p.dueAmount > 0 &&
          (p.supplierId ? p.supplierId === id : ((target.phone && target.phone === p.supplierPhone) ||
            target.name.toLowerCase() === p.supplierName.toLowerCase())))) {
        throw new Error('ပေးရန်ငွေကျန်နေသော Supplier ကို ဖျက်၍မရပါ။');
      }
      writeJson(KEYS.SUPPLIERS, list);
      if (target) {
        ActivityStore.log({
          module: 'supplier',
          action: 'delete',
          unusual: true,
          refId: id,
          title: `Supplier ဖျက်လိုက်သည် — ${target.name}`,
          detail: target.phone || ''
        });
      }
      return list;
    }
  };

  /* =======================================================
     PURCHASE STORE (ဝယ်ယူမှုများ / ကုန်အဝင် + Supplier အကြွေး)
     ======================================================= */
  function normalizePurchase(p) {
    const entryType = p.entryType === 'production' ? 'production' : 'supplier';
    const isProd = entryType === 'production';

    const items = Array.isArray(p.items) ? p.items.map(it => {
      const qty = Math.max(0, Number(it.qty) || 0);
      const unitCost = Math.max(0, Number(it.unitCost) || 0);
      const total = it.total !== undefined ? Math.max(0, Number(it.total) || 0) : Math.round(qty * unitCost);
      const effectiveUnitCost = (it.effectiveUnitCost !== undefined && it.effectiveUnitCost !== null)
        ? Math.max(0, Number(it.effectiveUnitCost) || 0)
        : unitCost;
      const prevBuyPrice = (it.prevBuyPrice !== undefined && it.prevBuyPrice !== null && it.prevBuyPrice !== '')
        ? Math.max(0, Number(it.prevBuyPrice) || 0)
        : null;
      return {
        productId: String(it.productId || ''),
        variantId: it.variantId || null,
        name: String(it.name || '').trim(),
        qty,
        unitCost,
        effectiveUnitCost,
        prevBuyPrice,
        total
      };
    }).filter(it => it.name && it.qty > 0) : [];

    const rawCosts = isProd && Array.isArray(p.rawCosts)
      ? p.rawCosts.map(rc => ({
          label: String(rc.label || 'ကုန်ကြမ်းစရိတ်').trim() || 'ကုန်ကြမ်းစရိတ်',
          amount: Math.max(0, Number(rc.amount) || 0)
        })).filter(rc => rc.amount > 0)
      : [];

    const rawCostTotal = rawCosts.reduce((sum, rc) => sum + rc.amount, 0);
    const subtotal = p.subtotal !== undefined
      ? Math.max(0, Number(p.subtotal) || 0)
      : (isProd && rawCostTotal > 0 ? rawCostTotal : items.reduce((sum, it) => sum + it.total, 0));
    const discount = isProd ? 0 : Math.max(0, Number(p.discount) || 0);
    const transportFee = isProd ? 0 : Math.max(0, Number(p.transportFee) || 0);
    const grandTotal = p.grandTotal !== undefined
      ? Math.max(0, Number(p.grandTotal) || 0)
      : Math.max(0, subtotal - discount + transportFee);

    const paidAmount = isProd
      ? grandTotal
      : Math.min(grandTotal, Math.max(0, Number(p.paidAmount) || 0));
    const dueAmount = isProd ? 0 : Math.max(0, grandTotal - paidAmount);

    let paymentStatus = 'paid';
    if (!isProd) {
      if (dueAmount > 0 && paidAmount > 0) paymentStatus = 'partial';
      else if (dueAmount > 0) paymentStatus = 'unpaid';
    }

    const payments = Array.isArray(p.payments) ? p.payments.map((pay, idx) => ({
      id: pay.id || ('PAY-' + idx + '-' + (Number(pay.createdAt) || Date.now())),
      date: String(pay.date || p.purchaseDate || getLocalIsoDate()).trim(),
      amount: Math.max(0, Number(pay.amount) || 0),
      method: String(pay.method || 'Cash').trim(),
      note: String(pay.note || '').trim(),
      createdAt: Number(pay.createdAt) || Date.now()
    })).filter(x => x.amount > 0) : [];

    return {
      id: p.id || ((isProd ? 'PRD-' : 'PO-') + Date.now().toString().slice(-6)),
      entryType,
      purchaseDate: String(p.purchaseDate || getLocalIsoDate()).trim(),
      invoiceNo: isProd ? '' : String(p.invoiceNo || '').trim(),
      supplierId: isProd ? '' : String(p.supplierId || '').trim(),
      supplierName: isProd
        ? String(p.supplierName || 'ကိုယ်တိုင်ထုတ်လုပ် / ကြော်လှော်').trim()
        : String(p.supplierName || 'လက်လီဒိုင် / ဈေးဝယ်').trim(),
      supplierPhone: isProd ? '' : String(p.supplierPhone || '').trim(),
      rawCosts,
      items,
      subtotal,
      discount,
      transportFee,
      grandTotal,
      paidAmount,
      dueAmount,
      paymentStatus,
      paymentMethod: String(p.paymentMethod || (paidAmount > 0 ? 'Cash' : 'Credit')).trim(),
      payments,
      stockAdded: p.stockAdded !== undefined ? Boolean(p.stockAdded) : true,
      updateBuyPrice: Boolean(p.updateBuyPrice),
      landedCostApplied: isProd ? true : Boolean(p.landedCostApplied),
      note: String(p.note || '').trim(),
      createdBy: String(p.createdBy || getCurrentActorInfo().name).trim(),
      createdAt: Number(p.createdAt) || Date.now(),
      updatedAt: Number(p.updatedAt) || Date.now()
    };
  }

  const PurchaseStore = {
    async getAll() {
      const list = readJson(KEYS.PURCHASES, []);
      return Array.isArray(list) ? list.map(normalizePurchase) : [];
    },

    async add(payload) {
      const list = await this.getAll();
      const isProd = payload.entryType === 'production';
      const initialPaid = isProd
        ? Math.max(0, Number(payload.grandTotal) || 0)
        : Math.max(0, Number(payload.paidAmount) || 0);
      const initialPayments = Array.isArray(payload.payments) && payload.payments.length
        ? payload.payments
        : (initialPaid > 0
            ? [{
                id: 'PAY-' + Date.now(),
                date: payload.purchaseDate || getLocalIsoDate(),
                amount: initialPaid,
                method: payload.paymentMethod || 'Cash',
                note: isProd ? 'ကိုယ်တိုင်ထုတ်လုပ် ကုန်ကြမ်းစရိတ် (လက်ငင်း)' : 'ဝယ်ယူစဉ် ငွေရှင်း',
                createdAt: Date.now()
              }]
            : []);

      const record = normalizePurchase({
        ...payload,
        id: payload.id || generateUniqueCode(isProd ? 'PRD' : 'PO', list),
        payments: initialPayments,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });

      list.unshift(record);
      writeJson(KEYS.PURCHASES, list);

      const qtySum = (record.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
      ActivityStore.log({
        module: 'purchase',
        action: 'create',
        unusual: record.dueAmount > 0,
        refId: record.id,
        title: isProd
          ? `ကိုယ်တိုင်ထုတ်လုပ် ${record.id} — MMK ${fmtLogNum(record.grandTotal)}`
          : `ကုန်ဝယ်ယူမှု ${record.id} — MMK ${fmtLogNum(record.grandTotal)}`,
        detail: isProd
          ? [`ကုန်ချော ${record.items.length} မျိုး (${qtySum} ခု)`, record.paymentMethod, record.note].filter(Boolean).join(' · ')
          : [
              record.supplierName,
              `${record.items.length} မျိုး`,
              record.dueAmount > 0 ? `အကြွေးကျန် MMK ${fmtLogNum(record.dueAmount)}` : 'အကျေရှင်းပြီး'
            ].filter(Boolean).join(' · ')
      });

      return record;
    },

    async recordPayment(id, paymentPayload) {
      const list = await this.getAll();
      const idx = list.findIndex(p => p.id === id);
      if (idx === -1) return null;

      const cur = list[idx];
      const payAmt = Math.min(cur.dueAmount, Math.max(0, Number(paymentPayload.amount) || 0));
      if (payAmt <= 0) return cur;

      const payEntry = {
        id: 'PAY-' + Date.now(),
        date: String(paymentPayload.date || getLocalIsoDate()).trim(),
        amount: payAmt,
        method: String(paymentPayload.method || 'Cash').trim(),
        note: String(paymentPayload.note || '').trim(),
        createdAt: Date.now()
      };

      const nextPayments = [...(cur.payments || []), payEntry];
      const nextPaid = Math.min(cur.grandTotal, cur.paidAmount + payAmt);

      list[idx] = normalizePurchase({
        ...cur,
        paidAmount: nextPaid,
        payments: nextPayments,
        updatedAt: Date.now()
      });

      writeJson(KEYS.PURCHASES, list);
      ActivityStore.log({
        module: 'purchase',
        action: 'update',
        unusual: false,
        refId: id,
        title: `Supplier အကြွေးဆပ် — ${cur.supplierName} (MMK ${fmtLogNum(payAmt)})`,
        detail: `${id} · ${payEntry.method} · ကျန်ငွေ MMK ${fmtLogNum(list[idx].dueAmount)}`
      });
      return list[idx];
    },

    async update(id, patch) {
      const list = await this.getAll();
      const idx = list.findIndex(p => p.id === id);
      if (idx === -1) return null;
      list[idx] = normalizePurchase({
        ...list[idx],
        ...patch,
        id: list[idx].id,
        createdAt: list[idx].createdAt,
        updatedAt: Date.now()
      });
      writeJson(KEYS.PURCHASES, list);
      ActivityStore.log({
        module: 'purchase',
        action: 'update',
        unusual: false,
        refId: id,
        title: `ဝယ်ယူမှု ပြင်ဆင်သည် — ${id}`,
        detail: list[idx].supplierName
      });
      return list[idx];
    },

    async remove(id, opts = {}) {
      const all = await this.getAll();
      const target = all.find(p => p.id === id);
      const list = all.filter(p => p.id !== id);
      // If an older purchase disappears, transfer its starting price to its successor.
      if (target?.updateBuyPrice && opts.revertPrice) {
        for (const line of target.items) {
          const newer = all.slice(0, all.indexOf(target)).reverse().filter(po => po.updateBuyPrice);
          const next = newer.flatMap(po => po.items).find(x =>
            x.productId === line.productId && (x.variantId || null) === (line.variantId || null));
          if (next && next.prevBuyPrice === line.effectiveUnitCost) next.prevBuyPrice = line.prevBuyPrice;
        }
      }
      writeJson(KEYS.PURCHASES, list);
      if (target) {
        const isProd = target.entryType === 'production';
        ActivityStore.log({
          module: 'purchase',
          action: 'delete',
          unusual: true,
          refId: id,
          title: isProd ? `ကိုယ်တိုင်ထုတ်လုပ် ဖျက်လိုက်သည် — ${id}` : `ဝယ်ယူမှု ဖျက်လိုက်သည် — ${id}`,
          detail: `${target.supplierName} · MMK ${fmtLogNum(target.grandTotal)}`
        });
      }
      return list;
    }
  };

  global.DeliveryStore = DeliveryStore;
  global.ExpenseStore = ExpenseStore;
  global.SettingsStore = SettingsStore;
  global.ActivityStore = ActivityStore;
  global.StaffStore = StaffStore;
  /* =======================================================
     STOCK ADJUSTMENT & REPACK STORE (Stock စာရင်းညှိ / အလေအလွင့် / ပြန်ထုပ်)
     ======================================================= */
  const STOCK_ADJUST_REASONS = {
    deduct: [
      'ပျက်စီး / ပုပ်သိုး',
      'သက်တမ်းကုန်',
      'အိမ်သုံး / ဆိုင်သုံး',
      'ပျောက်ဆုံး / စာရင်းကွာ',
      'နမူနာ / လက်ဆောင်ပေး',
      'အခြား'
    ],
    add: [
      'စာရင်းကိုက် ပြန်ပေါင်း',
      'ပြန်တွေ့',
      'အပိုပါလာ',
      'အခြား'
    ]
  };

  function normalizeStockAdjust(rec) {
    const validTypes = ['deduct', 'add', 'repack'];
    const type = validTypes.includes(rec.type) ? rec.type : 'deduct';
    const items = Array.isArray(rec.items) ? rec.items.map(it => ({
      productId: String(it.productId || ''),
      variantId: it.variantId || null,
      name: String(it.name || '').trim(),
      delta: Number(it.delta) || 0,
      beforeStock: it.beforeStock == null ? undefined : Number(it.beforeStock) || 0,
      afterStock: it.afterStock == null ? undefined : Math.max(0, Number(it.afterStock) || 0),
      unitCost: Math.max(0, Number(it.unitCost) || 0)
    })).filter(it => it.name && it.delta !== 0) : [];

    const costImpact = rec.costImpact !== undefined
      ? Math.max(0, Number(rec.costImpact) || 0)
      : items.filter(i => i.delta < 0).reduce((s, i) => s + Math.round(Math.abs(i.delta) * i.unitCost), 0);

    return {
      id: rec.id || ('ADJ-' + Date.now().toString().slice(-6)),
      date: String(rec.date || getLocalIsoDate()).trim(),
      type,
      reason: String(rec.reason || (type === 'repack' ? 'အထုပ်ခွဲ / ပြန်ထုပ်' : 'စာရင်းညှိ')).trim(),
      note: String(rec.note || '').trim(),
      items,
      costImpact,
      createdBy: String(rec.createdBy || getCurrentActorInfo().name).trim(),
      createdAt: Number(rec.createdAt) || Date.now()
    };
  }

  const StockAdjustStore = {
    REASONS: STOCK_ADJUST_REASONS,

    async getAll() {
      const list = readJson(KEYS.STOCK_ADJUST, []);
      return Array.isArray(list) ? list.map(normalizeStockAdjust) : [];
    },

    async add(payload) {
      const list = await this.getAll();
      const record = normalizeStockAdjust({
        ...payload,
        id: payload.id || generateUniqueCode('ADJ', list),
        createdAt: Date.now()
      });
      list.unshift(record);
      writeJson(KEYS.STOCK_ADJUST, list);

      const isDeduct = record.type === 'deduct';
      const isRepack = record.type === 'repack';
      const summary = record.items.map(i => `${i.name} (${i.delta > 0 ? '+' : ''}${i.delta})`).join(' · ');

      ActivityStore.log({
        module: 'stock',
        action: isDeduct ? 'alert' : 'update',
        unusual: isDeduct,
        refId: record.id,
        title: isRepack
          ? `အထုပ်ခွဲ / ပြန်ထုပ် — ${record.id}`
          : (isDeduct ? `Stock နှုတ် (${record.reason}) — ${record.id}` : `Stock ပေါင်း (${record.reason}) — ${record.id}`),
        detail: [
          summary,
          isDeduct && record.costImpact > 0 ? `တန်ဖိုး MMK ${fmtLogNum(record.costImpact)}` : '',
          record.note
        ].filter(Boolean).join(' · ')
      });

      return record;
    },

    async remove(id) {
      const all = await this.getAll();
      const target = all.find(x => x.id === id);
      const list = all.filter(x => x.id !== id);
      writeJson(KEYS.STOCK_ADJUST, list);
      if (target) {
        ActivityStore.log({
          module: 'stock',
          action: 'delete',
          unusual: true,
          refId: id,
          title: `Stock ညှိမှတ်တမ်း ဖျက်လိုက်သည် — ${id}`,
          detail: target.reason
        });
      }
      return list;
    }
  };


  // Back up only the POS database. Leave other apps, the session and device UI state alone.
  const backupKeys = Object.values(KEYS);
  const backupDefaults = {
    [KEYS.PRODUCTS]: DEFAULT_PRODUCTS.map(normalizeProduct),
    [KEYS.CITIES]: DEFAULT_CITIES, [KEYS.CARRIERS]: DEFAULT_CARRIERS,
    [KEYS.EXPENSE_CATS]: DEFAULT_EXPENSE_CATS, [KEYS.SETTINGS]: {}, [KEYS.SEQUENCES]: {}
  };
  function verifyBackup(data) {
    const record = x => x && typeof x === 'object' && !Array.isArray(x);
    const valid = value => {
      if (!value) throw new Error('Backup ဖိုင်အတွင်းရှိ စာရင်းပုံစံ မမှန်ပါ။');
    };
    valid(record(data) && Object.keys(data).length === backupKeys.length);
    for (const key of backupKeys) {
      const rows = data[key];
      if (key === KEYS.SETTINGS || key === KEYS.SEQUENCES) {
        valid(record(rows));
        if (key === KEYS.SEQUENCES) {
          for (const [prefix, n] of Object.entries(rows)) {
            valid(/^[A-Z]+-\d{6}-$/.test(prefix) && Number.isSafeInteger(n) && n >= 0);
          }
        }
        continue;
      }
      valid(Array.isArray(rows));
      if ([KEYS.CITIES, KEYS.CARRIERS, KEYS.EXPENSE_CATS].includes(key)) {
        valid(rows.every(x => typeof x === 'string'));
        continue;
      }
      const ids = new Set();
      for (const row of rows) {
        valid(record(row) && typeof row.id === 'string' && row.id && !ids.has(row.id));
        ids.add(row.id);
        if ([KEYS.ORDERS, KEYS.PURCHASES, KEYS.STOCK_ADJUST].includes(key)) valid(Array.isArray(row.items));
        if (key === KEYS.HELD) valid(Array.isArray(row.cart));
        if (key === KEYS.PRODUCTS) valid(typeof row.name === 'string');
        for (const part of ['items','cart','variants','extraCharges']) {
          if (row[part] != null) valid(Array.isArray(row[part]) && row[part].every(record));
        }
        for (const item of [row, ...(row.items || row.cart || row.variants || [])]) {
          for (const field of ['stock','buyPrice','grandTotal','qty','paidNow','codAmount']) {
            if (item[field] != null) valid(Number.isFinite(Number(item[field])) && Number(item[field]) >= 0);
          }
        }
      }
    }
  }

  global.PosBackup = {
    snapshot() {
      const data = {};
      for (const key of backupKeys) {
        const raw = localStorage.getItem(key);
        data[key] = raw === null ? (backupDefaults[key] ?? []) : JSON.parse(raw);
      }
      verifyBackup(data);
      return data;
    },
    verify: verifyBackup,
    replace(data) {
      if (!journal || global.AppSession?.getRole() !== 'admin') throw new Error('Owner သာ ပြန်သွင်းနိုင်ပါသည်။');
      verifyBackup(data);
      const seq = data[KEYS.SEQUENCES];
      for (const [base, n] of Object.entries(readJson(KEYS.SEQUENCES, {}))) {
        seq[base] = Math.max(seq[base] || 0, n);
      }
      // Restoring an older archive must never disable or replace this device's Owner PIN.
      data[KEYS.SETTINGS].ownerPin = SettingsStore.getSync().ownerPin;
      const delta = key => JSON.stringify(data[key]).length - (localStorage.getItem(key)?.length || 0);
      const sizes = new Map(backupKeys.map(k => [k, delta(k)]));
      const ordered = [...backupKeys].sort((a, b) => sizes.get(a) - sizes.get(b));
      for (const key of ordered) writeJson(key, data[key]);
      ActivityStore.log({module:'system', action:'update', unusual:true, title:'Backup မှ စာရင်းများ ပြန်သွင်းခဲ့သည်'});
    }
  };


  global.SupplierStore = SupplierStore;
  global.PurchaseStore = PurchaseStore;
  global.StockAdjustStore = StockAdjustStore;
})(window);
