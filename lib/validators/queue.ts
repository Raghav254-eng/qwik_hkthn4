import { z } from "zod";

export const walkInNameSchema = z
  .string()
  .trim()
  .min(1, "Please enter a name.")
  .max(40, "Name must be 40 characters or fewer.");

export const joinQueueSchema = z.object({
  slug: z.string().trim().min(1, "Shop link is invalid.").max(100),
  name: walkInNameSchema,
  existingToken: z.string().trim().min(1).optional(),
});

export const tokenParamSchema = z
  .string()
  .trim()
  .min(1, "Invalid ticket token.")
  .max(128, "Invalid ticket token.");

export const leaveQueueSchema = z.object({
  token: tokenParamSchema,
});

export const feedbackSchema = z.object({
  token: tokenParamSchema,
  rating: z
    .number()
    .int("Rating must be a whole number.")
    .min(1, "Rating must be between 1 and 5.")
    .max(5, "Rating must be between 1 and 5."),
});
