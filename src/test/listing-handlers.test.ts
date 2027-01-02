import { describe, it, expect, vi, beforeEach } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import { buildOwnerMessage } from "@/lib/ownerSession";

type Row = Record<string, unknown>;

/** Tiny stand-in for the database client: records inserts/filters and answers from canned data. */
class FakeQuery {
  filters: Array<[string, unknown]> = [];
  inserted: Row | null = null;
  constructor(private table: string, private db: FakeDb) {}
  select() { return this; }
  insert(row: Row) { this.inserted = row; this.db.inserts.push({ table: this.table, row }); return this; }
  update() { return this; }
  delete() { return this; }
  eq(col: string, v: unknown) { this.filters.push([col, v]); return this; }
  neq() { return this; }
  in() { return this; }
  or() { return this; }
  not() { return this; }
  order() { return this; }
  limit() { return this; }
  async maybeSingle() { return this.db.answer(this.table, this, "one"); }
  async single() { return this.db.answer(this.table, this, "one"); }
  then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) {
    return Promise.resolve(this.db.answer(this.table, this, "many")).then(res, rej);
  }
}
class FakeDb {
  inserts: Array<{ table: string; row: Row }> = [];
  queries: FakeQuery[] = [];
  featuredCount = 0;
  ownedPartner: Row | null = null;
  partnersForWallet: Row[] = [];
  from(table: string) { const q = new FakeQuery(table, this); this.queries.push(q); return q; }
  answer(table: string, q: FakeQuery, mode: "one" | "many") {
    if (table === "partners" && q.inserted) return { data: { id: "new-partner-id" }, error: null };
    if (table === "partners" && mode === "one" && this.ownedPartner) return { data: this.ownedPartner, error: null };
    if (table === "partners" && mode === "many" && q.filters.some(([c]) => c === "wallet_address")) return { data: this.partnersForWallet, error: null };
    if (q.filters.length === 0 && table === "partners") return { data: null, error: null, count: this.featuredCount };
    return { data: null, error: null, count: this.featuredCount };
  }
}

let db: FakeDb;
const verify = vi.fn();
const claim = vi.fn();
const release = vi.fn();

vi.mock("@/lib/backend/supabase-admin", () => ({ adminClient: () => db }));
vi.mock("@/lib/backend/payment-verify", async (orig) => {
  const actual = await orig<typeof import("@/lib/backend/payment-verify")>();
  return { ...actual, verifyUsdcPayment: (...a: unknown[]) => verify(...a), claimPayment: (...a: unknown[]) => claim(...a), releasePayment: (...a: unknown[]) => release(...a) };
});

const { handle: submitListing } = await import("@/lib/backend/submit-listing");
const { handle: boostListing } = await import("@/lib/backend/boost-listing");
const { handle: myListings } = await import("@/lib/backend/my-listings");

const TX = "0x" + "ab".repeat(32);
const post = (body: unknown) =>
  new Request("http://x/api/submit-listing", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const listing = (categories: string[], extra: Row = {}) => ({
  type: "listing", tx_hash: TX, chain: "arc", wallet_address: "0x1111111111111111111111111111111111111111", tier: "standard",
  data: { company_name: "Probe", description: "d", website: "https://a.example", categories, region: "Global" }, ...extra,
});

beforeEach(() => {
  db = new FakeDb();
  verify.mockReset(); claim.mockReset(); release.mockReset();
  verify.mockResolvedValue({ ok: false, error: "RPC error: not found" });
  claim.mockResolvedValue({ ok: true });
});

describe("submit-listing accepts every category the form offers", () => {
  it.each(["Exchange", "Financial Services", "Infrastructure & DevTools", "Lending & Credit", "Merchant / Retail", "On / Off Ramp",
    "Payroll & Accounting", "Real Estate", "Staking & Yield", "Stablecoin Protocol", "Travel", "Payments", "Exchanges", "AI: payments"])(
    "%s passes validation (stops only at payment verification)", async (cat) => {
      const res = await submitListing(post(listing([cat])));
      expect(res.status).toBe(402); // got past validation, payment not found
      expect(verify).toHaveBeenCalled();
    });

  it("an unknown category is refused with a clear 400 before any payment is checked", async () => {
    const res = await submitListing(post(listing(["Bogus"])));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Invalid category: Bogus/);
    expect(verify).not.toHaveBeenCalled();
  });

  it("an agent listing with six categories can be updated", async () => {
    const cats = ["AI Agents", "AI: payments", "AI: search", "AI: trading", "AI: data", "AI: defi"];
    const res = await submitListing(post({ ...listing(cats), type: "update", data: { ...listing(cats).data, partner_id: "d281d350-9057-4f4e-b992-0373d9c2d3f3" } }));
    expect(res.status).toBe(402);
  });

  it("unreadable JSON is a 400, not a 500", async () => {
    expect((await submitListing(post("not json"))).status).toBe(400);
  });
});

