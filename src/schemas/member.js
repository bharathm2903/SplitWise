import { z } from "zod";

export const addMemberSchema = z.object({
  user_id: z.coerce
    .number({ invalid_type_error: "Enter a numeric user id" })
    .int()
    .positive("Enter a valid user id"),
  role: z.string().min(1, "Role is required"),
  status: z.string().min(1, "Status is required"),
});
