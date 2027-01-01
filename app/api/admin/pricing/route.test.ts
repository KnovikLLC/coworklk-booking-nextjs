import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createSupabaseMock } from "@/test/helpers/supabase-mock";

const requireStaff = vi.fn();
const getZohoClient = vi.fn();
let db: ReturnType<typeof createSupabaseMock>;

vi.mock("@/lib/auth/require-staff", () => ({ requireStaff: () => requireStaff() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/zoho/client", () => ({ getZohoClient: () => getZohoClient() }));

import { GET, POST } from "@/app/api/admin/pricing/route";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

function post(body: Record<string, unknown> = {}) {
  return POST(
    new NextRequest("http://localhost/api/admin/pricing", {
      method: "POST",
      body: JSON.stringify({
        zoho_item_id: "123",
        new_price: 599,
        rows: [{ pricing_id: A, old_price: 490 }],
        ...body,
      }),
    })
  );
}

function fakeZoho() {
  const item: Record<string, unknown> = { item_id: "123", name: "Hot Desk", rate: 490, tax_id: "t1" };
  const zoho = {
    get: vi.fn(async () => ({ data: { item: { ...item } } })),
    put: vi.fn(async (_path: string, body: object) => {
      Object.assign(item, body);
      return { data: {} };
    }),
  };
  getZohoClient.mockResolvedValue(zoho);
  return { zoho, item };
}

const writes = (table: string) => db.insertCalls.filter((c) => c.table === table).map((c) => c.payload);

describe("/api/admin/pricing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db = createSupabaseMock();
    requireStaff.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });
  });

  it("is closed to front desk staff", async () => {
    requireStaff.mockResolvedValue({ user: { id: "fd" }, role: "frontdesk" });
    expect((await GET()).status).toBe(403);
    expect((await post()).status).toBe(403);
    expect(getZohoClient).not.toHaveBeenCalled();
  });

  it("updates Zoho, then the website, and never add-ons", async () => {
    const { zoho } = fakeZoho();
    db.queue("pricing", { data: [{ id: A, price: 490 }], error: null });
    db.queue("price_changes", { data: [{ id: "h1" }], error: null });

    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true, warning: null });
    expect(zoho.put).toHaveBeenCalledWith("/items/123", { name: "Hot Desk", rate: 599 });
    expect(writes("pricing")).toEqual([{ price: 599 }]);
    expect(writes("price_changes")[0]).toMatchObject([{ old_price: 490, new_price: 599, changed_by: "admin-1" }]);
    expect(writes("addons")).toEqual([]);
  });

  it("leaves the website price alone when Zoho fails", async () => {
    const { zoho } = fakeZoho();
    zoho.put.mockRejectedValue(new Error("Zoho API error 500"));
    db.queue("pricing", { data: [{ id: A, price: 490 }], error: null });
    db.queue("price_changes", { data: [{ id: "h1" }], error: null });

    expect((await post()).status).toBe(502);
    expect(writes("pricing")).toEqual([]);
  });

  it("leaves the website price alone when Zoho ignores the new rate", async () => {
    const { zoho } = fakeZoho();
    zoho.put.mockResolvedValue({ data: {} });
    db.queue("pricing", { data: [{ id: A, price: 490 }], error: null });
    db.queue("price_changes", { data: [{ id: "h1" }], error: null });

    expect((await post()).status).toBe(502);
    expect(writes("pricing")).toEqual([]);
  });

  it("warns when Zoho changes another field", async () => {
    const { zoho, item } = fakeZoho();
    zoho.put.mockImplementation(async (_p, body) => {
      Object.assign(item, body, { tax_id: "" });
      return { data: {} };
    });
    db.queue("pricing", { data: [{ id: A, price: 490 }], error: null });
    db.queue("price_changes", { data: [{ id: "h1" }], error: null });
    expect((await (await post()).json()).warning).toContain("tax_id");
  });

  it("rejects a price that changed since it was shown", async () => {
    const { zoho } = fakeZoho();
    db.queue("pricing", { data: [{ id: A, price: 599 }], error: null });
    expect((await post()).status).toBe(409);
    expect(zoho.put).not.toHaveBeenCalled();
  });

  it("rejects a Zoho item shared with a price that wasn't included", async () => {
    const { zoho } = fakeZoho();
    db.queue("pricing", { data: [{ id: A, price: 490 }, { id: B, price: 790 }], error: null });
    expect((await post()).status).toBe(409);
    expect(zoho.put).not.toHaveBeenCalled();
  });

  it("changes nothing when the history table is missing", async () => {
    const { zoho } = fakeZoho();
    db.queue("pricing", { data: [{ id: A, price: 490 }], error: null });
    db.queue("price_changes", { data: null, error: { message: "missing" } });
    expect((await post()).status).toBe(503);
    expect(zoho.put).not.toHaveBeenCalled();
    expect(writes("pricing")).toEqual([]);
  });

  it("marks a half-finished change as done once the sync has copied it", async () => {
    getZohoClient.mockRejectedValue(new Error("offline"));
    const row = { duration: "half_day", zoho_item_id: "123", zoho_item_name: "x", spaces: { name: "Desk" } };
    db.queue("pricing", { data: [{ ...row, id: A, price: 599 }, { ...row, id: B, price: 490 }], error: null });
    const change = { new_price: 599, created_at: "2027-01-01", applied_at: null };
    db.queue("price_changes", { data: [{ ...change, pricing_id: A }, { ...change, pricing_id: B }], error: null });

    const body = await (await GET()).json();
    const changed = Object.fromEntries(
      body.rows.map((r: { pricing_id: string; last_changed_at: string | null }) => [r.pricing_id, r.last_changed_at])
    );
    expect(changed).toEqual({ [A]: "2027-01-01", [B]: null });
    expect(body.zoho_error).toBe("offline");
  });

  it("rejects fractional prices", async () => {
    expect((await post({ new_price: 599.5 })).status).toBe(400);
  });
});
