import { CHECKED, SERVICES, advise, readLink } from './guide.js?v=1';
const $ = id => document.getElementById(id), pick = n => document.querySelector(`input[name=${n}]:checked`)?.value;
const items = (id, list) => $(id).replaceChildren(...list.map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
function show() {
  const hide = pick('hide'), payee = pick('payee'), a = advise(hide, payee); if (!a) return;
  const s = SERVICES[a.service]; $('report').dataset.fit = a.fit; $('title').textContent = a.title; $('text').textContent = a.text; $('service').textContent = s.name;
  $('alert').textContent = s.alert || ''; $('alert').hidden = !s.alert;
  items('hidden', s.hidden); items('visible', s.visible); items('know', s.know); items('steps', s.steps);
  $('open').href = s.url; $('open').textContent = 'Go to the official page ↗'; $('open').setAttribute('aria-label', 'Go to the official page of ' + s.name);
  $('checked').textContent = 'Checked on ' + CHECKED + '.'; $('copy-status').textContent = ''; $('report').hidden = false;
  history.replaceState(null, '', '#' + hide + '-' + payee);
}
for (const r of document.querySelectorAll('input[name=hide],input[name=payee]')) r.onchange = show;
$('form').onsubmit = e => e.preventDefault();
$('copy').onclick = async () => { try { await navigator.clipboard.writeText('https://zyvoraprotocol.com/private-send/' + location.hash); $('copy-status').textContent = 'Link copied.'; } catch { $('copy-status').textContent = 'Copy did not work. Copy the address from your browser instead.'; } };
const fill = () => { const p = readLink(location.hash); if (!p) return; $('hide-' + p.hide).checked = true; $('payee-' + p.payee).checked = true; show(); };
addEventListener('hashchange', fill); fill();
