/**
 * =========================================================
 * DATA LAYER (store.js)
 * LocalStorage now -> Swap only this file when moving to Firebase
 * =========================================================
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'pos_products_v2';

  const DEFAULT_PRODUCTS = [
    {
      id: 'p_w1',
      name: 'ပုဇွန်ခြောက် (ရှယ်)',
      saleType: 'weight', // weight = prices are per 10 kyattha, stock is in kyattha
      sku: 'PZ-001',
      barcode: '8830001000014',
      expiryDate: '2027-06-30',
      category: 'ရေထွက်',
      stock: 250, // 250 kyattha = 2.5 viss
      lowStockAt: 50,
      buyPrice: 7000,
      sellPrice: 10000, // per 10 kyattha
      wholesalePrice: 8000, // per 10 kyattha for wholesale customers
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
      stock: 1,
      lowStockAt: 0,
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
      stock: 2,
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
      id: 'p_u4',
      name: 'SP cookie',
      saleType: 'unit',
      sku: '',
      barcode: '50412000513158',
      expiryDate: '',
      category: 'မုန့်',
      stock: 0,
      lowStockAt: 2,
      buyPrice: 6000,
      sellPrice: 7000,
      wholesalePrice: 0,
      tiers: [],
      image: '',
      createdAt: 1733800002000
    }
  ];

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
   * Shared Pricing Engine (Ready for POS Checkout page)
   * - For unit: qty = units, rate = per 1 unit
   * - For weight: qty = kyattha (e.g. 5, 10, 50, 100), rate = per 10 kyattha
   */
  function calculateItemPrice(product, qty, isWholesale = false) {
    const amount = Number(qty) || 0;
    if (amount <= 0) return { rate: 0, total: 0 };

    let rate = Number(product.sellPrice) || 0;

    if (isWholesale && Number(product.wholesalePrice) > 0) {
      rate = Number(product.wholesalePrice);
    } else if (Array.isArray(product.tiers) && product.tiers.length > 0) {
      const sortedDesc = [...product.tiers].sort((a, b) => b.minQty - a.minQty);
      const matched = sortedDesc.find(t => amount >= t.minQty);
      if (matched) rate = Number(matched.price);
    }

    const total = product.saleType === 'weight'
      ? (amount / 10) * rate
      : amount * rate;

    return { rate, total };
  }

  const ProductStore = {
    async getAll() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seeded = DEFAULT_PRODUCTS.map(normalizeProduct);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(normalizeProduct) : [];
      } catch {
        return [];
      }
    },

    async saveAll(list) {
      const clean = list.map(normalizeProduct);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      return clean;
    },

    normalizeProduct,
    calculateItemPrice
  };

  global.ProductStore = ProductStore;
})(window);
