import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";
import { getZohoClient, type ZohoClient } from "@/lib/zoho/client";

// Space prices live in Zoho: syncZohoItems() copies Zoho rates over
// pricing.price every 15 minutes. So a price change has to reach Zoho first,
// or the next sync would undo it. Only `pricing` is handled here — add-ons
// and the evening fee live in `addons` and are never touched.

export interface SpacePriceRow {
  pricing_id: string;
  space_name: string;
  duration: string;
  price: number;
  zoho_item_id: string;
  zoho_item_name: string | null;
  /** null when Zoho can't be read or has no such item. */
  zoho_rate: number | null;
  last_changed_at: string | null;
}

export interface SpacePriceList {
  rows: SpacePriceRow[];
  zoho_error: string | null;
}

export class PriceUpdateError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
    this.name = "PriceUpdateError";
  }
}

const HISTORY_MISSING =
  "Price history isn't available. Run the price_changes migration in Supabase first. No prices were changed.";

interface ZohoItem {
  item_id: string;
  name: string;
  rate: number;
  [field: string]: unknown;
}

function message(err: unknown) {
  return err instanceof Error ? err.message : "Unknown error";
}

async function fetchZohoRates(): Promise<Map<string, number>> {
  const zoho = await getZohoClient();
  const rates = new Map<string, number>();
  let page = 1;
  let more = true;
  while (more) {
    const { data } = await zoho.get<{ items: ZohoItem[]; page_context?: { has_more_page?: boolean } }>("/items", {
      params: { page, per_page: 200 },
    });
    for (const item of data.items) rates.set(item.item_id, Number(item.rate));
    more = data.page_context?.has_more_page ?? false;
    page++;
  }
  return rates;
}

export async function listSpacePrices(supabase: SupabaseClient<Database>): Promise<SpacePriceList> {
  const [{ data: pricing, error }, { data: history, error: historyError }] = await Promise.all([
    supabase
      .from("pricing")
      .select("id, duration, price, zoho_item_id, zoho_item_name, spaces!pricing_space_id_fkey ( name )")
      .eq("is_active", true),
    supabase
      .from("price_changes")
      .select("pricing_id, new_price, created_at, applied_at")
      .order("created_at", { ascending: false }),
  ]);
  if (error || !pricing) throw new PriceUpdateError("Could not load prices", 500);
  if (historyError) throw new PriceUpdateError(HISTORY_MISSING, 503);

  const lastChanged = new Map<string, string>();
  const priceNow = new Map(pricing.map((p) => [p.id, Number(p.price)]));
  for (const h of history ?? []) {
    // A change that failed halfway (Zoho updated, website not) is finished by
    // the next sync, so it counts once the price matches. Otherwise the same
    // percentage could be applied to it twice.
    const done = h.applied_at ?? (priceNow.get(h.pricing_id) === Number(h.new_price) ? h.created_at : null);
    if (done && !lastChanged.has(h.pricing_id)) lastChanged.set(h.pricing_id, done);
  }

  let rates = new Map<string, number>();
  let zohoError: string | null = null;
  try {
    rates = await fetchZohoRates();
  } catch (err) {
    zohoError = message(err);
  }

  const rows = pricing
    .map((p) => ({
      pricing_id: p.id,
      space_name: p.spaces?.name ?? "Unknown space",
      duration: p.duration,
      price: Number(p.price),
      zoho_item_id: p.zoho_item_id,
      zoho_item_name: p.zoho_item_name,
      zoho_rate: rates.get(p.zoho_item_id) ?? null,
      last_changed_at: lastChanged.get(p.id) ?? null,
    }))
    .sort((a, b) => a.space_name.localeCompare(b.space_name) || a.price - b.price);

  return { rows, zoho_error: zohoError };
}

export interface UpdatePriceParams {
  zohoItemId: string;
  newPrice: number;
  /** Every active price linked to the item, with the price the admin saw. */
  rows: { pricing_id: string; old_price: number }[];
  changedBy: string;
}

