// How the MCP finds and talks to Dinoctor's engine on this computer.

import { AsyncLocalStorage } from "node:async_hooks";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { IN_BOX } from "./box.mjs";

// The app keeps its port in its data folder, so projects (stored by the page, per port) stay where they are.
const dataFolder = () =>
  process.env.DINOCTOR_HOME ||
  (process.platform === "win32" ? path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "Dinoctor") : process.platform === "darwin" ? path.join(os.homedir(), "Library", "Application Support", "Dinoctor") : path.join(os.homedir(), ".config", "Dinoctor"));

export const enginePort = () => {
  if (process.env.DINOCTOR_PORT) return Number(process.env.DINOCTOR_PORT);
  try {
    const kept = Number(readFileSync(path.join(dataFolder(), "port"), "utf8"));
    if (kept) return kept;
  } catch {
    // the app hasn't run yet
  }
  return 3007;
};

const base = () => `http://127.0.0.1:${enginePort()}`;

export const engineUp = async () => {
  try {
    const r = await fetch(`${base()}/api/agent/hello`, { signal: AbortSignal.timeout(2000) });
    if (!r.ok) return { engine: false, page: false };
    const j = await r.json();
    return { engine: true, page: !!j.page };
  } catch {
    return { engine: false, page: false };
  }
};

const NOT_OPEN = "Dinoctor isn't open. Call open_dinoctor first (or ask the person to open the Dinoctor app).";

// Calls the engine's own API (render, pictures, voices...). Plain node:http, not fetch: fetch gives up on an answer
// after 5 minutes, and a look or a render on a busy computer can take longer. It says it comes from Dinoctor's own
// page address, since the engine only takes some requests from there. A request that never reached Dinoctor (it was
// starting or restarting) is tried once more; one that may have reached it is tried again only when asking is harmless
// (GET). A change, a picture or a voice sent again after a dropped connection ran twice: two shots added, credits
// spent twice (bug L3).
// The cancel signal of the tool call being run (server.mjs), so a wait for the person ends when the AI app stops it.
export const toolCall = new AsyncLocalStorage();

const once = (method, route, body, timeoutMs, signal) =>
  new Promise((resolve, reject) => {
    const port = enginePort();
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const req = http.request(
      { host: "127.0.0.1", port, path: route, method, headers: { Host: `localhost:${port}`, Origin: `http://localhost:${port}`, "X-Dinoctor-Caller": "claude", ...(IN_BOX ? { "X-Dinoctor-Box": "1" } : {}), ...(data ? { "Content-Type": "application/json", "Content-Length": data.length } : {}) } },
      (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString() }));
        res.on("error", reject);
      },
    );
    req.setTimeout(timeoutMs, () => req.destroy(new Error("timeout")));
    if (signal) {
      const stop = () => req.destroy(Object.assign(new Error("cancelled"), { cancelled: true }));
      if (signal.aborted) stop();
      else signal.addEventListener("abort", stop, { once: true });
      req.on("close", () => signal.removeEventListener("abort", stop));
    }
    // Whether it went on a kept-open connection: one the engine had just closed fails before the engine saw anything.
    req.on("error", (e) => reject(Object.assign(e, { reused: req.reusedSocket })));
    if (data) req.write(data);
    req.end();
  });

const NEVER_SENT = new Set(["ECONNREFUSED", "EADDRNOTAVAIL", "ENOTFOUND"]);
// The engine takes at most 64 MB in one call (scripts/agent-bridge.mjs) and cuts a bigger one off mid-way, which looked
// like "Dinoctor isn't open" (style_job with big files, bug L3). Said plainly before sending.
const MAX_BODY = 63 * 1024 * 1024;

export const api = async (method, route, body, timeoutMs = 120000, signal) => {
  if (body) {
    const size = Buffer.byteLength(JSON.stringify(body));
    if (size > MAX_BODY) throw new Error(`That's too much to send to Dinoctor at once (${Math.round(size / 1048576)} MB; 60 MB at most). Send fewer or smaller files, a few at a time.`);
  }
  let r;
  try {
    r = await once(method, route, body, timeoutMs, signal);
  } catch (e) {
    if (e.cancelled) throw new Error("Stopped, so nothing was spent or deleted.");
    // Only a read is safe to try again: a change, a voice or a picture that took too long may still be done (M5).
    if (e.message === "timeout") throw new Error(method === "GET" ? "Dinoctor took too long to answer, so check its window isn't busy and try again." : "Dinoctor took too long to answer, so this may or may not be done. Check first (get_project, or status for a job) before trying again.");
    // A kept-open connection the engine had just closed (ECONNRESET on a reused socket, Node's documented case) never
    // reached it, so that one is safe to send again too (review of a2638e1).
    const unsent = NEVER_SENT.has(e.code) || (e.reused && e.code === "ECONNRESET");
    if (method !== "GET" && !unsent) throw new Error("The connection to Dinoctor dropped while it was working on this, so it may have been done already. Check first (get_project, or status for a job) before trying again.");
    try {
      await new Promise((ok) => setTimeout(ok, 800));
      r = await once(method, route, body, timeoutMs);
    } catch {
      throw new Error(NOT_OPEN);
    }
  }
  let data;
  try {
    data = r.text ? JSON.parse(r.text) : {};
  } catch {
    data = { text: r.text };
  }
  if (r.status < 200 || r.status >= 300) throw new Error(data.error || `Dinoctor answered ${r.status}.`);
  return data;
};

