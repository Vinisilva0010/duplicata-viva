// UMA tentativa de ativação Stylus por rede, com o programa mínimo (token mock).
// Com saldo: publica e manda a transação de ativação. Sem saldo: só simula.
// Uso: KEY_FILE=... node scripts/stylus-probe.mjs <initcode.txt> <rpc-robinhood>
import { createPublicClient, createWalletClient, http, parseAbi, parseEther, encodeFunctionData, BaseError } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync, writeFileSync } from "node:fs";

const [initFile, rhRpc] = process.argv.slice(2);
const initcode = `0x${/[0-9a-f]{200,}/i.exec(readFileSync(initFile, "utf8").replace(/^0x/, ""))[0]}`;
const account = privateKeyToAccount(readFileSync(process.env.KEY_FILE, "utf8").trim());
const ARBWASM = "0x0000000000000000000000000000000000000071";
const abi = parseAbi([
  "function stylusVersion() view returns (uint16)",
  "function activationGas() view returns (uint64)",
  "function activateProgram(address program) payable returns (uint16 version, uint256 dataFee)",
]);
const out = { data: new Date().toISOString(), programa: "contracts/musdg (9,2 KB)", fonte: "https://docs.arbitrum.io/notices/stylus-activation-pause-notice", redes: [] };

for (const [nome, rpc] of [["Robinhood Chain testnet", rhRpc], ["Arbitrum Sepolia", "https://sepolia-rollup.arbitrum.io/rpc"]]) {
  const pub = createPublicClient({ transport: http(rpc, { retryCount: 5 }) });
  const r = {
    nome, chainId: await pub.getChainId(), bloco: Number(await pub.getBlockNumber()),
    stylusVersion: await pub.readContract({ address: ARBWASM, abi, functionName: "stylusVersion" }),
    activationGas: String(await pub.readContract({ address: ARBWASM, abi, functionName: "activationGas" })),
    saldoWei: String(await pub.getBalance({ address: account.address })),
  };
  const why = (e) => (e instanceof BaseError ? `${e.shortMessage}${e.details ? ` | ${e.details}` : ""}` : e.message).slice(0, 300);
  // Código de execução do programa: o que o construtor devolveria.
  const runtime = (await pub.call({ data: initcode })).data;
  const fake = "0x00000000000000000000000000000000000d0001";
  try {
    await pub.call({ account, to: ARBWASM, value: parseEther("0.001"), data: encodeFunctionData({ abi, functionName: "activateProgram", args: [fake] }), stateOverride: [{ address: fake, code: runtime }, { address: account.address, balance: parseEther("1") }] });
    r.simulacao = "ativaria";
  } catch (e) {
    r.simulacao = why(e);
  }
  if (BigInt(r.saldoWei) > 10n ** 15n) {
    const chain = { id: r.chainId, name: nome, nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } };
    const wallet = createWalletClient({ chain, account, transport: http(rpc) });
    const d = await wallet.sendTransaction({ data: initcode });
    const program = (await pub.waitForTransactionReceipt({ hash: d })).contractAddress;
    r.publicacao = d;
    r.programaEndereco = program;
    const a = await wallet.sendTransaction({ to: ARBWASM, value: parseEther("0.0005"), gas: 8_000_000n, data: encodeFunctionData({ abi, functionName: "activateProgram", args: [program] }) });
    const rec = await pub.waitForTransactionReceipt({ hash: a });
    r.ativacao = a;
    r.ativacaoStatus = rec.status;
  } else r.ativacao = "não enviada: sem saldo de teste nesta rede";
  out.redes.push(r);
  console.log(JSON.stringify(r, null, 1));
}
writeFileSync("docs/prova-stylus.json", JSON.stringify(out, null, 2) + "\n");
