import { isPainted, type ProductId } from "@/lib/catalog";
import { getJSON, setJSON } from "@/lib/kv";

// Switches the shop sets in the panel (Настройки). Kept in Redis, so a change shows on the site at once.

export type ShopSettings = {
  /** Hand-painted pieces (figurines, pet keychains) can't be ordered; only the paint-it-yourself kit. */
  paintedPaused: boolean;
};

const KEY = "settings:shop";
const defaults: ShopSettings = { paintedPaused: false };

export async function getShopSettings(): Promise<ShopSettings> {
  try {
    return { ...defaults, ...((await getJSON<Partial<ShopSettings>>(KEY)) || {}) };
  } catch {
    return defaults;
  }
}

export async function saveShopSettings(change: Partial<ShopSettings>) {
  const next = { ...(await getShopSettings()), ...change };
  await setJSON(KEY, next);
  return next;
}

export { isPainted };

/** True when this product can't be ordered right now. */
export async function pausedNow(product: ProductId) {
  return isPainted(product) && (await getShopSettings()).paintedPaused;
}

export const pausedMessage = {
  bg: "В момента не приемаме поръчки за ръчно оцветени фигурки. Можеш да поръчаш „Оцвети сам“: същата фигурка по снимка, с бои и четки, за да я оцветиш сам.",
  en: "We're not taking orders for hand-painted figurines right now. You can order the paint-it-yourself kit: the same figurine from your photo, with paints and brushes to paint it yourself.",
};
