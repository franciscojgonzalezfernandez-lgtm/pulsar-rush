import { Capacitor } from '@capacitor/core';
import { load, persist } from '../core/save';
import { setAdsProvider, type AdsProvider } from './ads';
import { setPurchasesProvider, type PurchasesProvider } from './purchases';

/**
 * Configuración de anuncios y compras reales. Solo actúa dentro de la app nativa (Android/iOS);
 * en la web de pruebas todo sigue simulado.
 *
 * ANTES DE PUBLICAR (ver docs/RELEASE.md):
 *  1. Sustituir los identificadores de AdMob por los de la cuenta del dueño y poner `testAds: false`.
 *  2. Poner las claves públicas de RevenueCat y `simulatePurchases: false`.
 *  3. Cambiar el identificador de aplicación de AdMob en AndroidManifest (strings.xml) e Info.plist.
 */
export const MONETIZATION = {
  /** Identificadores de PRUEBA oficiales de Google: muestran anuncios de muestra y no generan ingresos. */
  admob: {
    testAds: true,
    android: { rewarded: 'ca-app-pub-3940256099942544/5224354917', interstitial: 'ca-app-pub-3940256099942544/1033173712' },
    ios: { rewarded: 'ca-app-pub-3940256099942544/1712485313', interstitial: 'ca-app-pub-3940256099942544/4411468910' },
  },
  /** Claves públicas de RevenueCat (no son secretas). Vacías = compras no conectadas. */
  revenueCat: { androidKey: '', iosKey: '' },
  /** Mientras sea true y no haya claves, las compras se conceden sin cobrar (solo para pruebas). */
  simulatePurchases: true,
  /** Identificadores de producto: deben coincidir con los creados en Play Console y App Store Connect. */
  products: {
    noAds: 'pulsar_no_ads',
    cash_s: 'pulsar_cash_s',
    cash_m: 'pulsar_cash_m',
    cash_l: 'pulsar_cash_l',
    gems_s: 'pulsar_gems_s',
    gems_m: 'pulsar_gems_m',
    gems_l: 'pulsar_gems_l',
  } as Record<string, string>,
};

/** Anuncios reales con AdMob: recompensados e intersticiales, con consentimiento previo. */
async function startAdMob(): Promise<AdsProvider> {
  const { AdMob, RewardAdPluginEvents, InterstitialAdPluginEvents, AdmobConsentStatus } = await import('@capacitor-community/admob');
  const ids = Capacitor.getPlatform() === 'ios' ? MONETIZATION.admob.ios : MONETIZATION.admob.android;
  const isTesting = MONETIZATION.admob.testAds;
  await AdMob.initialize({ initializeForTesting: isTesting });
  // Consentimiento (Europa y otras regiones) y permiso de seguimiento de iOS. Sin ellos, anuncios no personalizados.
  try {
    const info = await AdMob.requestConsentInfo();
    if (info.isConsentFormAvailable && info.status === AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
    if (Capacitor.getPlatform() === 'ios' && (await AdMob.trackingAuthorizationStatus()).status === 'notDetermined') await AdMob.requestTrackingAuthorization();
  } catch {
    /* sin formulario de consentimiento: se sigue con anuncios no personalizados */
  }

  let rewardedReady = false;
  let interstitialReady = false;
  const loadRewarded = async () => {
    try {
      await AdMob.prepareRewardVideoAd({ adId: ids.rewarded, isTesting });
      rewardedReady = true;
    } catch {
      rewardedReady = false;
    }
  };
  const loadInterstitial = async () => {
    try {
      await AdMob.prepareInterstitial({ adId: ids.interstitial, isTesting });
      interstitialReady = true;
    } catch {
      interstitialReady = false;
    }
  };
  void loadRewarded();
  void loadInterstitial();

  return {
    /** Devuelve true solo si el jugador vio el anuncio entero. */
    async showRewarded() {
      if (!rewardedReady) await loadRewarded();
      if (!rewardedReady) return false;
      rewardedReady = false;
      let earned = false;
      const done = new Promise<void>((resolve) => {
        const handles = [
          AdMob.addListener(RewardAdPluginEvents.Rewarded, () => (earned = true)),
          AdMob.addListener(RewardAdPluginEvents.Dismissed, () => finish()),
          AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish()),
        ];
        const finish = () => {
          for (const h of handles) void h.then((x) => x.remove());
          resolve();
        };
      });
      try {
        await AdMob.showRewardVideoAd();
        await done;
      } catch {
        earned = false;
      }
      void loadRewarded();
      return earned;
    },
    async showInterstitial() {
      if (!interstitialReady) return void loadInterstitial();
      interstitialReady = false;
      const done = new Promise<void>((resolve) => {
        const handles = [
          AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => finish()),
          AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => finish()),
        ];
        const finish = () => {
          for (const h of handles) void h.then((x) => x.remove());
          resolve();
        };
      });
      try {
        await AdMob.showInterstitial();
        await done;
      } catch {
        /* si falla, el juego continúa sin anuncio */
      }
      void loadInterstitial();
    },
  };
}

/** Compras reales con RevenueCat (Play Billing y StoreKit por debajo). */
async function startRevenueCat(apiKey: string): Promise<PurchasesProvider> {
  const { Purchases, PRODUCT_CATEGORY } = await import('@revenuecat/purchases-capacitor');
  await Purchases.configure({ apiKey });
  const buy = async (key: string): Promise<boolean> => {
    try {
      const id = MONETIZATION.products[key];
      const { products } = await Purchases.getProducts({ productIdentifiers: [id], type: PRODUCT_CATEGORY.NON_SUBSCRIPTION });
      if (!products.length) return false;
      await Purchases.purchaseStoreProduct({ product: products[0] });
      return true;
    } catch {
      return false; // cancelada o fallida: no se concede nada
    }
  };
  return {
    buyNoAds: () => buy('noAds'),
    buyCashPack: (packId) => buy(packId),
    buyGems: (packId) => buy(packId),
    /** Recupera "sin anuncios" (lo único permanente) en un dispositivo nuevo. */
    async restore() {
      try {
        const { customerInfo } = await Purchases.restorePurchases();
        return customerInfo.nonSubscriptionTransactions.some((t) => t.productIdentifier === MONETIZATION.products.noAds);
      } catch {
        return false;
      }
    },
  };
}

/** Sin claves y sin simulación: la tienda responde "no disponible" en lugar de regalar la compra. */
const closedStore: PurchasesProvider = {
  buyNoAds: async () => false,
  buyCashPack: async () => false,
  buyGems: async () => false,
  restore: async () => false,
};

/** Arranca anuncios y compras reales en la app nativa. Cualquier fallo deja el juego jugable. */
export async function initMonetization(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    setAdsProvider(await startAdMob());
  } catch {
    /* sin anuncios: se mantiene el simulador */
  }
  try {
    const key = Capacitor.getPlatform() === 'ios' ? MONETIZATION.revenueCat.iosKey : MONETIZATION.revenueCat.androidKey;
    if (key) {
      const store = await startRevenueCat(key);
      setPurchasesProvider(store);
      // Al arrancar se comprueba si "sin anuncios" ya estaba comprado.
      if (!load().noAds && (await store.restore())) {
        load().noAds = true;
        persist();
      }
    } else if (!MONETIZATION.simulatePurchases) setPurchasesProvider(closedStore);
  } catch {
    if (!MONETIZATION.simulatePurchases) setPurchasesProvider(closedStore);
  }
}
