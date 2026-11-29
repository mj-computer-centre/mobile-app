// Pictures bundled with the app: Metro turns an imported PNG into an asset number that `Image`
// accepts, on the phone and on the website. (Expo's own declarations live in the git-ignored
// expo-env.d.ts, which CI does not have.)
declare module '*.png' {
  const asset: number;
  export default asset;
}
