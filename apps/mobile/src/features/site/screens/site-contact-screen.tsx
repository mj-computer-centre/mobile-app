import { ContactDetails, useCentres, useSettings } from '@/features/contact';
import { PageTitle } from '@/lib/page-title';
import { ErrorState, SkeletonRows } from '@/ui';

import { PageStage, Section, SiteBody } from '../components/site-page';

/** The Contact page of the public website. */
export function SiteContactScreen() {
  const settings = useSettings();
  const centres = useCentres();

  return (
    <SiteBody>
      <PageTitle
        title="Contact"
        description="Centres in Makhdumpur (Jehanabad), Paibigha and Kespa (Gaya): addresses, timings, phone and WhatsApp of Mishra Ji Computer Centre."
      />
      <PageStage
        width="narrow"
        title={settings.data?.centre_name ?? 'Contact'}
        lead="Visit a centre, call or send a message."
      />
      <Section width="narrow">
        {settings.isError || centres.isError ? (
          <ErrorState
            error={settings.error ?? centres.error}
            onRetry={() => {
              void settings.refetch();
              void centres.refetch();
            }}
          />
        ) : settings.isPending || centres.isPending ? (
          <SkeletonRows count={4} />
        ) : (
          <ContactDetails settings={settings.data} centres={centres.data} />
        )}
      </Section>
    </SiteBody>
  );
}
