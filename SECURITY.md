# Security

ZYVORA has **not** had an independent security audit.

## Report a problem

Please do not post the details of a security problem in a public issue. Send a direct message to [@zyvoraprotocol](https://x.com/zyvoraprotocol) on X and say which page or file is affected and how to reproduce it.

Never send a seed phrase, private key or passphrase. We will never ask for one.

## Known limits

- **Identity proofs** use our own Schnorr implementation over a 2048-bit group. Treat it as research code.
- **Messaging** has no forward secrecy. Anyone who gets the invite can read the messages the room still holds.
- **Browser encryption** depends on the code the site serves. Someone who controls the server could change that code.
- **Rate limits** store a hashed client code for a short time. Someone with access to the server could work out the IP address behind a code.
- **The score API** can be read by any website. It returns public data only and does not store the addresses it receives.
- **Scanners** use fixed rules and public data. A clean result is not proof that something is safe.
