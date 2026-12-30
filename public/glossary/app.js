// Search and links to single words. Everything stays on the page.
const $ = id => document.getElementById(id), items = [...document.querySelectorAll('.faq-item')], groups = [...document.querySelectorAll('.faq-group')];
function filter() {
  const words = $('word').value.toLowerCase().trim().split(/\s+/).filter(Boolean); let n = 0;
  for (const g of groups) { let found = 0; for (const i of g.querySelectorAll('.faq-item')) { const ok = words.every(w => i.textContent.toLowerCase().includes(w)); i.hidden = !ok; if (ok) found++; } g.hidden = !found; n += found; }
  $('count').textContent = words.length ? n + (n === 1 ? ' word found' : ' words found') : items.length + ' words'; $('none').hidden = n > 0;
}
/** Opens the word named in the link, such as /glossary/#liquidity. */
function open() { const id = location.hash.slice(1), i = items.find(x => x.id === id); if (!i) return; $('word').value = ''; filter(); i.open = true; i.scrollIntoView({ block: 'center' }); }
$('word').addEventListener('input', filter); $('clear').onclick = () => { $('word').value = ''; filter(); $('word').focus(); };
addEventListener('hashchange', open); addEventListener('load', () => document.fonts.ready.then(() => setTimeout(open, 60))); filter();
