import { load, persist } from '../core/save';

/**
 * Compras dentro de la app. Hoy es un simulador que concede la compra al instante;
 * en la Fase 4 se sustituye por StoreKit / Play Billing con `setPurchasesProvider`.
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
  buyCashPack: (packId: string) => provider.buyCashPack(packId),
  /** Gemas: la única moneda que se compra con dinero real para aspectos y el mundo final. */
  buyGems: (packId: string) => provider.buyGems(packId),
};
