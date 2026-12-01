# How AI was used

Cartouche was built with an AI coding assistant working from a written plan: a product description, a flow document, a fixed file map and a ledger of checked facts. The builder set the rules, reviewed every change through pull requests, and owns every decision.

## What the assistant did

- **Research before code.** It checked each fact the code relies on by running it or reading the source at a pinned version: GitHub's gist API answers (including truncation and the list endpoint), the DNS-over-HTTPS answer formats of Cloudflare and Google, RFC 1035's TXT limits, React Router's path matching, the QoreChain REST transfer query, Hardhat Ignition's deployment layout, and the QoreChain precompiles on testnet. Each fact was logged with its source.
- **Scaffolding.** It ran `create-qorechain-dapp` for both templates and set up the pnpm workspace, keeping the templates' structure.
- **Contracts.** It wrote `CartoucheRegistry` and `PayRequests` on top of Bowline's `PQApproval` and `PQText`, and their tests. The text vectors both apps are tested against were written by a separate script with plain string joining, so the code under test does not check itself.
- **Web app.** It wrote the pages, the proof checks, the look-alike guard, paid status and the plain-English refusals, with Vitest tests against answers saved from the real services.
- **Proof that the tests bite.** For every refusal it removed the check from the code, confirmed that a test failed, and restored the file byte for byte (46 such breaks across both apps).
- **Docs.** It drafted this file and the README.

## How the interface was made

- **The look.** The owner recreated a reference design from Dribbble images with an AI tool, as a mood board for style only: its fonts, palette, spacing, rounded cards, pill navigation and restrained motion. No layout, text, images or logo from it are used.
- **The substance.** An AI coding session built the interface in that style from the project's own UI research: who uses each page, what they need to see, the key visuals (the cartouche around a verified name with its five checks, the look-alike comparison, the pay ticket), every screen's states and wording, and the plain-English refusals, kept word for word.
- **Checks.** Colour contrast was computed for every pair used, pages were screenshotted at desktop and phone width and measured for sideways scrolling, and the keyboard focus and the look-alike guard's steps were driven in a browser.

## What people did

- Chose the product, its scope and the post-quantum design, and approved the architecture.
- Decided the rules the assistant worked under: verify before relying on anything, testnet only, no secrets in the repository, and every change through a reviewed pull request.
- Own the steps that need a person: the QoreX wallet sittings, publishing the gist for the live GitHub check, the public deployment and the demo video.
