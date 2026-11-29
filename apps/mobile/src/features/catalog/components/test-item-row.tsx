import { formatMinutes, formatWindow, type TestStub } from '@mcc/shared';

import { TestRow } from '@/features/tests';
import { IconChip, ListRow } from '@/ui';

import type { TestLookup } from './use-test-lookup';

/** A test placed in a course: with the student's status when known, its times otherwise. */
export function TestItemRow({
  test,
  tests,
  onPress,
}: {
  test: TestStub;
  tests: TestLookup;
  onPress: () => void;
}) {
  const mine = tests.find(test.id);
  if (mine) return <TestRow test={mine} now={tests.now} onPress={onPress} />;
  return (
    <ListRow
      title={test.title}
      subtitle={`Test · ${formatMinutes(test.durationMinutes)} · ${formatWindow(test.startsAt, test.endsAt)}`}
      leading={<IconChip name="clipboard-text-clock-outline" tone="accent" />}
      navigates
      onPress={onPress}
      accessibilityHint="Opens the test"
    />
  );
}
