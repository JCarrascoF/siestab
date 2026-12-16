import { readFileSync, writeFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const pkg = JSON.parse(readFileSync("package.json", "utf8"));

function normalizeRepoUrl(rawUrl) {
  if (!rawUrl) return "";
  return rawUrl.replace(/^git\+/, "").replace(/\.git$/, "").replace(/\/$/, "");
}

function readmeToAmoDescription(markdown) {
  // Drop the top HTML banner (logo, badges, language links) up to the first `---`.
  const hrIndex = markdown.search(/^---\s*$/m);
  let body = hrIndex !== -1 ? markdown.slice(hrIndex + 3) : markdown;

  // Omit developer build sections on AMO while keeping overview, features, and license.
  body = body.replace(
    /^## (?:Build Requirements|Requisitos y Build)[\s\S]*?(?=^## (?:License|Licencia)\b)/m,
    ""
  );

  // Convert Markdown syntax to clean plain text accepted by AMO's description field.
  body = body
    .replace(/^#{1,6}\s+(.+)$/gm, "\n$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s*-\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return body;
}

const repoUrl = normalizeRepoUrl(pkg.repository?.url || manifest.homepage_url);
const releaseNotes = (process.env.RELEASE_NOTES || "").trim();

const metadata = {
  default_locale: "en-US",
  categories: {
    firefox: ["tabs"],
    android: ["tabs"],
  },
  summary: {
    "en-US": manifest.description,
  },
  description: {
    "en-US": readmeToAmoDescription(readFileSync("README.en.md", "utf8")),
    es: readmeToAmoDescription(readFileSync("README.md", "utf8")),
  },
  ...(repoUrl
    ? {
        homepage: { "en-US": repoUrl },
        support_url: { "en-US": `${repoUrl}/issues` },
      }
    : {}),
  version: {
    license: pkg.license,
    ...(releaseNotes
      ? { release_notes: { "en-US": releaseNotes } }
      : {}),
  },
};

const outPath = process.argv[2] || "amo-metadata.json";
writeFileSync(outPath, `${JSON.stringify(metadata, null, 2)}\n`, "utf8");
console.log(`✓ Generated ${outPath}`);
