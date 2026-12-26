/**
 * "Expand all" and "Collapse all", under the rail's title. Two buttons rather than one that
 * changes its name: with some sections open and some folded, one button could only guess.
 */
export function mountFoldAll(rail: HTMLElement): void {
  const row = document.createElement('div');
  row.className = 'fold-all';
  const button = (label: string, open: boolean): HTMLButtonElement => {
    const made = document.createElement('button');
    made.type = 'button';
    made.textContent = label;
    made.addEventListener('click', () => {
      // Looked up on each click, so it covers every section, whenever it was added.
      for (const section of rail.querySelectorAll('details')) section.open = open;
    });
    return made;
  };
  row.append(button('Expand all', true), button('Collapse all', false));
  const title = rail.querySelector('h1');
  if (title) title.after(row);
  else rail.prepend(row);
}
