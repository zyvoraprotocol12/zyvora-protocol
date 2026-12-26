// Quantum Wallet Check. Runs on this device: no network, no storage. The address is never sent anywhere.
import { STYLES, pen } from './score-card-v1.js?v=2';
const ABC = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const P = 2n ** 255n - 19n;
const mod = n => ((n % P) + P) % P;
const pow = (b, e) => { let r = 1n; for (b = mod(b); e; e >>= 1n) { if (e & 1n) r = r * b % P; b = b * b % P; } return r; };
const D = mod(-121665n * pow(121666n, P - 2n));
/** Decodes a base58 Solana address into its 32 bytes. */
export function addressBytes(address) {
  let n = 0n;
  for (const c of address) { const i = ABC.indexOf(c); if (i < 0) throw Error('Enter a valid Solana address.'); n = n * 58n + BigInt(i); }
  const out = []; while (n) { out.unshift(Number(n & 255n)); n >>= 8n; }
  for (const c of address) { if (c !== '1') break; out.unshift(0); }
  if (out.length !== 32) throw Error('Enter a valid Solana address.');
  return Uint8Array.from(out);
}
/** True when the address is a point on Ed25519, so a private key can exist for it. Program-derived addresses are off the curve. */
export function hasPrivateKey(address) {
  const bytes = addressBytes(address); let y = 0n;
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(i === 31 ? bytes[i] & 127 : bytes[i]);
  const yy = mod(y * y), x2 = mod((yy - 1n) * pow(D * yy + 1n, P - 2n));
  return x2 === 0n || pow(x2, (P - 1n) / 2n) === 1n;
}
export const ORIGINS = [['seed', 'With a seed phrase (12 or 24 words)'], ['key', 'I imported a private key'], ['app', 'With an email or social login'], ['exchange', 'It belongs to an exchange'], ['unknown', 'I am not sure']];
const SEED = ['Keep your seed phrase offline', 'Solana’s planned recovery path depends on it. Never type it into a website that offers a “quantum upgrade”.'];
const RESULTS = {
  program: { level: 'No private key to break', risk: 'good', text: 'This address was made by a program, so a quantum computer has no key to recover. The keys that control the program could still be exposed.', steps: [['Find out who controls it', 'Check which wallet or multisig can move the funds or upgrade the program, then check that address too.']], card: ['This address has no private key', 'The keys that control it still matter'] },
  seed: { level: 'Recovery path planned', risk: 'fair', text: 'Your public key is visible, like that of every normal Solana wallet. Because yours comes from a seed phrase, Solana plans a way for you to prove it is yours.', steps: [SEED, ['Wait for your wallet app', 'When it adds quantum backup keys, set them up inside that app only.']], card: ['Public key is visible on-chain', 'Made from a seed phrase', 'Backup keys are planned by Solana'] },
  key: { level: 'May need a separate path', risk: 'low', text: 'Your public key is visible, like that of every normal Solana wallet. Solana’s planned recovery proof is for seed phrases, so a key made without one will need another solution.', steps: [['Check if a seed phrase exists', 'If the key first came from a seed phrase, find that backup and keep it offline.'], ['Think about a seed phrase wallet', 'For long-term savings, a new wallet made from a seed phrase fits the current plan better. Moving funds links the two wallets in public.']], card: ['Public key is visible on-chain', 'Imported as a private key', 'May need a separate solution'] },
  app: { level: 'Depends on your wallet provider', risk: 'fair', text: 'Your public key is visible, like that of every normal Solana wallet. The provider of a login wallet usually manages how its key is made, so it needs its own upgrade plan.', steps: [['Ask your provider', 'Ask how it will support quantum-safe keys on Solana.'], ['Check your backup options', 'See if you can export the wallet, and keep any backup offline.']], card: ['Public key is visible on-chain', 'The wallet provider needs a plan'] },
  exchange: { level: 'The exchange must upgrade', risk: 'fair', text: 'You do not hold the key for this address, so the exchange has to protect it.', steps: [['Follow your exchange’s news', 'Read updates on its official site or app only.']], card: ['Public key is visible on-chain', 'The exchange holds the key'] },
  unknown: { level: 'Find out how it was made', risk: 'fair', text: 'Your public key is visible, like that of every normal Solana wallet. What happens next depends on how the wallet was created.', steps: [['Look for a seed phrase', 'Open your wallet app’s backup settings and see if it offers 12 or 24 words. Do not share them with anyone.'], SEED], card: ['Public key is visible on-chain', 'How the wallet was made is unknown'] }
};
export function quantumReport(address, origin) {
  const type = hasPrivateKey(address) ? (Object.hasOwn(RESULTS, origin) && origin !== 'program' ? origin : 'unknown') : 'program';
  return { type, ...RESULTS[type] };
}
export const PLAN = 'https://solana.com/news/solana-is-going-post-quantum';
export function drawQuantum(canvas, r, style) {
  const { g, c, text } = pen(canvas, style);
  text('ZYVORA', 70, 104, 36, c.text, 800); text('QUANTUM WALLET CHECK', 70, 142, 22, c.brand, 700);
  text('Is my Solana wallet', 70, 290, 74, c.text, 800, 940); text('ready for quantum?', 70, 374, 74, c.text, 800, 940);
  g.beginPath(); g.roundRect(70, 440, 940, 116, 24); g.fillStyle = c.panel; g.fill(); g.beginPath(); g.roundRect(70, 440, 14, 116, 7); g.fillStyle = c[r.risk]; g.fill();
  text(r.level, 112, 515, 50, c[r.risk], 800, 870);
  text('What we found', 70, 634, 26, c.brand, 700); let y = 660;
  for (const row of r.card) { g.beginPath(); g.roundRect(70, y, 940, 70, 16); g.fillStyle = c.panel; g.fill(); text(row, 98, y + 46, 32, c.text, 600, 880); y += 82; }
  text('Check yours: zyvoraprotocol.com', 70, 998, 34, c.brand, 700, 940);
  text('A simple guide. It does not make a wallet quantum-safe.', 70, 1038, 22, c.sub, 500, 940);
}
export const quantumCard = { title: 'Share this result', file: 'zyvora-quantum-check', label: 'Preview of the quantum wallet check card', about: 'The card does not show the wallet address. It is made on your device and is not uploaded.', draw: drawQuantum, post: r => 'I checked if my Solana wallet is ready for quantum computers.\n\nResult: ' + r.level + '\n\nCheck yours, no connection needed:\nhttps://zyvoraprotocol.com/#post-quantum' };
