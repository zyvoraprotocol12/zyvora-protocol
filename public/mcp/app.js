const $ = id => document.getElementById(id), SERVER = 'https://zyvoraprotocol.com/mcp/server.php', ZYV = 'B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond';
const TOOLS = { token_xray: ['mint', 'Token contract address', ZYV], same_name_check: ['query', 'Token name, symbol or address', 'ZYV'], send_check: ['address', 'Solana address', ZYV], wallet_privacy_score: ['address', 'Solana wallet address', ''], verify_transaction: ['signature', 'Transaction signature', ''] };
const say = (t, kind = '') => { const s = $('status'); s.hidden = !t; s.dataset.kind = kind; s.textContent = t; };
const request = () => ({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: $('tool').value, arguments: { [TOOLS[$('tool').value][0]]: $('value').value.trim() } } });
const preview = () => { $('request').textContent = JSON.stringify(request(), null, 2); };
const pick = () => { const t = TOOLS[$('tool').value]; $('value-label').textContent = t[1]; $('value').value = t[2]; $('answer-box').hidden = true; say(''); preview(); };
$('tool').onchange = pick; $('value').oninput = preview; pick();
let busy = false;
$('form').onsubmit = async e => {
  e.preventDefault(); if (busy) return; if (!$('value').value.trim()) { say('Enter a value first.', 'bad'); $('value').focus(); return; }
  busy = true; $('go').disabled = true; $('go').textContent = 'Running…'; $('answer-box').hidden = true; say('Asking the live server…');
  try {
    const r = await fetch('/mcp/server.php', { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify(request()), signal: AbortSignal.timeout(45000) });
    const d = await r.json().catch(() => null), out = d?.result; if (!out) throw Error(d?.error?.message || 'The server did not answer. Please try again.');
    if (out.isError) throw Error(out.content[0].text);
    $('answer').textContent = JSON.stringify(out.structuredContent, null, 2); $('answer-box').hidden = false; say('Done. This is what an agent gets back.');
  } catch (x) { say(['TimeoutError', 'TypeError'].includes(x.name) ? 'The request did not finish. Check your connection and try again.' : x.message, 'bad'); }
  finally { busy = false; $('go').disabled = false; $('go').textContent = 'Run'; }
};
let timer; $('copy').onclick = async () => { try { await navigator.clipboard.writeText(SERVER); $('copy').textContent = 'Copied ✓'; } catch { $('copy').textContent = 'Copy blocked'; } clearTimeout(timer); timer = setTimeout(() => { $('copy').textContent = 'Copy address'; }, 2500); };
