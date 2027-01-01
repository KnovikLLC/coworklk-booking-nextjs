"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BUSINESS } from "@/lib/seo/business";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setStatus("sending");
    setError(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (res.ok) {
        setStatus("sent");
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Your message could not be sent.");
    } catch {
      setError("Your message could not be sent. Check your connection.");
    }
    setStatus("idle");
  }

  if (status === "sent") {
    return (
      <p role="status" className="text-sm leading-relaxed text-brand-dark/75">
        Thanks, we&apos;ve received your message. We&apos;ll reply to you by email.
      </p>
    );
  }

  return (
    // method="post" keeps the message out of the address bar if JavaScript fails.
    <form method="post" onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="name">Name</Label>
        <Input id="name" name="name" autoComplete="name" required maxLength={100} />
      </div>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required maxLength={200} />
      </div>
      <div>
        <Label htmlFor="message">Message</Label>
        <Textarea
          id="message"
          name="message"
          rows={4}
          placeholder="How can we help you?"
          required
          minLength={10}
          maxLength={5000}
        />
      </div>
      <div className="hidden" aria-hidden="true">
        <label htmlFor="extra">Leave this empty</label>
        <input id="extra" name="extra" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error} You can also email{" "}
          <a href={`mailto:${BUSINESS.email}`} className="font-semibold underline">{BUSINESS.email}</a> or WhatsApp us.
        </p>
      ) : null}
      <Button type="submit" disabled={status === "sending"} className="w-full bg-brand text-white hover:bg-brand/90">
        {status === "sending" ? "Sending..." : "Send Message"}
      </Button>
    </form>
  );
}
