import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().min(1, "Name is required").max(120),
  icon: z.string().min(1, "Icon is required").max(64),
});
