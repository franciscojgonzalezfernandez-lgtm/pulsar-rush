import { load } from '../core/save';

/**
 * Capa de anuncios. Hoy es un simulador: en la Fase 4 se sustituye por AdMob
 * (@capacitor-community/admob) sin tocar el resto del juego.
 */
export interface AdsProvider {
  showRewarded(): Promise<boolean>;
  showInterstitial(): Promise<void>;
}

class MockAds implements AdsProvider {
  async showRewarded(): Promise<boolean> {
    return true; // simula "anuncio visto completo"
  }
  async showInterstitial(): Promise<void> {
    /* sin anuncio en el simulador */
  }
}

let provider: AdsProvider = new MockAds();
export const setAdsProvider = (p: AdsProvider) => (provider = p);

export const ads = {
  showRewarded: () => provider.showRewarded(),
  /** Intersticial cada 3 partidas, nunca si se compró "sin anuncios". */
  async maybeInterstitial(): Promise<void> {
    const s = load();
    if (s.noAds || s.runs < 3 || s.runs % 3 !== 0) return;
    await provider.showInterstitial();
  },
};
