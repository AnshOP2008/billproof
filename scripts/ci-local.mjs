/**
 * Runs the same jobs as .github/workflows/ci.yml on this machine, in order, and stops at the
 * first failure. The secret scan needs Docker; pass --skip-secrets to run without it.
 */
import { spawnSync } from "node:child_process";
import process from "node:process";

const repoPath = process.cwd();
/** npm is a .cmd shim on Windows, which Node only starts through a shell. */
const npmNeedsShell = process.platform === "win32";
const skipSecrets = process.argv.includes("--skip-secrets");

const jobs = [
  { name: "check", command: "npm", args: ["run", "check"] },
  { name: "audit", command: "npm", args: ["audit", "--audit-level=high"] },
  { name: "e2e", command: "npm", args: ["run", "e2e"] },
];

if (!skipSecrets) {
  jobs.push({
    name: "secrets",
    command: "docker",
    args: [
      "run",
      "--rm",
      "-v",
      `${repoPath}:/repo`,
      "ghcr.io/gitleaks/gitleaks:latest",
      "git",
      "/repo",
      "--no-banner",
    ],
  });
}

for (const job of jobs) {
  process.stdout.write(`\n=== ${job.name} ===\n`);
  const result = spawnSync(job.command, job.args, {
    stdio: "inherit",
    shell: job.command === "npm" && npmNeedsShell,
  });
  if (result.error !== undefined || result.status !== 0) {
    process.stderr.write(`\nJob "${job.name}" failed.\n`);
    process.exit(result.status ?? 1);
  }
}
process.stdout.write("\nAll local CI jobs passed.\n");
