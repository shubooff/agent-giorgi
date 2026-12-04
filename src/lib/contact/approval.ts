import type { RunState } from "@/lib/run/state";
import {
  type AgentEvent,
  type ApprovalResponseEvent,
  type ContactDraft,
  type ContactRequest,
  ContactRequestSchema,
  type DraftIntent,
  type ToolErrorEvent,
  type ToolResultEvent,
} from "@/lib/schema";
import { type ContactOutcome, failureOf } from "./endpoint";

// Spec 03 section 8.3: the one module that emits the events after `run-finish`. The draft card
// calls `approve` and `deny`; nothing else answers an approval. Ported from
// `archive/r-4-contact-card-and-approval` `lib/contact/approval.ts` (D-033), without the graph's
// node slugs, the approval id and the contact-card blocks the old union carried: the draft card is
// built from the run's own approval (spec 02 section 7), so the only events are
// `approval-response` and then the browser's `tool-result` or `tool-error`.
//
// Every number is measured (rule 3). An event's `atMs` is the run's `run-finish` offset plus the
// browser's own milliseconds since the card first showed the pending approval; `durationMs` is the
// request's own time, from the post to its answer. `seq` continues the run's numbering.

export const FORM_FIELDS = ["name", "email", "message"] as const;
export type FormField = (typeof FORM_FIELDS)[number];
export type ContactForm = Readonly<Record<FormField, string>>;

// The form starts from the draft (spec 03 section 8.2): empty on the replay path.
export function formOf(draft: ContactDraft): ContactForm {
  return { name: draft.name, email: draft.email, message: draft.message };
}

// The body `POST /api/contact` accepts, or null while the form does not satisfy
// `ContactRequestSchema` (spec 01 section 1.8): `Approve and send` is enabled only when it does.
export function contactRequest(
  form: ContactForm,
  intent: DraftIntent | null,
): ContactRequest | null {
  const parsed = ContactRequestSchema.safeParse({ ...form, intent });
  return parsed.success ? parsed.data : null;
}

// Which fields `ContactRequestSchema` rejects, by the path of each issue.
export function invalidFields(form: ContactForm): ReadonlySet<FormField> {
  const parsed = ContactRequestSchema.safeParse({ ...form, intent: null });
  const fields = new Set<FormField>();
  if (parsed.success) return fields;
  for (const issue of parsed.error.issues) {
    const field = FORM_FIELDS.find((name) => name === issue.path[0]);
    if (field !== undefined) fields.add(field);
  }
  return fields;
}

// Where focus goes when the approval is raised (spec 03 section 8.2): the first empty or invalid
// field, or null when the form is valid, which on the live path sends it to `Approve and send`.
export function firstInvalid(form: ContactForm): FormField | null {
  const invalid = invalidFields(form);
  return FORM_FIELDS.find((field) => invalid.has(field)) ?? null;
}

// The approval a visitor may answer: the run has ended awaiting it and nothing was decided yet.
export type Pending = {
  readonly runId: string;
  readonly callId: string;
  readonly intent: DraftIntent;
  // The last event's seq, and run-finish's atMs, which the browser's events continue from.
  readonly seq: number;
  readonly baseMs: number;
};

export function pendingApproval(run: RunState): Pending | null {
  const { approval, runId, finishedAtMs } = run;
  const last = run.events.at(-1);
  if (
    run.status !== "awaiting-approval" ||
    approval?.state !== "pending" ||
    runId === null ||
    finishedAtMs === null ||
    last === undefined
  ) {
    return null;
  }
  return {
    runId,
    callId: approval.callId,
    intent: approval.draft.intent,
    seq: last.seq,
    baseMs: finishedAtMs,
  };
}

function offset(pending: Pending, elapsedMs: number): number {
  return pending.baseMs + Math.max(0, Math.round(elapsedMs));
}

// The human's decision, `elapsedMs` after the card showed the approval.
export function approvalResponseEvent(
  pending: Pending,
  approved: boolean,
  elapsedMs: number,
): ApprovalResponseEvent {
  return {
    type: "approval-response",
    seq: pending.seq + 1,
    atMs: offset(pending, elapsedMs),
    callId: pending.callId,
    approved,
  };
}

