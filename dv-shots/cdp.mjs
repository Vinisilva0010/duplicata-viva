// node cdp.mjs <dir> "nome|url|largura|altura|cheia" ...   (roda no Node do Windows)
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
const [dir, ...jobs] = process.argv.slice(2);
const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", "--hide-scrollbars", "--remote-debugging-port=9333", `--user-data-dir=${dir}\\cdp${Date.now()}`, "about:blank"]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let tab;
for (let k = 0; k < 60 && !tab; k++) { await wait(500); tab = await fetch("http://127.0.0.1:9333/json/list").then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let n = 0; const pending = new Map(); const errors = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description?.slice(0, 160)); pending.get(d.id)?.(d.result); };
const send = (method, params = {}) => new Promise((r) => { pending.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const run = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
await send("Runtime.enable");
for (const job of jobs) {
  const [name, url, w, h, full] = job.split("|");
  await send("Emulation.setDeviceMetricsOverride", { width: +w, height: +h, deviceScaleFactor: 1, mobile: +w < 500 });
  await run("localStorage.setItem('dv-guia-visto','1')").catch(() => {});
  await send("Page.navigate", { url });
  await wait(1500);
  for (let k = 0; k < 60 && !(await run("document.readyState==='complete' && !!document.querySelector('main')")); k++) await wait(500);
  await wait(2500);
  if (full) await send("Emulation.setDeviceMetricsOverride", { width: +w, height: Math.min(+full, await run("document.documentElement.scrollHeight")), deviceScaleFactor: 1, mobile: +w < 500 });
  await wait(600);
  writeFileSync(`${dir}\\${name}.png`, Buffer.from((await send("Page.captureScreenshot")).data, "base64"));
  console.log(name, "larguraRolagem", await run("document.documentElement.scrollWidth"), "de", w);
}
if (errors.length) console.log("ERROS JS:", [...new Set(errors)].join("\n"));
ws.close(); chrome.kill(); process.exit(0);
