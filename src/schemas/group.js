import { z } from "zod";

export const createGroupSchema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  currency: z.string().min(3).max(3),
  description: z.string().max(2000),
  settle_up_strategy: z.string().min(1, "Choose a settle-up strategy"),
});
