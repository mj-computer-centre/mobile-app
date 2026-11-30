import { Stack } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { useCourseDetail } from '@/features/catalog';
import { useRecordProgress } from '@/features/progress';
import { EmptyState, ErrorState, LoadingState, Screen } from '@/ui';

import { findPdf } from '../find-pdf';
import { PdfViewer } from '../pdf-viewer';

export function NotesScreen({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const course = useCourseDetail(courseId);
  const record = useRecordProgress();
  const pdf = course.data ? findPdf(course.data, lessonId) : null;

  // Opening notes counts as studying them, and makes them what "Continue" offers.
  const saveOpened = useEffectEvent((pdfId: string) =>
    record({ lessonId: pdfId, courseId, kind: 'pdf', positionSeconds: 0, durationSeconds: null }),
  );
  const pdfId = pdf?.id;
  useEffect(() => {
    if (pdfId) saveOpened(pdfId);
  }, [pdfId]);

  if (course.isPending) return <LoadingState />;
  if (course.isError)
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;
  if (!pdf)
    return (
      <EmptyState
        icon="file-remove-outline"
        title="These notes are no longer available"
        message="The centre may have replaced or removed them."
      />
    );

  return (
    <Screen scroll={false} padded={false} edges={['bottom']}>
      <Stack.Screen options={{ title: pdf.title }} />
      <PdfViewer url={pdf.pdfUrl} cacheKey={`${pdf.id}.pdf`} title={pdf.title} />
    </Screen>
  );
}
