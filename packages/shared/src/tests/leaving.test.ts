import { describe, expect, it } from 'vitest';

import {
  LEAVE_RULE_CHOICES,
  leaveFlags,
  leaveNotice,
  leaveReminder,
  leaveReport,
  leaveRule,
  leaveRuleLine,
  leavesAllowedFor,
  leaveStartWarning,
  leaveStatus,
  leaveWarning,
  timesInWords,
  tooManyLeaves,
} from './leaving';

const facts = {
  leavesAllowed: 1 as number | null,
  leaveCount: 0,
  awaySeconds: 0,
  endedForLeaving: false,
  watched: true,
  attemptsWithLeaves: 0,
};

describe('the leaving rule', () => {
  it('is kept as how many times a student may leave', () => {
    expect(leaveRule(null)).toBe('off');
    expect(leaveRule(1)).toBe('warn');
    expect(leaveRule(0)).toBe('strict');
    for (const { value } of LEAVE_RULE_CHOICES) {
      expect(leaveRule(leavesAllowedFor(value))).toBe(value);
    }
  });

  it('ends a test when the leaves are more than it allows', () => {
    expect(tooManyLeaves(0, 0)).toBe(false);
    expect(tooManyLeaves(0, 1)).toBe(true);
    expect(tooManyLeaves(1, 1)).toBe(false);
    expect(tooManyLeaves(1, 2)).toBe(true);
  });

  it('is told to a student before they start', () => {
    expect(leaveRuleLine(null)).toBeNull();
    expect(leaveRuleLine(1)).toContain('you get a warning');
    expect(leaveRuleLine(0)).toContain('submitted at once');
    expect(leaveRuleLine(0)).toContain('locking the phone');
    expect(leaveStartWarning(null)).toBe('');
    expect(leaveStartWarning(1)).toContain('second time');
    expect(leaveStartWarning(0)).toContain('at once');
  });

  it('is repeated during the test, with what the next leave will do', () => {
    expect(leaveReminder(1, 0)).toContain('one warning');
    expect(leaveReminder(1, 1)).toBe(
      'Stay in the test. If you leave it again, your test is submitted.',
    );
    expect(leaveReminder(0, 0)).toBe('Stay in the test. If you leave it, your test is submitted.');
    expect(leaveWarning(1, 1)).toContain('You have left this test once.');
    expect(leaveWarning(1, 1)).toContain('submitted at once');
  });

  it('counts in words', () => {
    expect([1, 2, 3].map(timesInWords)).toEqual(['once', 'twice', '3 times']);
  });
});

describe('what staff are shown', () => {
  it('flags nothing on a test that does not watch leaving', () => {
    expect(leaveFlags({ ...facts, leavesAllowed: null, watched: false })).toEqual([]);
    expect(leaveStatus({ ...facts, leavesAllowed: null })).toBe('');
    expect(leaveReport({ ...facts, leavesAllowed: null })).toBeNull();
  });

  it('flags nothing on a student who stayed', () => {
    expect(leaveFlags(facts)).toEqual([]);
    expect(leaveStatus(facts)).toBe('Did not leave');
    expect(leaveReport(facts)).toMatchObject({ title: 'Did not leave the test', serious: false });
  });

  it('flags a student who left and carried on', () => {
    const left = { ...facts, leaveCount: 1, awaySeconds: 65, attemptsWithLeaves: 1 };
    expect(leaveFlags(left)).toEqual([{ kind: 'left', label: 'Left once' }]);
    expect(leaveStatus(left)).toBe('Left and carried on');
    expect(leaveReport(left)).toEqual({
      title: 'Left the test once',
      message:
        'Left the test once, away for 1 min 5 sec in all. They were warned and carried on with the test.',
      serious: false,
    });
  });

  it('flags a test that was submitted for leaving', () => {
    const ended = { ...facts, leaveCount: 2, endedForLeaving: true, attemptsWithLeaves: 1 };
    expect(leaveFlags(ended)).toEqual([{ kind: 'ended', label: 'Submitted for leaving' }]);
    expect(leaveStatus(ended)).toBe('Submitted for leaving');
    expect(leaveReport(ended)).toMatchObject({
      title: 'Submitted for leaving',
      message:
        'Left the test twice. The test was submitted when they left the last time, with the answers they had chosen.',
      serious: true,
    });
    expect(leaveReport({ ...ended, leavesAllowed: 0, leaveCount: 1 })?.message).toBe(
      'Left the test once. The test was submitted when they left, with the answers they had chosen.',
    );
  });

  it('says when an attempt was taken in an app that does not report leaving', () => {
    const old = { ...facts, watched: false };
    expect(leaveFlags(old)).toEqual([{ kind: 'not_watched', label: 'Not watched: older app' }]);
    expect(leaveStatus(old)).toBe('Not watched (older app)');
    expect(leaveReport(old)?.title).toBe('Not watched: older app');
  });

  it('remembers a leave in another attempt when the best attempt is clean', () => {
    expect(leaveFlags({ ...facts, attemptsWithLeaves: 1 })).toEqual([
      { kind: 'left_in_another_attempt', label: 'Left in another attempt' },
    ]);
    // The best attempt was taken where leaving is not watched; an earlier one was not.
    expect(leaveFlags({ ...facts, leavesAllowed: null, attemptsWithLeaves: 2 })).toEqual([
      { kind: 'left_in_another_attempt', label: 'Left in another attempt' },
    ]);
  });
});

describe('what a student is shown on their result', () => {
  it('says nothing when they stayed, or leaving was not watched', () => {
    expect(leaveNotice(facts)).toBeNull();
    expect(leaveNotice({ ...facts, leavesAllowed: null, leaveCount: 3 })).toBeNull();
  });

  it('says why a test was submitted early', () => {
    expect(leaveNotice({ ...facts, leaveCount: 1, endedForLeaving: true })?.title).toBe(
      'Submitted because you left the test',
    );
  });

  it('says that the centre can see a leave', () => {
    expect(leaveNotice({ ...facts, leaveCount: 1 })).toEqual({
      title: 'You left this test once',
      message: 'You were warned and carried on. The centre can see this.',
    });
  });
});
