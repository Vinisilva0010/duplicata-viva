import "server-only";
// Mensagem tipada (EIP-712) que o sacado assina; o contrato recalcula a mesma.
import { CHAIN_ID, ENGINE, read, type Invoice } from "./chain";

const Resposta = [
  { name: "id", type: "uint256" }, { name: "commitment", type: "bytes32" }, { name: "fornecedor", type: "address" },
  { name: "face", type: "uint256" }, { name: "vencimento", type: "uint256" }, { name: "minimo", type: "uint256" },
  { name: "confirma", type: "bool" }, { name: "nonce", type: "uint256" }, { name: "validade", type: "uint256" },
];
const EIP712Domain = [
  { name: "name", type: "string" }, { name: "version", type: "string" }, { name: "chainId", type: "uint256" }, { name: "verifyingContract", type: "address" },
];

export async function typedData(i: Invoice, confirma: boolean, validade: number) {
  const nonce = await read<bigint>("sacadoNonce", [i.id]);
  return {
    domain: { name: "Duplicata Viva", version: "1", chainId: CHAIN_ID, verifyingContract: ENGINE },
    types: { EIP712Domain, Resposta },
    primaryType: "Resposta" as const,
    message: {
      id: String(i.id), commitment: i.commitment, fornecedor: i.supplier, face: String(i.face), vencimento: String(i.due),
      minimo: String(i.minAdvance), confirma, nonce: String(nonce), validade: String(validade),
    },
  };
}
