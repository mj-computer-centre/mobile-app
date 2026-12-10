import { DRIVE_KIND_NAMES, type CentreDocument, type DriveKind } from '@mcc/shared';

import { IconChip, ListRow, type IconName } from '@/ui';

const ICONS: Record<DriveKind, IconName> = {
  file: 'file-document-outline',
  document: 'file-word-outline',
  spreadsheet: 'file-table-outline',
  presentation: 'file-presentation-box',
};

/** One document on one line: what it is, and which branch it is for. */
export function DocumentRow({
  document,
  centreName,
  onPress,
}: {
  document: CentreDocument;
  /** The branch's name; undefined for a document that is for every branch. */
  centreName: string | undefined;
  onPress: () => void;
}) {
  const kind = document.drive?.kind ?? 'file';
  return (
    <ListRow
      title={document.title}
      subtitle={`${DRIVE_KIND_NAMES[kind]} · ${centreName ?? 'Every centre'}`}
      leading={<IconChip name={ICONS[kind]} tone="primary" size={40} />}
      onPress={onPress}
      navigates
      accessibilityHint="Opens the document to read"
    />
  );
}
