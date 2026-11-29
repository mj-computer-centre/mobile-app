import { countContent, describeCounts, type ContainerNode } from '@mcc/shared';

import { IconChip, ListRow } from '@/ui';

import { containerIcon } from './node-look';

/** A course, unit, lesson or chapter inside the list: opens its own page. */
export function ContainerRow({ node, onPress }: { node: ContainerNode; onPress: () => void }) {
  return (
    <ListRow
      title={node.label}
      subtitle={describeCounts(countContent(node.children)) || 'Lessons coming soon'}
      leading={<IconChip name={containerIcon(node)} />}
      navigates
      onPress={onPress}
      accessibilityHint="Opens it"
    />
  );
}
