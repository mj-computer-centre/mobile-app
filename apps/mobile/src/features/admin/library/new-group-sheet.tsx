import { GROUP_LEVELS, LEVEL_NAMES, type ContentColor, type GroupLevel } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';

import { routes } from '@/lib/routes';
import { AppText, Button, SegmentedControl, Sheet, TextField, type Segment } from '@/ui';

import { useCreateLibraryGroup } from '../sections/hooks';
import { ColorField } from '../shared/color-field';
import { ErrorNotice } from '../shared/error-notice';

const LEVELS: readonly Segment<GroupLevel>[] = GROUP_LEVELS.map((level) => ({
  value: level,
  label: LEVEL_NAMES[level],
}));

/** Makes a unit, lesson or chapter in the library, to be added to courses later. */
export function NewGroupSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [level, setLevel] = useState<GroupLevel>('unit');
  const [title, setTitle] = useState('');
  const [color, setColor] = useState<ContentColor | null>(null);
  const [textColor, setTextColor] = useState<ContentColor | null>(null);
  const create = useCreateLibraryGroup();
  const name = LEVEL_NAMES[level].toLowerCase();

  const close = () => {
    setTitle('');
    setColor(null);
    setTextColor(null);
    create.reset();
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={close}
      title="New unit, lesson or chapter"
      description="It goes into the library. Add it to a course from the course's page."
      closeLabel="Cancel">
      <SegmentedControl
        accessibilityLabel="Level"
        segments={LEVELS}
        value={level}
        onChange={setLevel}
      />
      <TextField
        label={`${LEVEL_NAMES[level]} name`}
        value={title}
        onChangeText={setTitle}
        maxLength={120}
      />
      <ColorField value={color} onChange={setColor} />
      <ColorField kind="text" value={textColor} onChange={setTextColor} />
      <AppText variant="caption" color="textMuted">
        After creating it you can add its videos, PDFs and tests.
      </AppText>
      <ErrorNotice error={create.error} />
      <Button
        label={`Create ${name}`}
        icon="plus"
        loading={create.isPending}
        disabled={!title.trim()}
        onPress={() =>
          create.mutate(
            { level, title, color, textColor },
            {
              onSuccess: (id) => {
                close();
                router.push(routes.admin.section(id));
              },
            },
          )
        }
      />
    </Sheet>
  );
}
