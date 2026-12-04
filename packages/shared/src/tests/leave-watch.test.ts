import { describe, expect, it } from 'vitest';

import { DEADLINE, settle, watching } from './leave-watch-fake';

// How leaves are counted and reported: order, a poor connection, reports that arrive late.
describe('LeaveWatch', () => {
  it('starts the first visit when the test opens', async () => {
    const { watch, database } = watching(1);
    watch.start();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    expect(watch.getStatus()).toEqual({
      phase: 'present',
      leaveCount: 0,
      warning: false,
      sending: false,
      failure: null,
      givenUp: false,
    });
    expect(watch.visitId).toBe('v1');
    expect(watch.pending).toBe(false);
  });

  it('warns after the first leave of a test that gives one warning', async () => {
    const { watch, database, submitted, wait } = watching(1);
    watch.start();
    watch.noteAnswers({ q1: 2 });
    await settle();

    wait(100);
    watch.leave();
    expect(watch.getStatus()).toMatchObject({ phase: 'away', leaveCount: 1 });
    await settle();
    wait(15);
    watch.comeBack();
    expect(watch.getStatus()).toMatchObject({ phase: 'present', leaveCount: 1, warning: true });
    await settle();

    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2']);
    // The sheet went with the leave, and the database did not keep it: the test goes on.
    expect(database).toMatchObject({
      leaveCount: 1,
      submitted: false,
      answers: {},
      awaySeconds: 15,
    });
    expect(submitted).toEqual([]);

    watch.dismissWarning();
    expect(watch.getStatus()).toMatchObject({ phase: 'present', warning: false, sending: false });
  });

  it('ends the test on the second leave, before the report has even arrived', async () => {
    const { watch, database, submitted } = watching(1);
    watch.start();
    await settle();
    watch.leave();
    watch.comeBack();
    await settle();

    database.hold();
    watch.noteAnswers({ q1: 2, q2: 0 });
    watch.leave();
    watch.comeBack();
    // Nothing has reached the database, and the student is already stopped.
    expect(watch.getStatus()).toMatchObject({ phase: 'ended', leaveCount: 2, sending: true });
    expect(submitted).toEqual([]);

    database.release();
    await settle();
    expect(database).toMatchObject({
      submitted: true,
      endedForLeaving: true,
      answers: { q1: 2, q2: 0 },
    });
    expect(submitted).toHaveLength(1);
    expect(submitted[0]?.submittedAt).not.toBeNull();
    expect(watch.getStatus()).toMatchObject({ phase: 'ended', sending: false });
  });

  it('ends a test that gives no warning on the first leave', async () => {
    const { watch, database, submitted } = watching(0);
    watch.start();
    await settle();
    watch.leave();
    await settle();
    // The database submitted it while the app was in the background.
    expect(submitted).toHaveLength(1);
    expect(watch.getStatus().phase).toBe('ended');
    watch.comeBack();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1']);
  });

  it('stops the student at once when there was no connection as they left', async () => {
    const { watch, database, submitted } = watching(0);
    watch.start();
    await settle();

    database.failure = 'network';
    watch.leave();
    await settle();
    watch.comeBack();
    expect(watch.getStatus().phase).toBe('ended');
    await settle();
    expect(watch.getStatus()).toMatchObject({ phase: 'ended', sending: false, failure: 'network' });
    expect(submitted).toEqual([]);

    database.failure = null;
    watch.retry();
    await settle();
    expect(submitted).toHaveLength(1);
    expect(watch.getStatus()).toMatchObject({ phase: 'ended', failure: null });
  });

  it('keeps every report in order through a long time without a connection', async () => {
    const { watch, database, submitted, wait } = watching(1);
    watch.start();
    await settle();

    database.failure = 'network';
    watch.leave();
    await settle();
    wait(10);
    watch.comeBack();
    expect(watch.getStatus()).toMatchObject({ phase: 'present', warning: true, leaveCount: 1 });
    watch.dismissWarning();
    wait(60);
    watch.leave();
    wait(5);
    watch.comeBack();
    // Two leaves, neither reported: the test is over on this device all the same.
    expect(watch.getStatus()).toMatchObject({ phase: 'ended', leaveCount: 2 });
    await settle();
    expect(database.leaveCount).toBe(0);

    wait(300);
    database.failure = null;
    watch.retry();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2', 'leave v2']);
    // Each report says how long ago it happened, so the database knows it was during the test.
    expect(database.ages.slice(-2)).toEqual([375, 305]);
    expect(database).toMatchObject({ leaveCount: 2, endedForLeaving: true, awaySeconds: 10 });
    expect(submitted).toHaveLength(1);
  });

  it('is counted the same when everything arrives after the time has run out', async () => {
    const { watch, database, submitted, wait } = watching(1);
    watch.start();
    await settle();
    // No connection from minute 4. Left at 5:00 for 20 seconds, and again at 10:00.
    wait(240);
    database.failure = 'network';
    wait(60);
    watch.leave();
    wait(20);
    watch.comeBack();
    watch.dismissWarning();
    wait(280);
    watch.noteAnswers({ q1: 1 });
    watch.leave();
    wait(10);
    watch.comeBack();
    expect(watch.getStatus().phase).toBe('ended');
    await settle();

    // The connection is back half a minute after the deadline.
    wait(1220);
    database.failure = null;
    watch.retry();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2', 'leave v2']);
    expect(database).toMatchObject({
      leaveCount: 2,
      endedForLeaving: true,
      submittedAt: DEADLINE,
      awaySeconds: 20,
      // Inside the minute of grace, the sheet that went with the last leave still counts.
      answers: { q1: 1 },
    });
    expect(submitted).toHaveLength(1);
  });

  it('still delivers what happened before, when the test was submitted in the meantime', async () => {
    const { watch, database, submitted, wait } = watching(1);
    watch.start();
    await settle();
    wait(300);
    database.failure = 'network';
    watch.leave();
    wait(20);
    watch.comeBack();
    wait(280);
    watch.leave();
    wait(10);
    watch.comeBack();
    await settle();

    // The time runs out, and the app's own submit gets through before the reports do.
    wait(1220);
    database.failure = null;
    database.submit();
    watch.retry();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2', 'leave v2']);
    expect(database).toMatchObject({ leaveCount: 2, endedForLeaving: true, awaySeconds: 20 });
    // The app is told twice: that the test is over, and then that it ended for leaving.
    expect(submitted).toHaveLength(2);
    expect(watch.pending).toBe(false);
  });

  it('never dates a leave earlier than it happened', async () => {
    const { watch, database, wait } = watching(0);
    watch.start();
    await settle();
    // Three tenths of a second after the time ran out, before the screen has noticed.
    wait(DEADLINE + 0.3);
    database.failure = 'network';
    watch.leave();
    await settle();
    wait(100.6);
    database.failure = null;
    watch.retry();
    await settle();
    expect(database.ages).toEqual([100]);
    expect(database).toMatchObject({ leaveCount: 0, endedForLeaving: false });
  });

  it('measures the time away on this device, for a report that arrives late', async () => {
    const { watch, database, wait } = watching(1);
    const seen: (number | null)[] = [];
    const enter = database.enter.bind(database);
    database.enter = (visit, awaySeconds, secondsAgo) => {
      seen.push(awaySeconds);
      return enter(visit, awaySeconds, secondsAgo);
    };
    watch.start();
    await settle();
    wait(60);
    watch.leave();
    await settle();
    wait(75);
    watch.comeBack();
    await settle();
    expect(seen).toEqual([null, 75]);
    expect(database.awaySeconds).toBe(75);
  });

  it('tells a student who left before this screen opened where they stand', async () => {
    const { watch, database, submitted } = watching(1);
    // The app was closed during the test: the visit it was on was never ended.
    database.visit = 'an earlier visit';
    watch.start();
    await settle();
    expect(database.leaveCount).toBe(1);
    expect(watch.getStatus()).toMatchObject({ phase: 'present', leaveCount: 1, warning: true });

    watch.leave();
    watch.comeBack();
    expect(watch.getStatus().phase).toBe('ended');
    await settle();
    expect(submitted).toHaveLength(1);
  });

  it('stops a student whose earlier leave is learnt while a new one is on its way', async () => {
    const { watch, database, submitted } = watching(1);
    database.visit = 'an earlier visit';
    database.hold();
    watch.start();
    // They leave and come back before the database has answered at all: one leave, as far as
    // this device knows, so the test goes on.
    watch.leave();
    watch.comeBack();
    expect(watch.getStatus()).toMatchObject({ phase: 'present', leaveCount: 1 });

    database.release();
    await settle();
    // The database had counted one already. With this one, that is too many.
    expect(database).toMatchObject({ leaveCount: 2, endedForLeaving: true });
    expect(watch.getStatus().phase).toBe('ended');
    expect(submitted).toHaveLength(1);
  });

  it('leaves at once when the attempt was submitted before this screen opened', async () => {
    const { watch, database, submitted } = watching(0);
    database.visit = 'an earlier visit';
    watch.start();
    await settle();
    expect(submitted).toHaveLength(1);
    expect(watch.getStatus().phase).toBe('ended');
  });

  it('lets the database decide when it counted fewer leaves than this device', async () => {
    const { watch, database, submitted } = watching(1);
    watch.start();
    await settle();
    watch.leave();
    watch.comeBack();
    await settle();

    // It should not happen, but if the database knows of fewer leaves than this device does,
    // the database is right.
    database.leaveCount = 0;
    database.hold();
    watch.leave();
    watch.comeBack();
    expect(watch.getStatus().phase).toBe('ended');
    database.release();
    await settle();
    await settle();

    expect(submitted).toEqual([]);
    expect(database).toMatchObject({ leaveCount: 1, submitted: false, visit: 'v3' });
    expect(watch.getStatus()).toMatchObject({ phase: 'present', warning: true, leaveCount: 1 });
  });

  it('counts one leave however often the app says it left or came back', async () => {
    const { watch, database } = watching(1);
    watch.start();
    await settle();
    watch.comeBack();
    watch.leave();
    watch.leave();
    watch.comeBack();
    watch.comeBack();
    await settle();
    expect(database.arrived).toEqual(['enter v1', 'leave v1', 'enter v2']);
    expect(database.leaveCount).toBe(1);
  });

  it('stops trying by itself when trying again cannot help, until asked', async () => {
    const { watch, database } = watching(1);
    database.failure = 'attempt_not_found';
    watch.start();
    await settle();
    expect(watch.getStatus()).toMatchObject({ failure: 'attempt_not_found', givenUp: true });

    database.failure = null;
    watch.retry();
    await settle();
    expect(database.arrived).toEqual([]);
    watch.retry(true);
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
    expect(watch.getStatus()).toMatchObject({ failure: null, givenUp: false });
  });

  it('keeps trying by itself after a failure that a connection can fix', async () => {
    const { watch, database } = watching(1);
    database.failure = 'network';
    watch.start();
    await settle();
    expect(watch.getStatus()).toMatchObject({ failure: 'network', givenUp: false });
    database.failure = null;
    watch.retry();
    await settle();
    expect(database.arrived).toEqual(['enter v1']);
  });

  it('tells its listeners only when something changed', async () => {
    const { watch } = watching(1);
    let told = 0;
    const unsubscribe = watch.subscribe(() => {
      told += 1;
    });
    watch.dismissWarning();
    expect(told).toBe(0);
    watch.start();
    await settle();
    const before = told;
    watch.retry();
    await settle();
    expect(told).toBe(before);
    unsubscribe();
    watch.leave();
    expect(told).toBe(before);
  });
});
