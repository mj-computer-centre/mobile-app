import { describe, expect, it } from 'vitest';

import { newTestForm, testFormSchema, testFormToRow, testRowToForm } from '../schemas/test';
import {
  questionSecondsFor,
  questionTimeInWords,
  questionTimerChoice,
  questionTimerChoices,
  questionTimerHint,
  questionTimerRule,
  secondsLeftOn,
  timedAttemptIsOver,
  timedTestSeconds,
  toTimedQuestion,
  type TimedQuestionRow,
} from './question-timer';

describe('a time for each question: words', () => {
  it('says a time the way people say it', () => {
    expect(questionTimeInWords(30)).toBe('30 seconds');
    expect(questionTimeInWords(60)).toBe('1 minute');
    expect(questionTimeInWords(90)).toBe('1 minute 30 seconds');
    expect(questionTimeInWords(120)).toBe('2 minutes');
    expect(questionTimeInWords(61)).toBe('1 minute 1 second');
  });

  it('tells students the rule before they start', () => {
    expect(questionTimerRule(30)).toContain('Each question has 30 seconds');
    expect(questionTimerRule(30)).toContain('cannot go back');
  });

  it('tells staff what the choice does, and how long the test then takes', () => {
    expect(questionTimerHint(null, 10)).toMatch(/^Off: one clock/);
    expect(questionTimerHint(30, 20)).toContain('the test takes 10 minutes at most');
    expect(questionTimerHint(30, null)).not.toContain('at most');
    expect(questionTimerHint(45, 1)).toContain('With 1 question the test takes 45 seconds');
  });
});

describe('a time for each question: the choice on the form', () => {
  it('offers Off first, then the usual times, 30 seconds and a minute among them', () => {
    const choices = questionTimerChoices();
    expect(choices[0]).toEqual({ value: 'off', label: 'Off' });
    expect(choices.map((choice) => choice.label)).toContain('30 seconds');
    expect(choices.map((choice) => choice.label)).toContain('1 minute');
  });

  it('keeps a time saved some other way among the choices, in its place', () => {
    const labels = questionTimerChoices('40').map((choice) => choice.label);
    expect(labels).toContain('40 seconds');
    expect(labels.indexOf('40 seconds')).toBe(labels.indexOf('30 seconds') + 1);
    expect(questionTimerChoices('30')).toHaveLength(questionTimerChoices().length);
  });

  it('turns the choice into what the database holds, and back', () => {
    expect(questionSecondsFor('off')).toBeNull();
    expect(questionSecondsFor('60')).toBe(60);
    // Outside what the database accepts (10 seconds to 10 minutes), or not a whole number.
    expect(questionSecondsFor('5')).toBeNull();
    expect(questionSecondsFor('601')).toBeNull();
    expect(questionSecondsFor('2.5')).toBeNull();
    expect(questionSecondsFor('soon')).toBeNull();
    expect(questionTimerChoice(null)).toBe('off');
    expect(questionTimerChoice(45)).toBe('45');
  });

  it('adds the questions up', () => {
    expect(timedTestSeconds(20, 30)).toBe(600);
  });
});

describe('a time for each question: the test form', () => {
  it('is off on a new test', () => {
    expect(newTestForm().questionTimer).toBe('off');
    expect(testFormToRow(newTestForm()).question_seconds).toBeNull();
  });

  it('saves the seconds, and reads them back', () => {
    const values = { ...newTestForm(), title: 'Speed test', questionTimer: '30' };
    expect(testFormSchema.safeParse(values).success).toBe(true);
    const row = testFormToRow(values);
    expect(row.question_seconds).toBe(30);
    expect(
      testRowToForm({
        ...row,
        course_id: row.course_id ?? null,
        description: row.description ?? '',
        pass_percent: row.pass_percent ?? null,
        allow_late: row.allow_late ?? false,
        allow_retake: row.allow_retake ?? false,
        leaves_allowed: row.leaves_allowed ?? null,
        question_seconds: row.question_seconds ?? null,
        show_review: row.show_review ?? true,
        is_published: row.is_published ?? false,
      }).questionTimer,
    ).toBe('30');
  });

  it('refuses a time the database would not take', () => {
    const result = testFormSchema.safeParse({ ...newTestForm(), title: 'T', questionTimer: '5' });
    expect(result.success).toBe(false);
  });

  it('does not hold a short window against a timed test: its minutes come from the questions', () => {
    const start = new Date('2026-12-30T10:00:00.000Z');
    const shortWindow = {
      ...newTestForm(),
      title: 'Speed test',
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + 10 * 60_000).toISOString(),
      durationMinutes: '30',
    };
    expect(testFormSchema.safeParse(shortWindow).success).toBe(false);
    expect(testFormSchema.safeParse({ ...shortWindow, questionTimer: '30' }).success).toBe(true);
  });
});

describe('a time for each question: the question the database sends', () => {
  const row: TimedQuestionRow = {
    attempt_id: 'a1',
    question_index: 1,
    question_count: 3,
    question_started_at: '2026-12-30T10:00:30.000Z',
    question_ends_at: '2026-12-30T10:01:00.000Z',
    question_id: 'q2',
    prompt: 'Paste?',
    options: ['Ctrl+C', 'Ctrl+V'],
    marks: 2,
    selected_option: null,
    deadline_at: '2026-12-30T10:01:30.000Z',
    submitted_at: null,
    server_now: '2026-12-30T10:00:40.000Z',
  };

  it('maps the question on screen', () => {
    const current = toTimedQuestion(row);
    expect(current.index).toBe(1);
    expect(current.question).toEqual({
      id: 'q2',
      prompt: 'Paste?',
      options: ['Ctrl+C', 'Ctrl+V'],
      marks: 2,
    });
    expect(timedAttemptIsOver(current)).toBe(false);
  });

  it('knows an attempt that is over: no question, and the place past the last', () => {
    const over = toTimedQuestion({
      ...row,
      question_index: 3,
      question_id: null,
      prompt: null,
      options: null,
      marks: null,
      question_started_at: null,
      question_ends_at: null,
    });
    expect(over.question).toBeNull();
    expect(timedAttemptIsOver(over)).toBe(true);
  });

  it('counts the seconds left, rounding up, and never below zero', () => {
    const ends = '2026-12-30T10:01:00.000Z';
    expect(secondsLeftOn(ends, Date.parse('2026-12-30T10:00:40.000Z'))).toBe(20);
    expect(secondsLeftOn(ends, Date.parse('2026-12-30T10:00:59.200Z'))).toBe(1);
    expect(secondsLeftOn(ends, Date.parse('2026-12-30T10:01:00.000Z'))).toBe(0);
    expect(secondsLeftOn(ends, Date.parse('2026-12-30T10:02:00.000Z'))).toBe(0);
    expect(secondsLeftOn(null, 0)).toBe(0);
  });
});
