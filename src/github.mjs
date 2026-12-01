// A small GitHub REST client: just what the reviewer needs.

export function github(token, apiUrl = process.env.GITHUB_API_URL || "https://api.github.com") {
  async function call(method, path, body) {
    const res = await fetch(`${apiUrl}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "gonka-pr-reviewer",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {}
    if (!res.ok) {
      const err = new Error(`GitHub ${method} ${path} → ${res.status}: ${data?.message ?? text.slice(0, 200)}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  return {
    // All files of a PR, up to the API's limit of 3,000.
    async prFiles(repo, number) {
      const files = [];
      for (let page = 1; page <= 30; page++) {
        const batch = await call("GET", `/repos/${repo}/pulls/${number}/files?per_page=100&page=${page}`);
        files.push(...batch);
        if (batch.length < 100) break;
      }
      return files;
    },
    reviews: (repo, number) => call("GET", `/repos/${repo}/pulls/${number}/reviews?per_page=100`),
    review: (repo, number, review) => call("POST", `/repos/${repo}/pulls/${number}/reviews`, review),
  };
}
