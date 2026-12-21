import { useMediaQuery } from "./useMediaQuery";

export type DeviceLayout =
  | "phone"
  | "tablet-portrait"
  | "tablet-landscape"
  | "desktop";

const PHONE_QUERY = "(max-width: 767px)";
const TABLET_PORTRAIT_QUERY = "(min-width: 768px) and (max-width: 1023px)";
const TABLET_LANDSCAPE_QUERY =
  "(pointer: coarse) and (orientation: landscape) and (min-width: 1024px)";

export function useDeviceLayout(): DeviceLayout {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isTabletPortrait = useMediaQuery(TABLET_PORTRAIT_QUERY);
  const isTabletLandscape = useMediaQuery(TABLET_LANDSCAPE_QUERY);

  if (isPhone) {
    return "phone";
  }
  if (isTabletPortrait) {
    return "tablet-portrait";
  }
  if (isTabletLandscape) {
    return "tablet-landscape";
  }
  return "desktop";
}
