import { useEffect, useState } from 'react';

type Phase = 'typing' | 'holding' | 'deleting';

interface State {
  /** Which word. */
  index: number;
  /** How many of its characters are written. */
  length: number;
  phase: Phase;
  /** True for the moment a key is down. */
  down: boolean;
}

const START: State = { index: 0, length: 0, phase: 'typing', down: false };

/** Milliseconds until the next step: quick while typing, a rest on the finished word. */
function wait(state: State): number {
  if (state.phase === 'holding') return 2000;
  if (state.phase === 'deleting') return 46;
  if (state.down) return 85;
  return state.length === 0 ? 480 : 75;
}

function step(state: State, words: readonly string[]): State {
  const word = words[state.index % words.length] ?? '';
  if (state.phase === 'typing') {
    if (state.down) return { ...state, down: false };
    if (state.length >= word.length) return { ...state, phase: 'holding' };
    return { ...state, length: state.length + 1, down: true };
  }
  if (state.phase === 'holding') return { ...state, phase: 'deleting' };
  if (state.length > 0) return { ...state, length: state.length - 1 };
  return { index: (state.index + 1) % words.length, length: 0, phase: 'typing', down: false };
}

export interface Typewriter {
  /** What has been written so far. */
  text: string;
  /** The character whose key is down at this moment, upper case, or null. */
  pressed: string | null;
}

/**
 * Writes each of `words` in turn, a letter at a time, rests on it, rubs it out and writes the
 * next. `pressed` says which key is down, so a keyboard on screen can press the same key. With
 * `enabled` false (reduced motion) the first word simply stands there.
 */
export function useTypewriter(words: readonly string[], enabled = true): Typewriter {
  const [state, setState] = useState(START);
  // The list as one string: a new array with the same words must not restart the writing.
  const list = words.join('\n');

  useEffect(() => {
    if (!enabled || list.length === 0) return;
    const timer = setTimeout(() => setState((now) => step(now, list.split('\n'))), wait(state));
    return () => clearTimeout(timer);
  }, [state, enabled, list]);

  if (words.length === 0) return { text: '', pressed: null };
  if (!enabled) return { text: words[0] ?? '', pressed: null };
  const word = words[state.index % words.length] ?? '';
  const text = word.slice(0, state.length);
  return {
    text,
    pressed: state.phase === 'typing' && state.down ? text.slice(-1).toUpperCase() : null,
  };
}
