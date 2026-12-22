import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COVERS_SCREEN, mediaQueryStore } from './mediaQuery.ts';

// The cover condition of mediaQuery.ts and forms.css: a narrow screen, or a short touch screen.
assert.equal(
  COVERS_SCREEN,
  '(max-width: 640px), (max-width: 960px) and (max-height: 480px) and (pointer: coarse)',
);

type Pointer = 'coarse' | 'fine';

interface Viewport {
  width: number;
  height: number;
  pointer: Pointer;
}

// Whether a viewport matches one feature of a media query, such as (max-width: 640px).
function matchesFeature(feature: string, viewport: Viewport): boolean {
  const maxWidth = /^\(max-width:\s*(\d+)px\)$/.exec(feature);
  if (maxWidth) {
    return viewport.width <= Number(maxWidth[1]);
  }
  const maxHeight = /^\(max-height:\s*(\d+)px\)$/.exec(feature);
  if (maxHeight) {
    return viewport.height <= Number(maxHeight[1]);
  }
  const pointer = /^\(pointer:\s*(coarse|fine)\)$/.exec(feature);
  if (pointer) {
    return viewport.pointer === pointer[1];
  }
  throw new Error(`unsupported media feature: ${feature}`);
}

// Whether a viewport matches the full query string, with commas as OR and `and` as AND.
function matchesQuery(query: string, viewport: Viewport): boolean {
  return query.split(',').some((clause) =>
    clause.trim().split(/\s+and\s+/).every((feature) => matchesFeature(feature.trim(), viewport)));
}

// A screen whose size and pointer the test turns, as a resize or a rotation does.
function screen(initial: Viewport) {
  const listeners = new Set<() => void>();
  const state: Viewport = { ...initial };
  const matchMedia = (query: string) => {
    assert.equal(query, COVERS_SCREEN);
    return {
      get matches() {
        return matchesQuery(query, state);
      },
      addEventListener: (_type: string, listener: () => void) => void listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => void listeners.delete(listener),
    };
  };
  const turn = (next: Partial<Viewport>) => {
    Object.assign(state, next);
    listeners.forEach((listener) => listener());
  };
  return { matchMedia: matchMedia as never, turn, listeners };
}

function covers(viewport: Viewport): boolean {
  return mediaQueryStore(screen(viewport).matchMedia, COVERS_SCREEN).getSnapshot();
}

test('an upright phone up to 640 pixels wide covers the screen', () => {
  assert.equal(covers({ width: 360, height: 740, pointer: 'coarse' }), true);
  assert.equal(covers({ width: 640, height: 740, pointer: 'coarse' }), true);
  assert.equal(covers({ width: 640, height: 740, pointer: 'fine' }), true);
});

test('a landscape phone covers the screen on a coarse pointer up to 960 by 480', () => {
  assert.equal(covers({ width: 874, height: 338, pointer: 'coarse' }), true);
  assert.equal(covers({ width: 874, height: 292, pointer: 'coarse' }), true);
  assert.equal(covers({ width: 960, height: 480, pointer: 'coarse' }), true);
});

test('a short desktop viewport with a fine pointer does not cover the screen', () => {
  assert.equal(covers({ width: 874, height: 338, pointer: 'fine' }), false);
  assert.equal(covers({ width: 800, height: 400, pointer: 'fine' }), false);
});

test('a wide tablet does not cover the screen even when height and pointer match a phone', () => {
  assert.equal(covers({ width: 961, height: 480, pointer: 'coarse' }), false);
  assert.equal(covers({ width: 1024, height: 400, pointer: 'coarse' }), false);
  assert.equal(covers({ width: 820, height: 600, pointer: 'coarse' }), false);
});

test('a rotation reaches the module, which stops listening once it unsubscribes', () => {
  const phone = screen({ width: 360, height: 740, pointer: 'coarse' });
  const store = mediaQueryStore(phone.matchMedia, COVERS_SCREEN);
  const seen: boolean[] = [];
  const unsubscribe = store.subscribe(() => seen.push(store.getSnapshot()));
  // A wider upright screen leaves the page usable; turning back to a phone covers it again.
  phone.turn({ width: 820, height: 600 });
  phone.turn({ width: 360, height: 740 });
  assert.deepEqual(seen, [false, true]);
  // Sideways on the same phone covers the screen, as upright did.
  phone.turn({ width: 874, height: 338 });
  assert.deepEqual(seen, [false, true, true]);
  unsubscribe();
  assert.equal(phone.listeners.size, 0);
});
