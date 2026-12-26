import { isPainted, type ProductId, type SubjectId } from "@/lib/catalog";
import { getJSON, setJSON } from "@/lib/kv";

// Switches the shop sets in the panel (Настройки). Kept in Redis, so a change shows on the site at once.

export type ShopSettings = {
  /** Hand-painted figurines of people can't be ordered; only the paint-it-yourself kit. */
  pausePeople: boolean;
  /** Hand-painted figurines and keychains of pets can't be ordered; only the kit. */
  pausePets: boolean;
};

const KEY = "settings:shop";
const defaults: ShopSettings = { pausePeople: false, pausePets: false };

type Stored = Partial<ShopSettings> & { paintedPaused?: boolean };

export async function getShopSettings(): Promise<ShopSettings> {
  try {
    const stored = (await getJSON<Stored>(KEY)) || {};
    // The first version had one switch for both; it still counts until each one is set.
    const legacy = stored.paintedPaused === true;
    return {
      pausePeople: stored.pausePeople ?? (legacy || defaults.pausePeople),
      pausePets: stored.pausePets ?? (legacy || defaults.pausePets),
    };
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

/** Is this subject limited to the kit by these settings? */
export function pausedFor(settings: ShopSettings, subject: SubjectId = "person") {
  return subject === "pet" ? settings.pausePets : settings.pausePeople;
}

/** True when this product can't be ordered right now for this subject. */
export async function pausedNow(product: ProductId, subject: SubjectId = "person") {
  return isPainted(product) && pausedFor(await getShopSettings(), subject);
}

export const pausedMessage = {
  bg: "В момента не приемаме поръчки за ръчно оцветени фигурки. Можеш да поръчаш „Оцвети сам“: същата фигурка по снимка, с бои и четки, за да я оцветиш сам.",
  en: "We're not taking orders for hand-painted figurines right now. You can order the paint-it-yourself kit: the same figurine from your photo, with paints and brushes to paint it yourself.",
};
