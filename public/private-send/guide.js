// Pure rules for the Private Send Guide. Nothing is sent anywhere. Facts come from each service's own pages on the date below.
export const CHECKED = '27 December 2026';
export const HIDE = { amount: 'the amount', link: 'who paid whom', both: 'both' };
export const PAYEE = { any: 'any wallet', ready: 'someone who will set up the same app' };
export const SERVICES = {
  mode: {
    name: 'Solflare Private Mode', url: 'https://www.solflare.com/private-mode/',
    hidden: ['The amount and the token', 'Your private balance'],
    visible: ['Your address and the address you pay', 'Money you move in or out, with the exact amount'],
    know: ['Solflare can work out the amount and token of what you send from its app.', 'Swaps, staking and apps do not work from the private balance.', 'It runs on Privacy Rings by Helius, which went live in November 2026, so it is new.'],
    steps: ['Set up Private Mode in your Solflare wallet. The person you pay must do the same.', 'Move money into your private balance.', 'Send a very small amount first, then the rest.']
  },
  send: {
    name: 'Solflare Private Send', url: 'https://www.solflare.com/blog/introducing-solflare-privacy-aggregator-private-send/',
    hidden: ['The direct link between your wallet and the wallet you pay'],
    visible: ['The amount', 'Both wallets can still be seen, but not that one paid the other'],
    know: ['Your money passes through Houdini Swap and its exchange partners. They process the payment, so they can know more than the public does.', 'Partners screen payments and can delay one.', 'The provider sets the fee. Solflare shows it before you confirm.'],
    steps: ['Start a normal send in Solflare.', 'Turn on Private Send and read the fee and the time.', 'Send a very small amount first, then the rest.']
  },
  umbra: {
    name: 'Umbra', url: 'https://www.umbraprivacy.com/',
    alert: 'In late December 2026, an Umbra co-founder reported suspicious activity in its old V1 pool and said some users’ funds were affected. The team says V2 and V3 are not affected, but the audit of their new network was still under way. Read Umbra’s latest notice before you move money in.',
    hidden: ['The sender, the recipient, the token and the amount, between Umbra users'],
    visible: ['Money you move in: your wallet, the token and the amount', 'Money taken out: the receiving wallet, the token and the amount'],
    know: ['The person you pay learns who you are.', 'Taking out the same amount you just put in can show that it is you.', 'It has its own services that must sign each payment, so you depend on them.'],
    steps: ['Read Umbra’s latest security notice first.', 'Connect a wallet, register and move in a very small amount.', 'Pay another Umbra user, and check that it arrived.']
  }
};
/** Matches what the visitor wants to a service, and says plainly where the match is not complete. */
export function advise(hide, payee) {
  if (!Object.hasOwn(HIDE, hide) || !Object.hasOwn(PAYEE, payee)) return null;
  if (hide === 'amount') return payee === 'ready' ? { fit: 'full', service: 'mode', title: 'Hide the amount', text: 'Solflare’s Private Mode hides how much you send. People can still see who paid whom.' } : { fit: 'none', service: 'mode', title: 'No full match yet', text: 'Private Mode hides the amount only if the other person sets it up too. If they have not, the payment is public. Ask them to set it up first.' };
  if (hide === 'link') return { fit: 'full', service: 'send', title: 'Hide who paid whom', text: 'Solflare’s Private Send breaks the public link between the two wallets, and it works with any Solana address. The amount stays public.' };
  return payee === 'ready' ? { fit: 'care', service: 'umbra', title: 'Hide both', text: 'Umbra is built to hide both when both people use it. Read the warning below first.' } : { fit: 'part', service: 'umbra', title: 'Only a partial match', text: 'Paying a normal wallet from Umbra shows that wallet, the token and the amount. It does not show which private balance paid.' };
}
export const readLink = h => { const [a, b, c] = String(h || '').replace(/^#/, '').split('-'); return !c && Object.hasOwn(HIDE, a) && Object.hasOwn(PAYEE, b || '') ? { hide: a, payee: b } : null; };
