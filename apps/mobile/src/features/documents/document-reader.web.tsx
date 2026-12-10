import { driveManageUrl } from '@mcc/shared';
import { Linking } from 'react-native';

import { useStaffRole } from '@/features/auth';
import { EmptyState } from '@/ui';

import type { DocumentReaderProps } from './document-reader';

/**
 * The website does not show the centre's documents. A browser cannot stop a screenshot, and
 * anyone can see the address of a page a browser shows, so a document opened here could be
 * copied; the app's reader is the place to read it. Staff are given the way to the file in
 * Google Drive, where its sharing is changed.
 */
export function DocumentReader({ link, title }: DocumentReaderProps) {
  const isStaff = useStaffRole() !== null;
  return (
    <EmptyState
      icon="cellphone-lock"
      title="Read this in the app"
      message={`“${title}” opens in the Mishra Ji Computer Centre app on your phone. Documents are not shown on the website, where they could be copied.`}
      action={
        isStaff
          ? {
              label: 'Open in Google Drive (staff)',
              onPress: () => void Linking.openURL(driveManageUrl(link)),
            }
          : undefined
      }
    />
  );
}
