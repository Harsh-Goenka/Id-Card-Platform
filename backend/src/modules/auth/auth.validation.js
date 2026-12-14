import { z } from "zod";

const email = z
  .email("Invalid email address")
  .toLowerCase();

const newPassword = z
  .string()
  .min(
    8,
    "Password must be at least 8 characters"
  )
  .max(
    72,
    "Password cannot exceed 72 characters"
  )
  .regex(
    /[A-Z]/,
    "Password must contain an uppercase letter"
  )
  .regex(
    /[a-z]/,
    "Password must contain a lowercase letter"
  )
  .regex(
    /[0-9]/,
    "Password must contain a number"
  )
  .regex(
    /[^A-Za-z0-9]/,
    "Password must contain a special character"
  );

const linkToken = z
  .string("This link is not complete. Open it from the email again.")
  .regex(
    /^[\w-]{43}$/,
    "This link is not complete. Open it from the email again."
  );

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(50, "Name cannot exceed 50 characters"),
  email,
  password: newPassword,
});

export const loginSchema = z.object({
  email,
  password: z
    .string()
    .min(
      1,
      "Password is required"
    ),
});

export const emailSchema = z.object({ email });

export const watchSchema = z.object({ watch: z.string().max(1000) });

export const verifyEmailSchema = z.object({ token: linkToken });

export const resetPasswordSchema = z.object({
  token: linkToken,
  password: newPassword,
});
