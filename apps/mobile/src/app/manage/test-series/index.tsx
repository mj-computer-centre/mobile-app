import { Redirect } from 'expo-router';

import { routes } from '@/lib/routes';

/** The list of series is now the Series tab of the Tests page; old links land there. */
export default function TestSeriesListRoute() {
  return <Redirect href={routes.admin.testSeriesList} />;
}
