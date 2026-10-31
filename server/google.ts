import { google } from "googleapis";
import type { Credentials } from "google-auth-library";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "node:crypto";
import { config } from "./config.js";
import { HttpError } from "./errors.js";
import { readWorkspace, mutateWorkspace } from "./store.js";
import type { Draft, Meeting } from "../shared/domain.js";

export const googleScopes = [
  "https://www.googleapis.com/auth/gmail.compose",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.events.freebusy",
];
export function encryptTokens(tokens: Credentials) {
  if (!config.encryptionKey)
    throw new HttpError(503, "Token encryption is not configured.");
  const iv = randomBytes(12),
    cipher = createCipheriv(
      "aes-256-gcm",
      Buffer.from(config.encryptionKey, "hex"),
      iv,
    );
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(tokens), "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), encrypted]
    .map((v) => v.toString("base64url"))
    .join(".");
}
export function decryptTokens(value: string): Credentials {
  if (!config.encryptionKey)
    throw new HttpError(503, "Token encryption is not configured.");
  const [iv, tag, body] = value
    .split(".")
    .map((v) => Buffer.from(v, "base64url"));
  const cipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(config.encryptionKey, "hex"),
    iv,
  );
  cipher.setAuthTag(tag);
  return JSON.parse(
    Buffer.concat([cipher.update(body), cipher.final()]).toString("utf8"),
  ) as Credentials;
}
export function oauthClient() {
  if (!config.googleClientId || !config.googleClientSecret)
    throw new HttpError(
      503,
      "Add Google OAuth credentials to connect Gmail and Calendar.",
    );
  return new google.auth.OAuth2(
    config.googleClientId,
    config.googleClientSecret,
    config.googleRedirect,
  );
}
export async function authorizedGoogle(userId: string) {
  const workspace = await readWorkspace(userId);
  if (!workspace.googleTokens)
    throw new HttpError(
      409,
      "Connect your Google account before using Gmail or Calendar.",
    );
  const auth = oauthClient();
  auth.setCredentials(decryptTokens(workspace.googleTokens));
  auth.on("tokens", (tokens) => {
    void mutateWorkspace(userId, (w) => {
      if (w.googleTokens)
        w.googleTokens = encryptTokens({
          ...decryptTokens(w.googleTokens),
          ...tokens,
        });
    }).catch(() => {
      console.error("Could not persist refreshed Google credentials.");
    });
  });
  return auth;
}
export function mimeMessage(draft: Pick<Draft, "to" | "subject" | "body">) {
  if (/[\r\n]/.test(draft.to + draft.subject))
    throw new HttpError(400, "Recipient and subject must be single lines.");
  return Buffer.from(
    `To: ${draft.to}\r\nSubject: =?UTF-8?B?${Buffer.from(draft.subject).toString("base64")}?=\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${Buffer.from(draft.body).toString("base64")}`,
  ).toString("base64url");
}
export async function saveGmailDraft(userId: string, draft: Draft) {
  const gmail = google.gmail({
    version: "v1",
    auth: await authorizedGoogle(userId),
  });
  const body = { message: { raw: mimeMessage(draft) } };
  const response = draft.gmailDraftId
    ? await gmail.users.drafts.update({
        userId: "me",
        id: draft.gmailDraftId,
        requestBody: body,
      })
    : await gmail.users.drafts.create({ userId: "me", requestBody: body });
  return response.data.id!;
}
export async function sendGmail(userId: string, draft: Draft) {
  const gmail = google.gmail({
    version: "v1",
    auth: await authorizedGoogle(userId),
  });
  // No automatic retries: delivery timeouts have an ambiguous outcome.
  if (draft.gmailDraftId) {
    await gmail.users.drafts.update(
      {
        userId: "me",
        id: draft.gmailDraftId,
        requestBody: { message: { raw: mimeMessage(draft) } },
      },
      { retry: false, timeout: 30000 },
    );
    const response = await gmail.users.drafts.send(
      { userId: "me", requestBody: { id: draft.gmailDraftId } },
      { retry: false, timeout: 30000 },
    );
    return response.data.id!;
  }
  const response = await gmail.users.messages.send(
    { userId: "me", requestBody: { raw: mimeMessage(draft) } },
    { retry: false, timeout: 30000 },
  );
  return response.data.id!;
}
export async function listGoogleWorkspace(userId: string) {
  const auth = await authorizedGoogle(userId),
    gmail = google.gmail({ version: "v1", auth }),
    calendar = google.calendar({ version: "v3", auth });
  const [messages, events] = await Promise.all([
    gmail.users.messages.list({
      userId: "me",
      labelIds: ["SENT"],
      maxResults: 20,
    }),
    calendar.events.list({
      calendarId: "primary",
      timeMin: new Date().toISOString(),
      maxResults: 50,
      singleEvents: true,
      orderBy: "startTime",
    }),
  ]);
  const sent = await Promise.all(
    (messages.data.messages || []).slice(0, 10).map(async (m) => {
      const { data } = await gmail.users.messages.get({
        userId: "me",
        id: m.id!,
        format: "metadata",
        metadataHeaders: ["To", "Subject", "Date"],
      });
      const headers = data.payload?.headers || [];
      const h = (name: string) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())
          ?.value || "";
      return {
        id: data.id!,
        to: h("To"),
        subject: h("Subject"),
        at: new Date(Number(data.internalDate || Date.now())).toISOString(),
        snippet: data.snippet || "",
      };
    }),
  );
  return {
    sent,
    events: (events.data.items || []).map((e) => ({
      id: e.id!,
      company: e.attendees?.[0]?.email || "Google Calendar",
      title: e.summary || "Untitled event",
      start: e.start?.dateTime || e.start?.date || "",
      end: e.end?.dateTime || e.end?.date || "",
      attendee: e.attendees?.[0]?.email || "",
      link: e.htmlLink || undefined,
      source: "google" as const,
    })),
  };
}
export async function bookGoogleMeeting(
  userId: string,
  meeting: Meeting,
  timezone: string,
) {
  const calendar = google.calendar({
    version: "v3",
    auth: await authorizedGoogle(userId),
  });
  const busy = await calendar.freebusy.query({
    requestBody: {
      timeMin: meeting.start,
      timeMax: meeting.end,
      items: [{ id: "primary" }],
    },
  });
  const primary = busy.data.calendars?.primary;
  if (primary?.errors?.length || !primary)
    throw new HttpError(
      502,
      "Google could not verify calendar availability. Try again before booking.",
    );
  if (primary.busy?.length)
    throw new HttpError(
      409,
      "That time overlaps an existing calendar event. Choose another time.",
    );
  // Stable Google event ID makes an uncertain request safe to reconcile.
  const eventId = createHash("sha256")
    .update(`${userId}:${meeting.id}`)
    .digest("hex");
  const { data } = await calendar.events.insert(
    {
      calendarId: "primary",
      sendUpdates: "all",
      requestBody: {
        id: eventId,
        summary: meeting.title,
        description: `Discovery conversation with ${meeting.company}. Scheduled with Jordy.`,
        start: { dateTime: meeting.start, timeZone: timezone },
        end: { dateTime: meeting.end, timeZone: timezone },
        attendees: [{ email: meeting.attendee }],
      },
    },
    { retry: false, timeout: 30000 },
  );
  return {
    ...meeting,
    id: data.id!,
    link: data.htmlLink || undefined,
    source: "google" as const,
  };
}
