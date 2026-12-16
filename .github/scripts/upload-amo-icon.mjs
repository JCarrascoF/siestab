import { readFileSync } from "node:fs";
import { createAmoJwt, getAmoConfig } from "./amo-auth.mjs";

const iconPath = process.argv[2];
if (!iconPath) {
  throw new Error("Usage: node upload-amo-icon.mjs <path-to-png>");
}

const { issuer, secret, guid } = getAmoConfig();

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
