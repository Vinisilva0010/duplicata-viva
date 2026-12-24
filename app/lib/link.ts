import "server-only";
// Link do sacado: assinado, expira e vale uma única ação.
import { randomBytes, timingSafeEqual } from "node:crypto";
import { load, sign, update } from "./store";

export type LinkData = { id: string; purpose: "confirm" | "pay"; exp: number; n: string };

export function makeLink(id: bigint, purpose: LinkData["purpose"], minutes = 15): string {
  const data: LinkData = { id: String(id), purpose, exp: Date.now() + minutes * 60_000, n: randomBytes(12).toString("base64url") };
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `/s/${body}.${sign(body)}`;
}

export function readLink(token: string): LinkData {
  const [body = "", mac = ""] = token.split(".");
  const good = Buffer.from(sign(body));
  const got = Buffer.from(mac);
  if (good.length !== got.length || !timingSafeEqual(good, got)) throw new Error("Link inválido.");
  const data = JSON.parse(Buffer.from(body, "base64url").toString()) as LinkData;
  if (Date.now() > data.exp) throw new Error("Link expirado. Peça um novo.");
  if (load().usedLinks.includes(data.n)) throw new Error("Este link já foi usado.");
  return data;
}

/** Queima ANTES da transação (dois envios simultâneos não passam); devolve se ela falhar. */
export const burn = (n: string) => update((s) => void s.usedLinks.push(n));
export const restore = (n: string) => update((s) => void (s.usedLinks = s.usedLinks.filter((x) => x !== n)));
