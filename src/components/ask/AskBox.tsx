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
import { usePlayQuery } from "@/components/replay/RunPlayer";
import { useRunSnapshot } from "@/lib/run/store";
import {
  commandChips,
  focusesAsk,
  isCommandText,
  readSubmission,
  runInProgress,
  withSlash,
} from "@/lib/ui/ask";
import { useAnnounce, useRequestBoot, useRequestDrawer, useSetUi, useUi } from "@/lib/ui/store";

// Spec 03 sections 3 and 4: the ask box's island. It renders the form, the hint and the chip row
// itself (D-042), from the same props the server had, so its first HTML is the region at rest: the
// form keeps `method="dialog"`, and without JavaScript nothing here runs (D-041).
//
// The box's text is UI state (`askText`, spec 02 section 9.2), which the gate reads while no run is in
// progress. The input stays uncontrolled, so text typed before hydration is kept and read on mount.
// Live questions are off (D-031): a question shows the config's hint and starts nothing; the live
// branch, posting to `/api/agent`, is Y-2's. The commands are spec 03 section 3.3's, matched by the
// pure rules of `src/lib/ui/ask.ts`.

type SuggestionChip = { readonly id: string; readonly label: string };

const TEXT_FIELD = "input, textarea, select, [contenteditable='true']";

export function AskBox(props: {
  readonly maxLength: number;
  readonly placeholder: string;
  readonly label: string;
  readonly submit: string;
  readonly liveOff: string;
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
  const getRun = useRunSnapshot();
  const inputRef = useRef<HTMLInputElement>(null);
  // `/help` with an empty box shows every command chip until the box changes (spec 03 section 3.3).
  const [helpOpen, setHelpOpen] = useState(false);
  // A question with live mode off: the hint under the box, until the box changes (spec 03 3.2).
  const [hintShown, setHintShown] = useState(false);
  const hintId = useId();

  const sync = (value: string): void => {
    setHelpOpen(false);
    setHintShown(false);
    setUi({ askText: value, askUnknown: false });
  };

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
        // Live questions are off: nothing runs and the text stays (D-031). The live region says the
        // hint once, when it appears; submitting again while it shows says nothing new (spec 03 7.2).
        if (!hintShown) announce(props.liveOff);
        setHintShown(true);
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
          aria-describedby={hintShown ? hintId : undefined}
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
      {hintShown ? (
        <p className="ask__hint type-caption" id={hintId}>
          {props.liveOff}
        </p>
      ) : null}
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
