import { z } from "zod";
const email = z
  .string()
  .trim()
  .max(254)
  .email("Enter a valid email address.")
  .toLowerCase();
const password = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(128, "Use at most 128 characters.")
  .refine(
    (v) => v.trim().length >= 12,
    "Use at least 12 characters excluding outer spaces.",
  );
const credentials = {
  password,
  confirm: z.string().min(1, "Confirm your password."),
};
const match = (v: { password: string; confirm: string }) =>
  v.password === v.confirm;
const mismatch = { message: "Passwords do not match.", path: ["confirm"] };
const address = z.object({ email });
export const schemas = {
  login: z.object({
    email,
    password: z.string().min(1, "Enter your password.").max(1024),
    remember: z.boolean().default(false),
    next: z.string().optional(),
  }),
  signup: z
    .object({
      ...credentials,
      email,
      fullName: z
        .string()
        .trim()
        .min(2, "Enter your full name.")
        .max(100)
        .regex(/^[^\p{Cc}]+$/u, "Enter a valid name."),
      terms: z
        .boolean()
        .refine(Boolean, "Accept the terms and conditions to continue."),
    })
    .refine(match, mismatch),
  forgot: address,
  resend: address,
  reset: z.object(credentials).refine(match, mismatch),
};
export type Mode = keyof typeof schemas;
export const messages = {
  EMAIL_DELIVERY_FAILED:
    "We couldn't send the verification email. Please contact support to check email delivery before trying again.",
  EMAIL_ADDRESS_INVALID: "Check your email address and try again.",
  SIGNUP_DISABLED: "Email registration is currently disabled. Please contact support.",
  SIGNUP_CONFLICT:
    "We couldn’t register this email. If you already have an account, sign in or reset your password.",
  EMAIL_LIMIT:
    "The email sending limit has been reached at the email provider. Check your inbox and spam folder. Delivery may remain limited until the provider resets its quota.",
  SIGNUP_NETWORK:
    "Registration could not be confirmed. Check your connection and inbox before trying again.",
  INVALID_CREDENTIALS: "Email or password is incorrect.",
  EMAIL_NOT_VERIFIED: "Confirm your email before signing in.",
  PASSWORD_TOO_WEAK:
    "Choose a stronger password that meets the password policy.",
  SESSION_EXPIRED:
    "Your session has expired. Request a new link or sign in again.",
  RATE_LIMIT_EXCEEDED: "Too many attempts. Please wait and try again.",
  AUTH_CALLBACK_FAILED:
    "This link is invalid or expired. Request a new email and open it in the same browser.",
  PASSWORD_RESET_FAILED:
    "Password could not be updated. Try a different password or request a new link.",
  INVALID_INPUT: "Check the form and try again.",
  UNAVAILABLE:
    "Account services are temporarily unavailable. Please try again later.",
  FORBIDDEN: "Request rejected. Reload the page and try again.",
  LOGOUT_FAILED:
    "This browser has been signed out, but server revocation could not be confirmed.",
};
export type Failure = keyof typeof messages;