// `tool-result.summary` takes at most 160 characters (spec 01); the server's message is at most 200.
const SUMMARY_MAX = 160;

// What the send came to, `elapsedMs` after the card showed the approval, the request having taken
// `durationMs`. It follows the approval-response, one seq later.
export function outcomeEvent(
  pending: Pending,
  outcome: ContactOutcome,
  elapsedMs: number,
  durationMs: number,
): ToolResultEvent | ToolErrorEvent {
  const base = {
    seq: pending.seq + 2,
    atMs: offset(pending, elapsedMs),
    callId: pending.callId,
    tool: "draft_contact" as const,
    durationMs: Math.max(0, Math.round(durationMs)),
  };
  return outcome.sent
    ? {
        type: "tool-result",
        ...base,
        summary: outcome.message.slice(0, SUMMARY_MAX),
        itemCount: 0,
        sourceIds: [],
      }
    : { type: "tool-error", ...base, message: outcome.message };
}

export type ApprovalDeps = {
  readonly apply: (event: AgentEvent) => void;
  readonly getRun: () => RunState;
  // The browser's monotonic clock (`performance.now`); a test passes its own.
  readonly now: () => number;
  // When the card first showed the pending approval, on that clock.
  readonly shownAt: number;
  readonly post: (request: ContactRequest) => Promise<ContactOutcome>;
  // The cost of `approval-response` in the page's pacing table (spec 02 section 10.2): the approved
  // call's ticket flies for this long, so the outcome is held until it has landed (D-057).
  readonly holdMs: number;
  readonly wait: (ms: number) => Promise<void>;
  // The config's `ui.contact.noReason`: what a send that rejected without a message of its own says.
  readonly noReason: string;
};

export type ApprovalResult = "sent" | "failed" | "denied" | "ignored";

// `Approve and send` (spec 03 section 8.3, item 1). It answers only a pending approval and a valid
// form; a second press while a send is in flight finds the approval sending and does nothing. The
// outcome is applied only if the run on the board is still the one approved: a chip clicked during
// the send started another run, which the answer must not reach.
//
// It never rejects (#191). A `post` that rejects or throws instead of answering is a failure like a network
// error, in the error's words or the config's line, measured when it rejected, so the card leaves
// `sending` for `Not sent`. A `wait` that rejects or throws only ends the hold: the answer is applied at once
// and unchanged, because the hold decides when it is shown, never what it says (D-057 item 1).
export async function approve(deps: ApprovalDeps, form: ContactForm): Promise<ApprovalResult> {
  const pending = pendingApproval(deps.getRun());
  if (pending === null) return "ignored";
  const request = contactRequest(form, pending.intent);
  if (request === null) return "ignored";
  const decidedAt = deps.now();
  deps.apply(approvalResponseEvent(pending, true, decidedAt - deps.shownAt));
  if (deps.getRun().approval?.state !== "sending") return "ignored";
  // `await` inside `try` turns a throw before the promise exists and a rejection of it into the same
  // outcome (review of batch b-16, finding 2).
  let outcome: ContactOutcome;
  try {
    outcome = await deps.post(request);
  } catch (error: unknown) {
    outcome = failureOf(error, deps.noReason);
  }
  const answeredAt = deps.now();
  const releaseAt = decidedAt + deps.holdMs;
  if (answeredAt < releaseAt) {
    try {
      await deps.wait(releaseAt - answeredAt);
    } catch {
      // The hold only decides when the answer shows.
    }
  }
  if (deps.getRun().runId !== pending.runId) return "ignored";
  deps.apply(outcomeEvent(pending, outcome, answeredAt - deps.shownAt, answeredAt - decidedAt));
  return outcome.sent ? "sent" : "failed";
}

// `Deny` (spec 03 section 8.3, item 2): no request; the run is done, not awaiting approval.
export function deny(
  deps: Pick<ApprovalDeps, "apply" | "getRun" | "now" | "shownAt">,
): ApprovalResult {
  const pending = pendingApproval(deps.getRun());
  if (pending === null) return "ignored";
  deps.apply(approvalResponseEvent(pending, false, deps.now() - deps.shownAt));
  return "denied";
}
