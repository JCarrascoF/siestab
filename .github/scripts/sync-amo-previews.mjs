import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { createAmoJwt, getAmoConfig } from "./amo-auth.mjs";

const imagePaths = process.argv.slice(2);
if (imagePaths.length === 0) {
  throw new Error("Usage: node sync-amo-previews.mjs <png1> [png2 ...]");
}

const { issuer, secret, guid } = getAmoConfig();
const baseUrl = `https://addons.mozilla.org/api/v5/addons/addon/${encodeURIComponent(guid)}/previews/`;

const listRes = await fetch(baseUrl, {
  headers: { Authorization: `JWT ${createAmoJwt(issuer, secret)}` },
});
if (!listRes.ok) {
  throw new Error(`Failed to list AMO previews (${listRes.status}): ${await listRes.text()}`);
}

const existing = await listRes.json();
const oldPreviews = Array.isArray(existing) ? existing : existing.results || [];

// Upload new previews first so a failed POST never leaves the listing without screenshots.
for (let i = 0; i < imagePaths.length; i++) {
  const filePath = imagePaths[i];
  const form = new FormData();
  form.append("image", new Blob([readFileSync(filePath)], { type: "image/png" }), basename(filePath));
  form.append("position", String(i));

  const postRes = await fetch(baseUrl, {
    method: "POST",
    headers: { Authorization: `JWT ${createAmoJwt(issuer, secret)}` },
    body: form,
  });
  if (!postRes.ok) {
    throw new Error(`Failed to upload AMO preview ${filePath} (${postRes.status}): ${await postRes.text()}`);
  }
}

for (const preview of oldPreviews) {
  const delRes = await fetch(`${baseUrl}${preview.id}/`, {
    method: "DELETE",
    headers: { Authorization: `JWT ${createAmoJwt(issuer, secret)}` },
  });
  if (!delRes.ok) {
    throw new Error(`Failed to delete AMO preview ${preview.id} (${delRes.status}): ${await delRes.text()}`);
  }
}

console.log(`✓ Synced ${imagePaths.length} AMO preview(s) for ${guid}`);
