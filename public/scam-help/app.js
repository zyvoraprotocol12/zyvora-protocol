import { CHECKED, COUNTRIES, SITUATIONS, buildReport, readKind } from './help.js?v=1';
const $ = id => document.getElementById(id);
let kind = '';
function show(k) {
  const s = SITUATIONS[k]; if (!s) return; kind = k; $('title').textContent = s.title; $('text').textContent = s.text;
  $('steps').replaceChildren(...s.steps.map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
  $('more').hidden = !s.more; if (s.more) { $('more').href = s.more[0]; $('more').textContent = s.more[1] + ' ↗'; }
  $('result').hidden = false; history.replaceState(null, '', '#' + k);
}
for (const r of document.querySelectorAll('input[name=kind]')) r.onchange = () => show(r.value);
const fill = () => { const k = readKind(location.hash); if (k) { $('kind-' + k).checked = true; show(k); } };
addEventListener('hashchange', fill); fill();
function country() {
  const c = COUNTRIES[$('country').value]; $('office').hidden = !c; if (!c) return;
  $('office-name').textContent = c.body; $('office-note').textContent = c.note; $('office-link').hidden = !c.url; if (c.url) { $('office-link').href = c.url; $('office-host').textContent = new URL(c.url).hostname; }
}
$('country').onchange = country; country(); $('checked').textContent = 'Links checked on ' + CHECKED + '. ZYVORA is not connected to these offices.';
const say = (t, bad) => { $('status').textContent = t; $('status').classList.toggle('bad', !!bad); };
$('form').onsubmit = e => {
  e.preventDefault(); const v = id => $(id).value;
  try {
    $('out').textContent = buildReport({ kind, when: v('when').replace('T', ' '), zone: Intl.DateTimeFormat().resolvedOptions().timeZone, amount: v('amount'), mine: v('mine'), theirs: v('theirs'), txs: v('txs'), site: v('site'), story: v('story') });
    $('report').hidden = false; say(''); $('report').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  } catch (x) { $('report').hidden = true; say(x.message, true); }
};
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('out').textContent); $('saved').textContent = 'Report copied.'; } catch { $('saved').textContent = 'Copy did not work. Select the text and copy it yourself.'; } };
$('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([$('out').textContent], { type: 'text/plain;charset=utf-8' })); a.download = 'scam-report.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); $('saved').textContent = 'Report saved on your device.'; };
$('clear').onclick = () => { $('form').reset(); $('out').textContent = ''; $('report').hidden = true; $('saved').textContent = ''; say('Everything is cleared.'); };
