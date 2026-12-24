// Prepara o devnode Nitro local: ArbOS 61 e fragmentos de Stylus, como nas testnets.
import { createPublicClient, createWalletClient, http, parseAbi, defineChain } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const url = process.env.RPC_URL ?? "http://127.0.0.1:8547";
const chain = defineChain({ id: 412346, name: "devnode", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } });
// chave PÚBLICA do devnode oficial (nitro --dev), documentada pela Arbitrum; só existe localmente
const account = privateKeyToAccount("0xb6b15c8cb491557369f3c7d2c287b053eb229daa9c22138887752191c9520659");
const wallet = createWalletClient({ chain, transport: http(), account }), pub = createPublicClient({ chain, transport: http() });
const abi = parseAbi(["function becomeChainOwner()", "function scheduleArbOSUpgrade(uint64,uint64)", "function setMaxStylusContractFragments(uint8)"]);
const send = async (address, functionName, args = []) => {
  try {
    const hash = await wallet.writeContract({ address, abi, functionName, args, gas: 3_000_000n });
    console.log(functionName, (await pub.waitForTransactionReceipt({ hash })).status);
  } catch (e) {
    console.log(functionName, e.shortMessage);
  }
};
await send("0x00000000000000000000000000000000000000ff", "becomeChainOwner");
await send("0x0000000000000000000000000000000000000070", "scheduleArbOSUpgrade", [61n, 0n]);
for (let k = 0; k < 2; k++) await send("0x0000000000000000000000000000000000000070", "setMaxStylusContractFragments", [4]);
if (process.env.FUND) {
  const hash = await wallet.sendTransaction({ to: process.env.FUND, value: 10n ** 18n });
  await pub.waitForTransactionReceipt({ hash });
  console.log("carteira de teste com saldo");
}
