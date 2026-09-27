/** Home page photos the admin can change from /admin → Storefront. Stored in Firestore at settings/storefront. */
export type StorefrontSettings = {
  heroImage: string;
  heroImageAlt: string;
  storyImage: string;
  storyImageAlt: string;
};

const photo = (id: string, width: number) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=80`;

export const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  heroImage: photo("photo-1597897569252-9df44c7de0db", 1400),
  heroImageAlt: "Woman in a yellow silk saree",
  storyImage: photo("photo-1638936485188-65bd5f876e0f", 1200),
  storyImageAlt: "Woman in a green cotton saree",
};

const isHttpsUrl = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
};
const cleanAlt = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 140) : "");

/** Merges stored values over the defaults, ignoring anything malformed. */
export function withStorefrontDefaults(value: unknown): StorefrontSettings {
  const input = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    heroImage: isHttpsUrl(input.heroImage) ? input.heroImage : DEFAULT_STOREFRONT_SETTINGS.heroImage,
    heroImageAlt: cleanAlt(input.heroImageAlt) || DEFAULT_STOREFRONT_SETTINGS.heroImageAlt,
    storyImage: isHttpsUrl(input.storyImage) ? input.storyImage : DEFAULT_STOREFRONT_SETTINGS.storyImage,
    storyImageAlt: cleanAlt(input.storyImageAlt) || DEFAULT_STOREFRONT_SETTINGS.storyImageAlt,
  };
}

/** Strict version for admin saves: returns null unless both images are HTTPS URLs. */
export function parseStorefrontSettings(value: unknown): StorefrontSettings | null {
  const input = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  if (!isHttpsUrl(input.heroImage) || !isHttpsUrl(input.storyImage)) return null;
  return { heroImage: input.heroImage, heroImageAlt: cleanAlt(input.heroImageAlt), storyImage: input.storyImage, storyImageAlt: cleanAlt(input.storyImageAlt) };
}
