import type { CentreFormValues, NoticeFormValues, SettingsFormValues } from '@mcc/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { settingsKeys } from '@/features/contact';
import { homeKeys } from '@/features/home';

import {
  addCentre,
  createNotice,
  deleteCentre,
  deleteNotice,
  saveCentreOrder,
  saveNoticeOrder,
  saveSettings,
  setNoticeActive,
  updateCentre,
  updateNotice,
} from './api';

/**
 * Writing, changing, switching, reordering and removing Home notices. Each change refreshes the
 * list, which is also what Home on this device shows.
 */
export function useNoticeActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: homeKeys.notices });
  return {
    create: useMutation({ mutationFn: createNotice, onSuccess: refresh }),
    update: useMutation({
      mutationFn: ({ id, values }: { id: string; values: NoticeFormValues }) =>
        updateNotice(id, values),
      onSuccess: refresh,
    }),
    setActive: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        setNoticeActive(id, isActive),
      onSuccess: refresh,
    }),
    reorder: useMutation({ mutationFn: saveNoticeOrder, onSuccess: refresh }),
    remove: useMutation({ mutationFn: deleteNotice, onSuccess: refresh }),
  };
}

export function useSaveSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: SettingsFormValues) => saveSettings(values),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: settingsKeys.all }),
  });
}

/** Add, change, reorder and remove the centre's branches; the Contact page follows each change. */
export function useCentreActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: settingsKeys.centres });
  return {
    add: useMutation({
      mutationFn: ({ values, position }: { values: CentreFormValues; position: number }) =>
        addCentre(values, position),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, values }: { id: string; values: CentreFormValues }) =>
        updateCentre(id, values),
      onSuccess: refresh,
    }),
    reorder: useMutation({ mutationFn: saveCentreOrder, onSuccess: refresh }),
    remove: useMutation({ mutationFn: deleteCentre, onSuccess: refresh }),
  };
}