// Fields that must survive a price change. Zoho doesn't document what
// happens to fields left out of an item update, so they're compared after.
const KEEP_FIELDS = ["name", "description", "sku", "unit", "status", "tax_id", "account_id", "is_taxable"];

// Changes one Zoho item and the website price(s) linked to it. Takes an
// absolute price, so retrying can never raise it twice.
export async function updateSpacePrice(
  supabase: SupabaseClient<Database>,
  { zohoItemId, newPrice, rows, changedBy }: UpdatePriceParams
): Promise<{ warning: string | null }> {
  const { data: current, error } = await supabase
    .from("pricing")
    .select("id, price")
    .eq("zoho_item_id", zohoItemId)
    .eq("is_active", true);
  if (error || !current) throw new PriceUpdateError("Could not load the current price", 500);

  const seen = new Map(rows.map((r) => [r.pricing_id, r.old_price]));
  if (current.length === 0 || current.length !== seen.size || current.some((c) => !seen.has(c.id))) {
    throw new PriceUpdateError("The prices linked to this Zoho item have changed. Reload and try again.", 409);
  }
  if (current.some((c) => Number(c.price) !== seen.get(c.id))) {
    throw new PriceUpdateError("This price has changed since you opened the page. Reload and try again.", 409);
  }

  let zoho: ZohoClient;
  let before: ZohoItem;
  try {
    zoho = await getZohoClient();
    before = (await zoho.get<{ item: ZohoItem }>(`/items/${zohoItemId}`)).data.item;
    if (!before?.name) throw new Error("item not found");
  } catch (err) {
    throw new PriceUpdateError(`Could not read this item in Zoho, so nothing was changed: ${message(err)}`, 502);
  }

  const { data: history, error: historyError } = await supabase
    .from("price_changes")
    .insert(
      current.map((c) => ({
        pricing_id: c.id,
        zoho_item_id: zohoItemId,
        old_price: Number(c.price),
        new_price: newPrice,
        changed_by: changedBy,
      }))
    )
    .select("id");
  if (historyError || !history) throw new PriceUpdateError(HISTORY_MISSING, 503);

  let after: ZohoItem;
  try {
    await zoho.put(`/items/${zohoItemId}`, { name: before.name, rate: newPrice });
    after = (await zoho.get<{ item: ZohoItem }>(`/items/${zohoItemId}`)).data.item;
  } catch (err) {
    throw new PriceUpdateError(
      `Zoho did not confirm the change, so the website price was left alone. Check this item in Zoho: ${message(err)}`,
      502
    );
  }
  if (Number(after.rate) !== newPrice) {
    throw new PriceUpdateError(`Zoho still shows ${after.rate}, so the website price was left alone.`, 502);
  }

  const { error: updateError } = await supabase
    .from("pricing")
    .update({ price: newPrice })
    .in("id", current.map((c) => c.id));
  if (updateError) {
    throw new PriceUpdateError(
      "Zoho was updated but the website was not. Run the Zoho sync, then check this price.",
      500
    );
  }

  const now = new Date().toISOString();
  const [mapping, applied] = await Promise.all([
    supabase.from("zoho_item_mapping").update({ zoho_rate: newPrice, updated_at: now }).eq("zoho_item_id", zohoItemId),
    supabase.from("price_changes").update({ applied_at: now }).in("id", history.map((h) => h.id)),
  ]);

  const warnings: string[] = [];
  const altered = KEEP_FIELDS.filter((f) => (before[f] ?? "") !== (after[f] ?? ""));
  if (altered.length > 0) warnings.push(`Zoho also changed: ${altered.join(", ")}. Check this item in Zoho.`);
  if (mapping.error || applied.error) warnings.push("The price changed, but its history was not fully saved.");
  return { warning: warnings.join(" ") || null };
}
