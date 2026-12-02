"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { IDLE } from "@/components/forms/formState";
import { Turnstile } from "@/components/forms/Turnstile";
import { ASSET_TYPES, TIMELINES, type Audience } from "@/content/site";
import { submitAccess } from "./actions";

interface Props {
  audience: Audience;
  /** Signed proof of when the form was served (see lib/security guardForm). */
  token: string;
}

export function AccessForm({ audience, token }: Props) {
  const [state, action, pending] = useActionState(submitAccess, IDLE);
  const doneRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (state.status === "success") doneRef.current?.focus();
    if (state.status === "error") errorRef.current?.focus();
  }, [state]);

  if (state.status === "success") {
    return (
      <div className="notice" ref={doneRef} tabIndex={-1} role="status">
        <h2 className="h3">Request received</h2>
        <p>{audience.next}</p>
        {state.bookingUrl ? (
          <p>
            <a className="btn btn--primary" href={state.bookingUrl} target="_blank" rel="noopener noreferrer">
              Book a call now
            </a>
          </p>
        ) : (
          <p className="small muted">We will propose a time for a call when we reply.</p>
        )}
      </div>
    );
  }

  const err = state.fieldErrors ?? {};
  const field = (name: string) => ({
    id: `f-${name}`,
    name,
    className: "form__input",
    "aria-invalid": err[name] ? true : undefined,
    "aria-describedby": err[name] ? `e-${name}` : undefined,
  });
  const error = (name: string) =>
    err[name] ? (
      <p className="form__error" id={`e-${name}`}>
        {err[name]}
      </p>
    ) : null;

  return (
    <form className="form" action={action} noValidate>
      <input type="hidden" name="kind" value={audience.slug} />
      <input type="hidden" name="ft" value={token} />
      <div className="hp" aria-hidden="true">
        <label htmlFor="company_url">Leave this field empty</label>
        <input id="company_url" name="company_url" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {state.status === "error" && state.message ? (
        <p className="form__error" role="alert" ref={errorRef} tabIndex={-1}>
          {state.message}
        </p>
      ) : null}

      <div className="form__row">
        <div className="form__field">
          <label className="form__label" htmlFor="f-name">
            Name
          </label>
          <input {...field("name")} type="text" autoComplete="name" required />
          {error("name")}
        </div>
        <div className="form__field">
          <label className="form__label" htmlFor="f-title">
            Role
          </label>
          <input {...field("title")} type="text" autoComplete="organization-title" required />
          {error("title")}
        </div>
      </div>

      <div className="form__row">
        <div className="form__field">
          <label className="form__label" htmlFor="f-firm">
            {audience.firmLabel}
          </label>
          <input {...field("firm")} type="text" autoComplete="organization" required />
          {error("firm")}
        </div>
        <div className="form__field">
          <label className="form__label" htmlFor="f-email">
            Work email
          </label>
          <input
            {...field("email")}
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
          {error("email")}
        </div>
      </div>

      <div className="form__field">
        <label className="form__label" htmlFor="f-assetType">
          {audience.assetLabel}
        </label>
        <select {...field("assetType")} defaultValue="" required>
          <option value="" disabled>
            Choose one
          </option>
          {ASSET_TYPES.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        {error("assetType")}
      </div>

      <div className="form__row">
        <div className="form__field">
          <label className="form__label" htmlFor="f-size">
            {audience.sizeLabel}
          </label>
          <select {...field("size")} defaultValue="" required>
            <option value="" disabled>
              Choose one
            </option>
            {audience.sizeOptions.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          {error("size")}
        </div>
        <div className="form__field">
          <label className="form__label" htmlFor="f-timeline">
            Timeline
          </label>
          <select {...field("timeline")} defaultValue="" required>
            <option value="" disabled>
              Choose one
            </option>
            {TIMELINES.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          {error("timeline")}
        </div>
      </div>

      <div className="form__field">
        <label className="form__label" htmlFor="f-notes">
          Anything we should know <span className="form__optional">(optional)</span>
        </label>
        <textarea {...field("notes")} maxLength={2000} />
      </div>

      <div className="form__field">
        <label className="form__check">
          <input
            type="checkbox"
            name="consent"
            aria-invalid={err.consent ? true : undefined}
            aria-describedby={err.consent ? "e-consent" : undefined}
            required
          />
          <span>
            I agree that Munerate may store these details and use them to reply to this request, as described in the{" "}
            <Link className="link" href="/legal/privacy">
              privacy notice
            </Link>
            .
          </span>
        </label>
        {error("consent")}
      </div>

      <Turnstile />

      <div>
        <button className="btn btn--primary" type="submit" disabled={pending}>
          {pending ? "Sending…" : audience.cta}
        </button>
      </div>
      <p className="form__hint">
        Submitting this form is a request for information. It is not an application for credit or insurance, and
        nothing here is an offer.
      </p>
    </form>
  );
}
