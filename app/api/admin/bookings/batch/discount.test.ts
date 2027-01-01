import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { createSupabaseMock } from "@/test/helpers/supabase-mock";

const createBooking = vi.fn();
let db: ReturnType<typeof createSupabaseMock>;

vi.mock("@/lib/auth/require-staff", () => ({
  requireStaff: async () => ({ user: { id: "staff-1", email: "s@example.com" }, role: "admin" }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => db.client }));
vi.mock("@/lib/bookings/create", async (original) => ({
  ...(await original<typeof import("@/lib/bookings/create")>()),
  createBooking: (...args: unknown[]) => createBooking(...args),
}));
vi.mock("@/lib/bookings/payments", () => ({ markBookingPaid: vi.fn() }));
vi.mock("@/lib/zoho/create-group-invoice", () => ({ createGroupBookingInvoice: vi.fn() }));
vi.mock("@/lib/email/resend", () => ({ sendDiscountApprovalCode: vi.fn() }));

import { POST } from "@/app/api/admin/bookings/batch/route";
import { POST as sendCode } from "@/app/api/admin/discounts/send-verification/route";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

function order() {
  const item = (pricing_id: string, workspace_count: number) => ({
    space_id: A, pricing_id, date: "2027-02-01", slot: "morning", workspace_count,
  });
  return POST(
    new NextRequest("http://localhost/x", {
      method: "POST",
      body: JSON.stringify({
        customer: { name: "Jane Doe", email: "jane@example.com", phone: "0771234567" },
        payment_method: "cash",
        items: [item(A, 2), item(B, 1)],
        discount_verification_id: A,
      }),
    })
  );
}

function approve(discount_type: string, discount_value: number) {
  db.queue("discount_verifications", {
    data: { id: A, booking_id: null, discount_type, discount_value, discount_reason: "VIP", verified_at: "2027-01-01" },
    error: null,
  });
  db.queue("pricing", { data: [{ id: A, price: 490 }, { id: B, price: 3950 }], error: null });
}

describe("order discounts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db = createSupabaseMock();
    createBooking.mockResolvedValue({ id: "b", booking_number: "CW", total_amount: 1, status: "confirmed" });
  });

  it("gives exactly the approved fixed amount across items", async () => {
    approve("amount", 500);
    expect((await order()).status).toBe(201);
    const given = createBooking.mock.calls.map((c) => c[1].discountOverride);
    expect(given.every((d) => d.percent === undefined && d.reason === "VIP")).toBe(true);
    expect(given.reduce((sum, d) => sum + d.amount, 0)).toBe(500);
  });

  it("rejects a fixed amount above the order's base total", async () => {
    approve("amount", 5000);
    expect((await order()).status).toBe(400);
    expect(createBooking).not.toHaveBeenCalled();
  });

  it("passes whole percentages through and rejects fractions", async () => {
    approve("percent", 15);
    expect((await order()).status).toBe(201);
    expect(createBooking.mock.calls[0][1].discountOverride).toEqual({ percent: 15, reason: "VIP" });
    db = createSupabaseMock();
    approve("percent", 12.5);
    expect((await order()).status).toBe(400);
  });

  it("won't send a code for a fractional percentage", async () => {
    const res = await sendCode(
      new NextRequest("http://localhost/x", {
        method: "POST",
        body: JSON.stringify({ order_base_amount: 1000, discount_type: "percent", discount_value: 12.5 }),
      })
    );
    expect(res.status).toBe(400);
  });
});
