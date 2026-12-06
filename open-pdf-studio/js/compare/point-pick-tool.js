/**
 * Compare point pick tool: the click-to-pick tool of "Align by points", cloned
 * from the structure of tools/tools/calibration-pick-tool.js (name, cursor,
 * onPointerDown / onPointerMove / onEscape on a ctx). The ctx comes from the
 * compare view instead of the annotation canvas:
 *
 *   ctx.side            'old' | 'new', the pane that got the event
 *   ctx.toPagePoint(e)  {x, y} in page points on that pane, or null outside the page
 *   ctx.pick(side, pt)  store a point; false when this pane is not next
 *   ctx.cancel()        Esc / right click: leave the mode, drop pending points
 *   ctx.expected()      'old' | 'new' | null, the pane the next click belongs to
 *   ctx.hint(text)      one line of guidance in the panel
 *
 * Order of the clicks: old (A1), new (B1), old (A2), new (B2).
 */
export const comparePointPickTool = {
  name: 'comparePointPick',
  cursor: 'crosshair',

  onPointerDown(ctx, e) {
    // Right-click cancels, like the calibration tool.
    if (e.button === 2) {
      ctx.cancel();
      return true;
    }
    if (e.button !== 0) return false;
    const expected = ctx.expected();
    if (!expected) return false; // all four points exist: drag the markers
    if (expected !== ctx.side) {
      ctx.hint(`Click on the ${expected === 'old' ? 'old' : 'new'} page next.`);
      return true;
    }
    const pt = ctx.toPagePoint(e);
    if (!pt) return false;
    ctx.pick(ctx.side, pt);
    return true;
  },

  // Escape: same cancellation as the right click.
  onEscape(ctx) {
    ctx.cancel();
    return true;
  },
};

const NAMES = ['A1', 'B1', 'A2', 'B2'];

/** Guidance for the panel from the number of points picked so far. */
export function pickHint(count) {
  if (count >= 4) return 'Drag a marker to adjust, then press Done.';
  const side = count % 2 === 0 ? 'old' : 'new';
  return `Click point ${NAMES[count]} on the ${side} page.`;
}

export const POINT_NAMES = NAMES;
