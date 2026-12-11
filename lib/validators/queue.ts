import { z } from "zod";

export const joinQueueSchema = z.object({
  slug: z.string().trim().min(1, "Shop link is invalid.").max(100),
  name: z
    .string()
    .trim()
    .min(1, "Please enter your name.")
    .max(40, "Name must be 40 characters or fewer."),
  existingToken: z.string().trim().min(1).optional(),
});
