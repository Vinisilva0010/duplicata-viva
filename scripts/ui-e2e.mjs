// Demo/teste de ponta a ponta PELA INTERFACE: envia os formulários das páginas
// (server actions sem JavaScript). Cada passo é transação real na rede do app.
// Uso: com o app no ar, APP=http://127.0.0.1:3000 node scripts/ui-e2e.mjs
import assert from "node:assert/strict";
import { sacadoAccount } from "./sacados.mjs";

const APP = process.env.APP ?? "http://127.0.0.1:3000";
const unescape = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return m ? unescape(m[1]) : undefined;
};
const text = (html) => unescape(html.replace(/<!-- -->/g, "").replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");

async function get(path) {
  const r = await fetch(APP + path);
  assert.equal(r.status, 200, `GET ${path}: ${r.status}`);
  return r.text();
}

/** Acha o formulário cujos campos combinam com `match`, aplica `set` e envia. */
async function submit(path, match, set = {}, quiet = false) {
  const html = await get(path);
  for (const [, body] of html.matchAll(/<form[^>]*>([\s\S]*?)<\/form>/g)) {
    const fields = {};
    for (const [tag] of body.matchAll(/<input[^>]*>/g)) if (attr(tag, "name")) fields[attr(tag, "name")] = attr(tag, "value") ?? "";
    const label = text(body).trim();
    if (!Object.entries(match).every(([k, v]) => (k === "button" ? label.includes(v) : fields[k] === v))) continue;
    const data = new FormData();
    for (const [k, v] of Object.entries({ ...fields, ...set })) data.append(k, String(v));
    const r = await fetch(APP + path, { method: "POST", body: data, redirect: "manual", headers: { origin: APP } });
    const to = r.headers.get("location") ?? r.headers.get("x-action-redirect")?.split(";")[0];
    assert(to, `POST ${path} sem redirecionamento (${r.status})`);
    const url = new URL(to, APP);
    const out = url.searchParams.get("ok") ?? url.searchParams.get("erro") ?? url.searchParams.get("link") ?? "";
    if (!quiet || !url.searchParams.has("erro")) console.log(`  ${out}`);
    return { ok: !url.searchParams.has("erro"), out };
  }
  assert.fail(`formulário não encontrado em ${path}: ${JSON.stringify(match)}`);
}
const must = async (...a) => {
  const r = await submit(...a);
  assert(r.ok, r.out);
  return r.out;
};
const wait = async (label, check) => {
  for (let k = 0; k < 90; k++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 4000));
  }
  assert.fail(`tempo esgotado: ${label}`);
};

const numero = `NF-${Date.now() % 1_000_000}/1`;
const nota = { numero, face: "100000", minimo: "90000", prazo: "60", leilao: "75" };
console.log("1. fornecedor envia a nota; a mesma nota de novo é recusada");
const first = await must("/fornecedor", { button: "trava de duplicidade" }, nota);
const id = /#(\d+)/.exec(first)[1];
const dup = await submit("/fornecedor", { button: "trava de duplicidade" }, { ...nota, face: "99999" });
assert(!dup.ok && dup.out.startsWith("Duplicata recusada"));
assert(text(await get(`/leilao/${id}`)).includes("O sacado ainda não confirmou"));

console.log("2. sacado confirma por link de uso único");
const link = await must("/operacao", { id, purpose: "confirm" });
// O "sacado" assina com a chave dele (arquivo que o servidor não lê).
const html = await get(link);
const msg = JSON.parse(unescape(/<textarea[^>]*data-tipo="confirm"[^>]*>([\s\S]*?)<\/textarea>/.exec(html)[1]));
const forged = await submit(link, { act: "confirm" }, { assinatura: await sacadoAccount("autopecas").signTypedData(msg) });
assert(!forged.ok && forged.out.startsWith("Assinatura recusada"), "assinatura de outro sacado");
await must(link, { act: "confirm" }, { assinatura: await sacadoAccount("ancora").signTypedData(msg) });
assert(text(await get(link)).includes("já foi usado"));
assert(text(await get(link.slice(0, -2) + "xx")).includes("inválido"));

console.log("3. ataque: session key acima do teto; depois os dois agentes disputam");
const attack = await must(`/leilao/${id}`, { button: "acima do teto" });
assert(attack.startsWith("BLOQUEADO pela session key"), attack);
await must(`/leilao/${id}`, { button: "Agentes dão lance" });
const room = text(await get(`/leilao/${id}`));
assert(room.includes("96.300,00") && room.includes("95.700,00"), "pontuações do exemplo");

console.log("4. fornecedor aceita; investidores financiam em frações");
await wait("fim do leilão", async () => new RegExp(`name="id" value="${id}"/><input type="hidden" name="act" value="accept"`).test(await get("/fornecedor")));
await must("/fornecedor", { id, act: "accept" });
await must("/investidor", { id, act: "fund" }, { valor: "50" });
const early = await submit(`/leilao/${id}`, { act: "release" });
assert(!early.ok && early.out.startsWith("Repasse recusado"));
await must("/investidor", { id, act: "fund" }, { valor: "13950" });
await must("/investidor?quem=2", { id, act: "fund" }, { valor: "4760" });
await must(`/leilao/${id}`, { act: "release" });
assert(text(await get("/fornecedor")).includes("93.450,00"));

console.log("5. sacado paga R$ 96.000; vence o prazo comprimido; cascata");
const pay = await must("/operacao", { id, purpose: "pay" });
await must(pay, { act: "pay" }, { valor: "96000" });
await wait("vencimento", async () => (await submit(`/leilao/${id}`, { act: "settle" }, {}, true)).ok);
const proof = text(await get(`/prova/${id}`));
assert(proof.includes("Liquidada") && proof.includes("4.000,00") && proof.includes("98.760,00"), "cascata na prova pública");
assert(!proof.includes(numero) && !proof.includes("11111111000111"), "prova pública sem dados da nota");
await must("/investidor", { id, act: "claim" });
await must("/investidor?quem=2", { id, act: "claim" });

console.log("6. todas as telas respondem");
for (const p of ["/", "/fornecedor", "/investidor", "/agentes", "/atrasos", "/operacao", `/prova/${id}`, `/leilao/${id}`]) await get(p);
assert.equal((await fetch(`${APP}/leilao/abc`)).status, 404);
console.log(`OK: duplicata #${id} percorreu o ciclo pela interface.`);
