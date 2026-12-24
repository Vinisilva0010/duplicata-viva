// Só para devnode: copia o StylusDeployer oficial (código de runtime) da testnet.
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { readFileSync } from "node:fs";

const from = createPublicClient({ transport: http(process.env.SOURCE_RPC ?? "https://sepolia-rollup.arbitrum.io/rpc") });
const code = await from.getCode({ address: "0xcEcba2F1DC234f70Dd89F2041029807F8D03A990" });
const url = process.env.RPC_URL ?? "http://127.0.0.1:8547";
const local = createPublicClient({ transport: http(url) });
const chain = { id: await local.getChainId(), name: "devnode", nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [url] } } };
const account = privateKeyToAccount(readFileSync(process.env.KEY_FILE, "utf8").trim());
const wallet = createWalletClient({ chain, account, transport: http(url) });
const hash = await wallet.sendTransaction({ data: `0x600b380380600b5f395ff3${code.slice(2)}` });
console.log((await local.waitForTransactionReceipt({ hash })).contractAddress);
