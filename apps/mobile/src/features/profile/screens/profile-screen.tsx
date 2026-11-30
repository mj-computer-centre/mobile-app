import { formatIndianMobile, toAppError } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';

import { useSignOut, useStaffRole } from '@/features/auth';
import { useCourseOptions } from '@/features/catalog';
import { useSettings } from '@/features/contact';
import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import {
  AppText,
  Avatar,
  Badge,
  Button,
  IconChip,
  ListGroup,
  ListRow,
  Notice,
  Screen,
  Sheet,
  SkeletonRows,
  spacing,
} from '@/ui';

import { ProfileForm } from '../components/profile-form';
import { useDeleteAccount, useMyProfile } from '../hooks';

export function ProfileScreen() {
  const profile = useMyProfile();
  const role = useStaffRole();
  const courses = useCourseOptions();
  const settings = useSettings();
  const signOut = useSignOut();
  const deleteAccount = useDeleteAccount();
  const [editing, setEditing] = useState(false);

  if (profile.isPending) {
    return (
      <Screen edges={[]}>
        <SkeletonRows count={4} />
      </Screen>
    );
  }
  // When the details cannot be loaded the rest of the page stays: signing out must never
  // depend on them.
  const me = profile.isError ? null : profile.data;
  const name = me?.full_name || me?.email || 'Your profile';
  const interest = courses.data?.find((course) => course.id === me?.interested_course_id)?.title;
  const playStoreUrl = settings.data?.play_store_url;

  // Two questions, so an account is never lost to one stray tap. Signing out is the safe choice
  // for someone who only wants to stop for now.
  const confirmDelete = async () => {
    const first = await confirmAction({
      title: 'Delete your account?',
      message:
        'Everything the centre keeps for you is removed for good: your name, mobile number and email, the videos you have watched, and all your test results and ranks. To stop for now, sign out instead.',
      confirmLabel: 'Continue',
      destructive: true,
    });
    if (!first) return;
    const sure = await confirmAction({
      title: 'This cannot be undone',
      message: `Delete ${me?.email ?? 'this account'} for good? Signing in again later starts a new account from nothing.`,
      confirmLabel: 'Delete for good',
      destructive: true,
    });
    if (!sure) return;
    deleteAccount.mutate(undefined, {
      onError: (error) => showMessage('Could not delete the account', toAppError(error).message),
    });
  };

  return (
    <Screen edges={[]}>
      {me ? null : (
        <Notice
          tone="danger"
          title="Your details could not be loaded"
          action={
            <Button
              label="Try again"
              icon="refresh"
              variant="secondary"
              compact
              loading={profile.isRefetching}
              onPress={() => void profile.refetch()}
            />
          }>
          {toAppError(profile.error).message}
        </Notice>
      )}
      {me ? (
        <View style={styles.header}>
          <Avatar name={name} size={64} />
          <View style={styles.headerText}>
            <AppText variant="title" accessibilityRole="header" numberOfLines={2}>
              {name}
            </AppText>
            {me.email && me.full_name ? (
              <AppText color="textMuted" numberOfLines={1}>
                {me.email}
              </AppText>
            ) : null}
            {role ? <Badge label={role === 'owner' ? 'Owner' : 'Admin'} tone="primary" /> : null}
          </View>
        </View>
      ) : null}

      {me ? (
        <View style={styles.section}>
          <ListGroup>
            <ListRow
              title="Mobile"
              subtitle={me.phone ? formatIndianMobile(me.phone) : 'Not added'}
              leading={<IconChip name="phone-outline" tone="neutral" />}
            />
            <ListRow
              title="Village or town"
              subtitle={me.city ?? 'Not added'}
              leading={<IconChip name="map-marker-outline" tone="neutral" />}
            />
            <ListRow
              title="Course you are interested in"
              subtitle={interest ?? 'Not chosen'}
              leading={<IconChip name="school-outline" tone="neutral" />}
            />
          </ListGroup>
          <Button
            label="Edit details"
            icon="pencil"
            variant="secondary"
            onPress={() => setEditing(true)}
          />
        </View>
      ) : null}

      <ListGroup>
        <ListRow
          title="Contact the centre"
          subtitle="Call, WhatsApp, directions and timings"
          leading={<IconChip name="card-account-phone-outline" />}
          onPress={() => router.push(routes.contact)}
          navigates
        />
        <ListRow
          title="Share the app"
          subtitle="Tell a friend about the centre’s courses"
          leading={<IconChip name="share-variant-outline" />}
          onPress={() =>
            void Share.share({
              message: `Learn computer courses with Mishra Ji Computer Centre.${playStoreUrl ? ` ${playStoreUrl}` : ''}`,
            })
          }
          navigates
        />
        <ListRow
          title="Privacy policy"
          subtitle="What the centre keeps about you, and why"
          leading={<IconChip name="shield-lock-outline" />}
          onPress={() => router.push(routes.privacy)}
          navigates
        />
      </ListGroup>

      <Button
        label="Sign out"
        icon="logout"
        variant="secondary"
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
      />

      {/* Google Play requires a way to delete the account in the app. It sits last, on its own,
          and asks twice. Staff can also delete a student's account from Admin → Students. */}
      <View style={styles.danger}>
        <AppText variant="caption" color="textMuted">
          Account
        </AppText>
        <ListGroup>
          <ListRow
            title="Delete my account"
            subtitle={
              deleteAccount.isPending
                ? 'Deleting…'
                : 'Removes your account, progress and test results for good'
            }
            leading={<IconChip name="delete-outline" tone="danger" />}
            onPress={deleteAccount.isPending ? undefined : () => void confirmDelete()}
          />
        </ListGroup>
      </View>

      {me ? (
        <Sheet visible={editing} onClose={() => setEditing(false)} title="Your details" tall>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
            <ProfileForm
              submitLabel="Save"
              onSaved={() => setEditing(false)}
              initialValues={{
                fullName: me.full_name ?? '',
                phone: me.phone ?? '',
                city: me.city ?? '',
                interestedCourseId: me.interested_course_id ?? '',
              }}
            />
          </ScrollView>
        </Sheet>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  headerText: { flex: 1, gap: spacing.xs, minWidth: 0 },
  section: { gap: spacing.md },
  danger: { gap: spacing.sm, marginTop: spacing.xl },
  form: { paddingBottom: spacing.xl },
});
