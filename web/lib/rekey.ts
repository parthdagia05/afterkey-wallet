import * as fs from "fs";
import * as path from "path";
import { createHash } from "crypto";
import {
  AlgorithmDilithium5,
  deriveNativeAccount,
  derivePqcCanonical,
  directSignerFromPrivateKey,
  ensurePqcRegistered,
  fetchPqcStatus,
  generateMnemonic,
  generatePqcRecoveryCode,
  isRegisteredPqcKey,
  pqcKeyFromRecoveryCode,
  pqcSign,
  pqcVerify,
  rotatePqcKeyMsg,
  rotationSignBytes,
  toBase,
  type PqcKeypair,
} from "@qorechain/sdk";
import { client, REST, EXPLORER_TX } from "./wallet";

/**
 * "Rekey" demo: a REAL on-chain post-quantum key rotation (MsgRotatePQCKey) on an isolated,
 * throwaway testnet account that this module creates for itself. It never touches the main
 * wallet, and it never rotates the existing drill account (other scripts depend on its key);
 * the drill account is only used as a funding source for a few testnet QOR.
 *
 * Secrets live in ../.secrets/rekey-demo.json (mode 0600) and are never returned or logged,
 * with one deliberate exception: the freshly generated recovery code, which the user must see once.
 */

const DIR = path.join(process.cwd(), "..", ".secrets");
const FILE = path.join(DIR, "rekey-demo.json");
const CHAIN_ID = "qorechain-diana";
const FEE = { amount: [{ denom: "uqor", amount: "90000" }], gas: "600000" };
const FUND_QOR = "3";

interface DemoState { mnemonic: string; codes: string[] }

const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex").toUpperCase();
export const fingerprint = (pub: Uint8Array) => sha(pub).slice(0, 16).match(/.{4}/g)!.join("·");

function load(): DemoState | null {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")) as DemoState; } catch { return null; }
}
function save(s: DemoState) {
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(FILE, JSON.stringify(s), { mode: 0o600 });
}

async function account(mnemonic: string) {
  const a = await deriveNativeAccount(mnemonic);
  return { address: a.address, privateKey: a.privateKey, signer: await directSignerFromPrivateKey(a.privateKey, "qor") };
}

/** Ordered key list: the canonical mnemonic-derived key first, then one key per recovery code. */
function keyring(address: string, s: DemoState): PqcKeypair[] {
  return [derivePqcCanonical(address, s.mnemonic), ...s.codes.map((c) => pqcKeyFromRecoveryCode(c, address))];
}

async function balanceQor(address: string) {
  const res = (await client().rest.getAllBalances(address)) as { balances?: { denom: string; amount: string }[] };
  const list = res.balances ?? (res as unknown as { denom: string; amount: string }[]);
  const u = list.find((b) => b.denom === "uqor");
  return u ? parseInt(u.amount) / 1_000_000 : 0;
}

export async function status() {
  const s = load();
  if (!s) return { exists: false as const };
  const { address } = await account(s.mnemonic);
  const chain = await fetchPqcStatus({ rest: REST, address });
  const ring = keyring(address, s);
  let idx = ring.findIndex((k) => isRegisteredPqcKey(chain, k.publicKey) === true);
  if (idx < 0 && chain.registered && !chain.pubkey) idx = ring.length - 1; // chain gave no key to compare
  return {
    exists: true as const,
    address,
    registered: chain.registered,
    activeIndex: idx,
    rotations: Math.max(0, idx),
    fingerprint: idx >= 0 ? fingerprint(ring[idx].publicKey) : null,
    balance: await balanceQor(address),
  };
}

/** Create the isolated account if needed, fund it from the drill account, and register its PQC key. */
export async function setup() {
  const steps: string[] = [];
  let s = load();
  if (!s) {
    s = { mnemonic: generateMnemonic(), codes: [] };
    save(s);
    steps.push("created an isolated throwaway account");
  }
  const acc = await account(s.mnemonic);

  if ((await balanceQor(acc.address)) < 1) {
    const drillPath = path.join(DIR, "drill-mnemonic.txt");
    if (!fs.existsSync(drillPath)) throw new Error("No funding source: .secrets/drill-mnemonic.txt is missing. Fund the demo account from the faucet instead.");
    const drillMn = fs.readFileSync(drillPath, "utf8").trim();
    const d = await account(drillMn);
    const tx = await client().connectTx(d.signer, { pqcKeypair: derivePqcCanonical(d.address, drillMn) });
    await tx.bankSend(acc.address, [{ denom: "uqor", amount: toBase(FUND_QOR) }]);
    steps.push(`funded with ${FUND_QOR} QOR from the drill account`);
  }

  const kp = keyring(acc.address, s)[0];
  const tx = await client().connectTx(acc.signer, { pqcKeypair: kp });
  const reg = await ensurePqcRegistered(tx, { pqcKeypair: kp, rest: REST, fee: FEE });
  steps.push(reg.alreadyRegistered ? "post-quantum key already registered" : `registered ML-DSA-87 key (tx ${reg.txHash})`);
  return { steps, ...(await status()) };
}

