"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { increasedPrice } from "@/lib/pricing/rounding";
import type { SpacePriceList, SpacePriceRow } from "@/lib/pricing/price-update";
import { durationLabel } from "@/lib/spaces";
import { formatLKR } from "@/lib/utils";

const RECENT_MS = 30 * 24 * 60 * 60 * 1000;

interface RowResult {
  ok: boolean;
  text: string;
}

function changedRecently(row: SpacePriceRow) {
  return row.last_changed_at !== null && Date.now() - new Date(row.last_changed_at).getTime() < RECENT_MS;
}

export function PriceUpdatePanel() {
  const [list, setList] = useState<SpacePriceList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [percent, setPercent] = useState("");
  const [newPrices, setNewPrices] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<Record<string, RowResult>>({});
  const [confirming, setConfirming] = useState(false);
  const [applying, setApplying] = useState(false);

  async function load() {
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/pricing");
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.error ?? "Could not load prices");
        return;
      }
      setList(data);
    } catch {
      setLoadError("Could not load prices");
    }
  }

  useEffect(() => {
    load();
  }, []);

  const rows = list?.rows ?? [];

  function calculate() {
    const value = Number(percent);
    if (!percent || !Number.isFinite(value) || value <= -100 || value === 0) {
      toast.error("Enter a percentage, for example 20");
      return;
    }
    setNewPrices(Object.fromEntries(rows.map((r) => [r.pricing_id, String(increasedPrice(r.price, value))])));
    // Recently changed prices start unticked, so applying the rest after
    // trying one price first doesn't raise that one a second time.
    setSelected(new Set(rows.filter((r) => !changedRecently(r)).map((r) => r.pricing_id)));
    setResults({});
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function editPrice(id: string, value: string) {
    setNewPrices((prev) => ({ ...prev, [id]: value }));
    setSelected((prev) => new Set(prev).add(id));
  }

  // The reason a ticked row can't be applied, or null if it can.
  function problem(row: SpacePriceRow): string | null {
    const value = Number(newPrices[row.pricing_id]);
    if (!Number.isInteger(value) || value <= 0) return "Enter a whole LKR price";
    if (row.zoho_rate === null) return "Not found in Zoho";
    const linked = rows.filter((r) => r.zoho_item_id === row.zoho_item_id);
    if (linked.some((r) => !selected.has(r.pricing_id) || Number(newPrices[r.pricing_id]) !== value)) {
      return "Shares a Zoho item with another price. Tick both and give them the same price.";
    }
    return null;
  }

  const ticked = rows.filter((r) => selected.has(r.pricing_id));
  const blocked = ticked.filter((r) => problem(r) !== null);
  const ready = ticked.filter((r) => problem(r) === null && Number(newPrices[r.pricing_id]) !== r.price);

  async function apply() {
    setConfirming(false);
    setApplying(true);
    let failed = 0;
    try {
      for (const itemId of Array.from(new Set(ready.map((r) => r.zoho_item_id)))) {
        const group = ready.filter((r) => r.zoho_item_id === itemId);
        let result: RowResult;
        try {
          const res = await fetch("/api/admin/pricing", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              zoho_item_id: itemId,
              new_price: Number(newPrices[group[0].pricing_id]),
              rows: rows
                .filter((r) => r.zoho_item_id === itemId)
                .map((r) => ({ pricing_id: r.pricing_id, old_price: r.price })),
            }),
          });
          const data = await res.json();
          result = res.ok
            ? { ok: true, text: data.warning ?? "Updated" }
            : { ok: false, text: data.error ?? "Could not update" };
        } catch {
          result = { ok: false, text: "No reply. Reload to see whether this price changed." };
        }
        if (!result.ok) failed++;
        setResults((prev) => ({ ...prev, ...Object.fromEntries(group.map((r) => [r.pricing_id, result])) }));
        if (result.ok) {
          setSelected((prev) => new Set(Array.from(prev).filter((id) => !group.some((r) => r.pricing_id === id))));
        }
      }
      if (failed > 0) toast.error("Some prices were not updated. See the list for details.");
      else toast.success("Prices updated in Zoho and on the website");
      setNewPrices({});
      setSelected(new Set());
      setPercent("");
      await load();
    } finally {
      setApplying(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base text-brand-dark">Space prices</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-3 text-sm text-muted-foreground">
          Changes prices in Zoho and on the website together. New prices are rounded to the nearest LKR 100 and end in
          99. Add-ons, the evening fee and existing bookings don&apos;t change.
        </p>

        {loadError ? (
          <div className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <span>{loadError}</span>
            <Button variant="outline" size="sm" onClick={load}>
              Try again
            </Button>
          </div>
        ) : list === null ? (
          <div className="space-y-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : (
          <>
            {list.zoho_error ? (
              <p className="mb-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                Zoho can&apos;t be reached, so prices can&apos;t be changed right now: {list.zoho_error}
              </p>
            ) : null}

            <div className="flex flex-wrap items-end gap-2">
              <div>
                <Label htmlFor="pricePercent">Increase by (%)</Label>
                <Input
                  id="pricePercent"
                  type="number"
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                  placeholder="20"
                  className="w-32"
                  disabled={applying}
                />
              </div>
              <Button variant="outline" onClick={calculate} disabled={applying}>
                Calculate
              </Button>
            </div>

            <Table className="mt-4">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>Space</TableHead>
                  <TableHead>Duration</TableHead>
                  <TableHead>Website</TableHead>
                  <TableHead>Zoho</TableHead>
                  <TableHead>New price</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => {
                  const issue = selected.has(r.pricing_id) ? problem(r) : null;
                  const result = results[r.pricing_id];
                  const name = `${r.space_name}, ${durationLabel(r.duration)}`;
                  return (
                    <TableRow key={r.pricing_id}>
                      <TableCell>
                        <Checkbox
                          checked={selected.has(r.pricing_id)}
                          onCheckedChange={() => toggle(r.pricing_id)}
                          disabled={applying}
                          aria-label={`Change ${name}`}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{r.space_name}</TableCell>
                      <TableCell>{durationLabel(r.duration)}</TableCell>
                      <TableCell>{formatLKR(r.price)}</TableCell>
                      <TableCell className={r.zoho_rate !== null && r.zoho_rate !== r.price ? "text-red-600" : ""}>
                        {r.zoho_rate === null ? "—" : formatLKR(r.zoho_rate)}
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={1}
                          value={newPrices[r.pricing_id] ?? ""}
                          onChange={(e) => editPrice(r.pricing_id, e.target.value)}
                          className="w-28"
                          disabled={applying}
                          aria-label={`New price for ${name}`}
                        />
                      </TableCell>
                      <TableCell className="max-w-64 text-xs">
                        {issue ? (
                          <span className="text-red-600">{issue}</span>
                        ) : result ? (
                          <span className={result.ok ? "text-green-700" : "text-red-600"}>{result.text}</span>
                        ) : changedRecently(r) ? (
                          <span className="text-muted-foreground">
                            Changed {new Date(r.last_changed_at!).toLocaleDateString("en-GB")}
                          </span>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              {blocked.length > 0 ? (
                <span className="text-sm text-red-600">Fix or untick {blocked.length} row(s) first.</span>
              ) : null}
              <Button
                onClick={() => setConfirming(true)}
                disabled={applying || ready.length === 0 || blocked.length > 0 || list.zoho_error !== null}
              >
                {applying ? "Updating..." : `Update ${ready.length} price(s)`}
              </Button>
            </div>
          </>
        )}
      </CardContent>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change {ready.length} price(s)?</AlertDialogTitle>
            <AlertDialogDescription>
              This updates Zoho and the live website straight away. Keep this page open until it finishes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={apply}>Change prices</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}
