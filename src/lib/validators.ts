import { z } from "zod";

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name cannot exceed 80 characters"),
  profileImage: z
    .string()
    .trim()
    .max(1000, "Image URL is too long")
    .refine(
      (val) =>
        val === "" ||
        val.startsWith("https://") ||
        val.startsWith("http://"),
      "Profile image must be a valid http(s) URL"
    )
    .optional(),
});

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Group name must be at least 3 characters")
    .max(80, "Group name cannot exceed 80 characters"),
  description: z
    .string()
    .trim()
    .max(400, "Description cannot exceed 400 characters")
    .optional()
    .default(""),
});

export const updateGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Group name must be at least 3 characters")
    .max(80, "Group name cannot exceed 80 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(400, "Description cannot exceed 400 characters")
    .optional(),
});

export const joinGroupSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(6, "Invitation code must be at least 6 characters")
    .max(20, "Invalid invitation code"),
});

export const transferOwnershipSchema = z.object({
  newOwnerId: z.string().trim().regex(/^[0-9a-fA-F]{24}$/, "Invalid user ID"),
});

export const depositSchema = z.object({
  groupId: z.string().trim().regex(/^[0-9a-fA-F]{24}$/, "Invalid group ID"),
  number: z
    .number()
    .int("Number must be a whole integer")
    .min(1, "Number must be between 1 and 365")
    .max(365, "Number must be between 1 and 365"),
  note: z.string().trim().max(200, "Note cannot exceed 200 characters").optional().default(""),
});

export const reverseDepositSchema = z.object({
  reason: z.string().trim().max(200, "Reason cannot exceed 200 characters").optional().default("User requested reversal"),
});