/** The real thing: rotate the account's ML-DSA-87 key to one derived from a fresh recovery code. */
export async function rotate() {
  const s = load();
  if (!s) throw new Error("No demo account yet. Run setup first.");
  const acc = await account(s.mnemonic);
  const st = await status();
  if (!st.exists || st.activeIndex < 0) throw new Error("Could not find which of our keys is registered on-chain. Run setup first.");

  const ring = keyring(acc.address, s);
  const oldKp = ring[st.activeIndex];

  const code = generatePqcRecoveryCode();
  const newKp = pqcKeyFromRecoveryCode(code, acc.address);

  // domain-separated bytes that BOTH the old and the new key must sign
  const bytes = new TextEncoder().encode(rotationSignBytes(CHAIN_ID, AlgorithmDilithium5, acc.address, oldKp.publicKey, newKp.publicKey));
  const oldSig = pqcSign(oldKp.secretKey, bytes);
  const newSig = pqcSign(newKp.secretKey, bytes);
  const sigOk = { old: pqcVerify(oldKp.publicKey, bytes, oldSig), new: pqcVerify(newKp.publicKey, bytes, newSig) };
  if (!sigOk.old || !sigOk.new) throw new Error("Local signature self-check failed; not broadcasting.");

  const msg = rotatePqcKeyMsg({ sender: acc.address, oldPublicKey: oldKp.publicKey, newPublicKey: newKp.publicKey, oldSignature: oldSig, newSignature: newSig });

  // Persist the new code BEFORE broadcasting: if the tx lands but the response is lost, the key is not.
  save({ ...s, codes: [...s.codes, code] });

  const tx = await client().connectTx(acc.signer, { pqcKeypair: oldKp });
  let result;
  try {
    result = await tx.signAndBroadcast([msg], FEE, "AfterKey: rotate PQC key");
  } catch (err) {
    // roll the speculative code back so the keyring stays in sync with the chain
    save(s);
    throw err;
  }
  if (result.code !== 0) { save(s); throw new Error(`Chain rejected the rotation (code ${result.code}): ${result.rawLog ?? ""}`.slice(0, 300)); }

  const after = await status();
  return {
    txHash: result.transactionHash,
    explorer: `${EXPLORER_TX}/${result.transactionHash}`,
    height: result.height ?? null,
    oldFingerprint: fingerprint(oldKp.publicKey),
    newFingerprint: fingerprint(newKp.publicKey),
    verifiedOnChain: after.exists && after.fingerprint === fingerprint(newKp.publicKey),
    signatures: sigOk,
    recoveryCode: code,
  };
}

/** Prove the superseded key is dead: sign a transaction with the PREVIOUS key and see what happens. */
export async function probeOldKey() {
  const s = load();
  if (!s) throw new Error("No demo account yet.");
  const acc = await account(s.mnemonic);
  const st = await status();
  if (!st.exists || st.activeIndex < 1) throw new Error("Nothing to probe yet: rotate first.");
  const oldKp = keyring(acc.address, s)[st.activeIndex - 1];
  try {
    const tx = await client().connectTx(acc.signer, { pqcKeypair: oldKp });
    const r = await tx.bankSend(acc.address, [{ denom: "uqor", amount: "1" }]);
    return { refused: false, message: "A transaction signed with the OLD key was accepted.", txHash: r.transactionHash as string };
  } catch (err) {
    const message = String((err as Error)?.message ?? err).slice(0, 300);
    const kind = (err as { kind?: string })?.kind;
    return { refused: true, message, source: kind === "pqc_key_mismatch" ? "sdk-precheck" : "chain" };
  }
}
