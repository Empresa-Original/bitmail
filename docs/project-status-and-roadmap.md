# Project status & roadmap

_Last reviewed: 2026-07-28_

This document captures an honest snapshot of where BitMail actually is, the
strategic direction we've committed to, and a prioritized plan for what to build
next. It supersedes the informal "Progress Highlights" in `docs/README.md` and
the "Roadmap" in the top-level `README.md`.

## TL;DR

BitMail today is a **well-built shell with no engine**. The mailbox UI and
wallet login are done and polished; the thing that makes it "mail" — actually
sending and receiving a message between two people — does not exist yet. The
committed Nostr adapter is a one-line stub, there is no encryption, and every
"sent" message only ever lands in a local array.

The immediate job is therefore not more UI. It is (1) repo hygiene so the
project is safe to build on, and (2) a real message transport so the app stops
being a mock.

## Committed direction

**Identity is Nostr/Bitcoin-native.** The current Ethereum wallet login
(SIWE / ENS / EVM chains) is treated as a **placeholder**, not the product
direction. This matches the product brief, architecture options, and the
"BitMail = Bitcoin" brand.

Concretely that means:

- Account identity = a Nostr keypair (secp256k1), held locally.
- Optional BTC address linkage via proof-of-ownership (sign a challenge, publish
  an attestation), used for discovery — not for login.
- The EVM/SIWE code is kept for now but scoped down to "legacy/optional wallet
  link"; it is not the primary sign-in path going forward.

This does **not** require ripping out the EVM code immediately — it means new
work targets Nostr identity, and the EVM path stops growing.

## Where we are (verified against the codebase)

### Working and reasonably polished
- **Mailbox UI** (`apps/desktop/src/app/page.tsx`, ~980 lines): inbox / sent /
  drafts / starred / archive, search, compose, thread reply/quote, command
  palette, theming, avatars (Jazzicon / Blockies).
- **Wallet login via SIWE**: connect → nonce → sign → verify API routes, session
  cookie, EVM balance display, ENS / chain-ID settings.
- **Identity helpers**: CAIP-10, `did:pkh`, `did:ethr`, EIP-55 checksums
  (`apps/desktop/src/lib/identity.ts`).
- **Persistence**: `localStorage` for the mailbox store, identity, and session.

### Not built yet (the actual core product)
- **Message transport.** `packages/adapters/nostr/src/index.ts` is a stub:
  `connect() => 'nostr:connected'`. It is wired to nothing. `handleSendFrom
  Compose` just prepends an object to a local `sent[]` array; the inbox is three
  hardcoded `DEMO_MESSAGES`. **No message leaves the machine.**
- **End-to-end encryption.** None. `packages/core` contains only an unused
  secp256k1 keypair generator. Message bodies are plaintext objects.
- **Nostr-native identity.** Not implemented (see committed direction above).
- **Lightning adapter, SMTP bridge, anti-spam.** Do not exist.
- **Tests / CI.** `turbo.json` declares a `test` task but nothing implements it;
  there is no CI workflow.

### Concrete problems to fix
1. **~158 MB of build artifacts are committed to git.** `.gitignore` omits
   `.next/` and `.turbo/`, so `apps/desktop/.next/**` and `.turbo/**` are tracked.
2. **Product/brand drift.** Docs say "Bitcoin-native"; the implemented login is
   Ethereum. Resolved by the committed direction above, but the docs and code
   still need to be brought into line.
3. **Weak nonce.** `apps/desktop/src/app/api/siwe/nonce/route.ts` uses
   `Math.random()` — not cryptographically secure. (Lower priority given SIWE is
   now a placeholder, but note it.)
4. **No tests, no CI, no lint gate** on changes.

## Roadmap

Phases are ordered by dependency, not by size. Each phase should leave the repo
in a shippable, reviewable state.

### Phase 0 — Repo hygiene (foundational, cheap)
Goal: make the repo safe and pleasant to build on before adding features.
- Add `.next/`, `.turbo/`, `dist/`, `build/`, `out/`, and `*.log` to
  `.gitignore`.
- Remove the tracked build artifacts from the index (`git rm -r --cached`).
- Add a minimal CI workflow: install → lint → typecheck → build.
- Add a test runner (Vitest) with one real test in `packages/core` so the
  `test` task is no longer a lie.
- **Exit criteria:** clean `git status` after a build; CI green on push.

### Phase 1 — Nostr identity (replaces SIWE as primary sign-in) — _in progress_
Goal: a BitMail account is a Nostr keypair, created or imported locally.
- [x] Flesh out `packages/core`: generate/import a Nostr key, derive `npub`/`nsec`,
  encode/decode (NIP-19). Implemented in `packages/core/src/nostr.ts` with an
  externally-verified test suite (BIP-340 derivation vector + NIP-19 bech32).
- [x] Login flow accepts an `nsec1…` key or raw hex; the account is shown as
  `npub…` (monospace, copyable) in the sidebar. SIWE/EVM stays as an optional
  "Connect wallet" affordance.
- [ ] Encrypt the secret key at rest (currently persisted as hex in
  `localStorage`, same as before — needs an OS-keystore/passphrase wrapper).
- [ ] Surface `npub` + key backup in the Settings panel.
- **Exit criteria:** a user can create an identity with no EVM wallet present and
  see their `npub`. ✅ (at-rest encryption + settings backup still open)

### Phase 2 — Real transport: send & receive over Nostr (the headline milestone)
Goal: two BitMail clients on a shared relay can exchange a message.
- Implement the Nostr adapter for real: connect to configurable relays,
  publish events, subscribe to DMs, handle reconnect/backoff.
- Encryption: start with NIP-44 (or NIP-17 gift-wrapped DMs) for encrypted
  content and sender authentication. (This subsumes the standalone "E2EE" item —
  do it here rather than as plaintext-then-encrypt-later.)
- Replace `DEMO_MESSAGES` and the local-only `sent[]` with a store fed by live
  relay subscriptions; keep local cache for offline.
- **Exit criteria:** message sent from client A appears in client B's inbox via a
  relay, encrypted on the wire. This is the MVP success metric ("send-to-receive
  on a shared relay").

### Phase 3 — Addressing & discovery
Goal: human-friendly handles instead of raw `npub`.
- Resolve `name@bitmail.to` → pubkey (NIP-05), and/or optional BTC-address
  attestation for discovery.
- **Exit criteria:** you can address a message to a handle, not just an `npub`.

### Phase 4 — Anti-spam & polish
- Allowlist-by-default with a "message requests" tray for unknown senders.
- Optional PoW stamp or sats-to-send (Lightning) — deferred behind the above.
- Notifications, attachments (small, NIP-96), multi-device sync.

## Immediate recommendation

Do **Phase 0** first as a small, self-contained change (it's cheap and the
committed 158 MB is actively harmful), then start **Phase 1 → 2**, which together
are the real product. Phase 2 is the milestone that turns BitMail from a mockup
into a messenger.
