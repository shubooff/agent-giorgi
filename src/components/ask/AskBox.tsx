"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { Command } from "@/lib/schema";
import { usePlayLive, usePlayQuery } from "@/components/replay/RunPlayer";
import { useRunSnapshot, useRunTransition } from "@/lib/run/store";
import {
  type AskNotice,
  type AskWords,
  commandChips,
  focusesAsk,
  isCommandText,
  liveModeOn,
  readSubmission,
  runInProgress,
  settledNotice,
  withSlash,
} from "@/lib/ui/ask";
import { useAnnounce, useRequestBoot, useRequestDrawer, useSetUi, useUi } from "@/lib/ui/store";

// Spec 03 sections 3 and 4: the ask box's island. It renders the form, the hint and the chip row
// itself (D-042), from the same props the server had, so its first HTML is the region at rest: the
// form keeps `method="dialog"`, and without JavaScript nothing here runs (D-041).
//
// The box's text is UI state (`askText`, spec 02 section 9.2), which the gate reads while no run is in
// progress. The input stays uncontrolled, so text typed before hydration is kept and read on mount.
// With live mode off (D-031) a question shows the config's hint and starts nothing. With it on (Y-2)
// the question is posted to `/api/agent` through the run player's `playLive`, and the box says
// under itself whatever kept a run from starting, from the response and in the config's words
// (`liveNotice`). The commands are spec 03 section 3.3's, matched by the pure rules of
// `src/lib/ui/ask.ts`.

type SuggestionChip = { readonly id: string; readonly label: string };

const TEXT_FIELD = "input, textarea, select, [contenteditable='true']";

