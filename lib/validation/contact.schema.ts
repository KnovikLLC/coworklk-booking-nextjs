import { z } from "zod";

export const contactSchema = z.object({
  // One line only: the name goes into the email subject.
  name: z.string().trim().min(1, "Enter your name").max(100, "Name is too long").transform((v) => v.replace(/\s+/g, " ")),
  email: z.string().trim().email("Enter a valid email address").max(200, "Email address is too long"),
  message: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters")
    .max(5000, "Keep your message under 5,000 characters"),
  // Hidden from people; only bots fill it in.
  extra: z.string().optional(),
});

export type ContactMessage = Pick<z.infer<typeof contactSchema>, "name" | "email" | "message">;
