import { testsIn, type ContentNode } from '@mcc/shared';
import { router } from 'expo-router';

import { routes } from '@/lib/routes';
import { EmptyState, ListGroup } from '@/ui';

import { TestItemRow } from './test-item-row';
import type { TestLookup } from './use-test-lookup';

/** The Tests tab: every test here and in everything below it, in the centre's order. */
export function TestsList({ nodes, tests }: { nodes: readonly ContentNode[]; tests: TestLookup }) {
  const placed = testsIn(nodes);
  if (placed.length === 0) {
    return (
      <EmptyState
        icon="clipboard-text-clock-outline"
        title="No tests here yet"
        message="When the centre sets a test for this part of the course, it will appear here."
      />
    );
  }
  return (
    <ListGroup>
      {placed.map(({ test }) => (
        <TestItemRow
          key={test.id}
          test={test}
          tests={tests}
          onPress={() => router.push(routes.test(test.id))}
        />
      ))}
    </ListGroup>
  );
}
