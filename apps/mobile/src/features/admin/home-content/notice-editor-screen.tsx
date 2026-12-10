import {
  NOTICE_STARTERS,
  noticeStarterForm,
  noticeToForm,
  toAppError,
  type NoticeFormValues,
  type NoticeStarter,
} from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';

import { useHomeNotices } from '@/features/home';
import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import { AppText, Button, Card, EmptyState, ErrorState, LoadingState, Notice, Screen } from '@/ui';

import { NoticeForm } from './components/notice-form';
import { useNoticeActions } from './hooks';

function starterOf(start: string | undefined): NoticeStarter {
  return (NOTICE_STARTERS as readonly string[]).includes(start ?? '')
    ? (start as NoticeStarter)
    : 'blank';
}

/**
 * Back to the list this page was opened from. A page opened by its address (a refreshed
 * browser tab) has nothing to go back to, and goes to the list instead.
 */
function backToList(): void {
  if (router.canGoBack()) router.back();
  else router.replace(routes.admin.notices);
}

/**
 * A notice for Home, new or saved. `start` opens a new one ready for what the centre writes
 * most ("Today’s class", "Update the app"); `noticeId` opens a saved one.
 */
export function NoticeEditorScreen({
  noticeId,
  start,
}: {
  noticeId?: string | undefined;
  start?: string | undefined;
}) {
  return noticeId ? <SavedNotice noticeId={noticeId} /> : <NewNotice start={start} />;
}

function NewNotice({ start }: { start: string | undefined }) {
  const { create } = useNoticeActions();
  // A class notice ends tonight, so its starting values are worked out once, as the page opens.
  const [initialValues] = useState(() => noticeStarterForm(starterOf(start), Date.now()));

  return (
    <Screen edges={[]}>
      <AppText color="textMuted">
        Students see it inside the greeting on Home as soon as you save it.
      </AppText>
      <Card>
        <NoticeForm
          initialValues={initialValues}
          submitLabel="Put it on Home"
          saving={create.isPending}
          error={create.error}
          onSubmit={(values) => create.mutate(values, { onSuccess: backToList })}
        />
      </Card>
    </Screen>
  );
}

function SavedNotice({ noticeId }: { noticeId: string }) {
  const notices = useHomeNotices();
  const { update, remove } = useNoticeActions();

  // The list is asked for again whenever the app comes back to the front. If that fails on a
  // poor connection, what is here stays, and so does a change being typed: only a first load
  // that fails shows an error.
  if (!notices.data) {
    return notices.isError ? (
      <ErrorState error={notices.error} onRetry={() => void notices.refetch()} />
    ) : (
      <LoadingState />
    );
  }
  const notice = notices.data.find((item) => item.id === noticeId);
  if (!notice) {
    // Deleted from this page a moment ago: the list has lost it and the page is about to close.
    if (!remove.isIdle) return <LoadingState />;
    return (
      <EmptyState
        icon="bullhorn-outline"
        title="This notice is no longer here"
        message="It may have been deleted from another phone or browser."
        action={{
          label: 'Back to Home notices',
          onPress: () => router.replace(routes.admin.notices),
        }}
      />
    );
  }

  const save = (values: NoticeFormValues) =>
    update.mutate({ id: noticeId, values }, { onSuccess: backToList });
  const confirmDelete = async () => {
    const ok = await confirmAction({
      title: 'Delete this notice?',
      message: `“${notice.title}” is removed from Home and from the list.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(noticeId, {
      onSuccess: backToList,
      onError: (error) => showMessage('Could not delete the notice', toAppError(error).message),
    });
  };

  return (
    <Screen edges={[]}>
      {notice.needsNewerApp ? (
        // Saving from here would write this version's plainest look, place and button over the
        // ones it could not read.
        <Notice tone="warning" title="Written with a newer version of the app">
          This version cannot show everything in this notice, so it cannot change it. Update the
          app, or change the notice on the website. You can still switch it off in the list, or
          delete it here.
        </Notice>
      ) : (
        <Card>
          <NoticeForm
            // A notice changed elsewhere opens with what is saved now.
            key={JSON.stringify(notice)}
            initialValues={noticeToForm(notice)}
            submitLabel="Save changes"
            saving={update.isPending}
            error={update.error}
            disableUntilChanged
            onSubmit={save}
          />
        </Card>
      )}
      <Button
        label="Delete notice"
        icon="delete-outline"
        variant="danger"
        loading={remove.isPending}
        onPress={() => void confirmDelete()}
      />
    </Screen>
  );
}
