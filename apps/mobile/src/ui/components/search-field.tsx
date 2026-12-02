import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { radius, spacing, typography, useTheme } from '../theme';
import { Icon } from './icon';

/**
 * A search box: a magnifying glass, a placeholder saying what can be searched, and a clear
 * button once something is typed. No label above it (the placeholder says what it is; screen
 * readers get `accessibilityLabel`), so every list's search looks and works the same.
 */
export function SearchField({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel = placeholder,
}: {
  value: string;
  onChangeText: (value: string) => void;
  /** "Search by name, mobile or email". */
  placeholder: string;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: colors.surface,
          borderColor: focused ? colors.primary : colors.border,
        },
      ]}>
      <Icon name="magnify" size={20} color={focused ? 'primary' : 'textMuted'} />
      <TextInput
        role="searchbox"
        accessibilityLabel={accessibilityLabel}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        autoCorrect={false}
        autoCapitalize="none"
        inputMode="search"
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          typography.body,
          // The browser's own focus ring would double the border.
          { color: colors.text, outlineWidth: 0 },
        ]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear the search"
          hitSlop={10}
          onPress={() => onChangeText('')}
          style={({ pressed }) => pressed && styles.pressed}>
          <Icon name="close-circle" size={20} color="textFaint" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: spacing.sm },
  pressed: { opacity: 0.6 },
});
