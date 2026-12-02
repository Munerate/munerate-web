"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { issueFormToken, subscribeAction, type FormResult } from "@/lib/subscribers/actions";
import styles from "./research.module.css";
import { Turnstile } from "./Turnstile";

const IDLE: FormResult = { status: "idle" };

/**
 * Subscribe to Compute Credit Watch. Double opt-in: this only sends a
 * confirmation link. No props; safe to render from any server page. The
 * signed form token is fetched on mount, so the page around it stays static.
 */
export function SubscribeForm() {
  const [state, action, pending] = useActionState(subscribeAction, IDLE);
  const [token, setToken] = useState("");
  const id = useId();

  useEffect(() => {
    let live = true;
    issueFormToken("subscribe")
      .then((t) => live && setToken(t))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [state]);

  if (state.status === "success")
    return (
      <p className="notice" role="status">
        {state.message}
      </p>
    );

  return (
    <form className={styles.subscribe} action={action}>
      <label className="form__label" htmlFor={`${id}-email`}>
        Email address
      </label>
      <div className={styles.subscribeRow}>
        <input
          id={`${id}-email`}
          className="form__input"
          type="email"
          name="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={`${id}-hint`}
          aria-invalid={state.status === "error" || undefined}
        />
        <button className="btn btn--primary" type="submit" disabled={pending || !token}>
          {pending ? "Sending…" : "Subscribe"}
        </button>
      </div>
      <div className="hp" aria-hidden="true">
        <label>
          Leave this empty
          <input type="text" name="company_url" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <input type="hidden" name="ft" value={token} />
      <Turnstile />
      {state.status === "error" ? (
        <p className="form__error" role="alert">
          {state.message}
        </p>
      ) : null}
      <p className="form__hint" id={`${id}-hint`}>
        We send a link to confirm first. One-click unsubscribe in every issue. We store your address and nothing else.
        Opinion on public data; not advice.
      </p>
    </form>
  );
}
