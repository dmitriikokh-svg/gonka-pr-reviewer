// Calling an OpenAI-compatible Gonka broker, with fallbacks when a model is busy.

let useExtras = true; // JSON mode + reasoning off; dropped once if the broker rejects them

export async function chat({ baseUrl, apiKey, models, messages, maxTokens = 4000, timeoutMs = 240_000, rounds = 3, log = console.log }) {
  let idx = 0;
  let round = 1;
  for (;;) {
    const model = models[idx];
    const body = { model, messages, temperature: 0.2, max_tokens: maxTokens };
    if (useExtras) {
      body.response_format = { type: "json_object" };
      body.chat_template_kwargs = { enable_thinking: false, thinking: false };
    }
    const started = Date.now();
    let res;
    try {
      res = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(timeoutMs),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
      });
    } catch (e) {
      throw new Error(e.name === "TimeoutError" ? `${model} did not answer within ${timeoutMs / 1000}s` : `cannot reach ${baseUrl}: ${e.message}`);
    }
    if (res.ok) {
      const data = await res.json();
      return { content: data.choices?.[0]?.message?.content ?? "", usage: data.usage ?? null, model, ms: Date.now() - started };
    }
    const detail = (await res.text().catch(() => "")).slice(0, 400);
    let code = "";
    let message = detail;
    try {
      ({ code = "", message = detail } = JSON.parse(detail)?.error ?? {});
    } catch {}
    if ((res.status === 400 || res.status === 422) && useExtras) {
      log(`broker rejected JSON mode / thinking switch (${res.status}); retrying without them`);
      useExtras = false;
      continue;
    }
    const busy = (res.status === 429 && code === "model_concurrency") || [502, 503, 504].includes(res.status);
    if (busy && idx < models.length - 1) {
      idx++;
      log(`${model} is busy (${res.status}); trying ${models[idx]}`);
      continue;
    }
    if (busy && round < rounds) {
      round++;
      idx = 0;
      const wait = Math.min(Math.max(Number(res.headers.get("retry-after")) || 10, 5), 60);
      log(`every model is busy; waiting ${wait}s (round ${round} of ${rounds})`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    const first = String(message).split(/(?<=\.)\s/)[0];
    throw new Error(`${model} answered ${res.status}: ${first}`);
  }
}

// Models sometimes wrap JSON in ```json fences or prefix it with <think> blocks.
export function parseJsonReply(text) {
  if (typeof text !== "string") return null;
  const clean = text.replace(/<think>[\s\S]*?<\/think>/g, "");
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(clean.slice(start, end + 1));
  } catch {
    return null;
  }
}
