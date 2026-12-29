// The header on every page except the dashboard: theme, menu and Connect wallet. Loaded early so dark mode does not flash.
(() => {
  'use strict';
  const root = document.documentElement, $ = id => document.getElementById(id), KEY = 'zyvora-theme', WALLET = 'zyvora-wallet';
  const read = (s, k) => { try { return window[s].getItem(k); } catch { return null; } }, write = (s, k, v) => { try { v ? window[s].setItem(k, v) : window[s].removeItem(k); } catch { /* Works without storage too. */ } };
  const valid = a => typeof a === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a);
  const theme = dark => { root.classList.toggle('dark', dark); const b = $('theme-toggle'); if (b) { b.setAttribute('aria-pressed', String(dark)); b.title = dark ? 'Switch to light mode' : 'Switch to dark mode'; b.firstElementChild.textContent = dark ? '☀' : '☾'; } };
  theme(read('localStorage', KEY) === 'dark');
  addEventListener('storage', e => { if (e.key === KEY) theme(e.newValue === 'dark'); });
  addEventListener('DOMContentLoaded', () => {
    theme(root.classList.contains('dark'));
    $('theme-toggle').onclick = () => { const d = !root.classList.contains('dark'); theme(d); write('localStorage', KEY, d ? 'dark' : 'light'); };
    const nav = $('topnav'), menu = $('mobile-menu'), open = on => { nav.classList.toggle('open', on); menu.setAttribute('aria-expanded', String(on)); };
    menu.onclick = () => open(!nav.classList.contains('open'));
    addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { open(false); menu.focus(); } });
    // The wallet only shares its public address. It is kept in this tab and never asks for a signature.
    const w = $('wallet'), box = document.querySelector('[data-wallet]'); let timer, address = read('sessionStorage', WALLET); if (!valid(address)) address = '';
    const say = t => { let n = $('header-note'); if (!n) { n = document.createElement('div'); n.id = 'header-note'; n.setAttribute('role', 'status'); document.body.append(n); } n.textContent = t; n.hidden = false; clearTimeout(timer); timer = setTimeout(() => { n.hidden = true; }, 5000); };
    const show = () => { w.textContent = address ? address.slice(0, 4) + '…' + address.slice(-4) + ' · Disconnect' : 'Connect wallet'; };
    const fill = () => { if (address && box && !box.value) box.value = address; };
    show(); if (!location.hash) addEventListener('load', () => { if (!location.hash) fill(); });
    w.onclick = async () => {
      const p = window.phantom?.solana || window.solana;
      try {
        if (address) { if (box?.value === address) box.value = ''; address = ''; write('sessionStorage', WALLET); show(); say('Wallet disconnected.'); await p?.disconnect?.(); return; }
        if (!p?.connect) return say(box ? 'No wallet found in this browser. You can paste an address instead.' : 'No wallet found in this browser. You do not need one to use ZYVORA.');
        const a = (await p.connect()).publicKey?.toString(); if (!valid(a)) throw Error('Wallet did not return a valid public address.');
        address = a; write('sessionStorage', WALLET, a); show(); fill(); say('Wallet connected. ZYVORA can only see your public address.');
      } catch (e) { say(e.message || 'Wallet connection cancelled.'); }
    };
  });
})();
