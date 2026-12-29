import { GROUP_LEVELS, LEVEL_NAMES, toAppError, type GroupLevel } from '@mcc/shared';
import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { confirmAction, showMessage } from '@/lib/platform/confirm';
import {
  AppText,
  Button,
  ErrorState,
  LoadingState,
  Notice,
  Screen,
  SegmentedControl,
  spacing,
  type Segment,
} from '@/ui';

import { ContentEditor } from '../content/components/content-editor';
import { AdminSection } from '../shared/admin-section';
import { ErrorNotice } from '../shared/error-notice';
import { SectionDetailsForm } from './components/section-details-form';
import {
  useDeleteSection,
  useLibrarySections,
  useSectionDetail,
  useSetSectionLevel,
} from './hooks';

const LEVELS: readonly Segment<GroupLevel>[] = GROUP_LEVELS.map((level) => ({
  value: level,
  label: LEVEL_NAMES[level],
}));

const HOLDS: Record<GroupLevel, string> = {
  unit: 'A unit holds lessons, chapters, videos, PDFs and tests.',
  lesson: 'A lesson holds chapters, videos, PDFs and tests.',
  chapter: 'A chapter holds videos, PDFs and tests.',
};

/** A unit, lesson or chapter: its level, its name, and what it holds. */
export function SectionEditorScreen({ sectionId }: { sectionId: string }) {
  const section = useSectionDetail(sectionId);
  const library = useLibrarySections();
  const setLevel = useSetSectionLevel(sectionId);
  const remove = useDeleteSection();

  if (section.isPending) return <LoadingState />;
  if (section.isError)
    return <ErrorState error={section.error} onRetry={() => void section.refetch()} />;
  const group = section.data;
  const name = LEVEL_NAMES[group.level];
  const placeCount = library.data?.find((item) => item.id === sectionId)?.placeCount ?? 0;

  const confirmDelete = async () => {
    const ok = await confirmAction({
      title: `Delete ${group.title} everywhere?`,
      message:
        placeCount > 1
          ? `This ${name.toLowerCase()} is used in ${placeCount} places and will disappear from all of them. Its videos, PDFs and tests stay in the library.`
          : `The ${name.toLowerCase()} is deleted. Its videos, PDFs and tests stay in the library.`,
      confirmLabel: `Delete ${name.toLowerCase()}`,
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(sectionId, {
      onSuccess: () => router.back(),
      onError: (error) =>
        showMessage(`Could not delete the ${name.toLowerCase()}`, toAppError(error).message),
    });
  };

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: group.title }} />
      {placeCount > 1 ? (
        <Notice tone="warning" title={`This ${name.toLowerCase()} is used in ${placeCount} places`}>
          Changes here show up in all of them.
        </Notice>
      ) : null}

      <AdminSection title="Level" description={HOLDS[group.level]}>
        <View style={{ gap: spacing.md }}>
          <SegmentedControl
            accessibilityLabel="Level"
            segments={LEVELS}
            value={group.level}
            onChange={(level) => {
              if (level !== group.level && !setLevel.isPending) setLevel.mutate(level);
            }}
          />
          <AppText variant="caption" color="textMuted">
            Bigger to smaller: a course holds units, a unit holds lessons, a lesson holds chapters.
            Any level can be skipped.
          </AppText>
          <ErrorNotice error={setLevel.error} />
        </View>
      </AdminSection>

      <AdminSection title="Details">
        <SectionDetailsForm
          key={`${group.title}|${group.description}|${group.color ?? ''}|${group.textColor ?? ''}`}
          sectionId={sectionId}
          level={group.level}
          initialValues={{
            title: group.title,
            description: group.description,
            color: group.color,
            textColor: group.textColor,
          }}
        />
      </AdminSection>

      <AdminSection
        title={`What this ${name.toLowerCase()} holds`}
        description="In the order students see it. The clip attaches notes to a video."
        bare>
        <ContentEditor
          parent={{ type: 'section', id: sectionId, title: group.title, level: group.level }}
        />
      </AdminSection>

      <Button
        label={`Delete ${name.toLowerCase()}`}
        icon="delete-outline"
        variant="danger"
        loading={remove.isPending}
        onPress={() => void confirmDelete()}
      />
    </Screen>
  );
}
