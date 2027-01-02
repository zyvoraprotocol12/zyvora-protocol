# ZYVORA Protocol

[![Tests](https://github.com/zyvoraprotocol12/zyvora-protocol/actions/workflows/test.yml/badge.svg)](https://github.com/zyvoraprotocol12/zyvora-protocol/actions/workflows/test.yml)

Privacy and security tools for Solana. Check a token before you buy it, see what a wallet reveals, and keep notes and messages encrypted in your browser.

**Website:** [zyvoraprotocol.com](https://zyvoraprotocol.com/) · **X:** [@zyvoraprotocol](https://x.com/zyvoraprotocol)

> ZYVORA has not had an independent security audit. The tools never ask for a seed phrase, a private key or a transaction signature.

## Tools

[Compare all tools](https://zyvoraprotocol.com/tools/): what you enter, what you get and where your data goes.

| Tool | What it does |
| --- | --- |
| [Token X-Ray](https://zyvoraprotocol.com/xray/) | Shows warning signs for a token: minting, freezing, top holders, liquidity and age |
| [Token Compare](https://zyvoraprotocol.com/compare/) | Runs the X-Ray checks on two tokens and shows where they differ, without picking a winner |
| [Same Name Check](https://zyvoraprotocol.com/same-name/) | Finds Solana tokens with the same or a similar name and lists their addresses |
| [Send Check](https://zyvoraprotocol.com/send/) | Shows if an address is a wallet, a token contract or a program before you pay, and reads payment links |
| [Payment Receipt](https://zyvoraprotocol.com/receipt/) | Shows if a payment is real and reached your wallet, and gives a link that reads Solana again each time |
| [Private Send Guide](https://zyvoraprotocol.com/private-send/) | Explains which outside services hide the amount or the link between wallets, and what stays public |
| [Link Map](https://zyvoraprotocol.com/map/) | Shows where a wallet's funds went and came from, and follows them from wallet to wallet |
| [Wallet Link Check](https://zyvoraprotocol.com/wallet-link/) | Checks if public data connects two wallets: transfers, shared signatures, first funder, and wallets and tokens in common |
| [Approval Check](https://zyvoraprotocol.com/approvals/) | Shows which addresses can move tokens out of a wallet, how much they can take now and how to remove them |
| [Rent Check](https://zyvoraprotocol.com/rent/) | Shows how much SOL is locked as deposits in the empty token accounts of a wallet and how to get it back |
| [Scam Help](https://zyvoraprotocol.com/scam-help/) | Gives the next steps after a scam, writes a report on your device and links to official reporting sites |
| [Wallet Privacy Scanner](https://zyvoraprotocol.com/#wallet-scan) | Gives a wallet a privacy score out of 100 and a card to share |
| [Transaction Verifier](https://zyvoraprotocol.com/#transaction-verifier) | Checks if a payment went through and what moved |
| [Encrypted Vault](https://zyvoraprotocol.com/#vault) | Keeps encrypted notes on your device |
| [Encrypted Messaging](https://zyvoraprotocol.com/#messaging) | Opens a temporary chat room with an invite link |
| [Payment Requests](https://zyvoraprotocol.com/#payments) | Creates a Solana Pay link and QR code, then checks if it was paid |
| [Zero-Knowledge Identity](https://zyvoraprotocol.com/#zk-identity) | Proves you hold a key without showing it (our own code, not independently audited) |
| [Smart Contract Scanner](https://zyvoraprotocol.com/#contract-scanner) | Checks tokens, program upgrade rights and Rust source |
| [Prompt Risk Scanner](https://zyvoraprotocol.com/#ai-scanner) | Finds scams, fake support messages, manipulation and leaked keys in text |
| [AI Agent Security](https://zyvoraprotocol.com/#agent-security) | Scores an AI agent's permissions and writes a starter policy |
| [Post-Quantum Security](https://zyvoraprotocol.com/#post-quantum) | Quantum Wallet Check: shows what quantum computers mean for a wallet and what to do now, without sending the address anywhere. Also compares file hashes and tests quantum-safe algorithms |
| [Developer API](https://zyvoraprotocol.com/#developer-api) | Adds a wallet privacy score to your app, or reads Solana data with one JSON request ([docs](https://zyvoraprotocol.com/api/)) |
| [MCP Server](https://zyvoraprotocol.com/mcp/) | Gives AI agents five of these checks, read-only and without a key |

The [Glossary](https://zyvoraprotocol.com/glossary/) explains the crypto words used on the site in plain language.

## What happens to your data

| Data | Where it goes |
| --- | --- |
| Vault notes and passphrases | Stay in your browser. Notes are saved there encrypted with AES-256-GCM |
| Text and code you scan | Stays in your browser |
| Your wallet address in Payment Receipt | Stays on the page. Only the transaction signature is sent |
| Details you type in Scam Help | Stay on the page. They are not sent or saved |
| Chat messages | Encrypted in your browser. The server holds the encrypted copy and stops returning it after an hour |
| Addresses and names you look up | Sent through our server to a public Solana RPC. Token X-Ray and Token Compare also use GeckoTerminal, RugCheck and Jupiter. Same Name Check uses Jupiter, DexScreener and GeckoTerminal |
| Your IP address | Seen by our hosting. The lookup providers see our server's address, not yours |

You can check these in the code: [`crypto.js`](public/crypto.js), [`relay-v4.php`](public/relay-v4.php), [`api-v6.php`](public/api-v6.php) and [`xray/api.php`](public/xray/api.php). Read [SECURITY.md](SECURITY.md) for the known limits.

## Use it from an AI agent

```bash
claude mcp add --transport http zyvora https://zyvoraprotocol.com/mcp/server.php
```

Any app that accepts a remote MCP server can use the same address. The code is in [`mcp/server.php`](public/mcp/server.php).

## Run it on your computer

You need PHP 8.1 or newer with the curl extension. There is no build step.

```bash
php -S localhost:8000 -t public
```

Then open `http://localhost:8000`. Encrypted Messaging only accepts requests from the live site, so it does not work locally. The logo files are not in this repository.

## Tests

You need Node.js 22 or newer and PHP 8.1 or newer. GitHub Actions runs the same tests on every push.

```bash
npm test
```

After you change a script, run `npm run sri` to update the integrity hashes in the pages.

## $ZYV

Solana address: `B5oqVJCjReGwmL3cwuptQYX7ZKrjMDSugS5cEQ2Cbond`

Always compare the full address, because anyone can create a token with the same name. Nothing here is financial advice.

## License

[Apache License 2.0](LICENSE). The QR code generator in [`qr-v1.js`](public/qr-v1.js) is by Kazuhiko Arase, under the MIT License. The Geist and Geist Mono fonts in [`fonts/`](public/fonts) are by The Geist Project Authors, under the SIL Open Font License 1.1. The ZYVORA name and logo are not covered by the license.
