// Deliberately wrong (rule 9): drawing through a 2D context. Never imported by the application.
export function draw(element: HTMLCanvasElement): void {
  element.getContext("2d")?.fillRect(0, 0, 1, 1);
}
