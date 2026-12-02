// The day's first Find match, scrolled up above the keyboard (2026-12-02, docs/ticket-bay-find-scrolls-match-above-keyboard.md).
// Aaron: *"Would we be able to scroll the results up so the keyboard doesn't cover it if there's a match?"*. A pause after
// the last keystroke, so typing letter by letter scrolls once. The arithmetic is revealBy (bayFind.ts); this only measures.
import { useEffect, type RefObject } from 'react';
import { revealBy } from '../lib/bayFind';

/** Long enough that a plate typed letter by letter scrolls once, at the end. */
export const REVEAL_PAUSE_MS = 600;

export function useRevealFirstMatch(list: RefObject<HTMLElement | null>, plate: string | null, matches: number) {
  useEffect(() => {
    if (!plate || matches === 0) return;
    const t = setTimeout(() => {
      const first = list.current?.querySelector('li');
      if (!first) return;
      // What the phone shows: the visual viewport has the keyboard taken off (the page's own height where it has none),
      // cut to the panel that scrolls. ⚠️ FG scrolls inside its main panel, not the window: the first render of this
      // scrolled the window, and nothing moved.
      const vv = window.visualViewport;
      const vTop = vv ? vv.offsetTop : 0;
      const vBottom = vTop + (vv ? vv.height : window.innerHeight);
      const panel = scrollerOf(first);
      const p = panel?.getBoundingClientRect();
      const visible = { top: p ? Math.max(p.top, vTop) : vTop, bottom: p ? Math.min(p.bottom, vBottom) : vBottom };
      const focused = document.activeElement instanceof HTMLInputElement ? document.activeElement : null;
      const by = revealBy(first.getBoundingClientRect(), visible, focused ? focused.getBoundingClientRect().top : null);
      if (by > 0) (panel ?? window).scrollBy({ top: by, behavior: 'smooth' });
    }, REVEAL_PAUSE_MS);
    return () => clearTimeout(t);
  }, [list, plate, matches]);
}

/** The nearest ancestor that scrolls on its own (overflow-y auto or scroll), or null for the window. */
function scrollerOf(el: Element): HTMLElement | null {
  for (let at = el.parentElement; at; at = at.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(at).overflowY)) return at;
  }
  return null;
}
