"use client";

import { useActionState, useEffect, useState } from "react";
import { submitCorrection } from "@/lib/research/actions";
import { issueFormToken, type FormResult } from "@/lib/subscribers/actions";
import { Turnstile } from "./Turnstile";

const IDLE: FormResult = { status: "idle" };

export function CorrectionsForm({ defaultPage = "" }: { defaultPage?: string }) {
  const [state, action, pending] = useActionState(submitCorrection, IDLE);
  const [token, setToken] = useState("");

  useEffect(() => {
    let live = true;
    issueFormToken("corrections")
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
    <form className="form" action={action}>
      <div className="form__field">
        <label className="form__label" htmlFor="corr-page">
          Page or company
        </label>
        <input id="corr-page" className="form__input" name="page" defaultValue={defaultPage} maxLength={300} />
      </div>
      <div className="form__field">
        <label className="form__label" htmlFor="corr-detail">
          What is wrong, and what should it say?
        </label>
        <textarea id="corr-detail" className="form__input" name="detail" required minLength={15} maxLength={3000} />
      </div>
      <div className="form__field">
        <label className="form__label" htmlFor="corr-source">
          Public source that shows it <span className="form__optional">(a link, if you have one)</span>
        </label>
        <input id="corr-source" className="form__input" name="source" maxLength={500} />
      </div>
      <div className="form__field">
        <label className="form__label" htmlFor="corr-email">
          Your email <span className="form__optional">(optional, only if you want a reply)</span>
        </label>
        <input id="corr-email" className="form__input" type="email" name="email" autoComplete="email" maxLength={254} />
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
      <div>
        <button className="btn btn--primary" type="submit" disabled={pending || !token}>
          {pending ? "Sending…" : "Send correction"}
        </button>
      </div>
    </form>
  );
}
