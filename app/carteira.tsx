"use client";
// Carteira de TESTE do sacado guardada só neste navegador: a chave nunca vai ao servidor.
import { useState } from "react";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const CHAVE = "dv-sacado-chave-teste";
export function contaDoNavegador(criar: boolean) {
  let k = localStorage.getItem(CHAVE) as `0x${string}` | null;
  if (!k && criar) localStorage.setItem(CHAVE, (k = generatePrivateKey()));
  return k ? privateKeyToAccount(k) : null;
}

export function UsarDesteNavegador({ campo }: { campo: string }) {
  const [feito, setFeito] = useState("");
  return (
    <button type="button" className="alt" onClick={() => {
      const a = contaDoNavegador(true)!;
      (document.querySelector(`input[name="${campo}"]`) as HTMLInputElement).value = a.address;
      setFeito("preenchido");
    }}>{feito || "Sacado neste navegador (cria chave de teste)"}</button>
  );
}
