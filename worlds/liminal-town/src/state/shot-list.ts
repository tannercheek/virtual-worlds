import type { Shot, ShotEdits } from '../engine/io';

/**
 * The shot list the rail shows (SPEC §6.9, step 5.1): the built-ins as shipped, with the
 * owner's new names, default moods and camera moves laid over them, then the owner's own shots, in the
 * order the owner arranged them. Pure, so the rules are unit-tested without a browser.
 */

/** A built-in with the owner's changes laid over it. The shipped record is never touched. */
function edited(shot: Shot, edits: ShotEdits): Shot {
  const edit = edits[shot.id];
  return edit ? { ...shot, ...edit } : shot;
}

/**
 * Every shot, hidden built-ins included, so a hidden one keeps its place for when it comes
 * back. Shots the order names come first, in its order. The rest follow as shipped, then as
 * saved, which is where a new built-in or a new view lands.
 */
export function allShots(
  builtins: readonly Shot[],
  own: readonly Shot[],
  edits: ShotEdits,
  order: readonly string[],
): Shot[] {
  const natural = [...builtins.map((shot) => edited(shot, edits)), ...own];
  const place = new Map(order.map((id, i) => [id, i]));
  const rank = (shot: Shot, i: number): number => place.get(shot.id) ?? order.length + i;
  return natural
    .map((shot, i) => ({ shot, rank: rank(shot, i) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ shot }) => shot);
}

export function shownShots(all: readonly Shot[], hidden: readonly string[]): Shot[] {
  const hiddenIds = new Set(hidden);
  return all.filter((shot) => !shot.builtin || !hiddenIds.has(shot.id));
}

/** The areas that have a shot, in the order their first shot is listed. */
export function areasOf(shots: readonly Shot[]): string[] {
  return [...new Set(shots.map((shot) => shot.area))];
}

/**
 * The order after moving `id` onto `target`'s place: it lands after `target` when it was
 * before it, and before `target` when it was after, the way a dragged tile drops. Moving onto
 * a neighbour swaps the two.
 */
export function moveShot(all: readonly Shot[], id: string, target: string): string[] {
  const ids = all.map((shot) => shot.id);
  const from = ids.indexOf(id);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0 || from === to) return ids;
  ids.splice(from, 1);
  ids.splice(to, 0, id);
  return ids;
}

/** The neighbour in the same area, `step` places away among the shots the rail shows. */
export function neighbour(shown: readonly Shot[], id: string, step: -1 | 1): Shot | undefined {
  const shot = shown.find((candidate) => candidate.id === id);
  if (!shot) return undefined;
  const area = shown.filter((candidate) => candidate.area === shot.area);
  return area[area.indexOf(shot) + step];
}

/**
 * The order with built-in `id` back in its shipped place among the other built-ins of its
 * area: just before the first one shipped after it, or else just after the last one shipped
 * before it. The owner's own shots and the other built-ins stay where they are.
 */
export function shippedPlace(all: readonly Shot[], builtins: readonly Shot[], id: string): string[] {
  const shipped = builtins.findIndex((shot) => shot.id === id);
  const shot = builtins[shipped];
  const rest = all.filter((candidate) => candidate.id !== id);
  const ids = rest.map((candidate) => candidate.id);
  if (!shot) return all.map((candidate) => candidate.id);

  const shippedAt = (candidate: Shot): number =>
    candidate.builtin && candidate.area === shot.area
      ? builtins.findIndex((builtin) => builtin.id === candidate.id)
      : -1;
  const later = rest.findIndex((candidate) => shippedAt(candidate) > shipped);
  if (later >= 0) {
    ids.splice(later, 0, id);
    return ids;
  }
  const earlier = rest.findLastIndex((candidate) => {
    const at = shippedAt(candidate);
    return at >= 0 && at < shipped;
  });
  if (earlier >= 0) {
    ids.splice(earlier + 1, 0, id);
    return ids;
  }
  // The only built-in of its area: before the area's first shot, or at the end.
  const first = rest.findIndex((candidate) => candidate.area === shot.area);
  ids.splice(first >= 0 ? first : ids.length, 0, id);
  return ids;
}

/** Whether a built-in differs from how it shipped: its name, its mood, its camera move or its place. */
export function isChanged(all: readonly Shot[], builtins: readonly Shot[], edits: ShotEdits, id: string): boolean {
  if (edits[id]) return true;
  const area = all.find((shot) => shot.id === id)?.area;
  // Only the order within its area shows, so only that counts.
  const inArea = new Set(all.filter((shot) => shot.area === area).map((shot) => shot.id));
  const now = all.map((shot) => shot.id).filter((other) => inArea.has(other));
  const shipped = shippedPlace(all, builtins, id).filter((other) => inArea.has(other));
  return shipped.some((other, i) => other !== now[i]);
}
