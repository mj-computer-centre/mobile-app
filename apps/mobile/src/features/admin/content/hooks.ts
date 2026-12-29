import type { ContentColor, GroupLevel } from '@mcc/shared';
import { useMutation, useQuery } from '@tanstack/react-query';

import { adminKeys, useRefreshContent } from '../shared/keys';
import {
  addContent,
  createGroup,
  fetchContentEntries,
  removeContent,
  reorderContent,
  setVideoNotes,
  type ContentItemType,
  type ContentParent,
} from './api';

export function useContentEntries(parent: ContentParent) {
  return useQuery({
    queryKey: adminKeys.content(parent.type, parent.id),
    queryFn: () => fetchContentEntries(parent),
  });
}

/** Changing what a course or group holds. Every change refreshes admin and student screens. */
export function useContentActions(parent: ContentParent) {
  const refresh = useRefreshContent();
  return {
    add: useMutation({
      mutationFn: ({ itemType, ids }: { itemType: ContentItemType; ids: string[] }) =>
        addContent(parent, itemType, ids),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (entryId: string) => removeContent(parent, entryId),
      onSuccess: refresh,
    }),
    reorder: useMutation({
      mutationFn: (entryIds: string[]) => reorderContent(parent, entryIds),
      onSuccess: refresh,
    }),
    createGroup: useMutation({
      mutationFn: ({
        level,
        title,
        description,
        color,
        textColor,
      }: {
        level: GroupLevel;
        title: string;
        description: string;
        color: ContentColor | null;
        textColor: ContentColor | null;
      }) => createGroup(parent, level, title, description, color, textColor),
      onSuccess: refresh,
    }),
  };
}

/** Topic-wise notes on a video, wherever the video is used. */
export function useSetVideoNotes() {
  const refresh = useRefreshContent();
  return useMutation({
    mutationFn: ({ videoId, notesId }: { videoId: string; notesId: string | null }) =>
      setVideoNotes(videoId, notesId),
    onSuccess: refresh,
  });
}