export function AskBox(props: {
  readonly maxLength: number;
  readonly placeholder: string;
  readonly label: string;
  readonly submit: string;
  // The config's notices: the live-off hint and live mode's (spec 03 section 3.2).
  readonly words: AskWords;
  // The config's `features.livePrompts`, and whether this build lets `?live=on` stand in for it
  // (a build made with `NEXT_PUBLIC_E2E=1` only, rule 19).
  readonly livePrompts: boolean;
  readonly testSwitch: boolean;
  readonly chips: readonly SuggestionChip[];
  readonly commands: readonly Command[];
  // The noscript note sits between the form and the chips, as the server drew it.
  readonly note: ReactNode;
}): ReactNode {
  const askText = useUi((state) => state.askText);
  const setUi = useSetUi();
  const requestBoot = useRequestBoot();
  const requestDrawer = useRequestDrawer();
  const announce = useAnnounce();
  const playQuery = usePlayQuery();
  const playLive = usePlayLive();
  const getRun = useRunSnapshot();
  const inputRef = useRef<HTMLInputElement>(null);
  // `/help` with an empty box shows every command chip until the box changes (spec 03 section 3.3).
  const [helpOpen, setHelpOpen] = useState(false);
  // The notice under the box (spec 03 section 3.2): the live-off hint, or what came of a live
  // question. A ref mirrors it, so a live question that resolves later reads the notice shown then.
  const [notice, setNotice] = useState<AskNotice | null>(null);
  const shown = useRef<AskNotice | null>(null);
  const hintId = useId();

  // Each notice is said once through the live region, when it appears; the same sentence again
  // while it shows says nothing new (spec 03 section 7.2).
  const show = (next: AskNotice | null): void => {
    if (next !== null && shown.current?.text !== next.text) announce(next.text);
    shown.current = next;
    setNotice(next);
  };

  const sync = (value: string): void => {
    setHelpOpen(false);
    show(null);
    setUi({ askText: value, askUnknown: false });
  };

  // A newer run takes away the notice that belonged to the run before it.
  useRunTransition((next, previous) => {
    if (next.runId !== previous.runId && shown.current?.lasts === "run") show(null);
  });

  // Text typed before the island hydrated counts as typed (the input is uncontrolled).
  useEffect(() => {
    const value = inputRef.current?.value ?? "";
    if (value.length > 0) setUi({ askText: value, askUnknown: false });
  }, [setUi]);

  const clear = (): void => {
    const input = inputRef.current;
    if (input !== null) input.value = "";
    sync("");
  };

  // A live question (Y-2). The box keeps the text until the server accepts the run, so a refusal
  // leaves it to send again; once accepted, the question is on the board and the box is cleared
  // for the next, unless it was typed in since. A refusal is shown only while the box still holds
  // the question it answered (`settledNotice`). When the question ends, a `busy` notice it caused
  // is no longer true and goes.
  const ask = (prompt: string): void => {
    void playLive(prompt, {
      onAccept: () => {
        if ((inputRef.current?.value ?? "").trim() === prompt) clear();
      },
    }).then((result) => {
      const next = settledNotice(result, props.words, prompt, inputRef.current?.value ?? "");
      if (next !== null) show(next);
      else if (shown.current?.lasts === "question") show(null);
    });
  };

  // A command that ran clears the box and restores the suggestion chips; focus goes to the box, so a
  // command chip that the clear removes does not take focus with it. `/stack` and `/rules` then move
  // it on into the drawer.
  const run = (command: Command): void => {
    clear();
    inputRef.current?.focus();
    const { action } = command;
    switch (action.kind) {
      case "replay":
        playQuery(action.queryId);
        return;
      case "tab":
        requestDrawer(action.tab, action.anchor);
        return;
      case "boot":
        // Not while a run plays or waits for approval (spec 02 section 12); the box still clears.
        if (!runInProgress(getRun().status)) requestBoot();
        return;
      case "help":
        setHelpOpen(true);
        return;
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const submission = readSubmission(inputRef.current?.value ?? "", props.commands);
    switch (submission.kind) {
      case "empty":
        return;
      case "question":
        if (liveModeOn(props.livePrompts, props.testSwitch, window.location.search)) {
          ask(submission.prompt);
          return;
        }
        // Live questions are off: nothing runs and the text stays (D-031).
        show({ text: props.words.liveOff, lasts: "box" });
        return;
      case "command":
        if (submission.match.kind === "run") run(submission.match.command);
        else setUi({ askUnknown: true });
        return;
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Esc in the box blurs it (spec 03 section 3.4); the drawer ignores an Esc from a text field.
    if (event.key === "Escape") inputRef.current?.blur();
  };

  // `/` outside a text field focuses the box with the slash in it (spec 03 section 3.4). A keydown
  // another handler has claimed (`defaultPrevented`) is left alone. The boot overlay's skip claims
  // none: the first key both ends the boot and does its own work, so a `/` that skips the boot also
  // focuses the box (D-048 item 5).
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent): void => {
      const input = inputRef.current;
      if (input === null) return;
      const inTextField =
        event.target instanceof Element && event.target.closest(TEXT_FIELD) !== null;
      if (!focusesAsk(event, inTextField)) return;
      event.preventDefault();
      const value = withSlash(input.value);
      input.value = value;
      input.focus();
      input.setSelectionRange(value.length, value.length);
      sync(value);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  });

  const commandMode = isCommandText(askText) || (helpOpen && askText.length === 0);
  const shownCommands = commandMode ? commandChips(askText, props.commands) : [];

  return (
    <>
      <form method="dialog" onSubmit={onSubmit}>
        <input
          className="type-input"
          maxLength={props.maxLength}
          placeholder={props.placeholder}
          aria-label={props.label}
          aria-describedby={notice === null ? undefined : hintId}
          autoComplete="off"
          ref={inputRef}
          onInput={(event) => {
            sync(event.currentTarget.value);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="submit" className="type-mono-badge">
          {props.submit}
        </button>
      </form>
      {props.note}
      {notice === null ? null : (
        <p className="ask__hint type-caption" id={hintId}>
          {notice.text}
        </p>
      )}
      <div className="chips">
        {commandMode
          ? shownCommands.map((command) => (
              <button
                className="chip chip--cmd type-chip"
                type="button"
                key={command.name}
                data-command={`/${command.name}`}
                onClick={() => {
                  run(command);
                }}
              >
                /{command.name}
                <em>{command.description}</em>
              </button>
            ))
          : props.chips.map((chip) => (
              <button
                className="chip type-chip"
                type="button"
                key={chip.id}
                data-chip-id={chip.id}
                onClick={() => {
                  playQuery(chip.id);
                }}
              >
                {chip.label}
              </button>
            ))}
      </div>
    </>
  );
}
