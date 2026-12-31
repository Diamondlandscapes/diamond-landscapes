// Customer portal navigation and section helpers. No Firebase writes.
(function (root) {
  var SECTIONS = ['home', 'treatments', 'irrigation', 'history', 'photos', 'invoices', 'requests', 'contact'];

  function sectionFromHash(hash) {
    var raw = String(hash || '').replace(/^#/, '').split('?')[0].trim();
    return SECTIONS.indexOf(raw) >= 0 ? raw : 'home';
  }

  function showSection(name) {
    name = SECTIONS.indexOf(name) >= 0 ? name : 'home';
    document.querySelectorAll('.section').forEach(function (el) {
      el.classList.toggle('on', el.getAttribute('data-section') === name);
    });
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      el.classList.toggle('on', el.getAttribute('data-nav') === name);
    });
    var app = document.getElementById('main-screen');
    if (app) app.classList.remove('menu-open');
    var title = document.getElementById('page-title');
    var hello = document.getElementById('main-greeting');
    if (title && hello) {
      if (name === 'home') {
        title.style.display = 'none';
        hello.style.display = '';
      } else {
        hello.style.display = 'none';
        title.style.display = '';
        title.textContent = ({
          treatments: 'Treatments',
          irrigation: 'Irrigation',
          history: 'Visit history',
          photos: 'Photos',
          invoices: 'Invoices',
          requests: 'Requests',
          contact: 'Contact'
        })[name] || 'Home';
      }
    }
    if (location.hash.replace(/^#/, '') !== name) {
      try { history.replaceState(null, '', '#' + name); } catch (e) {}
    }
  }

  function openMenu() {
    var app = document.getElementById('main-screen');
    if (app) app.classList.add('menu-open');
  }
  function closeMenu() {
    var app = document.getElementById('main-screen');
    if (app) app.classList.remove('menu-open');
  }

  function bindNav() {
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        showSection(el.getAttribute('data-nav'));
      });
    });
    document.querySelectorAll('[data-open-menu]').forEach(function (el) {
      el.addEventListener('click', function (e) { e.preventDefault(); openMenu(); });
    });
    document.querySelectorAll('[data-close-menu]').forEach(function (el) {
      el.addEventListener('click', function (e) { e.preventDefault(); closeMenu(); });
    });
    window.addEventListener('hashchange', function () {
      showSection(sectionFromHash(location.hash));
    });
  }

  var api = {
    SECTIONS: SECTIONS,
    sectionFromHash: sectionFromHash,
    showSection: showSection,
    openMenu: openMenu,
    closeMenu: closeMenu,
    bindNav: bindNav
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PortalUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
