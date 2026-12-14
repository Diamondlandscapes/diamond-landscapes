/* Diamond Landscapes theme + shell helpers (12/14/2026 redesign).
   - Light/dark theme on <html data-theme>, saved in localStorage "dl-theme" (default dark).
   - Mirrors the signed-in role onto <html data-role> for role-specific styling.
   - Adds the theme toggle to the top bar, login screen and completion-report bar.
   - Puts the real logo at the top of the desktop sidebar; shows the "Sales" sidebar
     slot only when a #screen-sales exists (the Sales CRM branch plugs in there).
   Visual only: never reads or writes app data. Loaded synchronously in <head>. */
(function () {
  var KEY = 'dl-theme';
  var root = document.documentElement;

  function saved() {
    try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : ''; } catch (e) { return ''; }
  }
  function current() { return root.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }

  function isSpanishCrew() {
    try { return typeof state !== 'undefined' && state.role === 'field' && typeof getCrewLang === 'function' && getCrewLang() === 'es'; }
    catch (e) { return false; }
  }
  function toggleLabel() {
    var es = isSpanishCrew();
    if (current() === 'dark') return es ? 'Modo claro' : 'Light mode';
    return es ? 'Modo oscuro' : 'Dark mode';
  }
  function toggleIcon() { return current() === 'dark' ? 'ti-sun' : 'ti-moon'; }

  function paintButtons() {
    var label = toggleLabel(), icon = toggleIcon();
    var btns = document.querySelectorAll('.dl-theme-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-label', label);
      btns[i].setAttribute('title', label);
      btns[i].innerHTML = '<i class="ti ' + icon + '" aria-hidden="true"></i>';
    }
    var items = document.querySelectorAll('[data-dl-theme-label]');
    for (var j = 0; j < items.length; j++) items[j].textContent = label;
    var icons = document.querySelectorAll('[data-dl-theme-icon]');
    for (var k = 0; k < icons.length; k++) icons[k].className = 'ti ' + icon;
  }

  function setTheme(theme, persist) {
    theme = theme === 'light' ? 'light' : 'dark';
    root.setAttribute('data-theme', theme);
    if (persist !== false) { try { localStorage.setItem(KEY, theme); } catch (e) {} }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#0c4424' : '#052e16');
    paintButtons();
  }

  window.dlGetTheme = current;
  window.dlSetTheme = function (t) { setTheme(t, true); };
  window.dlToggleTheme = function () { setTheme(current() === 'dark' ? 'light' : 'dark', true); };
  window.dlThemeLabel = toggleLabel;
  window.dlThemeIcon = toggleIcon;

  // First paint: apply before the body renders so there is no flash.
  setTheme(saved() || 'dark', false);

  function makeBtn(extraClass) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'dl-theme-btn' + (extraClass ? ' ' + extraClass : '');
    b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); window.dlToggleTheme(); };
    return b;
  }

  function ensureTopbarToggle() {
    if (document.getElementById('dl-theme-topbar')) return;
    var badge = document.getElementById('role-badge');
    var host = badge && badge.parentNode;
    if (!host) return;
    var b = makeBtn();
    b.id = 'dl-theme-topbar';
    host.insertBefore(b, badge);
  }
  function ensureLoginToggle() {
    var ls = document.getElementById('login-screen');
    if (!ls || document.getElementById('dl-theme-login')) return;
    var b = makeBtn();
    b.id = 'dl-theme-login';
    ls.appendChild(b);
  }
  function ensureReportToggle() {
    var bar = document.getElementById('pdf-btns');
    if (!bar || bar.querySelector('.dl-theme-btn')) return;
    bar.appendChild(makeBtn());
  }

  // Desktop sidebar: swap the generic leaf header for the real logo.
  function brandSidebar() {
    var nav = document.getElementById('nav');
    if (!nav || !nav.firstElementChild || nav.querySelector('.nav-brand')) return;
    var first = nav.firstElementChild;
    if (first.id === 'nav-tabs-wrap') return;
    var brand = document.createElement('div');
    brand.className = 'nav-brand';
    var src = 'styles/brand/logo-white.png';
    brand.innerHTML = src ? '<img alt="Diamond Landscapes" src="' + src + '">' : '<div class="nav-brand-fallback">Diamond Landscapes</div>';
    if (first.querySelector('.ti-leaf')) nav.replaceChild(brand, first);
    else nav.insertBefore(brand, first);
  }
  // Sales CRM slot: hidden until the CRM screen exists.
  function salesSlot() {
    var slot = document.getElementById('nav-sales-slot');
    if (!slot) return;
    var has = !!document.getElementById('screen-sales');
    if (has) slot.removeAttribute('hidden'); else slot.setAttribute('hidden', '');
  }

  function syncRole() {
    try {
      var r = (typeof state !== 'undefined' && state.role) ? state.role : '';
      var ls = document.getElementById('login-screen');
      var loginShown = ls && ls.style.display !== 'none' && getComputedStyle(ls).display !== 'none';
      if (loginShown) r = 'login';
      if (r && root.getAttribute('data-role') !== r) root.setAttribute('data-role', r);
    } catch (e) {}
  }

  function setTodayDate() {
    var el = document.getElementById('today-date-text');
    if (!el) return;
    try { el.textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) {}
  }

  function refresh() {
    ensureTopbarToggle();
    ensureLoginToggle();
    ensureReportToggle();
    brandSidebar();
    salesSlot();
    syncRole();
    paintButtons();
  }

  function wrapApplyRole() {
    if (typeof window.applyRole !== 'function' || window.applyRole._dlWrapped) return;
    var orig = window.applyRole;
    var wrapped = function () {
      var out = orig.apply(this, arguments);
      try { root.setAttribute('data-role', arguments[0] || ''); } catch (e) {}
      setTimeout(refresh, 0);
      return out;
    };
    wrapped._dlWrapped = true;
    window.applyRole = wrapped;
  }

  function start() {
    wrapApplyRole();
    setTodayDate();
    refresh();
    // Re-run when the nav, report overlay, or login screen change. Cheap: only
    // looks for a handful of ids, and only on childList / style changes.
    var pending = false;
    var mo = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () { pending = false; refresh(); });
    });
    mo.observe(document.body, { childList: true });
    var nav = document.getElementById('nav');
    if (nav) mo.observe(nav, { childList: true });
    var ls = document.getElementById('login-screen');
    if (ls) mo.observe(ls, { attributes: true, attributeFilter: ['style'] });
    var screens = document.getElementById('screens');
    if (screens) mo.observe(screens, { childList: true });
    setTimeout(function () { root.classList.add('dl-theme-anim'); }, 400);
    setInterval(setTodayDate, 60 * 60 * 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
