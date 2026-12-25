/* ZYVORA theme preference — stored locally, no network requests. */
(() => {
  'use strict';
  const key = 'zyvora-theme';
  const root = document.documentElement;
  const lightStyle = document.getElementById('zyvora-light-style');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  let mode = 'light';
  try {
    if (localStorage.getItem(key) === 'dark') mode = 'dark';
  } catch (_) { /* Private/restricted browsers still support switching. */ }

  function apply(next, persist = false) {
    mode = next === 'dark' ? 'dark' : 'light';
    root.dataset.theme = mode;
    if (lightStyle) lightStyle.media = mode === 'dark' ? 'not all' : 'all';
    if (themeMeta) themeMeta.content = mode === 'dark' ? '#090912' : '#FFFFFF';
    const control = document.getElementById('theme-toggle');
    if (control) {
      const dark = mode === 'dark';
      control.setAttribute('aria-pressed', String(dark));
      control.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      control.querySelector('.theme-glyph').textContent = dark ? '☀' : '☾';
      control.hidden = false;
    }
    if (persist) {
      try { localStorage.setItem(key, mode); } catch (_) { /* In-memory mode still works. */ }
    }
  }

  // Apply early, before the page renders, to avoid flashing the wrong mode.
  apply(mode);
  function bind() {
    const control = document.getElementById('theme-toggle');
    if (!control) return;
    apply(mode);
    control.addEventListener('click', () => apply(mode === 'dark' ? 'light' : 'dark', true));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind, { once: true });
  else bind();
  window.addEventListener('storage', event => {
    if (event.key === key) apply(event.newValue);
  });
})();
