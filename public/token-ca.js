/* Copy the visible address, avoiding duplicated hardcoded values. */
(() => {
  'use strict';
  const code = document.getElementById('token-ca-address');
  const button = document.getElementById('token-ca-copy');
  const status = document.getElementById('token-ca-status');
  if (!code || !button || !status) return;

  function selectAddress() {
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(code.textContent.trim());
      status.textContent = 'Copied!';
    } catch (_) {
      selectAddress();
      status.textContent = 'Address selected. Copy it manually.';
    }
  });
})();
