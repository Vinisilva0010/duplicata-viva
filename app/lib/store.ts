import "server-only";
// Dados FORA da cadeia (fictícios no demo). Nunca guarda CNPJ: só o HMAC.
import { createHmac, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { CHAIN_ID, ENGINE } from "./chain";
import { demo } from "./demo";

export type Note = { numero: string; sacadoNome: string; rating: "A" | "B" | "C"; termDays: number; setor?: string; fornecedor?: string };
type Store = {
  notes: Record<string, Note>;
  usedLinks: string[];
  flags: { at: string; text: string }[];
  corrections: Record<string, string>;
};

const dir = join(/*turbopackIgnore: true*/ process.cwd(), ".data");
const file = () => join(dir, `${CHAIN_ID}-${ENGINE.slice(2, 10)}.json`);

export function load(): Store {
  return existsSync(file()) ? JSON.parse(readFileSync(file(), "utf8")) : { notes: {}, usedLinks: [], flags: [], corrections: {} };
}
export function update(fn: (s: Store) => void) {
  const s = load();
  fn(s);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file(), JSON.stringify(s, null, 2));
}
export const flag = (text: string) => update((s) => void s.flags.unshift({ at: new Date().toISOString(), text }));
export const noteOf = (id: bigint): Note => load().notes[String(id)] ?? demo().notas[String(id)] ?? { numero: `#${id}`, sacadoNome: "Sacado âncora (fictício)", rating: "A", termDays: 60 };

function secret(name: string): Buffer {
  const d = join(homedir(), ".duplicata-viva");
  const p = join(d, name);
  if (!existsSync(p)) {
    mkdirSync(d, { recursive: true, mode: 0o700 });
    writeFileSync(p, randomBytes(32).toString("hex"), { mode: 0o600, flag: "wx" });
  }
  return Buffer.from(readFileSync(p, "utf8").trim(), "hex");
}

/** Trava de duplicidade: só campos de identidade; valor e vencimento ficam de fora. */
export function commitment(emitente: string, sacado: string, numero: string): `0x${string}` {
  const canon = [emitente.replace(/\D/g, ""), sacado.replace(/\D/g, ""), numero.trim().toUpperCase().replace(/\s+/g, "")].join("|");
  return `0x${createHmac("sha256", secret("commitment.key")).update(canon).digest("hex")}`;
}

export const sign = (payload: string) => createHmac("sha256", secret("link.key")).update(payload).digest("base64url");
