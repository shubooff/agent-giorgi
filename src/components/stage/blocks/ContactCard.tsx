"use client";

import { type ReactNode, useState } from "react";
import { approve, deny, validateDraft } from "@/lib/contact/approval";
import { useApply, useCalls, useEvents } from "@/lib/graph/store";
import type { ContactCardBlock } from "@/lib/schema";
import { Icon } from "../Icon";
import { APPROVE_BUTTON_ID, DENY_BUTTON_ID } from "../ids";

const FIELDS = [
  { key: "name", label: "Name", multiline: false },
  { key: "email", label: "Email", multiline: false },
  { key: "message", label: "Message", multiline: true },
] as const;

const HINT = "Nothing is sent until you approve it.";
// Ruling P17: plainly "Not sent" above the form, so nothing beside it can read as success.
const DENIED_LINE = "Not sent. Your draft is still here; change it or leave it.";
const SENDING_LINE = "Sending…";
const FAILED_FALLBACK = "Could not send. Try again in a minute.";
const SENT_FALLBACK = "Sent.";

type Form = Record<string, string>;

/**
 * `contact-card` (spec 03 §5, R-4). The one block with behaviour.
 *
 * **Approving is one step** (ruling P2): the primary button is "Approve and send", it is disabled
 * until the form validates against `ContactDraftSchema`, and it and the graph node's `APPROVE` are
 * the same action — both call `approve()` in `src/lib/contact/approval.ts`, which is the one place
 * the decision is made. `DENY` cancels and the card returns to its form **with the text kept**
 * (ruling P3).
 *
 * The fields are this component's own state, not the block's: the visitor is typing, and what is
 * sent is the form as they left it rather than what the model wrote. The block's `draft` seeds
 * them once, and is empty on the replay path because no model ran.
 */
export function ContactCard({ block }: { block: ContactCardBlock }): ReactNode {
  const apply = useApply();
  const calls = useCalls();
  const events = useEvents();
  const [form, setForm] = useState<Form>(() => ({
    name: block.draft?.name ?? "",
    email: block.draft?.email ?? "",
    message: block.draft?.message ?? "",
  }));
  const [busy, setBusy] = useState(false);

  const validation = validateDraft(form);
  const errors = validation.ok ? {} : validation.errors;
  const sending = block.state === "awaiting-approval" || busy;

  if (block.state === "sent") {
    return (
      <div className="ag-card" data-region="block-contact" data-state="sent">
        <h3 className="ag-title">Contact Giorgi</h3>
        <p className="ag-status-line ag-status-line--ok" data-part="message">
          {block.message ?? SENT_FALLBACK}
        </p>
      </div>
    );
  }

  // The call this card decides is the one awaiting an approval. It carries the node slug the two
  // outcome events have to name, so nothing here has to know a slug of its own.
  const call = calls.find((candidate) => candidate.state === "awaiting-approval");
  const last = events[events.length - 1];
  const target =
    call === undefined || call.approvalId === null
      ? null
      : {
          callId: call.callId,
          approvalId: call.approvalId,
          nodeSlug: call.nodeSlug,
          blockId: block.id,
        };

  const errorId = `${block.id}-send-error`;

  const run = (action: "approve" | "deny"): void => {
    if (target === null) return;
    const approval = {
      apply,
      target,
      now: () => performance.now(),
      baseSeq: last?.seq ?? 0,
      baseAtMs: last?.atMs ?? 0,
    };
    if (action === "deny") {
      deny(approval, form);
      return;
    }
    setBusy(true);
    void approve(approval, form).finally(() => {
      setBusy(false);
    });
  };

  return (
    <div className="ag-card" data-region="block-contact" data-state={block.state}>
      <h3 className="ag-title">Contact Giorgi</h3>

      {/* Ruling P16: the coral stays and the triangle and the message are added to it. */}
      {block.state === "failed" ? (
        <p className="ag-status-line ag-status-line--error" id={errorId} data-part="message">
          <Icon name="warning" />
          {block.message ?? FAILED_FALLBACK}
        </p>
      ) : null}
      {block.state === "denied" ? (
        <p className="ag-status-line ag-muted" data-part="message">
          {DENIED_LINE}
        </p>
      ) : null}
      {sending ? (
        <p className="ag-status-line ag-muted" data-part="message">
          {SENDING_LINE}
        </p>
      ) : null}

      {FIELDS.map((field) => {
        const id = `${block.id}-${field.key}`;
        const value = form[field.key] ?? "";
        // An empty field is not yet a mistake; a field the visitor has started and left invalid
        // is, and saying so while they type is kinder than a button that stays grey for no
        // visible reason.
        const error = value === "" ? undefined : errors[field.key];
        const shared = {
          id,
          value,
          readOnly: sending,
          "aria-invalid": error === undefined ? undefined : (true as const),
          "aria-describedby": error === undefined ? undefined : `${id}-error`,
          onChange: (event: { target: { value: string } }): void => {
            setForm((previous) => ({ ...previous, [field.key]: event.target.value }));
          },
        };
        return (
          <div className="ag-field" key={field.key}>
            <label htmlFor={id}>{field.label}</label>
            {field.multiline ? (
              <textarea rows={4} {...shared} />
            ) : (
              <input type={field.key === "email" ? "email" : "text"} {...shared} />
            )}
            {error === undefined ? null : (
              <span className="ag-field__error" id={`${id}-error`}>
                {error}
              </span>
            )}
          </div>
        );
      })}

      <div className="ag-contact__actions">
        <button
          type="button"
          className="ag-btn ag-btn--approve"
          // The shared id belongs to the button of the approval that is actually pending, which
          // the stage moves focus to. A card with nothing to decide — a state on the component
          // sheet — takes its own id, so the document never holds two of the same.
          id={target === null ? `${block.id}-approve` : APPROVE_BUTTON_ID}
          disabled={!validation.ok || sending || target === null}
          {...(block.state === "failed" ? { "aria-describedby": errorId } : {})}
          onClick={() => {
            run("approve");
          }}
        >
          Approve and send
        </button>
        <button
          type="button"
          className="ag-btn ag-btn--deny"
          id={target === null ? `${block.id}-deny` : DENY_BUTTON_ID}
          disabled={sending || target === null}
          onClick={() => {
            run("deny");
          }}
        >
          Deny
        </button>
        <span className="ag-mono-telemetry">{HINT}</span>
      </div>
    </div>
  );
}
