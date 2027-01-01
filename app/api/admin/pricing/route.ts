import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaff } from "@/lib/auth/require-staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { PriceUpdateError, listSpacePrices, updateSpacePrice } from "@/lib/pricing/price-update";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  zoho_item_id: z.string().regex(/^\d+$/),
  new_price: z.number().int().positive().max(1_000_000),
  rows: z
    .array(z.object({ pricing_id: z.string().uuid(), old_price: z.number().nonnegative() }))
    .min(1)
    .max(20),
});

// Front desk staff can take bookings but not change prices.
async function requireAdmin() {
  const staff = await requireStaff();
  if ("error" in staff) return staff;
  if (staff.role !== "admin") return { error: "Only admins can change prices", status: 403 };
  return staff;
}

function errorResponse(err: unknown) {
  if (err instanceof PriceUpdateError) return NextResponse.json({ error: err.message }, { status: err.status });
  throw err;
}

export async function GET() {
  const staff = await requireAdmin();
  if ("error" in staff) return NextResponse.json({ error: staff.error }, { status: staff.status });
  try {
    return NextResponse.json(await listSpacePrices(createAdminClient()));
  } catch (err) {
    return errorResponse(err);
  }
}

// One Zoho item per request: the panel sends them in turn, which keeps each
// request well inside the serverless time limit and reports progress per row.
export async function POST(request: NextRequest) {
  const staff = await requireAdmin();
  if ("error" in staff) return NextResponse.json({ error: staff.error }, { status: staff.status });

  const parsed = updateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a whole LKR price" }, { status: 400 });

  try {
    const result = await updateSpacePrice(createAdminClient(), {
      zohoItemId: parsed.data.zoho_item_id,
      newPrice: parsed.data.new_price,
      rows: parsed.data.rows,
      changedBy: staff.user.id,
    });
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    return errorResponse(err);
  }
}
