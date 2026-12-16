import { describe, it, expect } from "vitest";
import { wantsEventStream, toolAnnotations, toolTitle } from "./mcp-http";

describe("mcp http helpers", () => {
  it("detects requests for the server-to-client stream", () => {
    expect(wantsEventStream("text/event-stream")).toBe(true);
    expect(wantsEventStream("application/json, text/event-stream")).toBe(true);
    expect(wantsEventStream("text/event-stream;q=0.9")).toBe(true);
  });
  it("does not treat ordinary info requests as stream requests", () => {
    expect(wantsEventStream(null)).toBe(false);
    expect(wantsEventStream("*/*")).toBe(false);
    expect(wantsEventStream("text/html,application/xhtml+xml")).toBe(false);
    expect(wantsEventStream("application/json")).toBe(false);
  });
  it("marks read tools read-only and paid writes not", () => {
    expect(toolAnnotations("list_agents").readOnlyHint).toBe(true);
    expect(toolAnnotations("search_merchants").readOnlyHint).toBe(true);
    expect(toolAnnotations("self_list").readOnlyHint).toBe(false);
    expect(toolAnnotations("boost").readOnlyHint).toBe(false);
  });
  it("makes readable titles", () => {
    expect(toolTitle("search_agents")).toBe("Search Agents");
  });
});
