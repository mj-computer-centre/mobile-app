import {
  questionTimeInWords,
  timedAttemptIsOver,
  toAppError,
  type AnswerSheet,
  type MyTest,
  type TestAttempt,
} from '@mcc/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';

import { confirmAction } from '@/lib/platform/confirm';
import { useKeepScreenOn } from '@/lib/platform/keep-screen-on';
import {
  AppText,
  Button,
  ErrorState,
  LoadingState,
  Notice,
  ProgressBar,
  Screen,
  spacing,
  useTheme,
} from '@/ui';

import type { AnswerChanges } from '../api';
import { rememberAttempt, testsKeys, useSubmitTest } from '../hooks';
import { timedQuestions, type TimedQuestionRead } from '../timed-api';
import { useAnswerSaver } from '../use-answer-saver';
import { useLeaveWatch } from '../use-leave-watch';
import { LeaveReminderLine } from './leave-reminder-line';
import { LeftTestPanel } from './left-test-panel';
import { LeftTestSheet } from './left-test-sheet';
import { QuestionView } from './question-view';
import { SaveStatusLine } from './save-status-line';
import { TestClock } from './test-clock';
import { TimeUpPanel } from './time-up-panel';
import { TimeUpWatcher } from './time-up-watcher';

// A move that failed on a poor connection is sent again this often, by itself.
const RETRY_MOVE_MS = 3_000;

/**
 * A test whose questions come one at a time, each with its own few seconds (docs/architecture/
 * tests.md, "A time for each question"). The database says which question is on and until
 * when, and moves on by its own clock; this screen shows that question, counts its seconds
 * down, and asks for the next one when they are up or when the student presses Next. There is
 * no going back and no list of questions. Next on the last question, or its time running out,
 * submits the test.
 *
 * Answers are saved as they are chosen, and sent again with the move, so a lost save never
 * loses an answer that was in time. Leaving is watched as on any test (useLeaveWatch).
 */
