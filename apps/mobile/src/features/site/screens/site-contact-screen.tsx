import { ContactDetails, useSettings } from '@/features/contact';
import { PageTitle } from '@/lib/page-title';
import { ErrorState, SkeletonRows } from '@/ui';

import { PageStage, Section, SiteBody } from '../components/site-page';

/** The Contact page of the public website. */
export function SiteContactScreen() {
  const settings = useSettings();

  return (
    <SiteBody>
      <PageTitle
        title="Contact"
        description="Address, timings, phone and WhatsApp of Mishra Ji Computer Centre, Makhdumpur, Jehanabad."
      />
      <PageStage
        width="narrow"
        title={settings.data?.centre_name ?? 'Contact'}
        lead="Visit, call or message the centre."
      />
      <Section width="narrow">
        {settings.isPending ? (
          <SkeletonRows count={4} />
        ) : settings.isError ? (
          <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
        ) : (
          <ContactDetails settings={settings.data} />
        )}
      </Section>
    </SiteBody>
  );
}
