export interface MoveNote {
  /** `share` is how much of the camera move there's room for, from 0 to 1. */
  show: (share: number) => void;
}

/** A line under the camera's settings that says when a move had to be made smaller, and why. */
export function mountMoveNote(section: HTMLElement): MoveNote {
  const note = document.createElement('p');
  note.className = 'note';
  note.id = 'moveNote';
  section.append(note);
  return {
    show: (share) => {
      const percent = Math.round(share * 100);
      const text =
        percent >= 100
          ? ''
          : percent === 0
            ? "There's no room to move here, so the camera stays still."
            : `Made smaller here (${percent}%), so the camera stays clear of what's around it.`;
      // Called every frame, so the page is only touched when the words change.
      if (note.textContent !== text) note.textContent = text;
    },
  };
}
