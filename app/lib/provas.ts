import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Item = { chave?: string; titulo: string; tx: string; resultado: "recusada" | "sucesso"; detalhe: string };
const ler = (arquivo: string) => (existsSync(join(/*turbopackIgnore: true*/ process.cwd(), arquivo)) ? JSON.parse(readFileSync(join(/*turbopackIgnore: true*/ process.cwd(), arquivo), "utf8")) : null);
const base = () => (process.env.DEPLOYMENT ?? "deployments/46630.json").replace(/\.json$/, "");

export const provas = (): Item[] => ler(`${base()}.prova.json`)?.itens ?? [];
export const sessao = (): { motor: string; nota: string; itens: Item[] } | null => ler(`${base()}.sessao.json`);
export const deploy = () => ler(`${base()}.json`);
