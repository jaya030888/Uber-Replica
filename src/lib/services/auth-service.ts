export type DemoAuthRole = "rider" | "driver";
export type DemoAuthVariant = "login" | "signup";

export interface DemoAuthInput {
  email: string;
  password: string;
  name: string;
  role: DemoAuthRole;
  variant: DemoAuthVariant;
}

export function validateDemoAuth(input: DemoAuthInput) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) {
    return "Enter a valid email address.";
  }
  if (input.password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  if (input.variant === "signup" && !input.name.trim()) {
    return "Enter your name to create an account.";
  }
  return null;
}
