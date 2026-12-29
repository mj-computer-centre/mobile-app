import type { ContentColor, GroupLevel, SectionFormValues } from '@mcc/shared';
import { useMutation, useQuery } from '@tanstack/react-query';

import { adminKeys, useRefreshContent } from '../shared/keys';
import {
  createLibraryGroup,
  deleteSection,
  fetchLibrarySections,
  fetchSectionDetail,
  setSectionLevel,
  updateSection,
} from './api';

export function useSectionDetail(sectionId: string) {
  return useQuery({
    queryKey: adminKeys.section(sectionId),
    queryFn: () => fetchSectionDetail(sectionId),
  });
}

export function useLibrarySections() {
  return useQuery({ queryKey: adminKeys.sections, queryFn: fetchLibrarySections });
}

export function useUpdateSection(sectionId: string) {
  const refresh = useRefreshContent();
  return useMutation({
    mutationFn: (values: SectionFormValues) => updateSection(sectionId, values),
    onSuccess: refresh,
  });
}

export function useSetSectionLevel(sectionId: string) {
  const refresh = useRefreshContent();
  return useMutation({
    mutationFn: (level: GroupLevel) => setSectionLevel(sectionId, level),
    onSuccess: refresh,
  });
}

export function useCreateLibraryGroup() {
  const refresh = useRefreshContent();
  return useMutation({
    mutationFn: ({
      level,
      title,
      color,
      textColor,
    }: {
      level: GroupLevel;
      title: string;
      color: ContentColor | null;
      textColor: ContentColor | null;
    }) => createLibraryGroup(level, title, color, textColor),
    onSuccess: refresh,
  });
}

export function useDeleteSection() {
  const refresh = useRefreshContent();
  return useMutation({ mutationFn: deleteSection, onSuccess: refresh });
}
