"use client";

import { useActionState } from "react";
import { confirmAction, unsubscribeAction, type FormResult } from "@/lib/subscribers/actions";

const IDLE: FormResult = { status: "idle" };

/**
 * One button that spends a signed link token. A button, not an automatic
 * action on page load, so mail scanners that open links cannot confirm or
 * unsubscribe anyone.
 */
export function TokenForm({ kind, token }: { kind: "confirm" | "unsubscribe"; token: string }) {
  const [state, action, pending] = useActionState(kind === "confirm" ? confirmAction : unsubscribeAction, IDLE);

  if (state.status !== "idle")
    return (
      <p className="notice" role={state.status === "error" ? "alert" : "status"}>
        {state.message}
      </p>
    );

  return (
    <form action={action}>
      <input type="hidden" name="t" value={token} />
      <button className="btn btn--primary" type="submit" disabled={pending}>
        {pending ? "Working…" : kind === "confirm" ? "Confirm subscription" : "Unsubscribe"}
      </button>
    </form>
  );
}
