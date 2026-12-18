import { z } from "zod";

export const userIdSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required."),
});

export const changeUserRoleSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required."),
  role: z.enum(["STUDENT", "INSTRUCTOR", "REGISTRAR", "ADMIN"]),
});

export type UserIdInput = z.infer<typeof userIdSchema>;
export type ChangeUserRoleInput = z.infer<typeof changeUserRoleSchema>;
