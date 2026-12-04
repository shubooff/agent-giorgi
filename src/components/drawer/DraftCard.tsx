import { type ReactNode, useEffect, useRef, useState } from "react";
import { usePlayQuery } from "@/components/replay/RunPlayer";
import {
  approve,
  type ApprovalDeps,
  type ContactForm,
  contactRequest,
  deny,
  firstInvalid,
  formOf,
  type FormField,
  invalidFields,
} from "@/lib/contact/approval";
import { postContact } from "@/lib/contact/endpoint";
import { costTable, viewportPacing } from "@/lib/replay/pacer";
import type { DraftView } from "@/lib/run/selectors";
import { useApply, useRunSnapshot } from "@/lib/run/store";
import { useSetUi, useUiSnapshot } from "@/lib/ui/store";
import { type ContactWords, DraftCardView } from "./draft-views";

// Spec 03 section 8: the draft card's island part, rendered by AnswerPane (no directive of its own:
// it runs where its importer runs). It holds the visitor's form, moves focus, and calls the
// approval module, the one place the browser answers an approval (`src/lib/contact/approval.ts`).
// Its state is the form and which fields were edited: UI, never telemetry (rule 2). The card's
// status comes from the run's own approval.
//
// Focus (spec 03 section 8.2): when the approval is raised, to the first empty or invalid field, or
// to `Approve and send` when the draft arrives valid. Once the visitor decides, to the line below
// the buttons while sending and after a send, and to `Start again` after a failure or a denial, so a
// button that turns disabled under focus never drops it to the page.

// `?contact=endpoint` in a build made with `NEXT_PUBLIC_E2E=1`: the browser tests' way to send to
// an intercepted `/api/contact` (D-057). Read at the press, never in render (rule 9).
function endpointFor(path: string | null): string | null {
  if (path === null) return null;
  return new URLSearchParams(window.location.search).get("contact") === "endpoint" ? path : null;
}

export function DraftCard(props: {
  readonly view: DraftView;
  readonly words: ContactWords;
  // `/api/contact` in a flagged build, null otherwise: the mock (spec 03 section 8.4).
  readonly endpoint: string | null;
}): ReactNode {
  const { view, words } = props;
  const apply = useApply();
  const getRun = useRunSnapshot();
  const playQuery = usePlayQuery();
  const setUi = useSetUi();
  const getUi = useUiSnapshot();
  const [form, setForm] = useState<ContactForm>(() => getUi().contactCarry ?? formOf(view.draft));
  const [edited, setEdited] = useState<ReadonlySet<FormField>>(() => new Set());
  const cardRef = useRef<HTMLElement>(null);
  const fields = useRef<Partial<Record<FormField, HTMLElement>>>({});
  const approveRef = useRef<HTMLButtonElement>(null);
  const noteRef = useRef<HTMLParagraphElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);
  // When this card first showed its pending approval, on the browser's clock: the events after
  // run-finish are measured from it.
  const shownAt = useRef<number | null>(null);
  const focused = useRef<DraftView["state"] | null>(null);

  // The carry is taken once, by the card that started from it.
  useEffect(() => {
    if (getUi().contactCarry !== null) setUi({ contactCarry: null });
  }, [getUi, setUi]);

  useEffect(() => {
    if (view.state === "pending" && shownAt.current === null) shownAt.current = performance.now();
    if (focused.current === view.state) return;
    const previous = focused.current;
    focused.current = view.state;
    const card = cardRef.current;
    const active = document.activeElement;
    // A decision moves focus only from inside the card, or from the page where a disabled button
    // dropped it.
    const owns = card !== null && (card.contains(active) || active === document.body);
    switch (view.state) {
      case "pending": {
        if (previous !== null) return;
        const field = firstInvalid(form);
        (field === null ? approveRef.current : fields.current[field])?.focus();
        return;
      }
      case "sending":
      case "sent":
        if (owns) noteRef.current?.focus();
        return;
      case "failed":
      case "denied":
        if (owns) againRef.current?.focus();
        return;
    }
  });

  const invalid = invalidFields(form);
  const valid = contactRequest(form, view.draft.intent) !== null;
  const errors = new Set([...edited].filter((field) => invalid.has(field)));

  const deps = (): ApprovalDeps => ({
    apply,
    getRun,
    now: () => performance.now(),
    shownAt: shownAt.current ?? performance.now(),
    post: (request) => postContact(request, { endpoint: endpointFor(props.endpoint), words }),
    holdMs: costTable(viewportPacing())["approval-response"].first,
    wait: (ms) =>
      new Promise((resolve) => {
        window.setTimeout(resolve, ms);
      }),
  });

  return (
    <DraftCardView
      view={view}
      words={words}
      form={form}
      errors={errors}
      valid={valid}
      idPrefix={`draft-${view.callId}`}
      handlers={{
        onField: (field, value) => {
          setForm((current) => ({ ...current, [field]: value }));
          setEdited((current) => new Set(current).add(field));
        },
        onApprove: () => {
          void approve(deps(), form);
        },
        onDeny: () => {
          deny(deps());
        },
        onAgain: () => {
          setUi({ contactCarry: form });
          const queryId = getRun().queryId;
          if (queryId !== null) playQuery(queryId);
        },
      }}
      refs={{
        card: cardRef,
        field: (field) => (element) => {
          if (element === null) delete fields.current[field];
          else fields.current[field] = element;
        },
        approve: approveRef,
        note: noteRef,
        again: againRef,
      }}
    />
  );
}
