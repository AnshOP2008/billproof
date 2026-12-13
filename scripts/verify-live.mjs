/**
 * Light smoke test of a deployed site, run after every deploy:
 *   node scripts/verify-live.mjs https://bill-proof.vercel.app
 * It never calls an AI model or uploads a receipt, so it costs no quota. Exits 1 on any failure.
 */
const site = (process.argv[2] ?? "https://bill-proof.vercel.app").replace(/\/$/, "");
const results = [];

function check(name, passed, detail = "") {
  results.push({ name, passed, detail });
}

async function request(path, init) {
  return fetch(`${site}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
    ...init,
  });
}

const postJson = (path, body, headers = {}) =>
  request(path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });

const home = await request("/");
const html = await home.text();
check("home page answers 200", home.status === 200, String(home.status));
check("home page names the app", html.includes("BillProof"));
const pageHeaders = home.headers;
check(
  "CSP forbids framing",
  (pageHeaders.get("content-security-policy") ?? "").includes("frame-ancestors 'none'"),
);
check(
  "HSTS with preload",
  (pageHeaders.get("strict-transport-security") ?? "").includes("preload"),
);
check("nosniff", pageHeaders.get("x-content-type-options") === "nosniff");
check("referrer policy", pageHeaders.get("referrer-policy") === "strict-origin-when-cross-origin");
check("no framework banner", pageHeaders.get("x-powered-by") === null);
check(
  "microphone allowed for this site only (voice questions)",
  pageHeaders.get("permissions-policy") === "camera=(self), microphone=(self), geolocation=()",
);

const missing = await request("/no-such-page");
check(
  "unknown address gives a friendly 404",
  missing.status === 404 && (await missing.text()).includes("Page not found"),
  String(missing.status),
);

const securityTxt = await request("/.well-known/security.txt");
check(
  "security.txt published",
  securityTxt.status === 200 && (await securityTxt.text()).includes("Contact:"),
);

const manifest = await request("/manifest.webmanifest");
check(
  "installable app manifest",
  manifest.status === 200 && (await manifest.text()).includes("BillProof"),
  String(manifest.status),
);

for (const route of ["/api/extract", "/api/ask", "/api/policy"]) {
  const response = await postJson(route, {});
  check(
    `${route} rejects malformed input with 400`,
    response.status === 400,
    String(response.status),
  );
  check(`${route} reply is never cached`, response.headers.get("cache-control") === "no-store");
  check(
    `${route} reply has a locked-down CSP`,
    (response.headers.get("content-security-policy") ?? "").startsWith("default-src 'none'"),
  );
}

const forged = await postJson("/api/telegram/webhook", { update_id: 1 });
check(
  "Telegram webhook refuses calls without its secret",
  forged.status === 401,
  String(forged.status),
);

const malformed = await postJson("/api/telegram/result", { code: "bad" });
check(
  "Telegram reply refuses a malformed summary",
  malformed.status === 400,
  String(malformed.status),
);
const unpaired = await postJson("/api/telegram/result", {
  code: "ZZZZ22",
  merchant: null,
  date: null,
  amount: null,
  currency: null,
  counted: false,
  note: null,
});
check("Telegram reply needs a paired code", unpaired.status === 404, String(unpaired.status));

const sample = await request("/samples/manifest.json");
check("sample trip is served", sample.status === 200);
const sampleZip = await request("/samples/billproof-sample-receipts.zip");
check("sample receipts download", sampleZip.status === 200, String(sampleZip.status));

for (const result of results) {
  const detail = result.passed ? "" : " (" + result.detail + ")";
  console.info(`${result.passed ? "PASS" : "FAIL"}  ${result.name}${detail}`);
}
const failed = results.filter((result) => !result.passed).length;
console.info(`\n${results.length - failed} of ${results.length} checks passed on ${site}`);
process.exitCode = failed === 0 ? 0 : 1;
