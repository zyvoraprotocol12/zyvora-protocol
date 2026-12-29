// Pure rules for Scam Help. Nothing is sent or saved. Links were checked on the date below.
export const CHECKED = '29 December 2026';
const NEWWALLET = 'Create a new wallet with a new recovery phrase, on a device you trust. Move what is left to it, the most valuable first.';
const LEAVE = 'Do not touch unknown tokens or NFTs in the old wallet. Leave them there.';
const SAVE = 'Keep the evidence. Take screenshots of chats, profiles and websites before they are deleted.';
export const SITUATIONS = {
  phrase: { label: 'I gave away my recovery phrase or private key', title: 'This wallet is no longer yours alone', text: 'Anyone who has the phrase can take everything in the wallet, now and later. Changing the app password does not help.',
    steps: [NEWWALLET, 'Never send funds to the old wallet again. Bots can take them within seconds.', 'Check for staked tokens and DeFi positions in the old wallet. They may need extra steps to move.', LEAVE, SAVE] },
  approved: { label: 'I connected to a site or approved something', title: 'Stop the site from taking more', text: 'A fake site can get permission to move your tokens. Disconnecting the site does not remove that permission.',
    steps: ['Open your wallet’s own settings and disconnect the site.', 'Revoke token approvals. Your wallet’s official help page explains how. Do not use a link that someone sent you.', NEWWALLET, LEAVE, SAVE] },
  sent: { label: 'I sent funds to a scammer', title: 'Report it fast', text: 'A payment on Solana cannot be reversed. If the funds reach an exchange, police can ask that exchange to freeze them, so speed matters.',
    steps: ['Do not send anything more. A “tax”, “fee” or “unlock payment” to get your money back is part of the scam.', 'Copy the transaction link and the address you paid.', 'If you paid from an exchange, contact its support through its official app now.', 'Make the report below and file it with the police.', SAVE] },
  token: { label: 'I bought a fake or rug-pulled token', title: 'Leave the token alone', text: 'You may not be able to sell it. Sites that offer to “unlock” or “refund” it are often a second scam.',
    steps: ['Do not follow links in the token’s name, website or chat group.', 'Do not pay anyone who says they can unlock or refund it.', 'Save the token address, your buy transaction and the pages that promoted it.', SAVE], more: ['/xray/', 'Check the token with Token X-Ray'] },
  wrong: { label: 'I paid the wrong address', title: 'Find out whose address it is', text: 'Nobody can reverse the payment. Only the owner of that address can send it back.',
    steps: ['Check the transaction in an explorer and compare the address with the one you wanted.', 'If it belongs to an exchange, contact that exchange’s support with the transaction link.', 'If you copied it from your wallet history, it may be a look-alike that a scammer put there. Treat that as a scam and report it.', 'Do not trust strangers who offer to get it back.'], more: ['/send/', 'Check an address with Send Check'] },
  unknown: { label: 'Funds are gone and I do not know why', title: 'Treat the wallet as unsafe', text: 'It may be a stolen phrase, a bad approval, or malware on your device. Protect what is left first and look for the reason later.',
    steps: [NEWWALLET, 'Use another device if you can. Scan the old one for malware and remove browser extensions you do not know.', 'Revoke token approvals from your wallet’s official help page.', LEAVE, SAVE] }
};
/** Official government or police pages only. */
export const COUNTRIES = {
  AU: { name: 'Australia', body: 'ReportCyber', url: 'https://www.cyber.gov.au/report', note: 'Run by the Australian Cyber Security Centre with the police.' },
  CA: { name: 'Canada', body: 'Report Cybercrime and Fraud', url: 'https://reportcyberandfraud.canada.ca/', note: 'Also contact your local police.' },
  EU: { name: 'European Union', body: 'Europol’s list of national police sites', url: 'https://www.europol.europa.eu/report-a-crime/report-cybercrime-online', note: 'Europol does not take reports itself. Pick your country on its page.' },
  IN: { name: 'India', body: 'National Cyber Crime Reporting Portal', url: 'https://cybercrime.gov.in/', note: 'For lost money, call 1930 right away.' },
  PK: { name: 'Pakistan', body: 'National Cyber Crime Investigation Agency (NCCIA)', url: 'https://complaint.nccia.gov.pk/', note: 'You can also call 1799.' },
  UK: { name: 'United Kingdom', body: 'Report Fraud', url: 'https://www.reportfraud.police.uk/', note: 'Or call 0300 123 2040. In Scotland, call the police on 101.' },
  US: { name: 'United States', body: 'FBI Internet Crime Complaint Center (IC3)', url: 'https://www.ic3.gov/', note: 'Fill in the form on a computer, not a phone. Save your copy at the end.' },
  other: { name: 'Another country', body: 'Your local police', url: '', note: 'Ask for the cybercrime unit and for a case number. Find the website yourself, not through a link from a stranger.' }
};
const B58 = '[1-9A-HJ-NP-Za-km-z]', uniq = a => [...new Set(a)];
/** Finds Solana transaction signatures and addresses in pasted text or explorer links. */
export function findIds(text) {
  const words = String(text ?? '').match(new RegExp(B58 + '{32,}', 'g')) ?? [];
  return { txs: uniq(words.filter(w => w.length >= 80 && w.length <= 90)), addresses: uniq(words.filter(w => w.length <= 44)) };
}
/** True when the text looks like it holds a recovery phrase: 12 or more plain short words in a row, or a list of numbered words. */
export function looksSecret(text) {
  const t = String(text ?? '').replace(/\b\d{1,2}[.):]\s*(?=[a-z])/gi, ' ');
  return t.split(/[^A-Za-z\s,]+/).some(part => { let run = 0; for (const w of part.split(/[\s,]+/)) { run = /^[a-z]{3,8}$/i.test(w) && !COMMON.has(w.toLowerCase()) ? run + 1 : 0; if (run >= 12) return true; } return false; });
}
const COMMON = new Set('the and they them then that this was were had has have with from for but not are you your his her she him our out who what when where which there their said told sent got get did does been into about after before because would could will can all any some just then than also very here how why its it\'s'.split(' '));
const line = v => String(v ?? '').replace(/\r/g, '').trim();
/** Builds a plain-text report that can be pasted into an official form. Throws a readable message when something must be fixed first. */
export function buildReport(f, made = new Date()) {
  if (['site', 'story', 'theirs', 'txs', 'mine', 'amount'].some(k => looksSecret(f[k]))) throw Error('This looks like a recovery phrase. Remove it. Never write your phrase in a report, and never give it to anyone.');
  const tx = findIds(f.txs), theirs = findIds(f.theirs), mine = findIds(f.mine).addresses;
  if (line(f.txs) && !tx.txs.length) throw Error('We did not find a Solana transaction in that box. Paste the transaction link or its signature.');
  if (line(f.theirs) && !theirs.addresses.length) throw Error('We did not find a Solana address in the scammer’s address box.');
  if (line(f.mine) && !mine.length) throw Error('We did not find a Solana address in the box for your wallet.');
  if (!tx.txs.length && !theirs.addresses.length && !line(f.site) && !line(f.story)) throw Error('Add at least one detail: a transaction, an address, a website or what happened.');
  const out = ['CRYPTO SCAM REPORT', 'Network: Solana', 'What happened: ' + (SITUATIONS[f.kind]?.label ?? 'Not chosen')], add = (h, rows) => { if (rows.length) out.push('', h, ...rows); };
  add('DATE AND TIME', line(f.when) ? [line(f.when) + (f.zone ? ' (' + f.zone + ')' : '')] : []);
  add('AMOUNT LOST', line(f.amount) ? [line(f.amount)] : []);
  add('MY WALLET', mine);
  add('SCAMMER’S ADDRESS', theirs.addresses);
  add('TRANSACTIONS', tx.txs.flatMap(t => [t, 'https://solscan.io/tx/' + t]));
  add('WEBSITES, ACCOUNTS AND CONTACTS', line(f.site) ? [line(f.site)] : []);
  add('WHAT HAPPENED, IN MY WORDS', line(f.story) ? [line(f.story)] : []);
  add('EVIDENCE I HAVE', ['[ ] Screenshots of chats and profiles', '[ ] Website addresses', '[ ] Exchange or bank records']);
  out.push('', 'Written by the person reporting, on ' + made.toISOString().slice(0, 10) + '. Not checked by ZYVORA.');
  return out.join('\n');
}
export const readKind = hash => { const k = String(hash ?? '').replace(/^#/, ''); return Object.hasOwn(SITUATIONS, k) ? k : ''; };
