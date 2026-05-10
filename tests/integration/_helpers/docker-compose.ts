import { execFileSync } from "node:child_process";

const composeFile = process.env.ITEST_COMPOSE_FILE ?? "infra/docker-compose.test.yml";

function run(args: string[]) {
  return execFileSync("docker", ["compose", "-f", composeFile, ...args], {
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8"
  });
}

export function dockerDown(service?: string) {
  if (service) run(["stop", service]);
  else run(["down", "-v"]);
}

export function dockerUp() {
  run(["up", "-d"]);
}

export function dockerStart(service: string) {
  run(["start", service]);
}

export function dockerStop(service: string) {
  run(["stop", service]);
}

