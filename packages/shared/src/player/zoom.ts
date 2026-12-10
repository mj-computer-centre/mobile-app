/**
 * Zooming into a video: the steps the + and − keys move through, and how far a zoomed picture
 * may be dragged before its edge would come inside the frame. Pure arithmetic; the player's
 * zoom surface (apps/mobile/src/features/player) does the drawing.
 */
export const ZOOM_STEPS = [1, 1.5, 2, 2.5, 3, 4] as const;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
/** A pinch that ends this close to the whole picture goes back to it. */
export const ZOOM_SNAP_BACK = 1.08;

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return MIN_ZOOM;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** The next step above; a zoom between two steps (after a pinch) goes to the one above it. */
export function zoomIn(zoom: number): number {
  return ZOOM_STEPS.find((step) => step > zoom + 0.01) ?? MAX_ZOOM;
}

/** The next step below. */
export function zoomOut(zoom: number): number {
  return [...ZOOM_STEPS].reverse().find((step) => step < zoom - 0.01) ?? MIN_ZOOM;
}

/** Where a pinch settles: the whole picture when it ended nearly there, else where it was let go. */
export function settleZoom(zoom: number): number {
  const clamped = clampZoom(zoom);
  return clamped < ZOOM_SNAP_BACK ? MIN_ZOOM : Math.round(clamped * 100) / 100;
}

/** "1×", "1.5×", "2.3×". */
export function zoomLabel(zoom: number): string {
  const rounded = Math.round(zoom * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}×`;
}

/**
 * How far a picture zoomed to `zoom` may move from the centre, along a side `size` long, before
 * its edge comes inside the frame.
 */
export function maxOffset(zoom: number, size: number): number {
  return Math.max(0, ((clampZoom(zoom) - 1) * size) / 2);
}

export function clampOffset(offset: number, zoom: number, size: number): number {
  const limit = maxOffset(zoom, size);
  return Math.min(limit, Math.max(-limit, offset));
}

/**
 * Where a picture's centre goes when the picture is drawn `factor` times bigger than it was, so
 * that the point under the fingers stays under them. `offset` is the centre and `focal` the
 * point under the fingers, both measured from the frame's centre along one side. A pinch at a
 * corner then brings that corner closer, not the middle of the picture.
 */
export function zoomAbout(offset: number, focal: number, factor: number): number {
  return focal - (focal - offset) * factor;
}
