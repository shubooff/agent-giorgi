import { Fragment, type ReactNode, type Ref } from "react";
import type { AnswerCard, Ui } from "@/lib/schema";
import type { AnswerPaneView, DraftView, PaneCard } from "@/lib/run/selectors";
import { TypedText } from "@/components/board/TypedText";

// Spec 03 section 6, spec 07 section 3.10: the Answer tab's views, with no hooks and no client
// directive (D-042's pattern). AnswerPane, the island, reads the run store and the accumulator and
// renders these; /e2e/states can render them from a run it builds on the server. Every word is the
// config's (`ui.answer`) or a field of a card or an event: nothing is computed for show (rule 3).

export type AnswerWords = Ui["answer"];

// A chip of a featured query: its id, which the controls of U-9 play, and its label.
export type ChipView = { readonly id: string; readonly label: string };

function Chips(props: { label: string; chips: readonly ChipView[] }): ReactNode {
  if (props.chips.length === 0) return null;
  return (
    <div className="follow">
      <span className="type-mono-badge">{props.label}</span>
      {props.chips.map((chip) => (
        <button className="chip type-chip" type="button" key={chip.id} data-chip-id={chip.id}>
          {chip.label}
        </button>
      ))}
    </div>
  );
}

function Head(props: {
  kind: string;
  tool: string | null;
  sample: boolean;
  words: AnswerWords;
}): ReactNode {
  return (
    <div className="card__k type-mono-badge">
      <span>{props.kind}</span>
      {props.tool === null ? null : <code>{props.tool}</code>}
      {props.sample ? <span className="sample type-mono-badge">{props.words.sample}</span> : null}
    </div>
  );
}

function Proof(props: { titles: readonly string[]; words: AnswerWords }): ReactNode {
  if (props.titles.length === 0) return null;
  return (
    <p className="type-card-text">
      {props.words.proof}: {props.titles.join(", ")}
    </p>
  );
}

// The body of one card, by kind (spec 01 owns the kinds). The draft card is U-13's (spec 03
// section 8) and renders nothing here yet.
function CardBody(props: { card: AnswerCard; words: AnswerWords }): ReactNode {
  const { card, words } = props;
  switch (card.card) {
    case "role":
      return (
        <>
          <h3 className="type-card-title">{card.title}</h3>
          <p className="type-card-text">
            {card.period.from}–{card.period.to ?? words.present} · {card.scope}
          </p>
          <Proof titles={card.proof.map((proof) => proof.title)} words={words} />
        </>
      );
    case "skill":
      return (
        <>
          <h3 className="type-card-title">{card.area}</h3>
          <div className="lvl">
            {card.items.map((item) => (
              <Fragment key={item.name}>
                <span>{item.name}</span>
                <em>{item.level}</em>
              </Fragment>
            ))}
          </div>
          <Proof titles={card.proof.map((proof) => proof.title)} words={words} />
        </>
      );
    case "project":
      return (
        <>
          <h3 className="type-card-title">
            {card.title} · {card.role}
          </h3>
          <p className="type-card-text">{card.text}</p>
          {card.figures.length === 0 ? null : (
            <div className="figs">
              {card.figures.map((figure) => (
                <div key={figure.label}>
                  <b>{figure.value}</b>
                  <span>{figure.label}</span>
                </div>
              ))}
            </div>
          )}
          {card.tags.length === 0 ? null : (
            <div className="tags">
              {card.tags.map((tag) => (
                <span key={tag}>{tag}</span>
              ))}
            </div>
          )}
        </>
      );
    case "story":
      return <p className="type-card-text">{card.story}</p>;
    case "now":
      return <p className="type-card-text">{card.now}</p>;
    case "principles":
      return (
        <>
          {card.principles.map((principle) => (
            <p className="type-card-text" key={principle.id}>
              {principle.text}
            </p>
          ))}
        </>
      );
    case "contact":
      return (
        <>
          {card.email === null ? null : <h3 className="type-card-title">{card.email}</h3>}
          <p className="type-card-text">{card.availability}</p>
          {card.links.length === 0 ? null : (
            <div className="tags">
              {card.links.map((link) => (
                <a key={link.href} href={link.href}>
                  {link.label}
                </a>
              ))}
            </div>
          )}
        </>
      );
    case "lab":
      return (
        <>
          <h3 className="type-card-title">{card.title}</h3>
          <p className="type-card-text">{card.summary}</p>
          <div className="tags">
            <span>{card.status}</span>
          </div>
        </>
      );
    case "draft":
      return null;
  }
}

