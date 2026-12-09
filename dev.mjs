import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const nodeBin = process.execPath;
const serverDir = path.join(__dirname, "server");
const clientDir = path.join(__dirname, "client");
const viteBin = path.join(clientDir, "node_modules", "vite", "bin", "vite.js");

console.log("\x1b[36m[CRM Dev Server]\x1b[0m Launching API (:5000) and Web Client (:5173)...\n");

function spawnWorker(prefix, colorCode, command, args, cwd) {
  const proc = spawn(command, args, {
    cwd,
    stdio: ["inherit", "pipe", "pipe"],
    env: { ...process.env, FORCE_COLOR: "true" },
  });

  const prefixTag = `\x1b[${colorCode}m[${prefix}]\x1b[0m`;

  proc.stdout?.on("data", (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line) console.log(`${prefixTag} ${line}`);
    }
  });

  proc.stderr?.on("data", (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line) console.error(`${prefixTag} ${line}`);
    }
  });

  proc.on("error", (err) => {
    console.error(`${prefixTag} Failed to start process: ${err.message}`);
  });

  proc.on("exit", (code, signal) => {
    console.log(`${prefixTag} Process exited (${code !== null ? `code ${code}` : `signal ${signal}`})`);
  });

  return proc;
}

const apiProc = spawnWorker("api", "34", nodeBin, ["--watch", "src/index.js"], serverDir);
const webProc = spawnWorker("web", "32", nodeBin, [viteBin], clientDir);

function shutdown() {
  console.log("\n\x1b[36m[CRM Dev Server]\x1b[0m Stopping services...");
  try { apiProc.kill(); } catch (_) {}
  try { webProc.kill(); } catch (_) {}
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
