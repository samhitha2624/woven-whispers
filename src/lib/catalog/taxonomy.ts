import type { Department } from "./types";

export const CATEGORIES: Record<Department, string[]> = {
  Women: [
    "Sarees",
    "Kurtas & Kurtis",
    "Salwar Suits",
    "Lehengas",
    "Gowns & Anarkalis",
    "Blouses",
    "Dupattas & Stoles",
    "Ethnic Bottoms",
    "Dresses",
    "Tops & T-shirts",
    "Shirts",
    "Jeans & Trousers",
    "Skirts",
    "Co-ord Sets",
    "Jumpsuits",
    "Nightwear & Loungewear",
    "Activewear",
    "Winterwear",
  ],
  Girls: [
    "Frocks & Dresses",
    "Ethnic Wear",
    "Party Wear",
    "Tops & T-shirts",
    "Bottoms",
    "Nightwear",
    "Winterwear",
  ],
};

export const SIZE_PRESETS = {
  women: ["XS", "S", "M", "L", "XL", "XXL"],
  waist: ["26", "28", "30", "32", "34", "36"],
  blouse: ["32", "34", "36", "38", "40", "42"],
  free: ["Free Size"],
  girls: ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y", "12-13Y"],
};

export function isCategory(department: Department, category: string) {
  return CATEGORIES[department].includes(category);
}
