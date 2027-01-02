import { privateKeyToAccount } from "viem/accounts";
import { buildOwnerMessage } from "@/lib/ownerSession";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createAdminSessionToken,
  issueAdminSession,
  revokeAdminSessions,
  verifyAdminSession,
} from "../../supabase/functions/_shared/admin-session";

const OWNER = "0x13FA78ab20762c8F49B58D44DBc177a2Adb94D7c";
const PARTNER = "11111111-1111-4111-8111-111111111111";
const SECRET = "test-secret-0123456789abcdef0123456789abcdef";

type Row = Record<string, unknown>;

/** Small in-memory stand-in for the database client. */
function fakeDb(tables: Record<string, Row[]>) {
  const from = (name: string) => {
    const filters: ((r: Row) => boolean)[] = [];
    let remove = false;
    const rows = () => (tables[name] ??= []);
    const hits = () => rows().filter((r) => filters.every((f) => f(r)));
    const q = {
      select: () => q,
      delete: () => ((remove = true), q),
      eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), q),
      in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), q),
      lt: (k: string, v: string) => (filters.push((r) => String(r[k]) < v), q),
      insert: async (r: Row) => (rows().push(r), { error: null }),
      maybeSingle: async () => ({ data: hits()[0] ?? null, error: null }),
      then: (done: (v: { error: null }) => void) => {
        if (remove) {
          const gone = hits();
          tables[name] = rows().filter((r) => !gone.includes(r));
        }
        done({ error: null });
      },
    };
    return q;
  };
  return { from };
}

describe("admin sign-out", () => {
  it("cancels a copied pass before its 8 hours are up", async () => {
    const db = fakeDb({});
    const { token } = await issueAdminSession(db, SECRET, OWNER);
    expect(await verifyAdminSession(db, SECRET, token, OWNER)).toBe(true);
    await revokeAdminSessions(db, OWNER);
    expect(await verifyAdminSession(db, SECRET, token, OWNER)).toBe(false);
  });

  it("refuses a correctly signed pass that was never recorded", async () => {
    const { token } = await createAdminSessionToken(SECRET, OWNER);
    expect(await verifyAdminSession(fakeDb({}), SECRET, token, OWNER)).toBe(false);
  });
});

const mocks = vi.hoisted(() => ({ db: null as unknown, verify: vi.fn() }));
vi.mock("@/lib/backend/supabase-admin", () => ({ adminClient: () => mocks.db }));
vi.mock("@/lib/backend/payment-verify", async (original) => ({
  ...(await original<typeof import("@/lib/backend/payment-verify")>()),
  verifyUsdcPayment: mocks.verify,
}));

describe("boost does not reveal unpublished listings", () => {
  const payer = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
  const boost = async (listings: Row[]) => {
    mocks.db = fakeDb({ partners: listings });
    const { handle } = await import("@/lib/backend/boost-listing");
    const message = buildOwnerMessage(payer.address, new Date().toISOString());
    const signature = await payer.signMessage({ message });
    const res = await handle(
      new Request("https://usdc.directory/api/boost-listing", {
        method: "POST",
        body: JSON.stringify({ partner_id: PARTNER, wallet_address: payer.address, payment_tx: `0x${"a".repeat(64)}`, message, signature }),
      }),
    );
    return { status: res.status, body: await res.json() };
  };
  const hidden = { id: PARTNER, wallet_address: payer.address.toLowerCase(), payment_status: "pending" };

  beforeEach(() => mocks.verify.mockReset());

  it("answers the same without a valid payment", async () => {
    mocks.verify.mockResolvedValue({ ok: false, error: "Transaction not successful" });
    const missing = await boost([]);
    expect(missing.status).toBe(402);
    expect(await boost([hidden])).toEqual(missing);
  });

  it("answers the same with a valid payment", async () => {
    mocks.verify.mockResolvedValue({ ok: true, payer: payer.address });
    const missing = await boost([]);
    expect(missing.status).toBe(403);
    expect(await boost([hidden])).toEqual(missing);
  });
});
