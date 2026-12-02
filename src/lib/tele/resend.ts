/**
 * Emails for the telemetry demo gate. Sending goes through src/lib/mail.ts:
 * no address lives in code, and without a configured inbox the admin
 * notification is not sent (the caller reports the failure).
 */
import { esc, shell, type Email } from "@/lib/mail";

export { sendEmail, notifyAddress } from "@/lib/mail";

export interface AccessApplication {
  org: string;
  orgType: string;
  name: string;
  role: string;
  email: string;
  website: string;
  ips: string[];
  useCase: string;
  submitterIp: string;
}

type EmailPayload = Email;

export function adminEmail(app: AccessApplication, to: string): EmailPayload {
  const rows = [
    ["Organisation", app.org],
    ["Type", app.orgType],
    ["Contact", app.name],
    ["Role", app.role || "—"],
    ["Email", app.email],
    ["Website", app.website || "—"],
    ["Use case", app.useCase || "—"],
    ["Submitted from IP", app.submitterIp || "unknown"],
    ["Submitted at", new Date().toISOString()],
  ];
  const whitelistLine = app.ips.join(", ");
  return {
    to,
    replyTo: app.email,
    subject: `Telemetry demo access request — ${app.org}`,
    text:
      rows.map(([k, v]) => `${k}: ${v}`).join("\n") +
      `\n\nRequested IPs:\n${app.ips.join("\n")}\n\nAppend to TELE_WHITELIST:\n${whitelistLine}`,
    html: shell(
      `<h1 style="font-size:16px;letter-spacing:.18em;text-transform:uppercase;font-weight:500">Access request</h1>
       <table style="border-collapse:collapse;width:100%;font-size:14px">${rows
         .map(
           ([k, v]) =>
             `<tr><td style="padding:6px 12px 6px 0;color:#6b7684;white-space:nowrap;vertical-align:top">${esc(k!)}</td><td style="padding:6px 0">${esc(v!)}</td></tr>`,
         )
         .join("")}</table>
       <p style="font-size:14px;margin-top:20px"><strong>Requested IPs</strong></p>
       <pre style="background:#E8ECEF;padding:12px;font-size:13px;overflow:auto">${esc(app.ips.join("\n"))}</pre>
       <p style="font-size:14px">Append to <code>TELE_WHITELIST</code>:</p>
       <pre style="background:#E8ECEF;padding:12px;font-size:13px;overflow:auto">${esc(whitelistLine)}</pre>`,
    ),
  };
}

export function applicantEmail(app: AccessApplication): EmailPayload {
  return {
    to: app.email,
    subject: "munerate — your telemetry demo access request",
    text: `Hello ${app.name},

We received your request for access to the Munerate telemetry demo for ${app.org}.

Requested IPs:
${app.ips.join("\n")}

We review every application promptly. Once your IPs are whitelisted you'll hear from us at this address, and the demo will load at the same address you applied from.

— munerate
Finance for intelligence`,
    html: shell(
      `<p style="font-size:15px">Hello ${esc(app.name)},</p>
       <p style="font-size:15px">We received your request for access to the Munerate telemetry demo for <strong>${esc(app.org)}</strong>.</p>
       <p style="font-size:14px;margin-top:20px"><strong>Requested IPs</strong></p>
       <pre style="background:#E8ECEF;padding:12px;font-size:13px;overflow:auto">${esc(app.ips.join("\n"))}</pre>
       <p style="font-size:15px">We review every application promptly. Once your IPs are whitelisted you'll hear from us at this address, and the demo will load at the same address you applied from.</p>`,
    ),
  };
}
