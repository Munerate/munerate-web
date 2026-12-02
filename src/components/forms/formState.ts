/** Shared between form client components and their server actions. */
export interface FormState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Calendar link to offer after a successful submission, if configured. */
  bookingUrl?: string | null;
}

export const IDLE: FormState = { status: "idle" };
