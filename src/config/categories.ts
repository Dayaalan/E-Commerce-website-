/** Category tree shared by navigation (src) and the DB seed (scripts/seed-data.ts). */
export type Department = "electronics" | "appliances" | "furniture";

export interface CategoryConfig {
  slug: string;
  name: string;
  department: Department;
  description: string;
}

export const categories = [
  { slug: "televisions", name: "Televisions", department: "electronics", description: "4K and QLED smart TVs for every room size." },
  { slug: "laptops", name: "Laptops", department: "electronics", description: "Work, study and creator laptops." },
  { slug: "audio", name: "Audio", department: "electronics", description: "Soundbars, speakers and headphones." },
  { slug: "smartphones", name: "Smartphones", department: "electronics", description: "Phones with long software support." },
  { slug: "refrigerators", name: "Refrigerators", department: "appliances", description: "Single door, double door and side-by-side fridges." },
  { slug: "washing-machines", name: "Washing Machines", department: "appliances", description: "Front load and top load washers." },
  { slug: "air-conditioners", name: "Air Conditioners", department: "appliances", description: "Inverter split ACs rated for Indian summers." },
  { slug: "kitchen-appliances", name: "Kitchen Appliances", department: "appliances", description: "Mixers, microwaves, chimneys and more." },
  { slug: "fans-and-coolers", name: "Fans & Coolers", department: "appliances", description: "BLDC fans and desert coolers." },
  { slug: "water-purifiers", name: "Water Purifiers & Heaters", department: "appliances", description: "RO and UV purifiers, and instant water heaters." },
  { slug: "sofas", name: "Sofas", department: "furniture", description: "Fabric and leatherette sofas and recliners." },
  { slug: "beds-and-mattresses", name: "Beds & Mattresses", department: "furniture", description: "Engineered wood and solid wood beds, mattresses." },
  { slug: "dining", name: "Dining", department: "furniture", description: "Dining sets for 4 and 6." },
  { slug: "storage", name: "Storage", department: "furniture", description: "Wardrobes, bookshelves and TV units." },
  { slug: "office-furniture", name: "Office Furniture", department: "furniture", description: "Ergonomic chairs and study desks." },
] as const satisfies readonly CategoryConfig[];

export type CategorySlug = (typeof categories)[number]["slug"];

export const departments: { id: Department; name: string; blurb: string }[] = [
  { id: "electronics", name: "Electronics", blurb: "TVs, laptops, audio and phones" },
  { id: "appliances", name: "Home Appliances", blurb: "Cooling, laundry, kitchen and water" },
  { id: "furniture", name: "Furniture", blurb: "Living, bedroom, dining and work" },
];

export function categoriesFor(department: Department) {
  return categories.filter((c) => c.department === department);
}
