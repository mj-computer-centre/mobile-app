import { describe, expect, it } from 'vitest';

import {
  clampOffset,
  clampZoom,
  maxOffset,
  settleZoom,
  zoomAbout,
  zoomIn,
  zoomLabel,
  zoomOut,
} from './zoom';

describe('the zoom keys', () => {
  it('step in and out through the same stops', () => {
    expect([1, 1.5, 2, 2.5, 3, 4].map(zoomIn)).toEqual([1.5, 2, 2.5, 3, 4, 4]);
    expect([1, 1.5, 2, 2.5, 3, 4].map(zoomOut)).toEqual([1, 1, 1.5, 2, 2.5, 3]);
  });

  it('go to the nearest stop from a zoom a pinch left between two', () => {
    expect(zoomIn(1.7)).toBe(2);
    expect(zoomOut(1.7)).toBe(1.5);
    expect(zoomOut(1.2)).toBe(1);
    expect(zoomIn(3.6)).toBe(4);
  });
});

describe('a pinch', () => {
  it('stays between the whole picture and four times', () => {
    expect(clampZoom(0.4)).toBe(1);
    expect(clampZoom(9)).toBe(4);
    expect(clampZoom(Number.NaN)).toBe(1);
  });

  it('settles on the whole picture when it ends nearly there', () => {
    expect(settleZoom(1.05)).toBe(1);
    expect(settleZoom(0.7)).toBe(1);
    expect(settleZoom(1.234)).toBe(1.23);
    expect(settleZoom(7)).toBe(4);
  });
});

describe('zoomLabel', () => {
  it('reads as a number of times', () => {
    expect(zoomLabel(1)).toBe('1×');
    expect(zoomLabel(1.5)).toBe('1.5×');
    expect(zoomLabel(2.26)).toBe('2.3×');
    expect(zoomLabel(3.98)).toBe('4×');
  });
});

describe('dragging a zoomed picture', () => {
  it('does not move the whole picture', () => {
    expect(maxOffset(1, 360)).toBe(0);
    expect(clampOffset(50, 1, 360)).toBe(0);
  });

  it('stops when its edge reaches the frame', () => {
    // Twice the size: half the width hangs out on each side.
    expect(maxOffset(2, 360)).toBe(180);
    expect(clampOffset(500, 2, 360)).toBe(180);
    expect(clampOffset(-500, 2, 360)).toBe(-180);
    expect(clampOffset(40, 2, 360)).toBe(40);
    expect(maxOffset(1.5, 200)).toBe(50);
  });
});

describe('pinching about the fingers', () => {
  /** Where a point of the picture is drawn: `point` is measured from the picture's own centre. */
  const drawnAt = (point: number, offset: number, zoom: number) => offset + zoom * point;

  it('keeps the point under the fingers where it is', () => {
    // The whole picture, fingers 100 to the right of the middle, made twice as big.
    const offset = zoomAbout(0, 100, 2);
    expect(offset).toBe(-100);
    expect(drawnAt(100, offset, 2)).toBe(100);

    // Already at 2 and dragged 40 to the right; fingers 90 left of the middle; on to 3.
    const point = (-90 - 40) / 2;
    const next = zoomAbout(40, -90, 3 / 2);
    expect(drawnAt(point, next, 3)).toBeCloseTo(-90);
  });

  it('leaves the picture alone when the size does not change', () => {
    expect(zoomAbout(40, -90, 1)).toBe(40);
  });

  it('about the middle of the frame, keeps a centred picture centred', () => {
    expect(zoomAbout(0, 0, 3)).toBe(0);
  });

  it('about the picture’s own centre, does not move it', () => {
    expect(zoomAbout(40, 40, 2.5)).toBe(40);
  });

  it('coming back to the whole picture ends inside the frame once clamped', () => {
    const offset = zoomAbout(-100, 100, 1 / 2);
    expect(offset).toBe(0);
    expect(clampOffset(zoomAbout(-180, -60, 1 / 2), 1, 360)).toBeCloseTo(0);
  });
});
