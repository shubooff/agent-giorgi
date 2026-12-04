import type { ReactNode, Ref } from "react";
import { ErrorIcon } from "@/components/shell/ErrorIcon";
import { type ContactForm, FORM_FIELDS, type FormField } from "@/lib/contact/approval";
import type { DraftView } from "@/lib/run/selectors";
import type { Ui } from "@/lib/schema";

// Spec 03 section 8.2, spec 07 section 3.10: the contact run's draft card, with no hooks and no
// client directive (D-042's pattern). DraftCard, rendered by the Answer tab's island, holds the
// form and the focus and renders this; /e2e/states renders it on the server from a played run. The
// card's state is the run's approval (`pending`, `sending`, `sent`, `failed`, `denied`); every word
// is the config's (`ui.contact`) or the message an event carried (rule 3). No state changes the
// card's size except the lines it adds below the buttons (spec 07 section 3.10).

export type ContactWords = Ui["contact"];

export type DraftHandlers = {
  readonly onField: (field: FormField, value: string) => void;
  readonly onApprove: () => void;
  readonly onDeny: () => void;
  readonly onAgain: () => void;
};

export type DraftRefs = {
  readonly card: Ref<HTMLElement>;
  readonly field: (field: FormField) => (element: HTMLElement | null) => void;
  readonly approve: Ref<HTMLButtonElement>;
  readonly note: Ref<HTMLParagraphElement>;
  readonly again: Ref<HTMLButtonElement>;
};

// `ContactRequestSchema`'s caps (spec 01 section 1.8), so the form cannot outgrow what is sent.
const MAX_LENGTH: Readonly<Record<FormField, number>> = { name: 80, email: 160, message: 1200 };

export function DraftCardView(props: {
  readonly view: DraftView;
  readonly words: ContactWords;
  readonly form: ContactForm;
  // The fields whose error shows: those the visitor has edited and left invalid.
  readonly errors: ReadonlySet<FormField>;
  // Whether `ContactRequestSchema` accepts the form.
  readonly valid: boolean;
  // Unique per page: the sheet shows several cards.
  readonly idPrefix: string;
  readonly handlers?: DraftHandlers;
  readonly refs?: DraftRefs;
}): ReactNode {
  const { view, words, form, handlers, refs } = props;
  const decided = view.state !== "pending";
  const settled = view.state === "failed" || view.state === "denied";
  const id = (part: string): string => `${props.idPrefix}-${part}`;
  return (
    <article
      className="card card--draft"
      data-card="draft"
      data-approval={view.state}
      ref={refs?.card}
    >
      <div className="card__k type-mono-badge">
        <span>{view.state === "sent" ? words.sent : words.draft}</span>
        <code>draft_contact</code>
      </div>
      <h3 className="type-card-title">{words.title}</h3>
      <form
        className="dform"
        noValidate
        aria-label={words.title}
        onSubmit={handlers === undefined ? undefined : (event) => event.preventDefault()}
      >
        {FORM_FIELDS.map((field) => {
          const invalid = props.errors.has(field);
          const shared = {
            id: id(field),
            name: field,
            className: "type-card-text",
            maxLength: MAX_LENGTH[field],
            readOnly: decided,
            "aria-invalid": invalid,
            "aria-describedby": id(`${field}-err`),
            ref: refs?.field(field),
            ...(handlers === undefined
              ? { defaultValue: form[field] }
              : {
                  value: form[field],
                  onChange: (event: { currentTarget: { value: string } }) =>
                    handlers.onField(field, event.currentTarget.value),
                }),
          };
          return (
            <div className="dfield" key={field}>
              <label className="type-mono-badge" htmlFor={id(field)}>
                {words.fields[field]}
              </label>
              {field === "message" ? (
                <textarea {...shared} rows={4} />
              ) : (
                <input
                  {...shared}
                  type={field === "email" ? "email" : "text"}
                  autoComplete={field === "email" ? "email" : "name"}
                />
              )}
              <span className="err type-caption" id={id(`${field}-err`)}>
                {invalid ? words.errors[field] : ""}
              </span>
            </div>
          );
        })}
        <div className="btns">
          <button
            className="btn btn--ok type-label"
            type="button"
            disabled={decided || !props.valid}
            ref={refs?.approve}
            onClick={handlers?.onApprove}
          >
            {words.approve}
          </button>
          <button
            className="btn type-label"
            type="button"
            disabled={decided}
            onClick={handlers?.onDeny}
          >
            {words.deny}
          </button>
        </div>
      </form>
      <DraftNote view={view} words={words} noteRef={refs?.note} />
      {settled ? (
        <div className="btns">
          <button
            className="btn type-label"
            type="button"
            ref={refs?.again}
            onClick={handlers?.onAgain}
          >
            {words.again}
          </button>
        </div>
      ) : null}
    </article>
  );
}

// The line below the buttons: sending, sent with the server's message, not sent with the error's
// (with the error icon, spec 07 section 3.13), or not sent after a denial. It takes focus once the
// decision is made, so a screen reader hears it (spec 03 section 8.3).
function DraftNote(props: {
  readonly view: DraftView;
  readonly words: ContactWords;
  readonly noteRef: Ref<HTMLParagraphElement> | undefined;
}): ReactNode {
  const { view, words } = props;
  if (view.state === "pending") return null;
  const line = ((): ReactNode => {
    switch (view.state) {
      case "sending":
        return words.sending;
      case "sent":
        return (
          <>
            <strong>{words.sent}</strong> {view.message}
          </>
        );
      case "failed":
        return (
          <>
            <ErrorIcon />
            <strong>{words.notSent}</strong> {view.message}
          </>
        );
      case "denied":
        return (
          <>
            <strong>{words.notSent}</strong> {words.denied}
          </>
        );
    }
  })();
  return (
    <p className="dnote type-card-text" data-note={view.state} tabIndex={-1} ref={props.noteRef}>
      {line}
    </p>
  );
}
