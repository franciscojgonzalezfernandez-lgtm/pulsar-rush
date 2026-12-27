import { load, persist } from '../core/save';

/**
 * Compras dentro de la app. Por defecto es un simulador que concede la compra al instante;
 * en la app nativa `services/monetization.ts` lo sustituye por RevenueCat cuando hay claves.
 */
export interface PurchasesProvider {
  buyNoAds(): Promise<boolean>;
  buyCashPack(packId: string): Promise<boolean>;
  buyGems(packId: string): Promise<boolean>;
  restore(): Promise<boolean>;
}

class MockPurchases implements PurchasesProvider {
  async buyNoAds() {
    return true;
  }
  async buyCashPack() {
    return true;
  }
  async buyGems() {
    return true;
  }
  async restore() {
    return false;
  }
}

let provider: PurchasesProvider = new MockPurchases();
export const setPurchasesProvider = (p: PurchasesProvider) => (provider = p);

export const purchases = {
  async buyNoAds(): Promise<boolean> {
    if (!(await provider.buyNoAds())) return false;
    load().noAds = true;
    persist();
    return true;
  },
  /** Recupera "sin anuncios" comprado antes (obligatorio en iOS). */
  async restore(): Promise<boolean> {
    if (!(await provider.restore())) return false;
    load().noAds = true;
    persist();
    return true;
  },
  buyCashPack: (packId: string) => provider.buyCashPack(packId),
  /** Gemas: la única moneda que se compra con dinero real para aspectos y el mundo final. */
  buyGems: (packId: string) => provider.buyGems(packId),
};