export function TimedTestRunner({
  test,
  attempt,
  onLeave,
}: {
  test: MyTest;
  attempt: TestAttempt;
  onLeave: () => void;
}) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [transport] = useState(() => timedQuestions(attempt));
  const first = useQuery({
    queryKey: testsKeys.timed(attempt.id),
    queryFn: transport.current,
    staleTime: Infinity,
    gcTime: 0,
  });
  const [moved, setMoved] = useState<TimedQuestionRead | null>(null);
  const read = moved ?? first.data;
  // What the student has chosen on this screen; null is an answer let go.
  const [chosen, setChosen] = useState<Record<string, number | null>>({});
  const saver = useAnswerSaver(attempt.id);
  const move = useMutation({
    mutationFn: (step: { fromIndex: number; answers: AnswerChanges }) =>
      transport.next(step.fromIndex, step.answers),
    onSuccess: (next) => setMoved(next),
  });
  const {
    mutate: submitAnswers,
    isPending: submitting,
    isSuccess: submitted,
    error: submitError,
  } = useSubmitTest(attempt.id);
  const { watch, status: leaving } = useLeaveWatch(attempt, submitting);
  // A phone that locks itself would miss questions: the screen stays on for the whole test.
  const screenStaysOn = useKeepScreenOn(true);

  const current = read?.current;
  const offset = read?.clockOffsetMs ?? 0;
  const question = current?.question ?? null;
  const over = current ? timedAttemptIsOver(current) : false;
  const isLast = current ? current.index >= current.count - 1 : false;
  const ending = over || submitting || submitted;
  const leftTooOften = leaving?.phase === 'ended' && !ending;
  const warned = leaving?.warning === true && !ending && !leftTooOften;

  const answerOf = (questionId: string): number | null => {
    const local = chosen[questionId];
    return local !== undefined
      ? local
      : current?.question?.id === questionId
        ? current.selected
        : null;
  };
  // What goes with a move or a submit: the answer to the question on screen, nothing else.
  const answerNow = (): AnswerChanges => (question ? { [question.id]: answerOf(question.id) } : {});
  const sheet = (): AnswerSheet => {
    const answer = question ? answerOf(question.id) : null;
    return question && answer !== null ? { [question.id]: answer } : {};
  };

  const goOn = () => {
    if (!current || move.isPending || ending) return;
    // Time ran out, or the student is done with this one: on the last question that is Submit.
    if (isLast) submitAnswers(sheet());
    else move.mutate({ fromIndex: current.index, answers: answerNow() });
  };

  const choose = (option: number | null) => {
    if (!question || ending || move.isPending) return;
    // The answer shows at once and is saved in the background; it goes again with the move.
    setChosen((known) => ({ ...known, [question.id]: option }));
    saver.save({ [question.id]: option });
  };

  // Time ran out while the screen was closed, or on the last question: send what there is.
  const autoSubmitted = useRef(false);
  useEffect(() => {
    if (over && !autoSubmitted.current) {
      autoSubmitted.current = true;
      submitAnswers({});
    }
  }, [over, submitAnswers]);

  // A move lost on a poor connection is sent again, for as long as it is worth it.
  const { isError: moveFailed, error: moveError, variables: lastMove, mutate: sendMove } = move;
  const moveCode = moveFailed ? toAppError(moveError).code : null;
  useEffect(() => {
    if (!lastMove || (moveCode !== 'network' && moveCode !== 'unknown')) return undefined;
    const timer = setTimeout(() => sendMove(lastMove), RETRY_MOVE_MS);
    return () => clearTimeout(timer);
  }, [moveCode, lastMove, sendMove]);

  // The list of tests learns where the attempt stands: its deadline comes sooner each time
  // the student moves on early.
  const deadlineAt = current?.deadlineAt;
  useEffect(() => {
    if (deadlineAt && deadlineAt !== attempt.deadlineAt) {
      rememberAttempt(queryClient, { ...attempt, deadlineAt });
    }
  }, [deadlineAt, attempt, queryClient]);

  // The watch sends the answer along with a leave, and stops once the test is ending.
  const noted = question ? answerOf(question.id) : null;
  const questionId = question?.id;
  useEffect(() => {
    watch?.noteAnswers(questionId && noted !== null ? { [questionId]: noted } : {});
  }, [watch, questionId, noted]);
  useEffect(() => {
    watch?.setPaused(ending);
  }, [watch, ending]);

  const askLeave = async () => {
    const ok = await confirmAction({
      title: 'Leave the test for now?',
      message:
        'The questions go on without you: each one’s time keeps running, and the ones that pass while you are away stay unanswered.',
      confirmLabel: 'Leave',
    });
    if (!ok) return;
    void saver.flush();
    onLeave();
  };
  const askSubmit = async () => {
    const ok = await confirmAction({
      title: 'Submit the test now?',
      message: 'The questions you have not reached count as not answered.',
      confirmLabel: 'Submit test',
    });
    if (ok) submitAnswers(sheet());
  };

  // On the website the keyboard answers too: A to F choose, Enter goes on.
  const onKey = (event: KeyboardEvent) => {
    if (!question || ending || warned || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Enter') goOn();
    else if (/^[a-f]$/i.test(event.key)) {
      const option = event.key.toLowerCase().charCodeAt(0) - 97;
      if (option < question.options.length) choose(option);
    }
  };
  const onBack = async () => {
    if (!watch) await askLeave();
    else if (!ending) await askSubmit();
  };
  // The listeners below are attached once; this keeps them calling the newest handlers.
  const latest = useRef({ onKey, onBack });
  useEffect(() => {
    latest.current = { onKey, onBack };
  });
  useEffect(() => {
    if (Platform.OS === 'android') {
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        void latest.current.onBack();
        return true;
      });
      return () => back.remove();
    }
    if (Platform.OS !== 'web') return undefined;
    const keydown = (event: KeyboardEvent) => latest.current.onKey(event);
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  const header = <Stack.Screen options={{ title: test.title, headerRight: () => null }} />;

  if (!current) {
    return first.isError ? (
      <ErrorState error={first.error} onRetry={() => void first.refetch()} />
    ) : (
      <LoadingState label="Getting your question…" />
    );
  }
  // Out of time (the last question's, or the closing time's): the answers go by themselves.
  if (over) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <TimeUpPanel
          sending={submitting || submitted}
          error={submitError}
          onRetry={() => submitAnswers({})}
          onLeave={onLeave}
        />
      </Screen>
    );
  }
  if (watch && leaving && leftTooOften) {
    return (
      <Screen edges={['bottom']}>
        {header}
        <LeftTestPanel
          sending={leaving.sending}
          failure={leaving.failure}
          givenUp={leaving.givenUp}
          onRetry={() => watch.retry(true)}
          onLeave={onLeave}
        />
      </Screen>
    );
  }

  const seconds = attempt.questionSeconds ?? 30;
  const number = current.index + 1;
  const moving = move.isPending;
  const busy = moving || submitting || submitted;
  const moveNotice =
    moveFailed && !moving ? (
      <Notice tone="warning" title="Could not reach the centre">
        {moveCode === 'network' || moveCode === 'unknown'
          ? 'Trying again by itself. Your answer is kept, and the clock is the centre’s: if this question’s time runs out meanwhile, the next one comes when the connection is back.'
          : toAppError(moveError).message}
      </Notice>
    ) : submitError && !submitting ? (
      <Notice
        tone="danger"
        title="The test could not be submitted"
        action={
          <Button
            label="Try again"
            variant="secondary"
            compact
            onPress={() => submitAnswers(sheet())}
          />
        }>
        {`${toAppError(submitError).message} Your answer is still here.`}
      </Notice>
    ) : null;

  return (
    <Screen
      edges={['bottom']}
      bottomBar={
        <View
          style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
          <Button
            label={isLast ? 'Submit test' : 'Next question'}
            variant="accent"
            iconAfter={isLast ? undefined : 'chevron-right'}
            loading={busy}
            onPress={goOn}
          />
        </View>
      }>
      <Stack.Screen
        options={{
          title: test.title,
          headerRight: () =>
            current.endsAt ? (
              <View style={styles.headerClock}>
                <TestClock
                  key={current.index}
                  deadlineAt={current.endsAt}
                  clockOffsetMs={offset}
                  soonMs={10_000}
                  nowMs={5_000}
                />
              </View>
            ) : null,
        }}
      />
      {current.endsAt ? (
        <TimeUpWatcher
          key={current.index}
          deadlineAt={current.endsAt}
          clockOffsetMs={offset}
          onTimeUp={goOn}
        />
      ) : null}
      <View style={styles.top}>
        <AppText variant="label">
          Question {number} of {current.count}
        </AppText>
        <ProgressBar
          value={current.index / current.count}
          accessibilityLabel={`${current.index} of ${current.count} questions done`}
        />
        <AppText variant="caption" color="textMuted">
          {`${questionTimeInWords(seconds)} for each question. When the time is up the next one comes by itself. You cannot go back.`}
        </AppText>
        <SaveStatusLine status={saver.status} />
        {watch && leaving ? (
          <LeaveReminderLine
            leavesAllowed={watch.leavesAllowed}
            leaveCount={leaving.leaveCount}
            screenStaysOn={screenStaysOn}
          />
        ) : null}
      </View>
      {moveNotice}
      {question ? (
        <QuestionView
          key={question.id}
          question={{ ...question, position: current.index }}
          number={number}
          selected={answerOf(question.id) ?? undefined}
          locked={busy}
          onChoose={choose}
        />
      ) : (
        <Notice tone="primary" title="This question was taken out">
          The centre removed it from the test while you were taking it. Press Next question to go
          on.
        </Notice>
      )}
      {watch && leaving ? (
        <LeftTestSheet
          visible={warned}
          leavesAllowed={watch.leavesAllowed}
          leaveCount={leaving.leaveCount}
          onClose={() => watch.dismissWarning()}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The web's header puts its right-hand content against the edge; a phone's adds its own inset.
  headerClock: { marginRight: Platform.OS === 'web' ? spacing.lg : 0 },
  top: { gap: spacing.sm },
  bar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
