# Cartouche

**Prove who owns a QoreChain address with quantum-safe signatures, and share pay links nobody can forge.**

> **Status:** in development for the QoreChain *Build Before Q-Day* fest, on QoreChain testnet (`qorechain-diana`, EVM chain id 9800). This README describes the design. Setup steps, contract addresses and the live link are added as each part lands.

## Why

People lose money by paying the wrong address.

- **Address poisoning is large-scale.** A Carnegie Mellon CyLab study counted about 270 million attack attempts against 17 million victims on Ethereum and BNB Chain, with at least $83.8 million lost between July 2022 and June 2024, and its tool later caught a single $50 million attack ([CyLab](https://cylab.cmu.edu/news/2026/01/07-blockchain-address-poisoning.html), [USENIX Security 2025 paper](https://www.usenix.org/system/files/usenixsecurity25-tsuchiya.pdf)).
- **It works because wallets shorten addresses.** Attackers make look-alike addresses that share the first and last characters of a real one, and popular wallets show only a few characters at each end (same paper).
- **Pay links are signed with classical keys.** QoreX pay links are signed with secp256k1 only, and a page can't verify them itself ([qorex-integrations #1](https://github.com/qorechain/qorex-integrations/issues/1)). Once classical keys can be broken, such proofs could be forged.

## What it does

- **Claim an identity.** Link your address to a GitHub account or a domain. You sign a short statement with ML-DSA-87 in QoreX, publish the statement in a public gist or a DNS TXT record, and the contract verifies the signature and stores the claim.
- **Check anyone.** Paste an address, a handle or a profile link. The app reads the on-chain claims and re-checks each proof live, then shows “Quantum-safe verified” or a plain reason why not: proof removed, claim revoked or expired, or the key changed.
- **Create a pay request.** Sign the amount, a note and an expiry with ML-DSA-87; the request is stored on chain, and the link or QR code holds only its number, so it can't be edited.
- **Pay a request.** The app loads the terms from chain, shows the payee's verified identity, and pays with a native QOR transfer that carries the request number in its memo.
- **Look-alike guard.** Every address is shown in full. Before paying, the app compares the address with ones you have paid or verified before, and blocks a near-match until you confirm every character.

## How it works

### Post-quantum design

- QoreX signs `qorechain-msg-v1|qorechain-diana|<text>` with ML-DSA-87 ([QoreX dApp integration](https://docs.qorechain.io/qorex/dapp-integration)).
- The contracts rebuild exactly that text and check the signature with QoreChain's `pqcVerify` precompile, against the key that the `pqcKeyStatus` precompile reports for the signer. Keys without proof of possession are refused, and an unavailable precompile fails closed.
- ML-DSA-87 signatures are 4,627 bytes, too big for DNS records and QR codes, so they are verified and stored on chain. GitHub and DNS carry only the short statement.
- Every signed text names the app, the chain, the contract, a nonce and an expiry, so a signature can't be replayed elsewhere.
- Claims record a hash of the signer's key. If the owner rotates keys, old claims show “re-sign needed”.

### Architecture

| Part | What it is |
|---|---|
| `apps/contracts` | Hardhat 3 project from the `create-qorechain-dapp` hardhat template: `CartoucheRegistry` (identity claims) and `PayRequests` (signed pay requests). |
| `apps/web` | React app from the `create-qorechain-dapp` viem-wagmi template: claim, profile, check, create-request and pay pages. QoreX connects as an injected wallet. |
| Proof checks | In the browser: gists through the GitHub API, and TXT records through DNS-over-HTTPS. |
| Backend | None. The chain is the source of truth. |

## How it's made

The two apps come from QoreChain's official scaffolder, `create-qorechain-dapp` 0.14.0, each in its own folder with the template's structure kept. They were created from `apps/` with:

```sh
npx create-qorechain-dapp@0.14.0 contracts --template hardhat --network testnet --package-manager pnpm --yes --no-install
npx create-qorechain-dapp@0.14.0 web --template viem-wagmi --network testnet --package-manager pnpm --yes --no-install
```

| Folder | Template | What we added |
|---|---|---|
| `apps/contracts` | `hardhat` (Hardhat 3, viem, Ignition, the `window` helper) | the two contracts, their tests, the deploy module and two scripts |
| `apps/web` | `viem-wagmi` (Vite, React, wagmi, RainbowKit, QoreX) | the pages, the proof checks and the look-alike guard |

`--no-install` lets the repository root install both apps once, as a pnpm workspace with one lockfile:

```sh
pnpm install      # Node.js 22 and pnpm 11
pnpm test         # every app's tests
pnpm build        # every app's build
```

## Built with

- QoreChain testnet, the QoreX wallet, and the `pqcVerify` and `pqcKeyStatus` precompiles
- `create-qorechain-dapp` (hardhat and viem-wagmi templates)
- Solidity, Hardhat 3, viem, wagmi, RainbowKit, React, TypeScript and pnpm
- Bowline, our open-source helper library for QoreChain post-quantum approvals (repository link to follow)

## Roadmap

- [ ] Contracts, tests and testnet deployment
- [ ] Claims, profiles and live proof checks
- [ ] Pay requests, payments and the look-alike guard
- [ ] Public deployment and demo video

## License

MIT. See [LICENSE](LICENSE).
