import { spawn, type ChildProcess } from "node:child_process";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

if (process.env.NODE_ENV === "production") {
  console.error("dev:full refuses to run in production.");
  process.exit(1);
}

const children: ChildProcess[] = [];

function start(name: string, command: string, args: string[]) {
  const child = spawn(command, args, {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "development" },
  });
  children.push(child);
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    console.log(`${name} exited`, { code, signal });
    shutdown(code ?? 0);
  });
}

let shuttingDown = false;
function shutdown(code = 0) {
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  process.exit(code);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

start("next-dev", "npm", ["run", "dev"]);
start("scenario-worker-dev", "npm", ["run", "scenario-worker:dev"]);
