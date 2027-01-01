import { beforeEach, describe, expect, it, vi } from "vitest";

const OWNER = "0x13fa78ab20762c8f49b58d44dbc177a2adb94d7c";
const STRANGER = "0x1111111111111111111111111111111111111111";
const PARTNER = "11111111-1111-4111-8111-111111111111";
const TX = `0x${"b".repeat(64)}`;

type Row = Record<string, unknown>;

/** In-memory database stand-in; used_payments enforces its unique (chain, tx_hash) key. */
function fakeDb(tables: Record<string, Row[]>) {
  return {
    from(name: string) {
      const rows = (tables[name] ??= []);
      const filters: ((r: Row) => boolean)[] = [];
      let patch: Row | null = null;
      const q = {
        select: () => q,
        update: (p: Row) => ((patch = p), q),
        eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
        maybeSingle: async () => ({ data: rows.find((r) => filters.every((f) => f(r))) ?? null, error: null }),
        insert: async (r: Row) => {
          if (name === "used_payments" && rows.some((x) => x["chain"] === r["chain"] && x["tx_hash"] === r["tx_hash"]))
            return { error: { code: "23505", message: "duplicate" } };
          rows.push(r);
          return { error: null };
        },
        then: (done: (v: { error: null }) => void) => {
          if (patch) for (const r of rows) if (filters.every((f) => f(r))) Object.assign(r, patch);
          done({ error: null });
        },
      };
      return q;
    },
  };
}

const mocks = vi.hoisted(() => ({ db: null as unknown, verify: vi.fn() }));
vi.mock("@/lib/backend/supabase-admin", () => ({ adminClient: () => mocks.db }));
vi.mock("@/lib/backend/payment-verify", async (original) => ({
  ...(await original<typeof import("@/lib/backend/payment-verify")>()),
  verifyUsdcPayment: mocks.verify,
}));

async function edit(tables: Record<string, Row[]>) {
  mocks.db = fakeDb(tables);
  const { handle } = await import("@/lib/backend/submit-listing");
  const res = await handle(
    new Request("https://usdc.directory/api/submit-listing", {
      method: "POST",
      body: JSON.stringify({
        type: "update", tx_hash: TX, chain: "arc", wallet_address: OWNER,
        data: { partner_id: PARTNER, company_name: "Acme", description: "New text" },
      }),
    }),
  );
  return { status: res.status, body: await res.json() };
}
const listing = (payment_status: string): Row => ({ id: PARTNER, wallet_address: OWNER, payment_status, description: "Old" });

describe("paid listing edits", () => {
  beforeEach(() => mocks.verify.mockReset());

  it("gives a stranger the same answer for hidden, published and missing listings, without using the payment", async () => {
    mocks.verify.mockResolvedValue({ ok: true, payer: STRANGER });
    const missing = await edit({ partners: [] });
    expect(missing.status).toBe(403);
    for (const status of ["rejected", "confirmed"]) {
      const tables: Record<string, Row[]> = { partners: [listing(status)] };
      expect(await edit(tables)).toEqual(missing);
      expect(tables["used_payments"] ?? []).toHaveLength(0);
      expect(tables["partners"]![0]!["description"]).toBe("Old");
    }
  });

  it("lets the owner edit, and records the payment and the 1 USDC amount", async () => {
    mocks.verify.mockResolvedValue({ ok: true, payer: OWNER });
    const tables: Record<string, Row[]> = { partners: [listing("confirmed")] };
    expect((await edit(tables)).status).toBe(200);
    expect(tables["partners"]![0]!["description"]).toBe("New text");
    expect(tables["used_payments"]).toMatchObject([{ chain: "arc", tx_hash: TX }]);
    expect(tables["submissions"]).toMatchObject([{ payment_amount: 1, partner_id: PARTNER }]);
  });

  it("refuses a payment already used for another paid action", async () => {
    mocks.verify.mockResolvedValue({ ok: true, payer: OWNER });
    const tables = { partners: [listing("confirmed")], used_payments: [{ chain: "arc", tx_hash: TX, feature: "boost-listing" }] };
    expect((await edit(tables)).status).toBe(409);
    expect(tables.partners[0]!["description"]).toBe("Old");
  });
});
