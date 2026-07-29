export type Message = {
  id: string;
  from: string;
  to: string[];
  subject?: string;
  body: string;
  createdAt: number;
};

export { createIdentity, publicKeyFromPrivate } from './identity';
export type { Identity } from './identity';

export {
  generateNostrIdentity,
  nostrIdentityFromInput,
  nostrIdentityFromSecretHex,
  xOnlyPublicKey,
  npubEncode,
  nsecEncode,
  npubDecode,
  nsecDecode,
} from './nostr';
export type { NostrIdentity } from './nostr';

export function version() {
  return '0.1.0';
}