// One card. It lands when AnswerPane mounts it (src/lib/ui/land.ts); the view itself is still.
export function AnswerCardView(props: { item: PaneCard; words: AnswerWords }): ReactNode {
  const { item, words } = props;
  if (item.card.card === "draft") return null;
  return (
    <article
      className="card"
      data-card={item.card.card}
      data-tool={item.tool ?? undefined}
      data-seq={item.seq}
    >
      <Head kind={item.card.card} tool={item.tool} sample={item.card.sample} words={words} />
      <CardBody card={item.card} words={words} />
    </article>
  );
}

const SKELETON = ["a", "b", "c"] as const;

export function AnswerPaneBody(props: {
  view: Exclude<AnswerPaneView, { kind: "welcome" }>;
  words: AnswerWords;
  suggestions: readonly ChipView[];
  followUps: (queryId: string) => readonly ChipView[];
  // The answer's card list, for the island that lands each card as it mounts.
  cardsRef?: Ref<HTMLDivElement>;
  // How much of the answer line is typed so far (D-053 item 4); the whole line when absent.
  lineShown?: string;
  // The contact run's draft card (spec 03 section 8.2): the kicker over a run that asked for
  // approval, and the card itself, which the island renders with its form and /e2e/states without.
  draft?: { readonly kicker: string; readonly render: (view: DraftView) => ReactNode };
}): ReactNode {
  const { view, words } = props;
  switch (view.kind) {
    case "composing":
      return (
        <>
          <div className="ans-k type-mono-badge">{words.composing}</div>
          <div className="cards">
            {SKELETON.map((key) => (
              <div className="card card--sk" key={key} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </div>
            ))}
          </div>
        </>
      );
    case "refused":
      return (
        <>
          <div className="ans-k type-mono-badge">{words.refused}</div>
          <h2 className="ans-t type-display">{view.prompt}</h2>
          <ul className="ans-checks">
            {view.checks.map((check) => (
              <li className="type-body-answer" key={check.name} data-check={check.name}>
                <code className="type-mono-tag">{check.name}</code> {check.detail}
              </li>
            ))}
          </ul>
          <Chips label={words.next} chips={props.suggestions} />
        </>
      );
    case "error":
      return (
        <>
          <div className="ans-k type-mono-badge">{words.error}</div>
          {view.prompt === null ? null : <h2 className="ans-t type-display">{view.prompt}</h2>}
          <p className="ans-line type-body-answer">{view.message}</p>
          <Chips label={words.next} chips={props.suggestions} />
        </>
      );
    case "answer": {
      const draft = view.draft === null || props.draft === undefined ? null : view.draft;
      return (
        <>
          <div className="ans-k type-mono-badge">
            {draft === null ? words.kicker : props.draft?.kicker}
          </div>
          <h2 className="ans-t type-display">{view.prompt}</h2>
          {view.line.length === 0 ? null : (
            <p className="ans-line type-body-answer">
              <TypedText text={view.line} shown={props.lineShown ?? view.line} reserve />
            </p>
          )}
          {view.cards.length === 0 && draft === null ? null : (
            <div className="cards" ref={props.cardsRef}>
              {view.cards.map((item) => (
                <AnswerCardView item={item} words={words} key={item.card.id} />
              ))}
              {draft === null ? null : (
                <Fragment key={`${draft.runId}:${draft.callId}`}>
                  {props.draft?.render(draft)}
                </Fragment>
              )}
            </div>
          )}
          {view.sources.length === 0 ? null : (
            <div className="sources type-mono-badge">
              <span>{words.sources}</span>
              {view.sources.map((id) => (
                <code key={id}>{id}</code>
              ))}
            </div>
          )}
          {view.followUpsOf === null ? null : (
            <Chips label={words.next} chips={props.followUps(view.followUpsOf)} />
          )}
        </>
      );
    }
  }
}
