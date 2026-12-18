import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { deployedCatalog, publish, site } from "./publish.mjs";

const args = process.argv.slice(2);
const deploy = args.includes("--publish");
const bootstrap = args.includes("--bootstrap");
const check = args.includes("--check");
if (
  args.some((arg) => !["--publish", "--bootstrap", "--check"].includes(arg)) ||
  (check && (deploy || bootstrap))
) {
  throw new Error("Use --check for a mounted catalog, or [--bootstrap] [--publish].");
}
const token = process.env.SWA_CLI_DEPLOYMENT_TOKEN;
delete process.env.SWA_CLI_DEPLOYMENT_TOKEN;
if (deploy && !token) throw new Error("The deployment token is missing.");

const file = resolve("artifacts/catalog.json");
const output = resolve("artifacts/web");

async function run() {
  let previous;
  if (!check) {
    previous = await deployedCatalog(bootstrap);
    if (previous) writeFileSync(file, previous, { flag: "wx" });
    execFileSync(
      "dotnet",
      ["sync/RhinoPackages.Sync.dll", file, ...(bootstrap ? ["--bootstrap"] : [])],
      { stdio: "inherit" },
    );
  }
  execFileSync(process.execPath, ["--run", "build"], { cwd: "web", stdio: "inherit" });
  if (!deploy) return;
  await publish(previous, readFileSync(file), () => {
    execFileSync("StaticSitesClient", [], {
      cwd: resolve("artifacts"),
      stdio: "inherit",
      env: {
        ...process.env,
        DEPLOYMENT_PROVIDER: "SwaCli",
        DEPLOYMENT_ACTION: "upload",
        DEPLOYMENT_TOKEN: token,
        SKIP_APP_BUILD: "true",
        SKIP_API_BUILD: "true",
        REPOSITORY_BASE: output,
        APP_LOCATION: output,
        CONFIG_FILE_LOCATION: output,
      },
    });
  });
  console.log("Verified production catalog.");
}
try {
  await run();
} catch (error) {
  if (deploy) {
    const status = await fetch(site, { signal: AbortSignal.timeout(15000) })
      .then((r) => r.status)
      .catch(() => "unreachable");
    console.error("Production homepage after failed job: " + status);
  }
  console.error(error.message);
  process.exitCode = 1;
}
