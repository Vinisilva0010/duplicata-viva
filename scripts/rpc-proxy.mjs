// Encaminha 127.0.0.1:8548 -> RPC da testnet. Só é preciso quando o DNS local
// não resolve *.robinhood.com; resolve por DNS-over-HTTPS sem mexer no sistema.
import http from "node:http";
import https from "node:https";

const target = new URL(process.argv[2] ?? "https://rpc.testnet.chain.robinhood.com");
const port = Number(process.env.PROXY_PORT ?? 8548);
let ip;

async function resolve() {
  const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${target.hostname}&type=A`, {
    headers: { accept: "application/dns-json" },
  });
  ip = (await r.json()).Answer.find((a) => a.type === 1).data;
}
await resolve();
setInterval(() => resolve().catch(() => {}), 60_000).unref();

http
  .createServer((req, res) => {
    const out = https.request(
      {
        host: ip,
        servername: target.hostname,
        path: target.pathname,
        method: req.method,
        headers: { ...req.headers, host: target.hostname },
      },
      (up) => {
        res.writeHead(up.statusCode, up.headers);
        up.pipe(res);
      },
    );
    out.on("error", (e) => res.writeHead(502).end(e.message));
    req.pipe(out);
  })
  .listen(port, "127.0.0.1", () => console.log(`proxy ${target.host} em http://127.0.0.1:${port}`));
