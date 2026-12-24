// Carteira do sacado fora do navegador: assina a mensagem tipada copiada do link.
// Uso: node scripts/sacado-assinar.mjs <sacado> <mensagem.json>
import { readFileSync } from "node:fs";
import { SACADOS, sacadoAccount } from "./sacados.mjs";

const [slug, file] = process.argv.slice(2);
if (!SACADOS.some((s) => s.slug === slug) || !file) throw new Error(`uso: sacado-assinar.mjs <${SACADOS.map((s) => s.slug).join("|")}> <mensagem.json>`);
const data = JSON.parse(readFileSync(file, "utf8"));
console.log(await sacadoAccount(slug).signTypedData(data));
