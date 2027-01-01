import { NextRequest, NextResponse } from "next/server";
import { sendContactMessage } from "@/lib/email/resend";
import { contactSchema } from "@/lib/validation/contact.schema";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;

// Basic flood protection. Kept in memory, so each server instance counts
// separately; enough for a contact form without adding a database table.
const recent = new Map<string, number[]>();

function tooMany(ip: string): boolean {
  const now = Date.now();
  recent.forEach((times, key) => {
    if (now - times[times.length - 1] >= WINDOW_MS) recent.delete(key);
  });
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) return true;
  recent.set(ip, [...times, now]);
  return false;
}

export async function POST(request: NextRequest) {
  const parsed = contactSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the form and try again" }, { status: 400 });
  }
  const { extra, ...message } = parsed.data;
  // Looks like success, so a bot doesn't learn to skip the hidden field.
  if (extra) return NextResponse.json({ success: true });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (tooMany(ip)) {
    return NextResponse.json({ error: "Too many messages. Please wait 10 minutes and try again." }, { status: 429 });
  }

  try {
    await sendContactMessage(message);
  } catch (err) {
    console.error("[contact] Message not sent:", err);
    return NextResponse.json({ error: "Your message could not be sent." }, { status: 502 });
  }
  return NextResponse.json({ success: true });
}
