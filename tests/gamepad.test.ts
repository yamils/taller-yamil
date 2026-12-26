import { describe, expect, it } from 'vitest';
import { nextInDirection } from '../src/ui/gamepad';

// Menus with a gamepad: the cross moves the focus to the nearest button that way (like a TV remote).
const box = (x: number, y: number, w = 40, h = 40) => ({ getBoundingClientRect: () => ({ left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }) }) as unknown as HTMLElement;
const rect = (x: number, y: number, w = 40, h = 40) => ({ left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }) as DOMRect;

describe('gamepad focus moves', () => {
  // a 3×2 grid of buttons
  const grid = [box(0, 0), box(100, 0), box(200, 0), box(0, 100), box(100, 100), box(200, 100)];
  it('goes to the neighbour in each direction', () => {
    const at = rect(100, 0);
    expect(nextInDirection(at, 'right', grid)).toBe(grid[2]);
    expect(nextInDirection(at, 'left', grid)).toBe(grid[0]);
    expect(nextInDirection(at, 'down', grid)).toBe(grid[4]);
    expect(nextInDirection(at, 'up', grid)).toBeNull();
  });
  it('prefers straight ahead over a closer diagonal', () => {
    const list = [box(60, 90), box(200, 0)];
    expect(nextInDirection(rect(0, 0), 'right', list)).toBe(list[1]);
  });
  it('with nothing focused yet, starts at the first button', () => {
    expect(nextInDirection(null, 'down', grid)).toBe(grid[0]);
    expect(nextInDirection(null, 'down', [])).toBeNull();
  });
});
