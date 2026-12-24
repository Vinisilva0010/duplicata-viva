import "server-only";
// Cadastro fictício do demo (nomes, setor, nota de risco); nada vai à cadeia.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Note } from "./store";

export type Sacado = { slug: string; address: `0x${string}`; nome: string; setor: string; rating: "A" | "B" | "C" };
/** Endereços públicos das carteiras de teste, para ler sem a chave. */
export type Publico = Record<"A" | "B" | "fornecedor" | "investidor1" | "investidor2", `0x${string}`>;
type Demo = { publico?: Publico; sacados: Sacado[]; notas: Record<string, Note> };

export function demo(): Demo {
  const file = join(/*turbopackIgnore: true*/ process.cwd(), (process.env.DEPLOYMENT ?? "deployments/46630.json").replace(/\.json$/, ".demo.json"));
  return existsSync(file) ? { sacados: [], notas: {}, ...JSON.parse(readFileSync(file, "utf8")) } : { sacados: [], notas: {} };
}
