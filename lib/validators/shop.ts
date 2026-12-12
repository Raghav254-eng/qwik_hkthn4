import { z } from "zod";

export const createShopSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Shop name must be at least 2 characters.")
    .max(60, "Shop name must be 60 characters or fewer."),
  default_service_minutes: z.coerce
    .number()
    .int("Average service minutes must be a whole number.")
    .min(1, "Minutes must be at least 1.")
    .max(60, "Minutes must be 60 or fewer."),
});

export const toggleShopSchema = z.object({
  shopId: z.string().uuid("Invalid shop ID."),
  isOpen: z.boolean(),
});

export const shopActionSchema = z.object({
  shopId: z.string().uuid("Invalid shop ID."),
});

export const ticketActionSchema = z.object({
  shopId: z.string().uuid("Invalid shop ID."),
  ticketId: z.string().uuid("Invalid ticket ID."),
});

export const togglePrioritySchema = z.object({
  shopId: z.string().uuid("Invalid shop ID."),
  ticketId: z.string().uuid("Invalid ticket ID."),
  isPriority: z.boolean(),
});
