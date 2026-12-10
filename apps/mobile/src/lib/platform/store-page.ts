import Constants from 'expo-constants';

/**
 * The app's page on the Play Store: the link the centre saved in Centre details, or else the
 * page for this app's own package. A development build carries ".dev" on its package, which
 * the store does not know.
 */
export function storePageUrl(saved: string | null | undefined): string {
  const fromCentre = saved?.trim();
  if (fromCentre) return fromCentre;
  const id = (Constants.expoConfig?.android?.package ?? 'in.mjcccomputercentre.app').replace(
    /\.dev$/,
    '',
  );
  return `https://play.google.com/store/apps/details?id=${id}`;
}
