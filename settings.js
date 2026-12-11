/**
 * =========================================================
 * SETTINGS PAGE CONTROLLER (settings.js)
 * Manages:
 *  - Shop Info & Receipt Header/Footer + Paper Size (58mm/80mm)
 *  - Owner PIN Security (Set / Change / Remove)
 *  - Alerts & Display (Overdue Days, Expiry Warn Days, Light/Dark Theme)
 *  - Lists Manager (Carriers, Cities, Expense Categories)
 * =========================================================
 */
(function () {
  'use strict';

  let currentSettings = null;
  let activePaperSize = '80mm';
  let activeTheme = 'light';
  let activeListTab = 'carriers'; // 'carriers' | 'cities' | 'expCats'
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

  const els = {
    lockedCard: document.getElementById('settingsLockedCard'),
    btnUnlockSettings: document.getElementById('btnUnlockSettings'),
    settingsContent: document.getElementById('settingsContent'),

    shopForm: document.getElementById('shopSettingsForm'),
    setShopName: document.getElementById('setShopName'),
    setShopSub: document.getElementById('setShopSub'),
    setShopPhone: document.getElementById('setShopPhone'),
    setShopAddress: document.getElementById('setShopAddress'),
    setReceiptFooter: document.getElementById('setReceiptFooter'),
    paperSizeSegment: document.getElementById('paperSizeSegment'),
    receiptLivePreview: document.getElementById('receiptLivePreview'),

    pinForm: document.getElementById('pinSettingsForm'),
    pinStatusPill: document.getElementById('pinStatusPill'),
    pinStatusText: document.getElementById('pinStatusText'),
    currentPinGroup: document.getElementById('currentPinGroup'),
    setCurrentPin: document.getElementById('setCurrentPin'),
    setNewPin: document.getElementById('setNewPin'),
    setConfirmPin: document.getElementById('setConfirmPin'),
    btnRemovePin: document.getElementById('btnRemovePin'),
    btnSavePin: document.getElementById('btnSavePin'),

    alertsDisplayForm: document.getElementById('alertsDisplayForm'),
    themeSegment: document.getElementById('themeSegment'),
    setDeliOverdueDays: document.getElementById('setDeliOverdueDays'),
    setExpiryWarnDays: document.getElementById('setExpiryWarnDays'),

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
    toastTimer = setTimeout(() => els.toast.classList.remove('show'), 2300);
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
     1. SHOP & RECEIPT UI + LIVE PREVIEW
     ======================================================= */
  function syncPaperSegmentUI() {
    els.paperSizeSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.paper === activePaperSize);
    });
  }

  function renderReceiptPreview() {
    const name = els.setShopName.value.trim() || SettingsStore.DEFAULTS.shopName;
    const phone = els.setShopPhone.value.trim();
    const addr = els.setShopAddress.value.trim();
    const footer = els.setReceiptFooter.value.trim();

    els.receiptLivePreview.innerHTML = `
      <div class="rp-badge">ဘောင်ချာ နမူနာ (${activePaperSize})</div>
      <div class="rp-paper paper-${activePaperSize}">
        <div class="rp-shop-name">${escapeHtml(name)}</div>
        ${addr ? `<div class="rp-shop-meta">${escapeHtml(addr)}</div>` : ''}
        ${phone ? `<div class="rp-shop-meta">Ph: ${escapeHtml(phone)}</div>` : ''}
        <div class="rp-dash"></div>
        <div class="rp-row"><span>ပုဇွန်ခြောက် (10 သား) × 1</span><strong>10,000</strong></div>
        <div class="rp-dash"></div>
        <div class="rp-row rp-total"><span>စုစုပေါင်း</span><strong>MMK 10,000.00</strong></div>
        ${footer ? `<div class="rp-footer">${escapeHtml(footer)}</div>` : ''}
      </div>
    `;
  }

  function populateShopForm() {
    els.setShopName.value = currentSettings.shopName || '';
    els.setShopSub.value = currentSettings.shopSub || '';
    els.setShopPhone.value = currentSettings.shopPhone || '';
    els.setShopAddress.value = currentSettings.shopAddress || '';
    els.setReceiptFooter.value = currentSettings.receiptFooter || '';
    activePaperSize = currentSettings.paperSize || '80mm';
    syncPaperSegmentUI();
    renderReceiptPreview();
  }

  /* =======================================================
     2. OWNER PIN UI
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
     3. ALERTS & DISPLAY UI
     ======================================================= */
  function syncThemeSegmentUI() {
    els.themeSegment?.querySelectorAll('.segment-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.theme === activeTheme);
    });
  }

  function populateAlertsForm() {
    activeTheme = currentSettings.theme || 'light';
    els.setDeliOverdueDays.value = currentSettings.deliOverdueDays || 7;
    els.setExpiryWarnDays.value = currentSettings.expiryWarnDays || 30;
    syncThemeSegmentUI();
  }

  /* =======================================================
     4. LISTS MANAGER (Carriers / Cities / Expense Categories)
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

    // 1. Shop & Receipt live preview + submit
    [els.setShopName, els.setShopPhone, els.setShopAddress, els.setReceiptFooter].forEach(inp => {
      inp?.addEventListener('input', renderReceiptPreview);
    });

    els.paperSizeSegment?.addEventListener('click', (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activePaperSize = btn.dataset.paper;
      syncPaperSegmentUI();
      renderReceiptPreview();
    });

    els.shopForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      currentSettings = await SettingsStore.save({
        shopName: els.setShopName.value.trim(),
        shopSub: els.setShopSub.value.trim(),
        shopPhone: els.setShopPhone.value.trim(),
        shopAddress: els.setShopAddress.value.trim(),
        receiptFooter: els.setReceiptFooter.value.trim(),
        paperSize: activePaperSize
      });
      populateShopForm();
      showToast('ဆိုင်အချက်အလက်နှင့် ဘောင်ချာ သိမ်းဆည်းပြီးပါပြီ');
    });

    // 2. Owner PIN submit + remove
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

    // 3. Alerts & Display (Instant live theme switch + save thresholds)
    els.themeSegment?.addEventListener('click', async (e) => {
      const btn = e.target.closest('.segment-btn');
      if (!btn) return;
      activeTheme = btn.dataset.theme;
      syncThemeSegmentUI();
      currentSettings = await SettingsStore.save({ theme: activeTheme });
      showToast(activeTheme === 'dark' ? 'Dark Mode ပြောင်းပြီးပါပြီ' : 'Light Mode ပြောင်းပြီးပါပြီ');
    });

    els.alertsDisplayForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const overdue = Math.max(1, Math.min(90, Math.round(Number(els.setDeliOverdueDays.value) || 7)));
      const expiryWarn = Math.max(1, Math.min(365, Math.round(Number(els.setExpiryWarnDays.value) || 30)));
      currentSettings = await SettingsStore.save({
        deliOverdueDays: overdue,
        expiryWarnDays: expiryWarn,
        theme: activeTheme
      });
      populateAlertsForm();
      showToast('သတိပေးချက်နှင့် ပုံစံ သိမ်းဆည်းပြီးပါပြီ');
    });

    // 4. Lists Manager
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
    syncPinUI();
    populateAlertsForm();
    await renderManagedList();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
