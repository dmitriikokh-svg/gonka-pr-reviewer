// Turning the files of a pull request into a numbered diff the model can
// point at, and knowing which lines it may comment on.

const ALWAYS_SKIP = [
  /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|poetry\.lock|Gemfile\.lock|composer\.lock|go\.sum|uv\.lock)$/,
  /\.min\.(js|css)$/,
  /\.(map|snap|svg|png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|eot|mp4|mov)$/i,
  /(^|\/)(dist|build|vendor|node_modules|\.next|coverage)\//,
  /(^|\/)[^/]*\.generated\.[^/]+$/,
];

// "docs/**" and "*.snap" style patterns → RegExp.
export function globToRegExp(glob) {
  const re = glob
    .trim()
    .replace(/[.+^${}()|[\]\\]/g, "\\$&")
    .replace(/\*\*\/?/g, "\u0000")
    .replace(/\*/g, "[^/]*")
    .replace(/\?/g, "[^/]")
    .replace(/\u0000/g, ".*");
  return new RegExp(glob.includes("/") ? `^${re}$` : `(^|/)${re}$`);
}

export function shouldSkip(path, extra = []) {
  return ALWAYS_SKIP.some((re) => re.test(path)) || extra.some((re) => re.test(path));
}

// Parse a unified-diff patch from the GitHub API. Every line that exists in
// the new version of the file (added or context) gets its new line number;
// those are the lines GitHub accepts review comments on (side RIGHT).
export function numberPatch(patch) {
  const out = [];
  const commentable = new Set();
  let newLine = 0;
  for (const raw of patch.split("\n")) {
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/);
    if (hunk) {
      newLine = Number(hunk[1]);
      out.push(raw);
      continue;
    }
    if (raw.startsWith("\\")) continue; // "\ No newline at end of file"
    const sign = raw[0];
    const text = raw.slice(1);
    if (sign === "-") {
      out.push(`     | - ${text}`);
    } else if (sign === "+" || sign === " " || raw === "") {
      commentable.add(newLine);
      out.push(`${String(newLine).padStart(4)} | ${sign === "+" ? "+" : " "} ${text}`);
      newLine++;
    }
  }
  return { text: out.join("\n"), commentable };
}

// Build the prompt diff from the PR's files, within a character budget.
export function buildDiff(files, { maxChars, exclude = [] }) {
  const parts = [];
  const lines = new Map(); // path → Set of commentable lines
  const skipped = [];
  let used = 0;
  let truncated = false;
  for (const f of files) {
    if (shouldSkip(f.filename, exclude)) {
      skipped.push(f.filename);
      continue;
    }
    if (!f.patch) {
      skipped.push(f.filename); // binary or too large for the API
      continue;
    }
    const { text, commentable } = numberPatch(f.patch);
    const header = `### ${f.filename} (${f.status}${f.previous_filename ? ` from ${f.previous_filename}` : ""}, +${f.additions} −${f.deletions})`;
    const block = `${header}\n${text}\n`;
    if (used + block.length > maxChars) {
      truncated = true;
      skipped.push(f.filename);
      continue;
    }
    parts.push(block);
    lines.set(f.filename, commentable);
    used += block.length;
  }
  return { text: parts.join("\n"), lines, skipped, truncated };
}
