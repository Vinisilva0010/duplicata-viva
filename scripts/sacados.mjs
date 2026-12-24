// Sacados FICTÍCIOS do demo. As chaves deles ficam num arquivo próprio, fora do
// repositório, que só estes scripts leem (o servidor da interface nunca lê).
import { keccak256, toHex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const SACADOS = [
  { slug: "ancora", nome: "Rede Vale Verde (fictícia)", setor: "varejo alimentar", rating: "A" },
  { slug: "autopecas", nome: "Autopeças Serra Azul (fictícia)", setor: "autopeças", rating: "B" },
  { slug: "clinica", nome: "Clínica Horizonte Claro (fictícia)", setor: "saúde", rating: "A" },
  { slug: "obra", nome: "Construtora Marco Zero (fictícia)", setor: "construção", rating: "B" },
  { slug: "textil", nome: "Confecções Linha Fina (fictícia)", setor: "têxtil", rating: "C" },
  { slug: "agro", nome: "Cooperativa Três Pinheiros (fictícia)", setor: "agro", rating: "B" },
];

export function sacadoAccount(slug) {
  const file = process.env.SACADO_KEY_FILE ?? join(homedir(), ".duplicata-viva/sacado.key");
  if (!existsSync(file)) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    writeFileSync(file, generatePrivateKey(), { mode: 0o600, flag: "wx" });
  }
  return privateKeyToAccount(keccak256(toHex(`${readFileSync(file, "utf8").trim()}:${slug}`)));
}

/** "deployments/46630.json" → "deployments/46630.demo.json" (dados fictícios, sem segredo). */
export const demoFile = (deployment) => deployment.replace(/\.json$/, ".demo.json");
