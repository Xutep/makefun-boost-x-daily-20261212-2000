// Boost-X entry: validate and normalise POSTS.json, then copy the
// canonical list to the output directory. Deterministic, stdlib only,
// no network. The house reads POSTS.json from the repository itself;
// this program only has to finish cleanly with identical bytes twice.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type PostsFile = { posts: string[] };

const botDir: string = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Accept the address forms X hands out and fold each one to a single
// canonical shape, so the same post written two ways dedupes to one.
function canonical(raw: string): string {
  const text = raw.trim();
  const match = text.match(
    /^https?:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:i\/web\/status|([A-Za-z0-9_]+)\/status)\/(\d+)(?:[?#].*)?$/,
  );
  if (!match) return text;
  const handle = (match[1] ?? "i").toLowerCase();
  return `https://x.com/${handle}/status/${match[2]}`;
}

function loadPosts(): string[] {
  const path = join(botDir, "POSTS.json");
  if (!existsSync(path)) return [];
  const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
  const list: unknown =
    parsed !== null && typeof parsed === "object"
      ? (parsed as Partial<PostsFile>).posts
      : undefined;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const posts: string[] = [];
  for (const item of list) {
    if (typeof item !== "string") continue;
    const url = canonical(item);
    if (url.length === 0 || seen.has(url)) continue;
    seen.add(url);
    posts.push(url);
    if (posts.length === 4) break;
  }
  return posts;
}

const posts = loadPosts();
const payload = `${JSON.stringify({ posts }, null, 2)}\n`;

try {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "POSTS.json"), payload);
} catch {
  // Output directory unavailable (plain local run): stdout still
  // carries the canonical list, and the exit code stays 0.
}
process.stdout.write(payload);