// Asks the person in Dinoctor's own window before a step that spends money or deletes for good (scripts/approvals.mjs):
// the call waits for their Allow or Don't allow, up to 10 minutes. calls: every engine call the yes covers, as it will be
// sent ({ route, body }; a page step's route is "page:<tool>" and its body the args). Answers the token to send with each
// of them as `approval`, or throws a plain answer for Claude (nothing was spent).
// The same hash as the engine's (scripts/approvals.mjs callHash; tests/approval.test.mjs checks they agree): only the
// hash goes to the ask, never the call's body (a picture's data is megabytes: round 4 audit HIGH 1).
const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}` : JSON.stringify(v ?? null));
export const callHash = (route, body) => {
  const { approval: _approval, ...rest } = body && typeof body === "object" ? body : {};
  return createHash("sha256").update(`${route}\n${canonical(rest)}`).digest("hex");
};

// The same as the engine's (scripts/approvals.mjs factsOf; tests/approval.test.mjs checks they agree).
const PICTURE_PRICE = { "1k": 1.5, "2k": 2, "4k": 3 };
const PAID = { "/api/generate": "picture", "/api/generate/relight": "picture", "/api/generate/cutout": "cutout", "/api/speak/line": "line" };
export const factsOf = (route, body) => {
  const b = body && typeof body === "object" ? body : {};
  const kind = PAID[route];
  if (kind === "picture") return { quality: PICTURE_PRICE[b.quality] ? b.quality : "2k" };
  if (kind === "line") return { chars: String(b.text ?? "").length };
  return {};
};
export const askPerson = async ({ calls, what, service, count, price }) => {
  // With each hash, what the call spends (the engine builds the box from these and checks the body matches them).
  const sent = calls.map((c) => ({ route: c.route, hash: callHash(c.route, c.body), facts: factsOf(c.route, c.body) }));
  const out = await api("POST", "/api/approval/ask", { calls: sent, what, service, count, price }, 11 * 60 * 1000, toolCall.getStore());
  if (out.allowed && out.token) return out.token;
  if (out.why === "already asking") throw new Error("Dinoctor is already asking the person about this same step. Wait for that answer instead of asking again.");
  if (out.why === "refused") throw new Error("The person pressed Don't allow in Dinoctor, so nothing was spent or deleted. Don't ask again unless they bring it up.");
  if (out.why === "timeout") throw new Error("Nobody answered Dinoctor's Allow / Don't allow within 10 minutes (is its window open?), so nothing was spent or deleted. Ask the person in chat whether to try again.");
  throw new Error("Dinoctor couldn't ask the person, so nothing was spent or deleted.");
};

// Runs a tool inside the open Dinoctor window (src/picker/agent/).
export const page = async (tool, args = {}) => {
  const res = await api("POST", "/api/agent/call", { tool, args }, 11 * 60 * 1000).catch((e) => {
    throw e;
  });
  return res.value;
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Starts the app and waits for its window.
export const openApp = async () => {
  const now = await engineUp();
  if (now.page) return { opened: false, ready: true };
  // Started by the app itself (Dinoctor --mcp): open that same app, wherever it is installed (the Store's folder too).
  // The app's own Node setting is left out, or it would start as Node instead of opening its window.
  const own = process.env.DINOCTOR_APP;
  // A start that fails (the Microsoft Store's protected folder, a program security software holds) is said in plain
  // words: with no listener, its error stopped this whole connection (whole-app audit, 2026-12-13).
  let failed = null;
  const launch = (cmd, args, opts) => {
    const child = spawn(cmd, args, opts);
    child.on("error", (e) => (failed = e));
    child.unref();
  };
  if (own && existsSync(own)) {
    const bundle = process.platform === "darwin" ? own.match(/^(.*?\.app)\//)?.[1] : null;
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(ELECTRON_RUN_AS_NODE|DINOCTOR_APP|DINOCTOR_APP_ARGS|DINOCTOR_HOME)$/.test(key)));
    const args = (() => {
      try {
        return JSON.parse(process.env.DINOCTOR_APP_ARGS || "[]");
      } catch {
        return [];
      }
    })();
    if (bundle && !args.length) launch("open", [bundle], { detached: true, stdio: "ignore", env });
    else launch(own, args, { detached: true, stdio: "ignore", env, windowsHide: false });
  } else if (process.platform === "darwin") {
    const app = ["/Applications/Dinoctor.app", path.join(os.homedir(), "Applications", "Dinoctor.app")].find(existsSync);
    if (!app) throw new Error("Dinoctor isn't installed in Applications. Download it from dinoctor.com.");
    launch("open", [app], { detached: true, stdio: "ignore" });
  } else if (process.platform === "win32") {
    const exe = [path.join(process.env.LOCALAPPDATA || "", "Programs", "Dinoctor", "Dinoctor.exe"), path.join(process.env.ProgramFiles || "", "Dinoctor", "Dinoctor.exe")].find(existsSync);
    if (!exe) throw new Error("Dinoctor isn't installed. Download it from dinoctor.com or the Microsoft Store, then open it.");
    launch(exe, [], { detached: true, stdio: "ignore" });
  } else throw new Error("Open Dinoctor yourself, then try again.");
  for (let i = 0; i < 90; i++) {
    await sleep(1000);
    if (failed) throw new Error("Dinoctor couldn't be opened from here. Open it yourself (from the Start menu or Applications), then try again.");
    if ((await engineUp()).page) return { opened: true, ready: true };
  }
  throw new Error("Dinoctor is starting but its window isn't ready yet. Wait a little and call status.");
};
