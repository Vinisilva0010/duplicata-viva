// `pnpm dev` / `pnpm start`: se o DNS desta máquina não resolver o RPC, sobe
// o proxy local (scripts/rpc-proxy.mjs) e aponta a interface para ele.
import { spawn } from "node:child_process";
import { lookup } from "node:dns/promises";
import { connect } from "node:net";
import { fileURLToPath } from "node:url";

const [mode = "dev", ...rest] = process.argv.slice(2);
const root = fileURLToPath(new URL("..", import.meta.url));
const env = { ...process.env };
const children = [];
const listening = (port) =>
  new Promise((ok) => {
    const s = connect(port, "127.0.0.1", () => (s.end(), ok(true)));
    s.on("error", () => ok(false));
  });

if (!env.RPC_URL) {
  try {
    await lookup("rpc.testnet.chain.robinhood.com");
  } catch {
    const port = Number(env.PROXY_PORT ?? 8548);
    if (!(await listening(port))) {
      children.push(spawn(process.execPath, ["scripts/rpc-proxy.mjs"], { cwd: root, stdio: "inherit", env }));
      for (let k = 0; k < 50 && !(await listening(port)); k++) await new Promise((r) => setTimeout(r, 200));
    }
    if (await listening(port)) env.RPC_URL = `http://127.0.0.1:${port}`;
    else console.error("Proxy local não subiu (sem internet?). A tela vai mostrar o erro de rede.");
    if (env.RPC_URL) console.log(`DNS não resolve robinhood.com: usando o proxy local ${env.RPC_URL}`);
  }
}

const next = spawn("node_modules/.bin/next", [mode, "-H", "127.0.0.1", ...rest], { cwd: root, stdio: "inherit", env });
children.push(next);
const stop = () => children.forEach((c) => c.kill());
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
next.on("exit", (code) => {
  stop();
  process.exit(code ?? 0);
});
