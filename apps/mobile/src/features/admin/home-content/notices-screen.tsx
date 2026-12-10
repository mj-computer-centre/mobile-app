import {
  MAX_NOTICES_ON_HOME,
  moveItem,
  NOTICE_KIND_NAMES,
  NOTICE_STARTER_NAMES,
  NOTICE_STARTERS,
  noticeStanding,
  toAppError,
  type HomeNotice,
  type NoticeStanding,
  type NoticeStarter,
} from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useHomeNotices } from '@/features/home';
import { useServerNow } from '@/features/tests';
import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import {
  AppText,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconChip,
  ListGroup,
  ListRow,
  LoadingState,
  Screen,
  spacing,
  SwitchRow,
  type IconName,
  type Tone,
} from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { ReorderControls } from '../shared/reorder-controls';
import { useNoticeActions } from './hooks';

const STARTER_ICONS: Record<NoticeStarter, IconName> = {
  class: 'human-male-board',
  update: 'cellphone-arrow-down',
  blank: 'bullhorn-outline',
};

const STANDING: Record<NoticeStanding, { label: string; tone: Tone }> = {
  showing: { label: 'On Home', tone: 'success' },
  partly: { label: 'Not everywhere', tone: 'warning' },
  off: { label: 'Off', tone: 'neutral' },
  ended: { label: 'Ended', tone: 'neutral' },
  crowded: { label: 'Not showing', tone: 'warning' },
};

/**
 * The notices on Home: what the centre wants every student to read first. Staff write one from
 * a ready start, switch it on and off, put them in order and take them away.
 */
export function NoticesScreen() {
  const notices = useHomeNotices();
  const actions = useNoticeActions();
  // The device's own clock is enough to say whether a notice's time has passed.
  const now = useServerNow(0);

  // The list is asked for again whenever the app comes back to the front. If that fails on a
  // poor connection, the list already here stays: only a first load that fails shows an error.
  const list = notices.data;
  if (!list) {
    return notices.isError ? (
      <ErrorState error={notices.error} onRetry={() => void notices.refetch()} />
    ) : (
      <LoadingState />
    );
  }
  const onError = (title: string) => (error: unknown) =>
    showMessage(title, toAppError(error).message);

  const remove = async (notice: HomeNotice) => {
    const ok = await confirmAction({
      title: 'Delete this notice?',
      message: `“${notice.title}” is removed from Home and from this list.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) actions.remove.mutate(notice.id, { onError: onError('Could not delete the notice') });
  };

  return (
    <Screen edges={[]} refreshing={notices.isRefetching} onRefresh={() => void notices.refetch()}>
      <AppText color="textMuted">
        Students read these first: they sit inside the greeting at the top of Home. Home shows the
        first {MAX_NOTICES_ON_HOME} that are switched on.
      </AppText>

      <AdminSection title="Write a notice" bare>
        <ListGroup>
          {NOTICE_STARTERS.map((starter) => (
            <ListRow
              key={starter}
              title={NOTICE_STARTER_NAMES[starter].title}
              subtitle={NOTICE_STARTER_NAMES[starter].hint}
              leading={<IconChip name={STARTER_ICONS[starter]} size={40} />}
              navigates
              onPress={() => router.push(routes.admin.newNotice(starter))}
            />
          ))}
        </ListGroup>
      </AdminSection>

      <AdminSection
        title="Your notices"
        description={
          list.length > 1 ? 'In the order Home shows them. The arrows change the order.' : ''
        }
        bare>
        {list.length === 0 ? (
          <EmptyState
            icon="bullhorn-outline"
            title="No notices yet"
            message="Write one above. It shows on every student’s Home as soon as you save it."
          />
        ) : null}
        {list.map((notice, index) => {
          const { standing, line } = noticeStanding(notice, list, now);
          return (
            <Card key={notice.id}>
              <View style={styles.body}>
                <View style={styles.tags}>
                  <Badge label={STANDING[standing].label} tone={STANDING[standing].tone} />
                  <Badge label={NOTICE_KIND_NAMES[notice.kind]} tone="primary" />
                </View>
                <View style={styles.words}>
                  <AppText variant="bodyStrong">{notice.title}</AppText>
                  {notice.body ? (
                    <AppText variant="caption" color="textMuted" numberOfLines={3}>
                      {notice.body}
                    </AppText>
                  ) : null}
                </View>
                <AppText
                  variant="caption"
                  color={standing === 'crowded' || standing === 'partly' ? 'warning' : 'textMuted'}>
                  {line}
                </AppText>
                <SwitchRow
                  label="Show on Home"
                  value={notice.isActive}
                  disabled={actions.setActive.isPending}
                  onValueChange={(isActive) =>
                    actions.setActive.mutate(
                      { id: notice.id, isActive },
                      { onError: onError('Could not change the notice') },
                    )
                  }
                />
                <View style={styles.row}>
                  <Button
                    label="Change"
                    icon="pencil-outline"
                    compact
                    variant="secondary"
                    onPress={() => router.push(routes.admin.notice(notice.id))}
                  />
                  {/* Kept to the right edge, also when a narrow phone moves it to its own line. */}
                  <View style={styles.order}>
                    <ReorderControls
                      itemLabel={notice.title}
                      index={index}
                      count={list.length}
                      disabled={actions.reorder.isPending}
                      onMove={(from, to) =>
                        actions.reorder.mutate(
                          moveItem(list, from, to).map((item) => item.id),
                          { onError: onError('Could not change the order') },
                        )
                      }
                      onRemove={() => void remove(notice)}
                      removeLabel="Delete"
                    />
                  </View>
                </View>
              </View>
            </Card>
          );
        })}
      </AdminSection>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  words: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  order: { marginLeft: 'auto' },
});
