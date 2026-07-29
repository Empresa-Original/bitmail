import { describe, it, expect } from 'vitest';
import {
  generateNostrIdentity,
  nostrIdentityFromSecretHex,
  nostrIdentityFromInput,
  npubEncode,
  npubDecode,
  nsecEncode,
  nsecDecode,
  xOnlyPublicKey,
} from './nostr';

// Derivation vector: BIP-340 test vector (Nostr pubkeys are BIP-340 x-only
// keys). Secret 0x…03 → x-only pubkey f9308a01… The npub/nsec below are the
// bech32 encodings of that verified keypair.
const SK = '0000000000000000000000000000000000000000000000000000000000000003';
const PK = 'f9308a019258c31049344f85f89d5229b531c845836f99b08601f113bce036f9';
const NPUB = 'npub1lycg5qvjtrp3qjf5f7zl382j9x6nrjz9sdhenvyxq8c3808qxmus6gq266';
const NSEC = 'nsec1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqps52s3re';

// Independent encode/decode vector: a real-world npub and its x-only pubkey.
const REAL_NPUB = 'npub1sn0wdenkukak0d9dfczzeacvhkrgz92ak56egt7vdgzn8pv2wfqqhrjdv9';
const REAL_PK = '84dee6e676e5bb67b4ad4e042cf70cbd8681155db535942fcc6a0533858a7240';

describe('Nostr identity', () => {
  it('derives the BIP-340 x-only public key from a secret', () => {
    expect(xOnlyPublicKey(SK)).toBe(PK);
  });

  it('encodes an identity to the expected npub/nsec', () => {
    const id = nostrIdentityFromSecretHex(SK);
    expect(id.publicKeyHex).toBe(PK);
    expect(id.npub).toBe(NPUB);
    expect(id.nsec).toBe(NSEC);
  });

  it('decodes a real-world npub to its x-only pubkey', () => {
    expect(npubDecode(REAL_NPUB)).toBe(REAL_PK);
    expect(npubEncode(REAL_PK)).toBe(REAL_NPUB);
  });

  it('round-trips npub and nsec encode/decode', () => {
    expect(npubDecode(npubEncode(PK))).toBe(PK);
    expect(nsecDecode(nsecEncode(SK))).toBe(SK);
    expect(npubDecode(NPUB)).toBe(PK);
    expect(nsecDecode(NSEC)).toBe(SK);
  });

  it('generates distinct valid identities that survive an nsec round-trip', () => {
    const a = generateNostrIdentity();
    const b = generateNostrIdentity();
    expect(a.secretKeyHex).not.toBe(b.secretKeyHex);
    expect(a.npub.startsWith('npub1')).toBe(true);
    expect(a.nsec.startsWith('nsec1')).toBe(true);
    expect(nostrIdentityFromInput(a.nsec).publicKeyHex).toBe(a.publicKeyHex);
  });

  it('accepts nsec, hex, and 0x-prefixed hex input', () => {
    expect(nostrIdentityFromInput(NSEC).npub).toBe(NPUB);
    expect(nostrIdentityFromInput(SK).npub).toBe(NPUB);
    expect(nostrIdentityFromInput('0x' + SK).npub).toBe(NPUB);
  });

  it('rejects malformed input and wrong-prefix values', () => {
    expect(() => nostrIdentityFromInput('not-a-key')).toThrow();
    expect(() => npubDecode(NSEC)).toThrow();
    expect(() => nsecDecode(NPUB)).toThrow();
  });
});
