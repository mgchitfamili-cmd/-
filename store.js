/**
 * =========================================================
 * DATA LAYER (store.js)
 * LocalStorage now -> Swap only this file when moving to Firebase
 * =========================================================
 */
(function (global) {
  'use strict';

  const KEYS = {
    PRODUCTS: 'pos_products_v2',
    ORDERS: 'pos_orders_v1',
    CUSTOMERS: 'pos_customers_v1',
    HELD: 'pos_held_carts_v1'
  };

  const DEFAULT_PRODUCTS = [
    {
      id: 'p_w1',
      name: 'ပုဇွန်ခြောက် (ရှယ်)',
      saleType: 'weight',
      sku: 'PZ-001',
      barcode: '8830001000014',
      expiryDate: '2027-06-30',
      category: 'ရေထွက်',
      stock: 250,
      lowStockAt: 50,
      buyPrice: 7000,
      sellPrice: 10000,
      wholesalePrice: 8000,
      tiers: [
        { minQty: 50, price: 9000 },
        { minQty: 100, price: 8000 }
      ],
      image: '',
      createdAt: 1733800010000
    },
    {
      id: 'p_u1',
      name: 'Lovita (coffee mix)',
      saleType: 'unit',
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
      id: 'p_u2',
      name: 'SUNDAY (coffee mix)',
      saleType: 'unit',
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
      id: 'p_u3',
      name: 'Best (ထိုင်းတီး)',
      saleType: 'unit',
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
      id: 'p_u4',
      name: 'Lovita (Tea Mix)',
      saleType: 'unit',
      sku: '',
      barcode: '8830000016358',
      expiryDate: '',
      category: 'မုန့်',
      stock: 4,
      lowStockAt: 1,
      buyPrice: 16000,
      sellPrice: 17000,
      wholesalePrice: 0,
      tiers: [],
      image: '',
      createdAt: 1733800005000
    },
    {
      id: 'p_u5',
      name: 'Nestle (Coffee mate)',
      saleType: 'unit',
      sku: '',
      barcode: '8850011060744',
      expiryDate: '',
      category: 'မုန့်',
      stock: 6,
      lowStockAt: 2,
      buyPrice: 26000,
      sellPrice: 27000,
      wholesalePrice: 0,
      tiers: [],
      image: '',
      createdAt: 1733800004000
    },
    {
      id: 'p_u6',
      name: 'SP cookie',
      saleType: 'unit',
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

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function normalizeProduct(item) {
    const tiers = Array.isArray(item.tiers)
      ? item.tiers
          .map(t => ({
            minQty: Number(t.minQty) || 0,
            price: Number(t.price) || 0
          }))
          .filter(t => t.minQty > 0 && t.price > 0)
          .sort((a, b) => a.minQty - b.minQty)
      : [];

    return {
      id: item.id || ('p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
      name: String(item.name || '').trim(),
      saleType: item.saleType === 'weight' ? 'weight' : 'unit',
      sku: String(item.sku || '').trim(),
      barcode: String(item.barcode || '').trim(),
      expiryDate: String(item.expiryDate || '').trim(),
      category: String(item.category || 'အထွေထွေ').trim(),
      stock: Math.max(0, Number(item.stock) || 0),
      lowStockAt: Math.max(0, Number(item.lowStockAt) || 0),
      buyPrice: Math.max(0, Number(item.buyPrice) || 0),
      sellPrice: Math.max(0, Number(item.sellPrice) || 0),
      wholesalePrice: Math.max(0, Number(item.wholesalePrice) || 0),
      tiers,
      image: item.image || '',
      createdAt: Number(item.createdAt) || Date.now()
    };
  }

  /**
   * Shared Pricing Engine
   * - unit: qty = units, rate = per 1 unit
   * - weight: qty = kyattha (e.g. 5, 10, 50, 100), rate = per 10 kyattha
   */
  function calculateItemPrice(product, qty, isWholesale = false) {
    const amount = Number(qty) || 0;
    if (amount <= 0) return { rate: 0, total: 0, source: 'regular' };

    let rate = Number(product.sellPrice) || 0;
    let source = 'regular';

    if (isWholesale && Number(product.wholesalePrice) > 0) {
      rate = Number(product.wholesalePrice);
      source = 'wholesale';
    } else if (Array.isArray(product.tiers) && product.tiers.length > 0) {
      const sortedDesc = [...product.tiers].sort((a, b) => b.minQty - a.minQty);
      const matched = sortedDesc.find(t => amount >= t.minQty);
      if (matched) {
        rate = Number(matched.price);
        source = 'tier';
      }
    }

    const total = product.saleType === 'weight'
      ? Math.round((amount / 10) * rate)
      : Math.round(amount * rate);

    return { rate, total, source };
  }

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

    async saveAll(list) {
      const clean = list.map(normalizeProduct);
      writeJson(KEYS.PRODUCTS, clean);
      return clean;
    },

    async deductStock(cartItems) {
      const all = await this.getAll();
      cartItems.forEach(ci => {
        const p = all.find(x => x.id === ci.productId);
        if (p) {
          p.stock = Math.max(0, Number((p.stock - ci.qty).toFixed(2)));
        }
      });
      return this.saveAll(all);
    },

    normalizeProduct,
    calculateItemPrice
  };

  const CustomerStore = {
    async getAll() {
      return readJson(KEYS.CUSTOMERS, []);
    },
    async save(customer) {
      const name = String(customer.name || '').trim();
      const phone = String(customer.phone || '').trim();
      if (!name && !phone) return null;

      const list = await this.getAll();
      const existingIdx = list.findIndex(c =>
        (phone && c.phone === phone) || (name && c.name.toLowerCase() === name.toLowerCase())
      );

      const record = {
        id: existingIdx >= 0 ? list[existingIdx].id : 'c_' + Date.now(),
        name: name || phone,
        phone,
        note: String(customer.note || '').trim(),
        updatedAt: Date.now()
      };

      if (existingIdx >= 0) list[existingIdx] = record;
      else list.unshift(record);

      writeJson(KEYS.CUSTOMERS, list);
      return record;
    }
  };

  const OrderStore = {
    async getAll() {
      return readJson(KEYS.ORDERS, []);
    },
    async add(order) {
      const list = await this.getAll();
      const newOrder = {
        id: 'INV-' + Date.now().toString().slice(-6),
        createdAt: Date.now(),
        ...order
      };
      list.unshift(newOrder);
      writeJson(KEYS.ORDERS, list);
      return newOrder;
    }
  };

  const HoldStore = {
    async getAll() {
      return readJson(KEYS.HELD, []);
    },
    async add(heldObj) {
      const list = await this.getAll();
      list.unshift({
        id: 'H_' + Date.now(),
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

  global.ProductStore = ProductStore;
  global.CustomerStore = CustomerStore;
  global.OrderStore = OrderStore;
  global.HoldStore = HoldStore;
})(window);
