import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const send = vi.fn();
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));

import { POST } from "@/app/api/contact/route";

const valid = { name: "Jane\nDoe", email: "jane@example.com", message: "Do you have a projector?" };
let n = 0;
const post = (body: unknown, ip = `10.0.0.${n++}`) =>
  POST(
    new NextRequest("http://localhost/api/contact", {
      method: "POST",
      headers: { "x-forwarded-for": ip },
      body: JSON.stringify(body),
    })
  );

describe("POST /api/contact", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("RESEND_API_KEY", "test");
    send.mockResolvedValue({ error: null });
  });

  it("emails the team, with replies going to the visitor", async () => {
    expect((await post(valid)).status).toBe(200);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({
      to: "admin@cowork.lk",
      replyTo: "jane@example.com",
      subject: "Website message from Jane Doe",
      text: expect.stringContaining("Do you have a projector?"),
    });
  });

  it.each([{ email: "nope" }, { name: " " }, { message: "hi" }])("rejects %o", async (bad) => {
    expect((await post({ ...valid, ...bad })).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("drops messages from bots that fill in the hidden field", async () => {
    expect((await post({ ...valid, extra: "spam" })).status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });

  it("stops a flood from one address", async () => {
    for (let i = 0; i < 5; i++) expect((await post(valid, "1.1.1.1")).status).toBe(200);
    expect((await post(valid, "1.1.1.1")).status).toBe(429);
    expect((await post(valid, "2.2.2.2")).status).toBe(200);
  });

  it("never claims success when the email wasn't sent", async () => {
    send.mockResolvedValue({ error: { message: "down" } });
    expect((await post(valid)).status).toBe(502);
    vi.stubEnv("RESEND_API_KEY", "");
    expect((await post(valid)).status).toBe(502);
  });
});
