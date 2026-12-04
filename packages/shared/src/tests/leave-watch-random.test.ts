import { describe, expect, it } from 'vitest';

import { DEADLINE, watching } from './leave-watch-fake';

/**
 * Lets every request that can finish, finish. Nothing in these tests waits on a timer, so
 * turning the queue of promises over is enough, and far quicker than waiting for one.
 */
async function settle(): Promise<void> {
  for (let turn = 0; turn < 80; turn += 1) await Promise.resolve();
}

/** A small repeatable random number generator, so a failing afternoon can be run again. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One student's afternoon, made up: the app goes to the background and comes back, the test's
 * screen closes and opens, the connection comes and goes, the student presses Submit, time
 * passes and runs out. Beside the watch and the database, the test keeps its own count of what
 * the student really did, and plays the part of the test's screen (test-runner.tsx): it stops
 * the watch reporting while a submit is on its way and once the time is up, and it submits by
 * itself when the time runs out.
 *
 * Two things must hold whatever happens. The database never counts a leave the student did not
 * make. And once the connection is back and everything has been delivered, it has counted every
 * leave they did make, and marked the test as ended for leaving exactly when those were too
 * many.
 *
 * One allowance: a report says how long ago in whole seconds, rounded so that nothing is dated
 * too early. A leave in the last second before the time runs out, reported late, can therefore
 * land just after it and not be counted. Such a leave is "unsure": it may be counted or not.
 */
async function afternoon(seed: number): Promise<void> {
  const next = random(seed);
  const pick = (n: number) => Math.floor(next() * n);
  const allowed = seed % 2;
  const { watch, database, wait } = watching(allowed);

  let now = 0;
  let screenOpen = true;
  let appInFront = true;
  /** Steps until the submit that is on its way is answered; 0 when none is. */
  let submitting = 0;
  /** Leaves really made while the test was running, up to the one that ends it. */
  let made = 0;
  /** How many of those fell in the last second of the test. */
  let unsure = 0;
  // The screen looks at the clock once a second: it notices the end of the time a moment late.
  const lag = next();
  const story: string[] = [];
  const tell = (what: string) => story.push(`${now.toFixed(1)}s: ${what}`);
  const running = () => now < DEADLINE && !database.submitted;
  const pauses = () => submitting > 0 || now >= DEADLINE + lag || database.submitted;
  // A leave counts when the test is running, the student has not pressed Submit, and they
  // have not already left once too often (after that the screen says the test is over).
  const leaves = () => {
    if (!running() || submitting > 0 || made > allowed) return;
    made += 1;
    if (now >= DEADLINE - 1) unsure += 1;
  };
  const pass = (seconds: number) => {
    wait(seconds);
    now += seconds;
  };
  const check = () => {
    if (database.leaveCount > made) {
      throw new Error(
        `seed ${seed}: the database counted ${database.leaveCount} leaves, the student made ${made}.\n${story.join('\n')}`,
      );
    }
  };

  watch.start();
  await settle();
  // Half the afternoons begin late in the test, so that many of them run past its end.
  if (seed % 4 < 2) pass(1 + pick(DEADLINE - 60) + next());

  const steps = 8 + pick(30);
  for (let step = 0; step < steps; step += 1) {
    // What the test's screen does by itself, before the student does anything.
    if (submitting > 0) {
      submitting -= 1;
      if (submitting === 0) {
        // The submit is answered: it got through, or the connection failed it.
        if (!database.failure) database.submit();
        tell(database.failure ? 'the submit failed' : 'the submit got through');
      }
    }
    if (now >= DEADLINE + lag && !database.submitted && screenOpen && !database.failure) {
      database.submit();
      tell('time is up: submitted by the app');
    }
    watch.setPaused(pauses());

    const action = pick(9);
    if (action === 0 || action === 1) {
      const seconds = pick(action === 0 ? 20 : 400) + next();
      pass(seconds);
      tell(`${seconds.toFixed(1)}s pass`);
    } else if (action === 2) {
      database.failure = database.failure ? null : 'network';
      tell(`connection ${database.failure ? 'lost' : 'back'}`);
    } else if (action === 3 && appInFront) {
      appInFront = false;
      if (screenOpen) {
        leaves();
        watch.leave();
      }
      tell('app to the background');
    } else if (action === 4 && !appInFront) {
      appInFront = true;
      if (screenOpen) watch.comeBack();
      tell('app in front again');
    } else if (action === 5 && appInFront) {
      if (screenOpen) {
        // Closed by the student, or (one time in four) because the centre took the test down.
        const byStudent = pick(4) > 0;
        if (byStudent) leaves();
        watch.stop(byStudent);
        tell(byStudent ? 'test screen closed' : 'test taken down by the centre');
      } else {
        watch.start();
        tell('test screen opened');
      }
      screenOpen = !screenOpen;
    } else if (action === 6 && screenOpen && appInFront && running() && made <= allowed) {
      // On a poor connection the answer can be a while in coming.
      submitting = 1 + pick(3);
      watch.setPaused(true);
      tell('Submit pressed');
    } else {
      watch.retry();
    }
    await settle();
    check();
    // Nothing a person does takes no time at all. (A leave in the very second of the submit
    // would be dated at the end of the test, and so, rightly, not counted.)
    pass(1 + pick(3) + next());
  }

  // The connection comes back for good, and what is waiting is delivered.
  database.failure = null;
  for (let tries = 0; tries < 4 && watch.pending; tries += 1) {
    watch.retry(true);
    await settle();
  }
  check();
  const told = `seed ${seed} (${allowed} allowed):\n${story.join('\n')}`;
  expect(watch.pending, told).toBe(false);
  expect(database.leaveCount, told).toBeGreaterThanOrEqual(made - unsure);
  if (made - unsure > allowed) expect(database.endedForLeaving, told).toBe(true);
  if (made <= allowed) expect(database.endedForLeaving, told).toBe(false);
}

describe('LeaveWatch, on many made-up afternoons', () => {
  it('never counts a leave nobody made, and in the end counts every one that was', async () => {
    for (let seed = 1; seed <= 2000; seed += 1) {
      await afternoon(seed);
    }
  }, 60_000);
});
