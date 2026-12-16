// Pure helpers for the MCP HTTP transport (kept free of remote imports so vitest can run them).

/**
 * Streamable HTTP: a client opens the optional server-to-client stream with
 * `GET` and `Accept: text/event-stream`. A server that offers no stream must
 * answer that request with 405 instead of an unrelated 200 body.
 */
export function wantsEventStream(accept: string | null | undefined): boolean {
  return /(^|[\s,;])text\/event-stream(\s*[;,]|\s*$)/i.test(accept ?? "");
}

const WRITE_ROUTES = new Set(["self_list", "boost"]);

export function toolTitle(name: string): string {
  return name.split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Behaviour hints for MCP clients: reads are read-only; self-list and boost create state and cost money. */
export function toolAnnotations(route: string) {
  return WRITE_ROUTES.has(route)
    ? { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false }
    : { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
}
