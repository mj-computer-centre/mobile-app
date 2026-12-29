import { countContent, describeCounts, type ContainerNode } from '@mcc/shared';
import { View } from 'react-native';

import { IconChip, ListRow, useTint } from '@/ui';

import { containerIcon } from './node-look';

/**
 * A course, unit, lesson or chapter inside the list: opens its own page. The colour the centre
 * gave it runs across its line.
 */
export function ContainerRow({ node, onPress }: { node: ContainerNode; onPress: () => void }) {
  const tint = useTint(node.color);
  const titleInk = useTint(node.textColor)?.ink;
  const row = (
    <ListRow
      title={node.label}
      titleInk={titleInk}
      subtitle={describeCounts(countContent(node.children)) || 'Lessons coming soon'}
      leading={<IconChip name={containerIcon(node)} tint={tint} />}
      navigates
      onPress={onPress}
      accessibilityHint="Opens it"
    />
  );
  return tint ? <View style={{ backgroundColor: tint.soft }}>{row}</View> : row;
}
