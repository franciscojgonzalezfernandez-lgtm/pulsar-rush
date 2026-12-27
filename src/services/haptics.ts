import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

/** Vibración: nativa en la app, `navigator.vibrate` en la web, silenciosa si no hay soporte. */
function impact(style: ImpactStyle, webMs: number) {
  try {
    if (Capacitor.isNativePlatform()) void Haptics.impact({ style }).catch(() => undefined);
    else navigator.vibrate?.(webMs);
  } catch {
    /* sin soporte */
  }
}

export const haptics = {
  light: () => impact(ImpactStyle.Light, 10),
  medium: () => impact(ImpactStyle.Medium, 25),
  heavy: () => impact(ImpactStyle.Heavy, 60),
};
