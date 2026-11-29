import type { ContainerNode } from '@mcc/shared';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import { AppText, Icon, spacing } from '@/ui';

/**
 * Where a page sits in its course: the course, then each course, unit, lesson or chapter above
 * it. Every step opens its page.
 */
export function Breadcrumbs({
  courseId,
  courseTitle,
  trail,
}: {
  courseId: string;
  courseTitle: string;
  /** The containers above the page, from the top down; not the page itself. */
  trail: readonly ContainerNode[];
}) {
  const steps = [
    { key: 'course', label: courseTitle, go: () => router.navigate(routes.course(courseId)) },
    ...trail.map((node) => ({
      key: node.key,
      label: node.label,
      go: () => router.navigate(routes.coursePart(courseId, node.key)),
    })),
  ];
  return (
    <View style={styles.row} accessibilityRole="toolbar" accessibilityLabel="Where you are">
      {steps.map((step, index) => (
        <Fragment key={step.key}>
          {index > 0 ? <Icon name="chevron-right" size={16} color="textFaint" /> : null}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={step.label}
            hitSlop={8}
            onPress={step.go}
            style={({ pressed }) => pressed && styles.pressed}>
            <AppText variant="label" color="primary" numberOfLines={1}>
              {step.label}
            </AppText>
          </Pressable>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  pressed: { opacity: 0.6 },
});
