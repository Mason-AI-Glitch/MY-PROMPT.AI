export function extractJsonObject(text: string): string | null {
  const first = text.indexOf("{");
  const last = text.lastIndexOf("}");
  if (first === -1 || last === -1 || last <= first) return null;
  return text.slice(first, last + 1);
}

export function safeJsonParse(text: string): { ok: true; value: unknown } | { ok: false; error: string } {
  const raw = extractJsonObject(text) ?? text;
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown JSON parse error";
    return { ok: false, error: msg };
  }
}

