import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import { AppText, Icon, radius, useTheme } from '@/ui';

import { useUnreadNotificationCount } from '../hooks';

/** "3", "42", "99+": what fits in the bell's badge. */
export function badgeCount(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/**
 * The bell: opens the list of notifications, and carries the number still unread. In the
 * header of every tab on a phone; the sidebar has its own row for it on a wide screen.
 */
export function NotificationBell() {
  const { colors } = useTheme();
  const unread = useUnreadNotificationCount().data ?? 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
      hitSlop={6}
      onPress={() => router.push(routes.notifications)}
      android_ripple={{ color: colors.surfaceMuted, borderless: true, radius: 22 }}
      style={({ pressed }) => [styles.bell, pressed && styles.pressed]}>
      <Icon name={unread > 0 ? 'bell' : 'bell-outline'} size={24} color="text" />
      {unread > 0 ? (
        <View
          style={[
            styles.badge,
            { backgroundColor: colors.accent, borderColor: colors.background },
          ]}>
          <AppText variant="tag" color="onAccent" style={styles.count}>
            {badgeCount(unread)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  badge: {
    position: 'absolute',
    top: 3,
    right: 1,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontSize: 11, lineHeight: 14, includeFontPadding: false },
});
