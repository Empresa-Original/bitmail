import { getPublicKey, utils } from '@noble/secp256k1';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils';
import { bech32 } from '@scure/base';

/**
 * Nostr-native identity (NIP-01 / NIP-19).
 *
 * A BitMail account is a secp256k1 keypair. Nostr uses BIP-340 x-only
 * public keys (32 bytes), so the public key here is the x-coordinate of
 * the compressed secp256k1 point. Keys are surfaced to users in bech32
 * form: `npub1…` for the public key, `nsec1…` for the secret key.
 */
export type NostrIdentity = {
  /** 32-byte secret key, hex (64 chars). */
  secretKeyHex: string;
  /** 32-byte x-only public key, hex (64 chars). */
  publicKeyHex: string;
  /** bech32 public key, `npub1…`. */
  npub: string;
  /** bech32 secret key, `nsec1…`. Handle with care — never log or transmit. */
  nsec: string;
};

// bech32 length cap: Nostr keys are ~63 chars, well under this ceiling.
const BECH32_LIMIT = 1023;

const HEX32 = /^[0-9a-f]{64}$/i;

function assertHex32(hex: string, label: string): void {
  if (!HEX32.test(hex)) {
    throw new Error(`Invalid ${label}: expected 64 hex characters`);
  }
}

/** Derive the x-only (32-byte) Nostr public key from a secret key. */
export function xOnlyPublicKey(secretKeyHex: string): string {
  assertHex32(secretKeyHex, 'secret key');
  // Compressed point is 33 bytes (prefix + 32-byte x); drop the prefix.
  const compressed = getPublicKey(hexToBytes(secretKeyHex), true);
  return bytesToHex(compressed.slice(1));
}

function encodeBech32(prefix: 'npub' | 'nsec', hex: string): string {
  const words = bech32.toWords(hexToBytes(hex));
  return bech32.encode(prefix, words, BECH32_LIMIT);
}

function decodeBech32(expected: 'npub' | 'nsec', value: string): string {
  const { prefix, words } = bech32.decode(value as `${string}1${string}`, BECH32_LIMIT);
  if (prefix !== expected) {
    throw new Error(`Expected a ${expected}… value but got ${prefix}…`);
  }
  return bytesToHex(Uint8Array.from(bech32.fromWords(words)));
}

/** Encode a hex x-only public key as `npub1…`. */
export function npubEncode(publicKeyHex: string): string {
  assertHex32(publicKeyHex, 'public key');
  return encodeBech32('npub', publicKeyHex);
}

/** Encode a hex secret key as `nsec1…`. */
export function nsecEncode(secretKeyHex: string): string {
  assertHex32(secretKeyHex, 'secret key');
  return encodeBech32('nsec', secretKeyHex);
}

/** Decode an `npub1…` value back to a hex x-only public key. */
export function npubDecode(npub: string): string {
  return decodeBech32('npub', npub.trim());
}

/** Decode an `nsec1…` value back to a hex secret key. */
export function nsecDecode(nsec: string): string {
  return decodeBech32('nsec', nsec.trim());
}

/** Build a full identity (all four representations) from a hex secret key. */
export function nostrIdentityFromSecretHex(secretKeyHex: string): NostrIdentity {
  const hex = secretKeyHex.trim().toLowerCase();
  assertHex32(hex, 'secret key');
  const publicKeyHex = xOnlyPublicKey(hex);
  return {
    secretKeyHex: hex,
    publicKeyHex,
    npub: npubEncode(publicKeyHex),
    nsec: nsecEncode(hex),
  };
}

/**
 * Build an identity from user input: accepts an `nsec1…` value or a raw
 * 64-char hex secret key. Throws on anything else.
 */
export function nostrIdentityFromInput(input: string): NostrIdentity {
  const value = input.trim();
  if (value.toLowerCase().startsWith('nsec1')) {
    return nostrIdentityFromSecretHex(nsecDecode(value));
  }
  const hex = value.startsWith('0x') ? value.slice(2) : value;
  return nostrIdentityFromSecretHex(hex);
}

/** Generate a fresh random Nostr identity. */
export function generateNostrIdentity(): NostrIdentity {
  return nostrIdentityFromSecretHex(bytesToHex(utils.randomPrivateKey()));
}
