/** Short messages at the bottom edge of the picture (DESIGN §16), gone after a moment. */

const SHOWN_FOR_MS = 2600;

let element: HTMLElement | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

export function toast(message: string, shownForMs = SHOWN_FOR_MS): void {
  if (!element) {
    element = document.createElement('div');
    element.className = 'toast';
    // Read out by screen readers without moving focus.
    element.setAttribute('role', 'status');
    document.body.append(element);
  }
  const shown = element;
  shown.textContent = message;
  shown.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => shown.classList.remove('on'), shownForMs);
}
