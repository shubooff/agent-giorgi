import type { AgentEvent, ContactDraft } from "@/lib/schema";
import { ContactDraftSchema } from "@/lib/schema";
import { postContact } from "./endpoint";

// The one place the contact decision is made (D-018, spec 03 §5). **Both** the stage's card and
// the graph's contact node call these two functions, so "Approve and send" and the node's
// `APPROVE` are not two implementations of one idea — they are one.
//
// Approving is one step for the human (ruling P2): there is no separate submit. The button is
// disabled until `validateDraft` passes, and pressing it emits `approval-response`, posts, and
// then emits the outcome.
//
// Nothing here reads a clock to invent a duration: `durationMs` is measured around the request the
// browser actually made, which is the one number the browser is entitled to report (rule 3).

export type FieldErrors = Partial<Record<keyof ContactDraft, string>>;

export type DraftValidation =
  | { readonly ok: true; readonly draft: ContactDraft }
  | { readonly ok: false; readonly errors: FieldErrors };

/**
 * The browser's half of the validation. The server validates again for real, and the server's
 * answer is the one that counts (spec 03 §5); this is what enables the button and writes the
 * field errors.
 */
export function validateDraft(form: Readonly<Record<string, string>>): DraftValidation {
  const candidate: Record<string, string> = {
    name: form.name ?? "",
    email: form.email ?? "",
    message: form.message ?? "",
  };
  const context = form.context ?? "";
  if (context !== "") candidate.context = context;

  const parsed = ContactDraftSchema.safeParse(candidate);
  if (parsed.success) return { ok: true, draft: parsed.data };

  const errors: FieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string") continue;
    if (field !== "name" && field !== "email" && field !== "message" && field !== "context") {
      continue;
    }
    errors[field] ??= issue.message;
  }
  return { ok: false, errors };
}

export type ApprovalTarget = {
  readonly callId: string;
  readonly approvalId: string;
  /** The node the `tool-call` named, which the two outcome events have to carry. */
  readonly nodeSlug: string;
  /** The id of the `contact-card` block to replace, so the card moves through its own states. */
  readonly blockId: string;
};

export type Approval = {
  readonly apply: (event: AgentEvent) => void;
  readonly target: ApprovalTarget;
  /** A monotonic clock. The caller passes `performance.now`; a test passes its own. */
  readonly now: () => number;
  /** The last event the run emitted, so these continue its own numbering rather than restart it. */
  readonly baseSeq: number;
  readonly baseAtMs: number;
};

// The events this module emits come after `run-finish`, so their `atMs` continues the run's own
// offset: the last recorded offset plus what the browser has measured since the visitor decided.
// Nothing is invented — the elapsed time is the browser's own and is the only number it is
// entitled to report (rule 3).
function clockFrom(approval: Approval): { seq: () => number; atMs: () => number } {
  const startedAt = approval.now();
  let seq = approval.baseSeq;
  return {
    seq: () => ++seq,
    atMs: () => approval.baseAtMs + Math.max(0, Math.round(approval.now() - startedAt)),
  };
}

export type ApprovalOutcome = "sent" | "failed" | "denied" | "ignored";

/**
 * `APPROVE` and "Approve and send", which are the same action.
 *
 * 1. `approval-response { approved: true }`, so the node reads `active` while the request runs.
 * 2. `POST /api/contact` through the one endpoint function.
 * 3. `tool-result` with the duration the browser measured, and a `block` with `state: 'sent'`; or
 *    `tool-error` and a `block` with `state: 'failed'`.
 *
 * A second call while the first is in flight is the caller's to prevent — the card disables its
 * button — but the reducer also drops it, because the call is no longer `awaiting-approval`.
 */
export async function approve(
  approval: Approval,
  form: Readonly<Record<string, string>>,
): Promise<ApprovalOutcome> {
  const validation = validateDraft(form);
  if (!validation.ok) return "ignored";

  const { apply, target } = approval;
  const clock = clockFrom(approval);

  apply({
    type: "approval-response",
    seq: clock.seq(),
    atMs: clock.atMs(),
    callId: target.callId,
    approvalId: target.approvalId,
    approved: true,
  });

  apply({
    type: "block",
    seq: clock.seq(),
    atMs: clock.atMs(),
    block: {
      block: "contact-card",
      id: target.blockId,
      sourceIds: [],
      sample: false,
      state: "awaiting-approval",
      draft: validation.draft,
      message: null,
    },
  });

  const requestStartedAt = approval.now();
  const result = await postContact(validation.draft);
  const durationMs = Math.max(0, Math.round(approval.now() - requestStartedAt));

  if (result.ok) {
    apply({
      type: "tool-result",
      seq: clock.seq(),
      atMs: clock.atMs(),
      callId: target.callId,
      nodeSlug: target.nodeSlug,
      summary: result.message,
      durationMs,
      itemCount: 0,
      sourceIds: [],
    });
    apply({
      type: "block",
      seq: clock.seq(),
      atMs: clock.atMs(),
      block: {
        block: "contact-card",
        id: target.blockId,
        sourceIds: [],
        sample: false,
        state: "sent",
        draft: validation.draft,
        message: result.message,
      },
    });
    return "sent";
  }

  apply({
    type: "tool-error",
    seq: clock.seq(),
    atMs: clock.atMs(),
    callId: target.callId,
    nodeSlug: target.nodeSlug,
    message: result.message,
  });
  apply({
    type: "block",
    seq: clock.seq(),
    atMs: clock.atMs(),
    block: {
      block: "contact-card",
      id: target.blockId,
      sourceIds: [],
      sample: false,
      state: "failed",
      draft: validation.draft,
      message: result.message,
    },
  });
  return "failed";
}

/**
 * `DENY`. It cancels: no request is made, the call and the node go `denied`, and the card returns
 * to its form **with the visitor's text kept**, so they can change it and approve after all. The
 * phase goes back to `IDLE` — neutral, because nothing was sent and a denial is a decision rather
 * than a failure (ruling P3, revised).
 */
export function deny(approval: Approval, form: Readonly<Record<string, string>>): ApprovalOutcome {
  const { apply, target } = approval;
  const clock = clockFrom(approval);

  apply({
    type: "approval-response",
    seq: clock.seq(),
    atMs: clock.atMs(),
    callId: target.callId,
    approvalId: target.approvalId,
    approved: false,
  });

  // The form again, with whatever the visitor had typed. A draft that does not validate yet cannot
  // be carried in the block, whose `draft` is a `ContactDraft`, so the card keeps its own fields
  // and the block only says which state to show.
  const validation = validateDraft(form);
  apply({
    type: "block",
    seq: clock.seq(),
    atMs: clock.atMs(),
    block: {
      block: "contact-card",
      id: target.blockId,
      sourceIds: [],
      sample: false,
      state: "form",
      draft: validation.ok ? validation.draft : null,
      message: null,
    },
  });
  return "denied";
}
