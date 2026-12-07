import { execFileSync } from "node:child_process";

export function resolveSicenCommit() {
  const fromEnv = String(
    process.env.SICEN_GIT_COMMIT || process.env.GIT_COMMIT || ""
  ).trim();
  if (fromEnv) return fromEnv;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "unknown";
  }
}