describe("submit-listing records the payment and the owner correctly", () => {
  const SOL = "4RsopWwQuDLjNC4AdCd3Uzq7w58i9FoE69EgNTB3d4Be";

  it("keeps Solana payer case, passes amount and payer to the ledger", async () => {
    verify.mockResolvedValue({ ok: true, payer: SOL });
    const res = await submitListing(post(listing(["Payments"], { chain: "solana", tx_hash: "5".repeat(88) })));
    expect(res.status).toBe(200);
    const partner = db.inserts.find((i) => i.table === "partners")!.row;
    expect(partner["wallet_address"]).toBe(SOL);
    expect(claim).toHaveBeenCalledWith(expect.anything(), "solana", "5".repeat(88), "submit-listing:listing", { amountUsdc: 3, payer: SOL });
  });

  it("EVM payers are stored lowercase", async () => {
    verify.mockResolvedValue({ ok: true, payer: "0xAbCdEf1234567890aBcDeF1234567890abCDef12" });
    await submitListing(post(listing(["Payments"])));
    expect(db.inserts.find((i) => i.table === "partners")!.row["wallet_address"]).toBe("0xabcdef1234567890abcdef1234567890abcdef12");
  });

  it("a featured listing is refused, and the payment not consumed, when all slots are taken", async () => {
    verify.mockResolvedValue({ ok: true, payer: "0x" + "22".repeat(20) });
    db.featuredCount = 8;
    const res = await submitListing(post(listing(["Payments"], { tier: "featured" })));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/payment was not used/i);
    expect(claim).not.toHaveBeenCalled();
  });

  it("a featured listing goes through when a slot is free and records 28 USDC", async () => {
    verify.mockResolvedValue({ ok: true, payer: "0x" + "22".repeat(20) });
    db.featuredCount = 3;
    const res = await submitListing(post(listing(["Payments"], { tier: "featured" })));
    expect(res.status).toBe(200);
    expect(claim.mock.calls[0]![4]).toEqual({ amountUsdc: 28, payer: "0x" + "22".repeat(20) });
  });
});

describe("my-listings", () => {
  const account = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
  const req = (body: unknown) => new Request("http://x/api/my-listings", { method: "POST", body: JSON.stringify(body) });

  it("returns only the signing wallet's listings", async () => {
    db.partnersForWallet = [{ id: "a", name: "Mine" }];
    const message = buildOwnerMessage(account.address, new Date().toISOString());
    const signature = await account.signMessage({ message });
    const res = await myListings(req({ address: account.address, message, signature }));
    expect(res.status).toBe(200);
    expect((await res.json()).listings).toEqual([{ id: "a", name: "Mine" }]);
    const q = db.queries.find((x) => x.filters.some(([c]) => c === "wallet_address"))!;
    expect(q.filters).toContainEqual(["wallet_address", account.address.toLowerCase()]);
  });

  it("rejects a signature from another wallet, an expired message and a message for another wallet", async () => {
    const other = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
    const message = buildOwnerMessage(account.address, new Date().toISOString());
    const forged = await other.signMessage({ message });
    expect((await myListings(req({ address: account.address, message, signature: forged }))).status).toBe(401);

    const old = buildOwnerMessage(account.address, new Date(Date.now() - 2 * 3600_000).toISOString());
    expect((await myListings(req({ address: account.address, message: old, signature: await account.signMessage({ message: old }) }))).status).toBe(401);

    const forOther = buildOwnerMessage(other.address, new Date().toISOString());
    expect((await myListings(req({ address: account.address, message: forOther, signature: await other.signMessage({ message: forOther }) }))).status).toBe(400);
    expect(db.queries.filter((x) => x.filters.some(([c]) => c === "wallet_address"))).toHaveLength(0);
  });

  it("refuses GET and garbage bodies", async () => {
    expect((await myListings(new Request("http://x", { method: "GET" }))).status).toBe(405);
    expect((await myListings(new Request("http://x", { method: "POST", body: "nope" }))).status).toBe(400);
  });
});

describe("boost-listing only spends a payment for the wallet that made it", () => {
  const payer = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
  const stranger = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
  const id = "d281d350-9057-4f4e-b992-0373d9c2d3f3";
  const boost = (wallet: string, proof: Row = {}) =>
    boostListing(new Request("http://x/api/boost-listing", {
      method: "POST", body: JSON.stringify({ partner_id: id, wallet_address: wallet, payment_tx: TX, chain: "arc", ...proof }),
    }));
  const sign = async (signer: typeof payer, claimed = signer.address, at = Date.now()) => {
    const message = buildOwnerMessage(claimed, new Date(at).toISOString());
    return { message, signature: await signer.signMessage({ message }) };
  };

  beforeEach(() => {
    verify.mockResolvedValue({ ok: true, payer: payer.address });
    db.ownedPartner = { id, wallet_address: payer.address.toLowerCase(), featured: false, boosted_until: null };
  });

  it("refuses someone who only knows the payment: unsigned, forged, expired or signed by another wallet", async () => {
    expect((await boost(payer.address)).status).toBe(401);
    expect((await boost(payer.address, await sign(stranger, payer.address))).status).toBe(401);
    expect((await boost(payer.address, await sign(payer, payer.address, Date.now() - 2 * 3600_000))).status).toBe(401);
    expect((await boost(stranger.address, await sign(stranger))).status).toBe(403);
    expect(claim).not.toHaveBeenCalled();
    expect(db.inserts).toHaveLength(0);
  });

  it("applies the boost for the wallet that paid", async () => {
    const res = await boost(payer.address, await sign(payer));
    expect(res.status).toBe(200);
    expect(claim).toHaveBeenCalledTimes(1);
  });
});
