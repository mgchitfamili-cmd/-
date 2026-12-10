/**
 * =========================================================
 * SHARED SIDEBAR COMPONENT (sidebar.js)
 * Add new pages to MENU_SECTIONS here -> auto-updates all pages!
 * =========================================================
 */
(function () {
  'use strict';

  const BRAND = {
    name: 'စုံစုံမာမီ စားသောက်ကုန်',
    sub: 'STORE LEDGER',
    user: 'Owner',
    role: 'admin · Main'
  };

  const ICONS = {
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>',
    store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l2-5h14l2 5"></path><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"></path><path d="M5 12v8h14v-8"></path></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>',
    chevron: '<svg class="sb-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>'
  };

  /**
   * MENU CONFIG:
   * နောက်ထပ် စာမျက်နှာအသစ်တိုးတိုင်း ဒီထဲမှာ ၁ ကြောင်းထပ်ထည့်ရုံပါပဲ
   */
  const MENU_SECTIONS = [
    {
      id: 'main',
      title: '',
      items: [
        { id: 'pos', label: 'ငွေရှင်း', href: 'pos.html', icon: 'cart' }
      ]
    },
    {
      id: 'inventory',
      title: 'ကုန်ပစ္စည်း',
      items: [
        { id: 'products', label: 'ကုန်ပစ္စည်းများ', href: 'index.html', icon: 'box' }
      ]
    }
  ];

  function getActivePageId() {
    const bodyPage = document.body.dataset.page;
    if (bodyPage) return bodyPage;
    const path = window.location.pathname.toLowerCase();
    if (path.endsWith('pos.html')) return 'pos';
    return 'products';
  }

  function renderSidebar() {
    const activeId = getActivePageId();

    const sectionsHtml = MENU_SECTIONS.map(sec => {
      const itemsHtml = sec.items.map(item => {
        const isActive = item.id === activeId;
        return `
          <a href="${item.href}" class="sb-item ${isActive ? 'active' : ''}">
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
            <div class="sb-brand-logo">${ICONS.store}</div>
            <div class="sb-brand-text">
              <div class="sb-brand-name">${BRAND.name}</div>
              <div class="sb-brand-sub">${BRAND.sub}</div>
            </div>
          </div>
          <button type="button" class="sb-close-btn" id="sbCloseBtn" aria-label="မီနူးပိတ်ရန်">&times;</button>
        </div>

        <nav class="sb-nav">
          ${sectionsHtml}
        </nav>

        <div class="sb-footer">
          <div class="sb-user">
            <div class="sb-user-avatar">${ICONS.user}</div>
            <div>
              <div class="sb-user-name">${BRAND.user}</div>
              <div class="sb-user-role">${BRAND.role}</div>
            </div>
          </div>
        </div>
      </aside>
    `;

    while (wrapper.firstElementChild) {
      document.body.appendChild(wrapper.firstElementChild);
    }

    document.body.classList.add('has-sidebar');
    bindSidebarEvents();
  }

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

  function bindSidebarEvents() {
    const toggleBtn = document.getElementById('btnMenuToggle');
    const closeBtn = document.getElementById('sbCloseBtn');
    const backdrop = document.getElementById('sbBackdrop');
    const drawer = document.getElementById('sbDrawer');

    toggleBtn?.addEventListener('click', openSidebar);
    closeBtn?.addEventListener('click', closeSidebar);
    backdrop?.addEventListener('click', closeSidebar);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeSidebar();
    });

    // Collapsible sections
    drawer?.addEventListener('click', (e) => {
      const secBtn = e.target.closest('.sb-section-toggle');
      if (!secBtn) return;
      const section = secBtn.closest('.sb-section');
      const collapsed = section.classList.toggle('collapsed');
      secBtn.setAttribute('aria-expanded', String(!collapsed));
    });
  }

  document.addEventListener('DOMContentLoaded', renderSidebar);
})();
