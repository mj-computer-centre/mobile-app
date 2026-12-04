import { describe, expect, it } from 'vitest';

import { settle, watching } from './leave-watch-fake';

// The test's screen opening and closing: `start` and `stop`, two screens, and the exits that do
// not count as leaving.
describe('LeaveWatch and the test screen', () => {
  it('carries on with the visit it is given, after an app shut in the middle of a submit', async () => {
    const { watch, database } = watching(0, { firstVisit: 'held' });
    // The database knows this visit: the app was on it when it was shut.
    database.visit = 'held';
    database.seen.add('held');
    watch.start();
    await settle();
    expect(database.arrived).toEqual(['enter held']);
    expect(database).toMatchObject({ leaveCount: 0, submitted: false });
    expect(watch.visitId).toBe('held');

    // From here on it is watched as usual.
    watch.leave();
    await settle();
    expect(database).toMatchObject({ leaveCount: 1, endedForLeaving: true });
  });

  it('does not report leaving while the test is being submitted', async () => {
    const { watch, database } = watching(0);
    watch.start();
    await settle();
    watch.setPaused(true);
    watch.leave();
    watch.comeBack();
    watch.stop();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    expect(watch.getStatus().phase).toBe('present');

    // The submit failed and the student opens the test again: the same visit goes on, and no
    // leave is made up for the time the screen was closed.
    watch.setPaused(false);
    watch.start();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    expect(database.leaveCount).toBe(0);
  });

  it('does not count a screen that went by no doing of the student', async () => {
    const { watch, database } = watching(0);
    watch.start();
    await settle();
    // The centre took the test down while the student was in it.
    watch.stop(false);
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    // It is put back, and the student carries on where they were.
    watch.start();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    expect(database).toMatchObject({ leaveCount: 0, submitted: false });
    watch.leave();
    await settle();
    expect(database.leaveCount).toBe(1);
  });

  it('reports a leave when the test screen is closed with the test still running', async () => {
    const { watch, database, submitted } = watching(0);
    watch.start();
    watch.noteAnswers({ q1: 1 });
    await settle();
    watch.stop();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1']);
    expect(database).toMatchObject({ endedForLeaving: true, answers: { q1: 1 } });
    // The page the student went to learns that the test is over.
    expect(submitted).toHaveLength(1);

    watch.start();
    watch.leave();
    watch.comeBack();
    watch.retry();
    await settle();
    expect(database.arrived).toHaveLength(2);
  });

  it('counts closing the screen and opening it again as one leave', async () => {
    const { watch, database, wait } = watching(1);
    watch.start();
    await settle();
    watch.stop();
    await settle();
    wait(40);
    watch.start();
    expect(watch.getStatus()).toMatchObject({ phase: 'present', leaveCount: 1, warning: true });
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2']);
    expect(database).toMatchObject({ leaveCount: 1, awaySeconds: 40 });
  });

  it('keeps what could not be sent when the screen closed, and sends it first next time', async () => {
    const { watch, database, submitted } = watching(1);
    watch.start();
    await settle();
    database.failure = 'network';
    watch.leave();
    watch.comeBack();
    watch.leave();
    watch.comeBack();
    expect(watch.getStatus().phase).toBe('ended');
    // Closing the screen and opening it again is no way out of a test that is over.
    watch.stop();
    await settle();
    expect(watch.pending).toBe(true);
    watch.start();
    expect(watch.getStatus()).toMatchObject({ phase: 'ended', leaveCount: 2 });
    await settle();
    expect(database.arrived).toEqual(['enter v1']);

    database.failure = null;
    watch.retry();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2', 'leave v2']);
    expect(submitted).toHaveLength(1);
  });

  it('is one watch for two screens that show the same test', async () => {
    const { watch, database } = watching(0);
    // A double tap opened the test twice: both screens start the same watch.
    watch.start();
    watch.start();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    expect(database).toMatchObject({ leaveCount: 0, submitted: false });

    // One of the two closes: the test is still on the screen.
    watch.stop();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    // The other closes too: now the student has left.
    watch.stop();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1']);
  });

  it('does not count a screen that is taken down and put straight back', async () => {
    const { watch, database } = watching(0);
    watch.start();
    await settle();
    watch.stop();
    watch.start();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    expect(watch.getStatus().phase).toBe('present');
  });

  it('does not let a first visit that was never delivered be taken for a second', async () => {
    const { watch, database } = watching(1);
    database.failure = 'network';
    watch.start();
    await settle();
    // Back, then forward again, all without a connection.
    watch.stop();
    await settle();
    watch.start();
    await settle();
    database.failure = null;
    watch.retry();
    await settle();
    // One leave: the going back. The reports arrive in the order things happened.
    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2']);
    expect(database.leaveCount).toBe(1);
  });

  it('ignores the app going away before the test is on the screen or after it has gone', async () => {
    const { watch, database } = watching(0);
    watch.leave();
    watch.comeBack();
    watch.start();
    await settle();
    watch.setPaused(true);
    watch.stop();
    watch.leave();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
  });
});
