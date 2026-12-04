// Whether a scroll container holds content a keyboard user can only reach by scrolling it (#177,
// D-061). The run timeline's lanes scroll inside their card when a run has more rows than fit
// (spec 07 section 3.6), at 820 and 390 on the boards; there they take focus, and nowhere else, so
// the board has no tab stop that does nothing. This is UI state about the drawn box, never about
// the run (rule 2): it reads the element's sizes and its computed overflow, nothing of an event.

export type ScrollBox = {
  readonly clientWidth: number;
  readonly scrollWidth: number;
  readonly clientHeight: number;
  readonly scrollHeight: number;
  readonly overflowX: string;
  readonly overflowY: string;
};

// A box whose content is exactly as large as it reports one pixel more on some layouts (the lanes
// read `scrollWidth` 702 against `clientWidth` 701 at 1440); that pixel hides nothing.
const SUBPIXEL = 1;

function scrollsOn(overflow: string, client: number, content: number): boolean {
  return (overflow === "auto" || overflow === "scroll") && content - client > SUBPIXEL;
}

export function scrollsByKeyboard(box: ScrollBox): boolean {
  return (
    scrollsOn(box.overflowX, box.clientWidth, box.scrollWidth) ||
    scrollsOn(box.overflowY, box.clientHeight, box.scrollHeight)
  );
}

export function scrollBoxOf(element: Element): ScrollBox {
  const style = getComputedStyle(element);
  return {
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowX: style.overflowX,
    overflowY: style.overflowY,
  };
}
