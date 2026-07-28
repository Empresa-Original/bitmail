import { describe, it, expect } from 'vitest';
import { getPublicKey } from '@noble/secp256k1';
import { bytesToHex } from '@noble/hashes/utils';
import { createIdentity, publicKeyFromPrivate } from './identity';

const HEX64 = /^[0-9a-f]{64}$/;
// Compressed secp256k1 public keys are 33 bytes -> 66 hex chars, prefixed 02/03.
const COMPRESSED_PUBKEY = /^0[23][0-9a-f]{64}$/;

describe('createIdentity', () => {
  it('produces a 64-hex private key and a compressed public key', () => {
    const id = createIdentity();
    expect(id.privateKeyHex).toMatch(HEX64);
    expect(id.publicKeyHex).toMatch(COMPRESSED_PUBKEY);
  });

  it('derives a public key that matches the private key', () => {
    const id = createIdentity();
    expect(publicKeyFromPrivate(id.privateKeyHex)).toBe(id.publicKeyHex);
  });

  it('generates a distinct keypair on each call', () => {
    const a = createIdentity();
    const b = createIdentity();
    expect(a.privateKeyHex).not.toBe(b.privateKeyHex);
    expect(a.publicKeyHex).not.toBe(b.publicKeyHex);
  });
});

describe('publicKeyFromPrivate', () => {
  it('is deterministic for a fixed private key', () => {
    const priv = '0000000000000000000000000000000000000000000000000000000000000001';
    const expected = bytesToHex(getPublicKey(priv, true));
    expect(publicKeyFromPrivate(priv)).toBe(expected);
  });
});
