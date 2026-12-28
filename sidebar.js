/**
 * =========================================================
 * SHARED LAYOUT: TOP BAR + SIDEBAR + SESSION (sidebar.js)
 * Manages:
 *  - Sales Channel (ဆိုင် / Online)
 *  - Refresh Action & PWA Install
 *  - Notifications (Low stock / Out of stock / Expiry / Overdue Delivery)
 *  - Role Switcher (Admin / Staff) with Owner PIN Gate
 *  - Theme (Light / Dark Minimalist) & Shop Branding Sync
 *  - Collapsible Sidebar Drawer
 * =========================================================
 */
(function (global) {
  'use strict';

  const SESSION_KEYS = {
    CHANNEL: 'pos_channel_v1', // 'shop' | 'online'
    ROLE: 'pos_role_v1',       // 'admin' | 'staff'
    SETTINGS: 'pos_settings_v1',
    SB_COLLAPSED: 'pos_sb_collapsed_v1',
    ACTIVE_STAFF: 'pos_active_staff_v1'
  };

  const DEFAULT_BRAND = {
    name: 'စုံစုံမာမီ စားသောက်ကုန်',
    sub: 'STORE LEDGER'
  };

  const CHANNELS = {
    shop: 'ဆိုင်အရောင်း',
    online: 'Online အရောင်း'
  };

  const ROLES = {
    admin: { name: 'Owner', label: 'Admin', roleText: 'admin' },
    staff: { name: 'Staff', label: 'ဝန်ထမ်း (Staff)', roleText: 'staff' }
  };

  const ICONS = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><rect x="3" y="14" width="7" height="7" rx="1.5"></rect></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>',
    receipt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"></path><path d="M8 7h8"></path><path d="M8 11h8"></path><path d="M8 15h5"></path></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"></path><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"></path><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"></path></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>',
    store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l2-5h14l2 5"></path><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"></path><path d="M5 12v8h14v-8"></path></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"></path></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
    collapse: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>',
    barcode: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5v14"></path><path d="M7 5v14"></path><path d="M11 5v14"></path><path d="M15 5v10"></path><path d="M18 5v14"></path><path d="M21 5v14"></path></svg>',
    staff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>',
    purchase: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>',
    supplier: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"></path><path d="M5 21V7l8-4v18"></path><path d="M19 21V11l-6-4"></path><path d="M9 9v.01"></path><path d="M9 12v.01"></path><path d="M9 15v.01"></path><path d="M9 18v.01"></path></svg>',
    report: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>',
    adjust: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>',
    activity: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><polyline points="8 15 10.5 12.5 13 15 16 12"></polyline></svg>',
    chevron: '<svg class="sb-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>'
  };

  const MENU_SECTIONS = [
    {
      id: 'main',
      title: '',
      items: [
        { id: 'dashboard', label: 'Dashboard', href: 'dashboard.html', icon: 'grid' },
        { id: 'pos', label: 'အရောင်း', href: 'pos.html', icon: 'cart' }
      ]
    },
    {
      id: 'sales',
      title: 'အရောင်းမှတ်တမ်း',
      items: [
        { id: 'orders', label: 'အော်ဒါများ', href: 'orders.html', icon: 'receipt' },
        { id: 'delivery', label: 'Delivery များ', href: 'delivery.html', icon: 'truck' },
        { id: 'customers', label: 'ဖောက်သည်များ', href: 'customers.html', icon: 'users' }
      ]
    },
    {
      id: 'inventory',
      title: 'ကုန်ပစ္စည်း',
      items: [
        { id: 'products', label: 'ကုန်ပစ္စည်းများ', href: 'index.html', icon: 'box' },
        { id: 'purchases', label: 'ဝယ်ယူမှုများ', href: 'purchases.html', icon: 'purchase' },
        { id: 'stock-adjust', label: 'Stock ညှိ / ပြန်ထုပ်', href: 'stock-adjust.html', icon: 'adjust' },
        { id: 'suppliers', label: 'Supplier များ', href: 'suppliers.html', icon: 'supplier' },
        { id: 'barcodes', label: 'Barcode များ', href: 'barcodes.html', icon: 'barcode' }
      ]
    },
    {
      id: 'finance',
      title: 'ငွေစာရင်း',
      items: [
        { id: 'reports', label: 'အစီရင်ခံစာများ (P&L)', href: 'reports.html', icon: 'report' },
        { id: 'expenses', label: 'အသုံးစရိတ်များ', href: 'expenses.html', icon: 'wallet' }
      ]
    },
    {
      id: 'system',
      title: 'စနစ်',
      items: [
        { id: 'staff', label: 'ဝန်ထမ်းများ', href: 'staff.html', icon: 'staff' },
        { id: 'settings', label: 'Setting', href: 'settings.html', icon: 'settings' },
        { id: 'activity', label: 'လုပ်ဆောင်မှုမှတ်တမ်းများ', href: 'activity.html', icon: 'activity' }
      ]
    }
  ];

  function readSettingsSync() {
    if (global.SettingsStore && typeof global.SettingsStore.getSync === 'function') {
      return global.SettingsStore.getSync();
    }
    try {
      const raw = JSON.parse(localStorage.getItem(SESSION_KEYS.SETTINGS) || '{}');
      return {
        shopName: raw.shopName || DEFAULT_BRAND.name,
        shopSub: raw.shopSub || DEFAULT_BRAND.sub,
        shopLogo: typeof raw.shopLogo === 'string' ? raw.shopLogo : '',
        receiptLogoSize: Number(raw.receiptLogoSize) || 64,
        receiptHeaderSize: Number(raw.receiptHeaderSize) || 16,
        receiptHeaderBold: raw.receiptHeaderBold !== undefined ? Boolean(raw.receiptHeaderBold) : true,
        receiptBodySize: Number(raw.receiptBodySize) || 13,
        receiptBodyBold: Boolean(raw.receiptBodyBold),
        receiptTotalSize: Number(raw.receiptTotalSize) || 16,
        receiptTotalBold: raw.receiptTotalBold !== undefined ? Boolean(raw.receiptTotalBold) : true,
        receiptFooterSize: Number(raw.receiptFooterSize) || 12,
        receiptFooterBold: Boolean(raw.receiptFooterBold),
        paperSize: raw.paperSize === '58mm' ? '58mm' : '80mm',
        ownerPin: String(raw.ownerPin || '').replace(/\D/g, ''),
        deliOverdueDays: Math.max(1, Number(raw.deliOverdueDays) || 7),
        expiryWarnDays: Math.max(1, Number(raw.expiryWarnDays) || 30),
        colorTheme: raw.colorTheme === 'blue' ? 'blue' : 'green',
        theme: raw.theme === 'dark' ? 'dark' : 'light'
      };
    } catch {
      return {
        shopName: DEFAULT_BRAND.name,
        shopSub: DEFAULT_BRAND.sub,
        shopLogo: '',
        receiptLogoSize: 64,
        receiptHeaderSize: 16,
        receiptHeaderBold: true,
        receiptBodySize: 13,
        receiptBodyBold: false,
        receiptTotalSize: 16,
        receiptTotalBold: true,
        receiptFooterSize: 12,
        receiptFooterBold: false,
        paperSize: '80mm',
        ownerPin: '',
        deliOverdueDays: 7,
        expiryWarnDays: 30,
        colorTheme: 'green',
        theme: 'light'
      };
    }
  }

  /* =======================================================
     GLOBAL APP SESSION (Channel + Role + Theme + PIN Gate)
     ======================================================= */
  let pendingPinCallback = null;
  let pendingPinExpected = '';
  let pendingPinLabel = 'Owner (Admin)';

  const AppSession = {
    getChannel() {
      const v = localStorage.getItem(SESSION_KEYS.CHANNEL);
      return v === 'online' ? 'online' : 'shop';
    },
    getChannelLabel() {
      return CHANNELS[this.getChannel()];
    },
    setChannel(channel) {
      const next = channel === 'online' ? 'online' : 'shop';
      localStorage.setItem(SESSION_KEYS.CHANNEL, next);
      updateSidebarUserMeta();
      document.dispatchEvent(new CustomEvent('app:channelchange', { detail: { channel: next } }));
    },
    getRole() {
      const v = localStorage.getItem(SESSION_KEYS.ROLE);
      return v === 'staff' ? 'staff' : 'admin';
    },
    getActiveStaff() {
      try {
        const raw = localStorage.getItem(SESSION_KEYS.ACTIVE_STAFF);
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },
    getActorName() {
      if (this.getRole() === 'admin') return 'Owner';
      const st = this.getActiveStaff();
      return (st && st.name) ? st.name : 'Staff';
    },
    getPermissions() {
      if (this.getRole() !== 'staff') {
        return {
          canDiscount: true,
          canRefund: true,
          canEditOrder: true,
          canViewExpense: true
        };
      }
      const active = this.getActiveStaff();
      if (active && active.id && global.StaffStore && typeof global.StaffStore.getAllSync === 'function') {
        const found = global.StaffStore.getAllSync().find(x => x.id === active.id);
        if (!found || found.status !== 'active') {
          return { canDiscount: false, canRefund: false, canEditOrder: false, canViewExpense: false };
        }
        if (found.permissions) {
          return {
            canDiscount: Boolean(found.permissions.canDiscount),
            canRefund: Boolean(found.permissions.canRefund),
            canEditOrder: Boolean(found.permissions.canEditOrder),
            canViewExpense: Boolean(found.permissions.canViewExpense)
          };
        }
      }
      return {
        canDiscount: true,
        canRefund: false,
        canEditOrder: false,
        canViewExpense: false
      };
    },
    can(permKey) {
      const perms = this.getPermissions();
      return Boolean(perms[permKey]);
    },
    setRole(role, staffObj = null) {
      const next = role === 'staff' ? 'staff' : 'admin';
      localStorage.setItem(SESSION_KEYS.ROLE, next);
      if (next === 'staff' && staffObj && staffObj.name) {
        localStorage.setItem(SESSION_KEYS.ACTIVE_STAFF, JSON.stringify({
          id: staffObj.id || '',
          name: staffObj.name,
          position: staffObj.position || ''
        }));
      } else {
        localStorage.removeItem(SESSION_KEYS.ACTIVE_STAFF);
      }
      applyRoleClass(next);
      updateSidebarUserMeta();
      renderRolePopoverOptions();
      if (global.ActivityStore) {
        global.ActivityStore.log({
          module: 'system',
          action: 'auth',
          unusual: false,
          actorName: next === 'admin' ? 'Owner' : ((staffObj && staffObj.name) || 'Staff'),
          actorRole: next,
          title: next === 'admin' ? 'Owner (Admin) အဖြစ် ဝင်ရောက်ခဲ့သည်' : `ဝန်ထမ်း (${(staffObj && staffObj.name) || 'Staff'}) အဖြစ် ပြောင်းဝင်ခဲ့သည်`,
          detail: this.getChannelLabel()
        });
      }
      document.dispatchEvent(new CustomEvent('app:rolechange', { detail: { role: next, staff: staffObj } }));
    },
    hasOwnerPin() {
      return Boolean(readSettingsSync().ownerPin);
    },
    applyTheme(theme, colorTheme) {
      const isDark = theme === 'dark';
      const palette = (colorTheme || readSettingsSync().colorTheme) === 'blue' ? 'blue' : 'green';
      document.documentElement.setAttribute('data-color-theme', palette);
      document.documentElement.classList.toggle('theme-dark', isDark);
      document.body?.classList.toggle('theme-dark', isDark);
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        const barColor = palette === 'blue'
          ? (isDark ? '#142029' : '#173B4D')
          : (isDark ? '#14211C' : '#194B3B');
        metaTheme.setAttribute('content', barColor);
      }
    },
    applySettings(settings) {
      const s = settings || readSettingsSync();
      this.applyTheme(s.theme, s.colorTheme);
      if (document.body) {
        document.body.dataset.paperSize = s.paperSize === '58mm' ? '58mm' : '80mm';
      }
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--rcpt-logo-size', `${Number(s.receiptLogoSize) || 64}px`);
      rootStyle.setProperty('--rcpt-head-size', `${Number(s.receiptHeaderSize) || 16}px`);
      rootStyle.setProperty('--rcpt-head-weight', s.receiptHeaderBold !== false ? '700' : '400');
      rootStyle.setProperty('--rcpt-body-size', `${Number(s.receiptBodySize) || 13}px`);
      rootStyle.setProperty('--rcpt-body-weight', s.receiptBodyBold ? '700' : '400');
      rootStyle.setProperty('--rcpt-total-size', `${Number(s.receiptTotalSize) || 16}px`);
      rootStyle.setProperty('--rcpt-total-weight', s.receiptTotalBold !== false ? '700' : '500');
      rootStyle.setProperty('--rcpt-foot-size', `${Number(s.receiptFooterSize) || 12}px`);
      rootStyle.setProperty('--rcpt-foot-weight', s.receiptFooterBold ? '700' : '400');
      const sbName = document.getElementById('sbBrandName');
      const sbSub = document.getElementById('sbBrandSub');
      const sbLogo = document.getElementById('sbBrandLogo');
      const dashTitle = document.getElementById('dashShopTitle');
      if (sbName) sbName.textContent = s.shopName || DEFAULT_BRAND.name;
      if (sbSub) sbSub.textContent = s.shopSub || DEFAULT_BRAND.sub;
      if (sbLogo) {
        if (s.shopLogo) {
          sbLogo.innerHTML = `<img src="${s.shopLogo}" class="sb-brand-logo-img" alt="Logo" />`;
          sbLogo.classList.add('has-logo');
        } else {
          sbLogo.innerHTML = ICONS.store;
          sbLogo.classList.remove('has-logo');
        }
      }
      if (dashTitle) dashTitle.textContent = s.shopName || DEFAULT_BRAND.name;
    },
    requestAdminUnlock(onSuccess) {
      const pin = readSettingsSync().ownerPin;
      if (!pin) {
        this.setRole('admin');
        if (typeof onSuccess === 'function') onSuccess();
        return;
      }
      openPinModal({
        expectedPin: pin,
        title: 'Owner PIN ထည့်ပါ',
        hint: 'Owner (Admin) အဆင့်သို့ ပြောင်းရန် PIN နံပါတ် ထည့်ပါ။',
        label: 'Owner (Admin)',
        onSuccess: () => {
          this.setRole('admin');
          if (typeof onSuccess === 'function') onSuccess();
        }
      });
    },
    requestStaffSwitch(staffObj, onSuccess) {
      if (!staffObj) {
        this.setRole('staff', null);
        if (typeof onSuccess === 'function') onSuccess();
        return;
      }
      const nextRole = staffObj.role === 'admin' ? 'admin' : 'staff';
      if (staffObj.status === 'inactive') return;
      if (nextRole === 'admin' && !staffObj.pin && this.hasOwnerPin() && this.getRole() === 'staff') {
        this.requestAdminUnlock(onSuccess);
        return;
      }
      if (staffObj.pin) {
        openPinModal({
          expectedPin: staffObj.pin,
          title: `${staffObj.name} PIN ထည့်ပါ`,
          hint: `${staffObj.name} (${staffObj.position || 'Staff'}) အဖြစ် ဝင်ရန် PIN ထည့်ပါ။`,
          label: staffObj.name,
          onSuccess: () => {
            this.setRole(nextRole, staffObj);
            if (typeof onSuccess === 'function') onSuccess();
          }
        });
      } else {
        this.setRole(nextRole, staffObj);
        if (typeof onSuccess === 'function') onSuccess();
      }
    }
  };

  global.AppSession = AppSession;

  // Apply theme immediately on script load to avoid flash
  const _initSet = readSettingsSync();
  AppSession.applyTheme(_initSet.theme, _initSet.colorTheme);

  function syncPagePermissionGuard() {
    const pageId = getActivePageId();
    const canViewExp = AppSession.can('canViewExpense');
    document.querySelectorAll('.sb-item[href="expenses.html"]').forEach(el => {
      el.classList.toggle('sb-item-locked', !canViewExp);
    });

    if (pageId === 'expenses') {
      const mainEl = document.querySelector('main.container');
      if (!mainEl) return;
      let lockCard = document.getElementById('expensePermLockCard');
      if (!canViewExp) {
        if (!lockCard) {
          lockCard = document.createElement('section');
          lockCard.id = 'expensePermLockCard';
          lockCard.className = 'card settings-lock-card';
          lockCard.innerHTML = `
            <div class="settings-lock-icon">${ICONS.lock}</div>
            <h2 class="settings-lock-title">အသုံးစရိတ် ကြည့်ခွင့် မရှိပါ</h2>
            <p class="settings-lock-desc">လက်ရှိဝန်ထမ်းအကောင့်တွင် အသုံးစရိတ်ကြည့်ခွင့် ပိတ်ထားပါသည်။ Owner အကောင့်ဖြင့် ဝင်ရောက်ပါ။</p>
            <button type="button" class="btn-primary" id="btnUnlockExpensePerm">Owner အဖြစ် ဝင်ရောက်မည်</button>
          `;
          mainEl.appendChild(lockCard);
          lockCard.querySelector('#btnUnlockExpensePerm')?.addEventListener('click', () => {
            AppSession.requestAdminUnlock(() => syncPagePermissionGuard());
          });
        }
        [...mainEl.children].forEach(ch => {
          if (ch !== lockCard && !ch.classList.contains('page-header')) {
            ch.classList.add('perm-hidden');
          }
        });
        const addBtn = document.getElementById('btnAddExpense');
        if (addBtn) addBtn.classList.add('perm-hidden');
        lockCard.classList.remove('hidden');
      } else {
        [...mainEl.children].forEach(ch => ch.classList.remove('perm-hidden'));
        const addBtn = document.getElementById('btnAddExpense');
        if (addBtn) addBtn.classList.remove('perm-hidden');
        if (lockCard) lockCard.classList.add('hidden');
      }
    }
  }

  function applyRoleClass(role) {
    document.body.classList.toggle('role-staff', role === 'staff');
    document.body.classList.toggle('role-admin', role !== 'staff');
    syncPagePermissionGuard();
  }

  function updateSidebarUserMeta() {
    const role = AppSession.getRole();
    const activeStaff = AppSession.getActiveStaff();
    const chLabel = AppSession.getChannelLabel();
    const nameEl = document.getElementById('sbUserName');
    const roleEl = document.getElementById('sbUserRole');
    const profileBtn = document.getElementById('btnRoleMenu');
    const displayName = role === 'admin' ? 'Owner' : ((activeStaff && activeStaff.name) || 'Staff');
    const displayRole = role === 'admin' ? 'admin' : ((activeStaff && activeStaff.position) || 'staff');

    if (nameEl) nameEl.textContent = displayName;
    if (roleEl) roleEl.textContent = `${displayRole} · ${chLabel}`;
    if (profileBtn) {
      profileBtn.classList.toggle('is-staff', role === 'staff');
      profileBtn.title = `${displayName} (${displayRole})`;
    }
  }

  function renderRolePopoverOptions() {
    const container = document.getElementById('roleOptionsList');
    if (!container) return;
    const currentRole = AppSession.getRole();
    const activeStaff = AppSession.getActiveStaff();
    const hasPin = AppSession.hasOwnerPin();
    const staffList = (global.StaffStore && typeof global.StaffStore.getAllSync === 'function')
      ? global.StaffStore.getAllSync().filter(s => s.status === 'active')
      : [];

    const ownerActive = currentRole === 'admin' && !activeStaff;
    let html = `
      <button type="button" class="role-opt-btn ${ownerActive ? 'active' : ''}" data-role="admin">
        <div class="role-opt-title">
          Owner (Admin)
          <span class="pin-mini-badge ${hasPin && currentRole === 'staff' ? '' : 'hidden'}" id="rolePinLockTag">PIN</span>
        </div>
        <div class="role-opt-desc">ဝယ်ဈေး၊ အမြတ်နှင့် အားလုံးကြည့်နိုင်</div>
      </button>
    `;

    if (staffList.length) {
      html += staffList.map(st => {
        const isMe = activeStaff && activeStaff.id === st.id;
        return `
          <button type="button" class="role-opt-btn ${isMe ? 'active' : ''}" data-role="${st.role}" data-staff-id="${escapeHtml(st.id)}">
            <div class="role-opt-title">
              ${escapeHtml(st.name)}
              ${st.pin ? '<span class="pin-mini-badge">PIN</span>' : ''}
            </div>
            <div class="role-opt-desc">${escapeHtml(st.position || 'Staff')} · ${st.role === 'admin' ? 'Admin' : 'ဝန်ထမ်း'}</div>
          </button>
        `;
      }).join('');
    } else {
      html += `
        <button type="button" class="role-opt-btn ${currentRole === 'staff' ? 'active' : ''}" data-role="staff">
          <div class="role-opt-title">Staff (ဝန်ထမ်း)</div>
          <div class="role-opt-desc">အရောင်းသီးသန့် (ဝယ်ဈေး/အမြတ် ဖျောက်ထားမည်)</div>
        </button>
      `;
    }
    container.innerHTML = html;
  }

  function updateRolePopoverUI() {
    renderRolePopoverOptions();
  }

  function getActivePageId() {
    const bodyPage = document.body.dataset.page;
    if (bodyPage) return bodyPage;
    const path = window.location.pathname.toLowerCase();
    if (path.endsWith('dashboard.html')) return 'dashboard';
    if (path.endsWith('pos.html')) return 'pos';
    if (path.endsWith('orders.html')) return 'orders';
    if (path.endsWith('customers.html')) return 'customers';
    if (path.endsWith('delivery.html')) return 'delivery';
    if (path.endsWith('expenses.html')) return 'expenses';
    if (path.endsWith('settings.html')) return 'settings';
    if (path.endsWith('activity.html')) return 'activity';
    if (path.endsWith('staff.html')) return 'staff';
    if (path.endsWith('barcodes.html')) return 'barcodes';
    if (path.endsWith('purchases.html')) return 'purchases';
    if (path.endsWith('suppliers.html')) return 'suppliers';
    if (path.endsWith('reports.html')) return 'reports';
    if (path.endsWith('stock-adjust.html')) return 'stock-adjust';
    return 'products';
  }

  function escapeHtml(str = '') {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* =======================================================
     OWNER PIN MODAL
     ======================================================= */
  function renderPinModal() {
    if (document.getElementById('ownerPinModal')) return;
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="modal-backdrop" id="ownerPinModal">
        <div class="modal-box modal-sm pin-modal-box">
          <div class="modal-header">
            <h2 class="modal-title" id="ownerPinModalTitle">Owner PIN ထည့်ပါ</h2>
            <button class="modal-close" type="button" id="btnClosePinModal">&times;</button>
          </div>
          <form id="ownerPinForm">
            <div class="modal-body">
              <div class="pin-modal-hint" id="ownerPinModalHint">Owner (Admin) အဆင့်သို့ ပြောင်းရန် PIN နံပါတ် ထည့်ပါ။</div>
              <input
                type="password"
                id="inputOwnerPinCheck"
                class="form-control pin-code-input"
                inputmode="numeric"
                pattern="[0-9]*"
                maxlength="6"
                autocomplete="off"
                placeholder="••••"
                required
              />
              <div class="pin-error-msg hidden" id="ownerPinError">PIN နံပါတ် မှားနေပါသည်</div>
            </div>
            <div class="modal-footer">
              <button type="button" class="pill-btn" id="btnCancelPinModal">မလုပ်တော့ပါ</button>
              <button type="submit" class="btn-primary btn-save">အတည်ပြုမည်</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.body.appendChild(wrap.firstElementChild);
  }

  function openPinModal(opts) {
    renderPinModal();
    const cfg = typeof opts === 'function'
      ? { onSuccess: opts, expectedPin: readSettingsSync().ownerPin, title: 'Owner PIN ထည့်ပါ', hint: 'Owner (Admin) အဆင့်သို့ ပြောင်းရန် PIN နံပါတ် ထည့်ပါ။', label: 'Owner (Admin)' }
      : (opts || {});
    pendingPinCallback = cfg.onSuccess || null;
    pendingPinExpected = String(cfg.expectedPin || readSettingsSync().ownerPin || '');
    pendingPinLabel = cfg.label || 'Owner (Admin)';

    const modal = document.getElementById('ownerPinModal');
    const titleEl = document.getElementById('ownerPinModalTitle');
    const hintEl = document.getElementById('ownerPinModalHint');
    const inp = document.getElementById('inputOwnerPinCheck');
    const err = document.getElementById('ownerPinError');
    if (titleEl) titleEl.textContent = cfg.title || 'Owner PIN ထည့်ပါ';
    if (hintEl) hintEl.textContent = cfg.hint || 'PIN နံပါတ် ထည့်ပါ။';
    if (inp) inp.value = '';
    if (err) err.classList.add('hidden');
    modal?.classList.add('open');
    setTimeout(() => inp?.focus(), 60);
  }

  function closePinModal() {
    document.getElementById('ownerPinModal')?.classList.remove('open');
    pendingPinCallback = null;
    pendingPinExpected = '';
  }

  /* =======================================================
     NOTIFICATIONS (Low Stock / Out of Stock / Expiry / Overdue Delivery)
     ======================================================= */
  async function loadNotifications() {
    const badge = document.getElementById('notiBadge');
    const listEl = document.getElementById('notiList');
    if (!badge || !listEl || !global.ProductStore) return;

    const settings = readSettingsSync();
    const expiryWarnDays = Math.max(1, Number(settings.expiryWarnDays) || 30);

    const products = await global.ProductStore.getAll();
    const alerts = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    products.forEach(p => {
      if (p.productType === 'variant' && Array.isArray(p.variants)) {
        p.variants.forEach(v => {
          if (v.stock <= 0) {
            alerts.push({ level: 'danger', title: `${p.name} (${v.label})`, desc: 'လက်ကျန် ကုန်သွားပါပြီ' });
          } else if (v.lowStockAt > 0 && v.stock <= v.lowStockAt) {
            alerts.push({ level: 'warn', title: `${p.name} (${v.label})`, desc: `လက်ကျန်နည်းနေ (${v.stock} ထုပ်)` });
          }
        });
      } else {
        if (p.stock <= 0) {
          alerts.push({ level: 'danger', title: p.name, desc: 'လက်ကျန် ကုန်သွားပါပြီ' });
        } else if (p.lowStockAt > 0 && p.stock <= p.lowStockAt) {
          alerts.push({ level: 'warn', title: p.name, desc: `လက်ကျန်နည်းနေ (${p.stock} ခု)` });
        }
      }

      if (p.expiryDate) {
        const exp = new Date(p.expiryDate + 'T00:00:00');
        if (!isNaN(exp.getTime())) {
          const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
          if (diffDays < 0) {
            alerts.push({ level: 'danger', title: p.name, desc: `သက်တမ်းကုန်ပြီး (${p.expiryDate})` });
          } else if (diffDays <= expiryWarnDays) {
            alerts.push({ level: 'warn', title: p.name, desc: `${diffDays} ရက်အတွင်း သက်တမ်းကုန်မည်` });
          }
        }
      }
    });

    if (global.DeliveryStore) {
      const deliveries = await global.DeliveryStore.getAll();
      deliveries.forEach(d => {
        if (global.DeliveryStore.isOverdue(d)) {
          const days = global.DeliveryStore.getDaysSince(d.handedDate);
          alerts.push({
            level: 'danger',
            title: `Delivery ရက်ကြာ (${d.carrier})`,
            desc: `${d.customerName || d.id} — ${days} ရက်ကြာနေပြီ (မပို့ရသေး)`
          });
        }
      });
    }

    if (alerts.length > 0) {
      badge.textContent = alerts.length > 99 ? '99+' : String(alerts.length);
      badge.classList.remove('hidden');
      listEl.innerHTML = alerts.map(a => `
        <div class="noti-item noti-${a.level}">
          <span class="noti-dot"></span>
          <div class="noti-text">
            <div class="noti-title">${escapeHtml(a.title)}</div>
            <div class="noti-desc">${escapeHtml(a.desc)}</div>
          </div>
        </div>
      `).join('');
    } else {
      badge.classList.add('hidden');
      listEl.innerHTML = '<div class="noti-empty">အသိပေးချက် မရှိသေးပါ။</div>';
    }
  }

  /* =======================================================
     RENDER TOP BAR & SIDEBAR
     ======================================================= */
  function renderTopBar() {
    const header = document.getElementById('appTopNav');
    if (!header) return;

    const currentChannel = AppSession.getChannel();
    const currentRole = AppSession.getRole();
    const hasPin = AppSession.hasOwnerPin();

    header.innerHTML = `
      <div class="top-nav-inner">
        <div class="top-bar-left">
          <button type="button" class="top-icon-btn menu-toggle-btn" id="btnMenuToggle" aria-label="မီနူးဖွင့်ရန်">
            ${ICONS.menu}
          </button>
          <span class="status-dot ${navigator.onLine ? '' : 'offline'}" id="netStatusDot" title="Online"></span>
          <div class="select-wrap channel-select-wrap">
            <select id="channelSelect" class="channel-select" aria-label="အရောင်းလမ်းကြောင်း">
              <option value="shop" ${currentChannel === 'shop' ? 'selected' : ''}>ဆိုင်အရောင်း</option>
              <option value="online" ${currentChannel === 'online' ? 'selected' : ''}>Online</option>
            </select>
          </div>
        </div>

        <div class="top-bar-actions">
          <button type="button" class="top-icon-btn round" id="btnRefreshApp" title="ပြန်လည်စတင်ရန် (Refresh)" aria-label="Refresh">
            ${ICONS.refresh}
          </button>

          <button type="button" class="top-icon-btn" id="btnInstallApp" title="App အဖြစ် Install လုပ်ရန်" aria-label="Install App">
            ${ICONS.download}
          </button>

          <div class="popover-anchor">
            <button type="button" class="top-icon-btn" id="btnNotiMenu" title="အသိပေးချက်များ" aria-label="Notifications">
              ${ICONS.bell}
              <span class="noti-badge hidden" id="notiBadge">0</span>
            </button>
            <div class="top-popover noti-popover hidden" id="notiPopover">
              <div class="popover-header">
                <span>အသိပေးချက်များ</span>
                <a href="index.html" class="popover-link">စာရင်းကြည့်</a>
              </div>
              <div class="noti-list" id="notiList"></div>
            </div>
          </div>

          <div class="popover-anchor">
            <button type="button" class="top-icon-btn role-btn ${currentRole === 'staff' ? 'is-staff' : ''}" id="btnRoleMenu" title="Admin / Staff ပြောင်းရန်" aria-label="Account Role">
              ${ICONS.user}
            </button>
            <div class="top-popover role-popover hidden" id="rolePopover">
              <div class="popover-header">
                <span>အသုံးပြုသူအဆင့်</span>
              </div>
              <div class="role-options" id="roleOptionsList"></div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderSidebar() {
    const activeId = getActivePageId();
    const roleInfo = ROLES[AppSession.getRole()];
    const chLabel = AppSession.getChannelLabel();
    const settings = readSettingsSync();

    const sectionsHtml = MENU_SECTIONS.map(sec => {
      const itemsHtml = sec.items.map(item => {
        const isActive = item.id === activeId;
        return `
          <a href="${item.href}" class="sb-item ${isActive ? 'active' : ''}" title="${item.label}">
            <span class="sb-item-icon">${ICONS[item.icon] || ''}</span>
            <span class="sb-item-label">${item.label}</span>
          </a>
        `;
      }).join('');

      if (!sec.title) {
        return `<div class="sb-section">${itemsHtml}</div>`;
      }

      return `
        <div class="sb-section" data-section="${sec.id}">
          <button type="button" class="sb-section-toggle" aria-expanded="true">
            <span>${sec.title}</span>
            ${ICONS.chevron}
          </button>
          <div class="sb-section-items">
            ${itemsHtml}
          </div>
        </div>
      `;
    }).join('');

    const wrapper = document.createElement('div');
    wrapper.innerHTML = `
      <div class="sb-backdrop" id="sbBackdrop"></div>
      <aside class="sb-drawer" id="sbDrawer" aria-label="ပင်မမီနူး">
        <div class="sb-header">
          <div class="sb-brand">
            <div class="sb-brand-logo ${settings.shopLogo ? 'has-logo' : ''}" id="sbBrandLogo">${settings.shopLogo ? `<img src="${settings.shopLogo}" class="sb-brand-logo-img" alt="Logo" />` : ICONS.store}</div>
            <div class="sb-brand-text">
              <div class="sb-brand-name" id="sbBrandName">${escapeHtml(settings.shopName || DEFAULT_BRAND.name)}</div>
              <div class="sb-brand-sub" id="sbBrandSub">${escapeHtml(settings.shopSub || DEFAULT_BRAND.sub)}</div>
            </div>
          </div>
          <button type="button" class="sb-collapse-btn" id="sbCollapseBtn" title="Sidebar ချုံ့/ချဲ့ရန်" aria-label="Sidebar ချုံ့/ချဲ့ရန်">${ICONS.collapse}</button>
          <button type="button" class="sb-close-btn" id="sbCloseBtn" aria-label="မီနူးပိတ်ရန်">&times;</button>
        </div>

        <nav class="sb-nav">
          ${sectionsHtml}
        </nav>

        <div class="sb-footer">
          <div class="sb-user" title="${roleInfo.name} (${roleInfo.roleText})">
            <div class="sb-user-avatar">${ICONS.user}</div>
            <div class="sb-user-meta">
              <div class="sb-user-name" id="sbUserName">${roleInfo.name}</div>
              <div class="sb-user-role" id="sbUserRole">${roleInfo.roleText} · ${chLabel}</div>
            </div>
          </div>
        </div>
      </aside>
    `;

    while (wrapper.firstElementChild) {
      document.body.appendChild(wrapper.firstElementChild);
    }

    document.body.classList.add('has-sidebar');
    if (localStorage.getItem(SESSION_KEYS.SB_COLLAPSED) === '1') {
      document.body.classList.add('sb-collapsed');
    }
  }

  /* =======================================================
     EVENTS
     ======================================================= */
  function openSidebar() {
    document.getElementById('sbDrawer')?.classList.add('open');
    document.getElementById('sbBackdrop')?.classList.add('open');
    document.body.classList.add('sb-lock');
  }

  function closeSidebar() {
    document.getElementById('sbDrawer')?.classList.remove('open');
    document.getElementById('sbBackdrop')?.classList.remove('open');
    document.body.classList.remove('sb-lock');
  }

  function closeAllPopovers() {
    document.getElementById('notiPopover')?.classList.add('hidden');
    document.getElementById('rolePopover')?.classList.add('hidden');
  }

  function bindEvents() {
    document.getElementById('btnMenuToggle')?.addEventListener('click', openSidebar);
    document.getElementById('sbCloseBtn')?.addEventListener('click', closeSidebar);
    document.getElementById('sbBackdrop')?.addEventListener('click', closeSidebar);

    // Swipe left on sidebar drawer to close smoothly on mobile/tablet
    const sbDrawerEl = document.getElementById('sbDrawer');
    if (sbDrawerEl) {
      let swStartX = 0;
      let swStartY = 0;
      sbDrawerEl.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return;
        swStartX = e.touches[0].clientX;
        swStartY = e.touches[0].clientY;
      }, { passive: true });
      sbDrawerEl.addEventListener('touchend', (e) => {
        if (!sbDrawerEl.classList.contains('open') || !e.changedTouches.length) return;
        const dx = e.changedTouches[0].clientX - swStartX;
        const dy = Math.abs(e.changedTouches[0].clientY - swStartY);
        if (dx < -55 && Math.abs(dx) > dy * 1.2) {
          closeSidebar();
        }
      }, { passive: true });
    }

    // Desktop & iPad Mini-Rail Sidebar Collapse Toggle (Icon-only mode)
    document.getElementById('sbCollapseBtn')?.addEventListener('click', () => {
      const collapsed = document.body.classList.toggle('sb-collapsed');
      localStorage.setItem(SESSION_KEYS.SB_COLLAPSED, collapsed ? '1' : '0');
    });

    document.getElementById('channelSelect')?.addEventListener('change', (e) => {
      AppSession.setChannel(e.target.value);
    });

    const refreshBtn = document.getElementById('btnRefreshApp');
    refreshBtn?.addEventListener('click', () => {
      refreshBtn.classList.add('spinning');
      setTimeout(() => window.location.reload(), 240);
    });

    document.getElementById('btnNotiMenu')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = document.getElementById('notiPopover');
      const wasHidden = pop.classList.contains('hidden');
      closeAllPopovers();
      if (wasHidden) {
        loadNotifications();
        pop.classList.remove('hidden');
      }
    });

    document.getElementById('btnRoleMenu')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = document.getElementById('rolePopover');
      const wasHidden = pop.classList.contains('hidden');
      closeAllPopovers();
      if (wasHidden) {
        updateRolePopoverUI();
        pop.classList.remove('hidden');
      }
    });

    document.getElementById('rolePopover')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.role-opt-btn');
      if (!btn) return;
      const targetRole = btn.dataset.role;
      const staffId = btn.dataset.staffId || '';
      closeAllPopovers();

      if (targetRole === 'staff' && AppSession.getRole() === 'admin' && !AppSession.hasOwnerPin()) {
        const goSetPin = confirm(
          '⚠️ Owner PIN မသတ်မှတ်ရသေးပါ!\n' +
          'PIN မထားဘဲ Staff ပြောင်းထားပါက Owner အဆင့်သို့ PIN မလိုဘဲ ပြန်ပြောင်းဝင်နိုင်ပါသည်။\n\n' +
          '• OK = Setting ထဲတွင် Owner PIN အရင်သတ်မှတ်မည်\n' +
          '• Cancel = PIN မထားသေးဘဲ Staff သို့ ဆက်ပြောင်းမည်'
        );
        if (goSetPin) {
          window.location.href = 'settings.html';
          return;
        }
      }

      if (staffId && global.StaffStore) {
        const st = global.StaffStore.getAllSync().find(x => x.id === staffId);
        if (st) AppSession.requestStaffSwitch(st);
        return;
      }

      if (targetRole === 'admin' && AppSession.getRole() === 'staff' && AppSession.hasOwnerPin()) {
        AppSession.requestAdminUnlock();
      } else {
        AppSession.setRole(targetRole, null);
      }
    });

    // PIN Modal Events (delegated on document so it works cleanly)
    document.addEventListener('submit', (e) => {
      if (e.target && e.target.id === 'ownerPinForm') {
        e.preventDefault();
        const inp = document.getElementById('inputOwnerPinCheck');
        const err = document.getElementById('ownerPinError');
        const entered = String(inp?.value || '').trim();
        const expected = pendingPinExpected || readSettingsSync().ownerPin;

        if (entered === expected) {
          const cb = pendingPinCallback;
          closePinModal();
          if (typeof cb === 'function') cb();
          else AppSession.setRole('admin');
        } else {
          err?.classList.remove('hidden');
          if (global.ActivityStore) {
            global.ActivityStore.log({
              module: 'system',
              action: 'auth',
              unusual: true,
              title: `PIN နံပါတ် မှားရိုက်မိသည် (${pendingPinLabel})`,
              detail: 'ဝင်ရောက်ရန် PIN စစ်ဆေးမှု မအောင်မြင်ပါ'
            });
          }
          if (inp) {
            inp.value = '';
            inp.focus();
          }
        }
      }
    });

    document.addEventListener('click', (e) => {
      if (e.target.id === 'btnClosePinModal' || e.target.id === 'btnCancelPinModal' || e.target.id === 'ownerPinModal') {
        closePinModal();
      }
      if (!e.target.closest('.popover-anchor')) {
        closeAllPopovers();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeSidebar();
        closeAllPopovers();
        closePinModal();
      }
    });

    document.addEventListener('app:settingschange', (e) => {
      AppSession.applySettings(e.detail?.settings);
      updateRolePopoverUI();
      loadNotifications();
    });

    const updateNetDot = () => {
      const dot = document.getElementById('netStatusDot');
      if (dot) dot.classList.toggle('offline', !navigator.onLine);
    };
    window.addEventListener('online', updateNetDot);
    window.addEventListener('offline', updateNetDot);

    document.getElementById('sbDrawer')?.addEventListener('click', (e) => {
      const secBtn = e.target.closest('.sb-section-toggle');
      if (!secBtn) return;
      const section = secBtn.closest('.sb-section');
      const collapsed = section.classList.toggle('collapsed');
      secBtn.setAttribute('aria-expanded', String(!collapsed));
    });
  }

  /* =======================================================
     PWA INSTALL & SERVICE WORKER
     ======================================================= */
  let deferredInstallPrompt = null;

  function isRunningStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function isIosDevice() {
    return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
  }

  function initPWA() {
    if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    const installBtn = document.getElementById('btnInstallApp');
    if (installBtn && isRunningStandalone()) {
      installBtn.classList.add('hidden');
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) installBtn.classList.remove('hidden');
    });

    window.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      if (installBtn) installBtn.classList.add('hidden');
    });

    installBtn?.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          installBtn.classList.add('hidden');
        }
        deferredInstallPrompt = null;
        return;
      }

      if (isIosDevice()) {
        alert('iPad / iPhone မှာ App လိုတင်ရန်:\nSafari အောက်ခြေ (သို့) အပေါ်က Share (↑) ခလုတ်ကိုနှိပ်ပြီး "Add to Home Screen" ကို ရွေးပါ။');
      } else {
        alert('Chrome ညာဘက်အပေါ်က ⋮ (Menu) ကိုနှိပ်ပြီး "Add to Home screen" သို့မဟုတ် "Install app" ကို ရွေးပါ။');
      }
    });
  }

  /* =======================================================
     DISABLE PULL-TO-REFRESH ON EVERY PAGE (Refresh only via Top Icon)
     ======================================================= */
  function initPullToRefreshGuard() {
    let startY = 0;
    let startX = 0;

    function hasScrollableAncestorAboveTop(el) {
      let cur = el;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        const oy = style.overflowY;
        if ((oy === 'auto' || oy === 'scroll') && cur.scrollHeight > cur.clientHeight && cur.scrollTop > 0) {
          return true;
        }
        cur = cur.parentElement;
      }
      return false;
    }

    document.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (e.touches.length !== 1) return;
      const dy = e.touches[0].clientY - startY;
      const dx = Math.abs(e.touches[0].clientX - startX);
      const scrollTop = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
      if (dy > 8 && dy > dx && scrollTop <= 0 && !hasScrollableAncestorAboveTop(e.target)) {
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });
  }

  /* =========================================================
     WEB AUDIO TOUCH SOUND ENGINE (100% Offline, Zero Latency)
     - 'add'      : Crisp soft ascending pop (Product tap / + / Barcode)
     - 'minus'    : Gentle soft downward tap (− qty)
     - 'remove'   : Soft muted drop (× remove / clear cart)
     - 'checkout' : Warm cash-register 3-note chime (Checkout success)
     - 'hold'     : Neutral 2-note chime (Hold / Restore cart)
     - 'error'    : Soft low double-tone (Out of stock / Validation warn)
     - 'tap'      : Ultra-subtle micro-click (General UI controls)
     ========================================================= */
  const AppSound = (() => {
    let ctx = null;
    let lastSpecificAt = 0;
    let lastAnyAt = 0;

    function getAudioCtx() {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return null;
      if (!ctx) {
        try {
          ctx = new Ctx();
        } catch {
          return null;
        }
      }
      if (ctx.state === 'suspended') {
        try { ctx.resume().catch(() => {}); } catch {}
      }
      return ctx;
    }

    function getSoundPrefs() {
      const s = readSettingsSync();
      const enabled = s.soundEnabled !== undefined ? Boolean(s.soundEnabled) : true;
      const vol = ['soft', 'normal', 'loud'].includes(s.soundVolume) ? s.soundVolume : 'normal';
      const mult = vol === 'soft' ? 0.5 : (vol === 'loud' ? 1.5 : 1.0);
      return { enabled, vol, mult };
    }

    function tone(c, { type = 'sine', f1 = 660, f2 = null, start = 0, dur = 0.06, gain = 0.08 }) {
      const now = c.currentTime + start;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f1, now);
      if (f2 !== null && f2 !== f1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(Math.min(0.42, gain), now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur + 0.012);
    }

    function play(kind = 'tap', opts = {}) {
      const prefs = getSoundPrefs();
      if (!prefs.enabled && !opts.force) return;

      const nowMs = Date.now();
      // Suppress generic 'tap' if a specific POS sound just played
      if (kind === 'tap' && (nowMs - lastSpecificAt < 90 || nowMs - lastAnyAt < 35)) {
        return;
      }
      if (kind !== 'tap') {
        lastSpecificAt = nowMs;
      }
      lastAnyAt = nowMs;

      const c = getAudioCtx();
      if (!c) return;
      const m = prefs.mult;

      try {
        switch (kind) {
          case 'add':
          case 'pop':
            tone(c, { type: 'sine', f1: 587, f2: 880, start: 0, dur: 0.068, gain: 0.11 * m });
            break;
          case 'minus':
            tone(c, { type: 'sine', f1: 440, f2: 315, start: 0, dur: 0.06, gain: 0.095 * m });
            break;
          case 'remove':
            tone(c, { type: 'triangle', f1: 360, f2: 210, start: 0, dur: 0.08, gain: 0.095 * m });
            break;
          case 'checkout':
          case 'success':
            tone(c, { type: 'sine', f1: 880, f2: 880, start: 0, dur: 0.11, gain: 0.11 * m });
            tone(c, { type: 'sine', f1: 1174.66, f2: 1174.66, start: 0.075, dur: 0.14, gain: 0.115 * m });
            tone(c, { type: 'sine', f1: 1567.98, f2: 1567.98, start: 0.15, dur: 0.22, gain: 0.12 * m });
            break;
          case 'hold':
            tone(c, { type: 'sine', f1: 523.25, f2: 523.25, start: 0, dur: 0.075, gain: 0.09 * m });
            tone(c, { type: 'sine', f1: 659.25, f2: 659.25, start: 0.07, dur: 0.11, gain: 0.09 * m });
            break;
          case 'error':
          case 'warn':
            tone(c, { type: 'triangle', f1: 230, f2: 185, start: 0, dur: 0.085, gain: 0.13 * m });
            tone(c, { type: 'triangle', f1: 185, f2: 155, start: 0.095, dur: 0.105, gain: 0.12 * m });
            break;
          case 'tap':
          default:
            tone(c, { type: 'sine', f1: 680, f2: 520, start: 0, dur: 0.032, gain: 0.048 * m });
            break;
        }
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    function unlock() {
      const prefs = getSoundPrefs();
      if (!prefs.enabled) return;
      getAudioCtx();
    }

    function isEnabled() {
      return getSoundPrefs().enabled;
    }

    function getVolume() {
      return getSoundPrefs().vol;
    }

    return { play, unlock, isEnabled, getVolume };
  })();

  global.AppSound = AppSound;

  function initGlobalTouchSounds() {
    const unlockOnce = () => {
      AppSound.unlock();
    };
    document.addEventListener('pointerdown', unlockOnce, { passive: true, capture: true });
    document.addEventListener('touchstart', unlockOnce, { passive: true, capture: true });

    // Subtle micro-tap for general buttons, switches, tabs, pills & menu items
    // Dedicated POS actions (product cards, +/-, remove, checkout, hold, test sound) handle their own rich sounds
    const DEDICATED_SEL = '.pos-prod-card, .variant-pick-btn, .qty-btn, .cart-item-remove, #btnCheckout, #btnClearCart, #btnHoldCart, [data-test-sound], [data-sound="none"]';
    const CLICKABLE_SEL = 'button, .sb-item, .prn-pick-card, .combo-item, .dash-ch-tab, .ch-split-card, label.switch';

    document.addEventListener('click', (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;
      if (target.closest(DEDICATED_SEL)) return;

      const el = target.closest(CLICKABLE_SEL);
      if (!el) return;
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return;

      // Avoid double click from label.switch forwarding click to its checkbox input
      if (target.tagName === 'INPUT' && target.closest('label.switch')) return;

      const customKind = el.dataset?.sound;
      AppSound.play(customKind || 'tap');
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initPullToRefreshGuard();
    initGlobalTouchSounds();
    applyRoleClass(AppSession.getRole());
    renderTopBar();
    renderSidebar();
    updateSidebarUserMeta();
    renderRolePopoverOptions();
    AppSession.applySettings(readSettingsSync());
    bindEvents();
    syncPagePermissionGuard();
    loadNotifications();
    initPWA();
  });
})(window);
