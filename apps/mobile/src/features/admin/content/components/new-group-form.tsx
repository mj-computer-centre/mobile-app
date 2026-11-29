import { LEVEL_NAMES, type GroupLevel } from '@mcc/shared';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, spacing, TextField } from '@/ui';

import { ErrorNotice } from '../../shared/error-notice';

const EXAMPLES: Record<GroupLevel, string> = {
  unit: 'MS Office',
  lesson: 'Tables in MS Word',
  chapter: 'Merging cells',
};

export interface NewGroupFormProps {
  level: GroupLevel;
  saving: boolean;
  error: unknown;
  onCreate: (values: { title: string; description: string }) => void;
}

/** The name, and a line about it, of a new unit, lesson or chapter. */
export function NewGroupForm({ level, saving, error, onCreate }: NewGroupFormProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const name = LEVEL_NAMES[level];
  return (
    <View style={{ gap: spacing.lg }}>
      <TextField
        label={`${name} name`}
        placeholder={EXAMPLES[level]}
        value={title}
        onChangeText={setTitle}
        maxLength={120}
        autoFocus
      />
      <TextField
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        maxLength={500}
        multiline
      />
      <ErrorNotice error={error} />
      <Button
        label={`Create ${name.toLowerCase()}`}
        icon="plus"
        loading={saving}
        disabled={!title.trim()}
        onPress={() => onCreate({ title, description })}
      />
    </View>
  );
}
