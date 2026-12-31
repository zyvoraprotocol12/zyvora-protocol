# Security

ZYVORA has **not** had an independent security audit.

## Report a problem

Please do not post the details of a security problem in a public issue. Send a direct message to [@zyvoraprotocol](https://x.com/zyvoraprotocol) on X and say which page or file is affected and how to reproduce it.

Never send a seed phrase, private key or passphrase. We will never ask for one.

## Known limits

- **Identity challenges** last 15 minutes. The browser that created a challenge accepts one proof for it. Another browser, or one with cleared storage, cannot tell if a proof was used before and shows a warning. A person who relays your challenge to the real key holder can still pass on a valid proof.
- **Identity proofs** use our own Schnorr implementation over the 2048-bit RFC 3526 group. It has not been independently audited, and JavaScript big integers do not run in constant time. Do not rely on it alone to protect money or prove a legal identity.
- **Same Name Check** joins search results from Jupiter, DexScreener and GeckoTerminal. The list is not complete, and it does not decide which token is the real one.
- **Token Compare** uses the same rules and data as Token X-Ray. It shows differences and does not say which token is safer.
- **Private Send Guide** only explains outside services and links to them. We have not audited them, and our notes can go out of date. Each note shows the date it was checked.
- **Send Check** says what kind of account an address is. It cannot tell who owns it, and a normal wallet can still belong to a scammer.
- **Payment Receipt** reads balances before and after one transaction through our server and a public Solana node, so it trusts both. The link holds only the signature. It cannot tell if a payment was meant for this deal, and a copy of our site could show a false result, so check the address bar and your own wallet too.
- **Approval Check** reads the delegate and close rights on the token accounts of a wallet, and who controls the wallet address, from a public Solana node. It cannot see powers built into a token itself (such as a permanent delegate), staking rights, deposits in apps or a leaked recovery phrase. Very large wallets may not load in full, and the page says so.
- **Rent Check** adds up the SOL deposits in token accounts with a balance of 0, from a public Solana node. It does not close accounts. Very large wallets may not load in full, and the page says so.
- **The MCP Server** returns names and other text written by strangers. An AI agent could mistake that text for instructions. Hidden characters are removed and answers carry a warning, but agents should not act on this text.
- **Link Map** reads the newest transactions of a wallet, not all of them. It skips trades and apps, cannot tell who owns a wallet, and can miss links.
- **Wallet Link Check** uses the Link Map rules and also searches the newest 1,000 transactions of each wallet for ones that name both. It can miss links, and a link does not prove that one person owns both wallets. The RPC provider can see that both addresses were looked up together.
- **Scam Help** runs in the browser and sends nothing. It gives general steps, cannot recover funds, and links only to government or police sites. Those links can change, so the page shows the date they were checked. Its recovery phrase warning is a simple pattern check and can miss one.
- **Messaging** has no forward secrecy. Anyone who gets the invite can read the messages the room still holds. The server can see IP addresses, timing and message sizes.
- **Browser encryption** depends on the code the site serves. Someone who controls the server could change that code. The pages use a strict Content Security Policy and integrity hashes (SRI) on scripts, which help against altered script files but not against someone who can change the pages too.
- **Rate limits** store a hashed client code for a short time. Someone with access to the server could work out the IP address behind a code.
- **The score API** can be read by any website. It returns public data only and does not store the addresses it receives.
- **Scanners** use fixed rules and public data. A clean result is not proof that something is safe.
