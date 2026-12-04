import { toAppError } from '@mcc/shared';
import { useState } from 'react';
import { View } from 'react-native';

import { showMessage } from '@/lib/platform/confirm';
import { AppText, Button, ListGroup, ListRow, Sheet } from '@/ui';

import { useCommentActions, useHiddenAuthors } from '../hooks';

/**
 * "Hidden people (2)" under the comments: the people whose comments this student chose not to
 * see, each with "Show again". Nothing at all for someone who has hidden nobody.
 */
export function HiddenPeople() {
  const hidden = useHiddenAuthors();
  const { unhideAuthor } = useCommentActions();
  const [open, setOpen] = useState(false);
  const people = hidden.data ?? [];
  if (people.length === 0) return null;

  return (
    <View>
      <Button
        label={`Hidden people (${people.length})`}
        icon="account-off-outline"
        variant="ghost"
        compact
        onPress={() => setOpen(true)}
      />
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Hidden people"
        description="You do not see comments from these people. They are not told.">
        <ListGroup>
          {people.map((person) => (
            <ListRow
              key={person.id}
              title={person.name}
              trailing={
                <Button
                  label="Show again"
                  variant="secondary"
                  compact
                  loading={unhideAuthor.isPending && unhideAuthor.variables === person.id}
                  onPress={() =>
                    unhideAuthor.mutate(person.id, {
                      onError: (error) =>
                        showMessage('That did not work', toAppError(error).message),
                    })
                  }
                />
              }
            />
          ))}
        </ListGroup>
        <AppText variant="caption" color="textMuted">
          To hide someone, press the three dots on one of their comments.
        </AppText>
      </Sheet>
    </View>
  );
}
