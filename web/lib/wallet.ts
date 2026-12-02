import {
  createClient,
  deriveNativeAccount,
  derivePqcCanonical,
  directSignerFromPrivateKey,
  toBase,
} from "@qorechain/sdk";
import { secret } from "./secrets";

export const REST = "https://api-testnet.qore.host";
export const RPC = "https://rpc-testnet.qore.host";
export const EXPLORER_TX = "https://scan-testnet.qore.host/tx";

interface Keys {
  address: string;
  privateKey: Uint8Array;
  pqcKeypair: { publicKey: Uint8Array; secretKey: Uint8Array };
}

let cached: Keys | null = null;

async function keys(): Promise<Keys> {
  if (cached) return cached;
  const mnemonic = await secret("MAIN_MNEMONIC");
  if (!mnemonic) throw new Error("MAIN_MNEMONIC not configured");
  const account = await deriveNativeAccount(mnemonic);
  cached = {
    address: account.address,
    privateKey: account.privateKey,
    pqcKeypair: derivePqcCanonical(account.address, mnemonic),
  };
  return cached;
}

export async function walletAddress() {
  // Public demo: serve the (public) address from config so the wallet's mnemonic never has to
  // exist on an internet-facing server. Signing paths still call keys() and need the mnemonic.
  const pub = await secret("DEMO_WALLET_ADDRESS");
  if (pub && !(await secret("MAIN_MNEMONIC"))) return pub;
  return (await keys()).address;
}

export function client() {
  return createClient({ endpoints: { rest: REST, rpc: RPC } });
}

export async function getBalances(address?: string) {
  const addr = address ?? (await walletAddress());
  const res = await client().rest.getAllBalances(addr);
  return ((res as any).balances ?? res) as { denom: string; amount: string }[];
}

export async function sendQor(to: string, amountQor: number) {
  const k = await keys();
  const signer = await directSignerFromPrivateKey(k.privateKey, "qor");
  const tx = await client().connectTx(signer, { pqcKeypair: k.pqcKeypair });
  const result = await tx.bankSend(to, [{ denom: "uqor", amount: toBase(String(amountQor)) }]);
  return { hash: result.transactionHash as string, height: (result as any).height as number | undefined };
}

/**
 * Q-Day drill only: sign with the classical key ALONE (no ML-DSA-87 half),
 * exactly what an attacker holding a cracked secp256k1 key could produce.
 * Sends a dust amount to the wallet's own address so nothing can be lost.
 */
export async function sendClassicalOnlyProbe() {
  const k = await keys();
  const signer = await directSignerFromPrivateKey(k.privateKey, "qor");
  const tx = await client().connectTx(signer);
  const result = await tx.bankSend(k.address, [{ denom: "uqor", amount: "1" }]);
  return { hash: result.transactionHash as string };
}

export function isQorAddress(s: string) {
  return /^qor1[02-9ac-hj-np-z]{38}$/.test(s);
}
