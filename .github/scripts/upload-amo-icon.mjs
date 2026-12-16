import { createHmac, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const issuer = process.env.WEB_EXT_API_KEY;
const secret = process.env.WEB_EXT_API_SECRET;
const iconPath = process.argv[2];

if (!issuer || !secret) {
  throw new Error("Missing WEB_EXT_API_KEY or WEB_EXT_API_SECRET");
}
if (!iconPath) {
  throw new Error("Usage: node upload-amo-icon.mjs <path-to-png>");
}

const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const guid = manifest.browser_specific_settings?.gecko?.id;
if (!guid) {
  throw new Error("Missing browser_specific_settings.gecko.id in manifest.json");
}

function createAmoJwt(apiKey, apiSecret) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: apiKey,
      jti: randomBytes(16).toString("hex"),
      iat: now,
      exp: now + 300,
    })
  ).toString("base64url");
  const signature = createHmac("sha256", apiSecret)
    .update(`${header}.${payload}`)
    .digest("base64url");
  return `${header}.${payload}.${signature}`;
}

const form = new FormData();
form.append("icon", new Blob([readFileSync(iconPath)], { type: "image/png" }), "logo-128.png");

const url = `https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(guid)}/`;
const response = await fetch(url, {
  method: "PATCH",
  headers: {
    Authorization: `JWT ${createAmoJwt(issuer, secret)}`,
  },
  body: form,
});

if (!response.ok) {
  const body = await response.text();
  throw new Error(`AMO icon upload failed (${response.status}): ${body}`);
}

console.log(`✓ Uploaded AMO listing icon for ${guid}`);
