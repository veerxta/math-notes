/**
 * Math Notes — Core Application Script (Vanilla JS)
 * Handles:
 * 1. Light / Dark Mode toggle persisted in localStorage
 * 2. Collapsible sidebar on desktop (persisted in localStorage) & off-canvas drawer on mobile
 * 3. Safe Service Worker registration (./sw.js)
 */

(function () {
  'use strict';

  const THEME_STORAGE_KEY = 'math-notes-theme';
  const SIDEBAR_STORAGE_KEY = 'math-notes-sidebar-collapsed';
  const DESKTOP_BREAKPOINT = 768;

  const SIDEBAR_ICON_OPEN =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="3" width="18" height="18" rx="3"></rect>' +
      '<rect x="3" y="3" width="6.5" height="18" rx="2" fill="currentColor" stroke="none" opacity="0.22"></rect>' +
      '<line x1="9.5" y1="3" x2="9.5" y2="21"></line>' +
    '</svg>';

  const SIDEBAR_ICON_COLLAPSED =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="3" width="18" height="18" rx="3"></rect>' +
      '<line x1="9.5" y1="3" x2="9.5" y2="21"></line>' +
    '</svg>';

  function isDesktopViewport() {
    return window.innerWidth > DESKTOP_BREAKPOINT;
  }

  /**
   * Read persisted desktop sidebar collapsed state from localStorage
   */
  function getInitialSidebarCollapsed() {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch (_) {
      return false;
    }
  }

  /**
   * Apply desktop sidebar collapsed attribute on <html> before first paint
   */
  function applyDesktopSidebarAttr(isCollapsed) {
    if (isCollapsed) {
      document.documentElement.setAttribute('data-sidebar-collapsed', 'true');
    } else {
      document.documentElement.removeAttribute('data-sidebar-collapsed');
    }
  }

  /**
   * Determine preferred theme from localStorage or OS setting
   */
  function getInitialTheme() {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'dark' || savedTheme === 'light') {
        return savedTheme;
      }
    } catch (_) {
      // Ignore storage access errors (e.g., private mode restrictions)
    }

    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  /**
   * Apply theme to <html> element and sync toggle button UI
   */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', theme === 'dark' ? '#121418' : '#2563eb');
    }

    const toggleButtons = document.querySelectorAll('[data-theme-toggle], #theme-toggle');
    toggleButtons.forEach(function (btn) {
      const isDark = theme === 'dark';
      btn.setAttribute('aria-pressed', String(isDark));
      btn.setAttribute(
        'aria-label',
        isDark ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'
      );

      const iconEl = btn.querySelector('.theme-icon');
      const labelEl = btn.querySelector('.theme-label');

      if (iconEl && labelEl) {
        iconEl.textContent = isDark ? '☀️' : '🌙';
        labelEl.textContent = isDark ? 'Light' : 'Dark';
      } else {
        btn.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
      }
    });
  }

  /**
   * Toggle between Light and Dark theme and save to localStorage
   */
  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || getInitialTheme();
    const nextTheme = current === 'dark' ? 'light' : 'dark';

    applyTheme(nextTheme);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch (_) {
      // Ignore localStorage write errors
    }
  }

  // Apply theme & desktop sidebar state immediately to avoid layout/theme FOUC
  applyTheme(getInitialTheme());
  applyDesktopSidebarAttr(getInitialSidebarCollapsed());

  /**
   * Initialize Sidebar Drawer / Desktop Toggle & Theme Toggle Listeners on DOMContentLoaded
   */
  function initUI() {
    // Re-sync theme button states once DOM is ready
    applyTheme(document.documentElement.getAttribute('data-theme') || getInitialTheme());

    const themeButtons = document.querySelectorAll('[data-theme-toggle], #theme-toggle');
    themeButtons.forEach(function (btn) {
      btn.addEventListener('click', toggleTheme);
    });

    // Sidebar (Desktop Collapsible + Mobile Off-Canvas Drawer)
    const sidebar = document.getElementById('sidebar') || document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebar-overlay') || document.querySelector('.sidebar-overlay');
    const openButtons = document.querySelectorAll('[data-sidebar-toggle], #menu-toggle');
    const closeButtons = document.querySelectorAll('[data-sidebar-close], #sidebar-close');
    const isMac = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
    const shortcutHint = isMac ? '⌘B' : 'Ctrl+B';

    function isDesktopCollapsed() {
      return document.documentElement.getAttribute('data-sidebar-collapsed') === 'true';
    }

    function syncSidebarUI() {
      if (!sidebar) return;

      if (isDesktopViewport()) {
        const collapsed = isDesktopCollapsed();
        const expanded = !collapsed;

        if (collapsed && sidebar.contains(document.activeElement)) {
          document.activeElement.blur();
        }

        sidebar.setAttribute('aria-hidden', String(collapsed));

        openButtons.forEach(function (btn) {
          btn.setAttribute('aria-expanded', String(expanded));
          btn.setAttribute('aria-label', 'Tampilkan sidebar');
          btn.setAttribute('title', 'Tampilkan sidebar (' + shortcutHint + ')');

          const iconSpan = btn.querySelector('span:first-child');
          if (iconSpan) {
            iconSpan.innerHTML = SIDEBAR_ICON_COLLAPSED;
          }
        });

        closeButtons.forEach(function (btn) {
          btn.setAttribute('aria-expanded', String(expanded));
          btn.setAttribute('aria-controls', sidebar.id || 'sidebar');
          btn.setAttribute('aria-label', 'Sembunyikan sidebar');
          btn.setAttribute('title', 'Sembunyikan sidebar (' + shortcutHint + ')');
          btn.innerHTML = SIDEBAR_ICON_OPEN;
        });
      } else {
        const isOpen = sidebar.classList.contains('is-open');
        const label = isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi';

        sidebar.removeAttribute('aria-hidden');

        openButtons.forEach(function (btn) {
          btn.setAttribute('aria-expanded', String(isOpen));
          btn.setAttribute('aria-label', label);
          btn.removeAttribute('title');

          const iconSpan = btn.querySelector('span:first-child');
          if (iconSpan) {
            iconSpan.textContent = '☰';
          }
        });

        closeButtons.forEach(function (btn) {
          btn.removeAttribute('aria-expanded');
          btn.removeAttribute('title');
          btn.setAttribute('aria-label', 'Tutup menu navigasi');
          btn.textContent = '✕';
        });
      }
    }

    function setDesktopSidebarCollapsed(isCollapsed) {
      applyDesktopSidebarAttr(isCollapsed);

      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(isCollapsed));
      } catch (_) {
        // Ignore localStorage write errors
      }

      syncSidebarUI();
    }

    function setMobileSidebarOpen(isOpen) {
      if (!sidebar) return;

      sidebar.classList.toggle('is-open', isOpen);
      if (overlay) {
        overlay.classList.toggle('is-visible', isOpen);
      }

      document.body.style.overflow = isOpen ? 'hidden' : '';
      syncSidebarUI();
    }

    function toggleSidebar() {
      if (!sidebar) return;

      if (isDesktopViewport()) {
        setDesktopSidebarCollapsed(!isDesktopCollapsed());
      } else {
        const isOpen = sidebar.classList.contains('is-open');
        setMobileSidebarOpen(!isOpen);
      }
    }

    openButtons.forEach(function (btn) {
      btn.addEventListener('click', toggleSidebar);
    });

    closeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (isDesktopViewport()) {
          setDesktopSidebarCollapsed(true);
        } else {
          setMobileSidebarOpen(false);
        }
      });
    });

    if (overlay) {
      overlay.addEventListener('click', function () {
        setMobileSidebarOpen(false);
      });
    }

    if (sidebar) {
      const navLinks = sidebar.querySelectorAll('a.nav-link');
      navLinks.forEach(function (link) {
        link.addEventListener('click', function () {
          if (!isDesktopViewport() && sidebar.classList.contains('is-open')) {
            setMobileSidebarOpen(false);
          }
        });
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && sidebar && sidebar.classList.contains('is-open')) {
        setMobileSidebarOpen(false);
        return;
      }

      if (
        isDesktopViewport() &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === 'b'
      ) {
        const target = event.target;
        const isEditable =
          target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable);

        if (!isEditable) {
          event.preventDefault();
          setDesktopSidebarCollapsed(!isDesktopCollapsed());
        }
      }
    });

    window.addEventListener('resize', function () {
      if (isDesktopViewport() && sidebar && sidebar.classList.contains('is-open')) {
        setMobileSidebarOpen(false);
      } else {
        syncSidebarUI();
      }
    });

    // Initial sync once DOM is ready
    syncSidebarUI();
  }

  /**
   * Register Service Worker safely
   */
  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      return;
    }

    // Only attempt registration on http/https or localhost to avoid file:// protocol errors
    const isSupportedProtocol =
      window.location.protocol === 'https:' ||
      window.location.protocol === 'http:';

    if (!isSupportedProtocol) {
      return;
    }

    window.addEventListener('load', function () {
      const swPath = document.documentElement.getAttribute('data-sw-path') || './sw.js';
      navigator.serviceWorker
        .register(swPath)
        .catch(function (err) {
          console.info('[Math Notes] Service Worker belum aktif atau dilewati:', err.message);
        });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    initUI();
  }

  registerServiceWorker();
})();
