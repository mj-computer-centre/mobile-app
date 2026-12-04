import { leaveWarning } from '@mcc/shared';

import { Button, Notice, Sheet } from '@/ui';

/**
 * What a student sees when they come back to a test they left, and the leave did not end it:
 * what was counted, and what the next leave will do. Closing it carries on with the test.
 */
export function LeftTestSheet({
  visible,
  leavesAllowed,
  leaveCount,
  onClose,
}: {
  visible: boolean;
  leavesAllowed: number;
  leaveCount: number;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title="You left the test">
      <Notice tone="warning" icon="alert-outline">
        {leaveWarning(leavesAllowed, leaveCount)}
      </Notice>
      <Button label="Carry on with the test" onPress={onClose} />
    </Sheet>
  );
}
