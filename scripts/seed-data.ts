/**
 * Demo catalog. Every brand here is FICTIONAL and every product is flagged is_demo.
 * Prices are GST-inclusive rupees here and converted to paise by the generator.
 * MRP is only set where it represents a genuine printed MRP (honest pricing).
 */
import { createHash } from "node:crypto";
import { z } from "zod";
import { categories as catalogCategories } from "../src/config/categories";

/** Deterministic UUID (v4-shaped) so re-running the seed is idempotent. */
export function seedUuid(key: string): string {
  const h = createHash("sha256").update(`meridian-seed:${key}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export const departmentSchema = z.enum(["electronics", "appliances", "furniture"]);

export const categorySchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2),
  department: departmentSchema,
  description: z.string().min(10),
});

export const brandSchema = z.object({ slug: z.string().regex(/^[a-z0-9-]+$/), name: z.string().min(2) });

export const variantSchema = z.object({
  sku: z.string().regex(/^[A-Z0-9-]+$/),
  name: z.string().min(1),
  attributes: z.record(z.string(), z.string()).default({}),
  price: z.number().int().positive(),
  mrp: z.number().int().positive().optional(),
  stock: z.number().int().min(0),
});

export const productSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(2).max(160),
    brand: z.string(),
    category: z.string(),
    summary: z.string().min(10),
    highlights: z.array(z.string()).min(2),
    specs: z.record(z.string(), z.string()),
    material: z.string().optional(),
    warrantyMonths: z.number().int().min(0).max(240),
    size: z.object({ w: z.number().positive(), h: z.number().positive(), d: z.number().positive() }),
    weightKg: z.number().positive(),
    powerWatts: z.number().int().min(0).optional(),
    annualKwh: z.number().int().min(0).optional(),
    stars: z.number().int().min(1).max(5).optional(),
    gstRate: z.union([z.literal(5), z.literal(12), z.literal(18), z.literal(28)]).default(18),
    hsn: z.string().regex(/^[0-9]{4,8}$/),
    large: z.boolean().default(false),
    featured: z.boolean().default(false),
    has360: z.boolean().default(false),
    keywords: z.string().default(""),
    variants: z.array(variantSchema).min(1),
  })
  .refine((p) => p.variants.every((v) => !v.mrp || v.mrp >= v.price), "MRP must be >= price");

export type SeedProduct = z.input<typeof productSchema>;

export const categories: z.input<typeof categorySchema>[] = [...catalogCategories];

export const brands: z.input<typeof brandSchema>[] = [
  { slug: "voltix", name: "Voltix" },
  { slug: "lumora", name: "Lumora" },
  { slug: "frostline", name: "Frostline" },
  { slug: "aquaveda", name: "AquaVeda" },
  { slug: "breezo", name: "Breezo" },
  { slug: "kitchenkraft", name: "KitchenKraft" },
  { slug: "aurelia-living", name: "Aurelia Living" },
  { slug: "teakwood-co", name: "Teakwood Co" },
  { slug: "posture-lab", name: "Posture Lab" },
];

const v = (sku: string, price: number, stock: number, extra: Partial<z.input<typeof variantSchema>> = {}) => ({
  sku,
  name: "Standard",
  attributes: {},
  price,
  stock,
  ...extra,
});

export const products: SeedProduct[] = [
  // ---------- Televisions ----------
  {
    slug: "voltix-vision-43-4k-smart-tv", name: "Voltix Vision 43\" 4K Smart TV", brand: "voltix", category: "televisions",
    summary: "43-inch 4K LED TV with Dolby Audio and built-in streaming apps.",
    highlights: ["4K UHD with HDR10", "20W Dolby Audio", "3 HDMI, 2 USB", "Voice remote"],
    specs: { "Screen size": "43 in (108 cm)", Resolution: "3840 x 2160", "Panel": "LED", "Refresh rate": "60 Hz", "Smart OS": "Google TV", "Sound output": "20 W" },
    warrantyMonths: 24, size: { w: 96.2, h: 60.1, d: 20.4 }, weightKg: 7.8, powerWatts: 90, annualKwh: 120, stars: 4, hsn: "8528",
    keywords: "television led uhd android google tv", has360: true,
    variants: [v("VTX-TV43-4K", 26990, 14, { mrp: 32990 })],
  },
  {
    slug: "voltix-vision-55-qled-tv", name: "Voltix Vision 55\" QLED Smart TV", brand: "voltix", category: "televisions",
    summary: "55-inch QLED with 120 Hz motion and Dolby Vision for movies and sport.",
    highlights: ["Quantum dot colour", "120 Hz with MEMC", "Dolby Vision and Atmos", "Hands-free voice"],
    specs: { "Screen size": "55 in (139 cm)", Resolution: "3840 x 2160", Panel: "QLED", "Refresh rate": "120 Hz", "Smart OS": "Google TV", "Sound output": "40 W" },
    warrantyMonths: 24, size: { w: 122.8, h: 77.4, d: 25.0 }, weightKg: 14.2, powerWatts: 140, annualKwh: 180, stars: 4, hsn: "8528", large: true, featured: true, has360: true,
    keywords: "television qled 4k dolby vision big screen",
    variants: [v("VTX-TV55-QLED", 49990, 8, { mrp: 59990 })],
  },
  {
    slug: "lumora-cinema-65-oled-tv", name: "Lumora Cinema 65\" OLED TV", brand: "lumora", category: "televisions",
    summary: "Self-lit OLED pixels for perfect blacks, with four HDMI 2.1 ports for gaming.",
    highlights: ["OLED with perfect blacks", "4x HDMI 2.1, 144 Hz VRR", "60W 2.2 channel sound", "Wall mount included"],
    specs: { "Screen size": "65 in (164 cm)", Resolution: "3840 x 2160", Panel: "OLED", "Refresh rate": "144 Hz", "Smart OS": "webOS-style Lumora OS", "Sound output": "60 W" },
    warrantyMonths: 36, size: { w: 144.7, h: 83.0, d: 4.7 }, weightKg: 22.5, powerWatts: 170, annualKwh: 210, hsn: "8528", large: true, featured: true, has360: true,
    keywords: "television oled gaming hdmi 2.1 premium",
    variants: [v("LUM-TV65-OLED", 154990, 3)],
  },
  // ---------- Laptops ----------
  {
    slug: "lumora-airbook-14", name: "Lumora AirBook 14", brand: "lumora", category: "laptops",
    summary: "Thin 1.3 kg laptop with a 2.8K OLED display and all-day battery.",
    highlights: ["14\" 2.8K OLED", "16 GB RAM, 512 GB SSD", "Up to 14 h battery", "Backlit keyboard"],
    specs: { Processor: "8-core, 4.7 GHz boost", RAM: "16 GB LPDDR5", Storage: "512 GB NVMe SSD", Display: "14 in 2880 x 1800 OLED", Weight: "1.3 kg", OS: "Windows 11 Home" },
    warrantyMonths: 12, size: { w: 31.2, h: 1.5, d: 22.1 }, weightKg: 1.3, powerWatts: 65, annualKwh: 45, hsn: "8471",
    keywords: "laptop notebook ultrabook oled thin light",
    variants: [
      v("LUM-AB14-16-512", 72990, 9, { name: "16 GB / 512 GB", attributes: { Memory: "16 GB", Storage: "512 GB" } }),
      v("LUM-AB14-32-1T", 89990, 4, { name: "32 GB / 1 TB", attributes: { Memory: "32 GB", Storage: "1 TB" } }),
    ],
  },
  {
    slug: "voltix-workpro-15", name: "Voltix WorkPro 15", brand: "voltix", category: "laptops",
    summary: "15.6-inch business laptop with a full number pad and spill-resistant keyboard.",
    highlights: ["15.6\" FHD IPS anti-glare", "Number pad", "Fingerprint reader", "Wi-Fi 6E"],
    specs: { Processor: "6-core, 4.4 GHz boost", RAM: "8 GB DDR4 (upgradable)", Storage: "512 GB SSD", Display: "15.6 in 1920 x 1080 IPS", Weight: "1.7 kg", OS: "Windows 11 Home" },
    warrantyMonths: 12, size: { w: 35.9, h: 1.9, d: 23.5 }, weightKg: 1.7, powerWatts: 65, annualKwh: 50, hsn: "8471",
    keywords: "laptop office business student",
    variants: [v("VTX-WP15-8-512", 45990, 12, { mrp: 52990 })],
  },
  // ---------- Audio ----------
  {
    slug: "voltix-soundstage-5-1-soundbar", name: "Voltix SoundStage 5.1 Soundbar", brand: "voltix", category: "audio",
    summary: "5.1 channel soundbar with wireless subwoofer and rear speakers.",
    highlights: ["400 W total output", "Wireless subwoofer", "HDMI eARC", "Bluetooth 5.3"],
    specs: { Channels: "5.1", "Total output": "400 W", Connectivity: "HDMI eARC, Optical, Bluetooth", Subwoofer: "Wireless, 6.5 in" },
    warrantyMonths: 12, size: { w: 90.0, h: 6.5, d: 10.0 }, weightKg: 9.5, powerWatts: 120, annualKwh: 40, hsn: "8518",
    keywords: "home theatre speaker surround dolby",
    variants: [v("VTX-SB51", 18990, 10)],
  },
  {
    slug: "lumora-pulse-anc-headphones", name: "Lumora Pulse ANC Headphones", brand: "lumora", category: "audio",
    summary: "Over-ear wireless headphones with adaptive noise cancelling and 40 h battery.",
    highlights: ["Adaptive ANC", "40 h battery", "Multipoint Bluetooth", "USB-C fast charge"],
    specs: { Type: "Over-ear, wireless", Battery: "40 h (ANC on)", Driver: "40 mm", Codec: "AAC, LDAC" },
    warrantyMonths: 12, size: { w: 17.0, h: 20.0, d: 8.0 }, weightKg: 0.25, hsn: "8518",
    keywords: "headphone headset noise cancelling wireless bluetooth",
    variants: [
      v("LUM-PULSE-BLK", 8990, 25, { name: "Midnight Black", attributes: { Colour: "Black" } }),
      v("LUM-PULSE-SND", 8990, 11, { name: "Sand", attributes: { Colour: "Sand" } }),
    ],
  },
  {
    slug: "voltix-boom-portable-speaker", name: "Voltix Boom Portable Speaker", brand: "voltix", category: "audio",
    summary: "Waterproof IP67 party speaker with 24 h battery and stereo pairing.",
    highlights: ["IP67 waterproof", "24 h battery", "Stereo pair two units", "Built-in power bank"],
    specs: { Output: "30 W", Battery: "24 h", Rating: "IP67", Connectivity: "Bluetooth 5.3" },
    warrantyMonths: 12, size: { w: 22.0, h: 9.5, d: 9.5 }, weightKg: 0.95, hsn: "8518",
    keywords: "bluetooth speaker portable party outdoor",
    variants: [v("VTX-BOOM", 4490, 30)],
  },
  // ---------- Smartphones ----------
  {
    slug: "lumora-one-5g", name: "Lumora One 5G", brand: "lumora", category: "smartphones",
    summary: "6.6-inch AMOLED 5G phone with 50 MP camera and 5 years of updates.",
    highlights: ["6.6\" 120 Hz AMOLED", "50 MP OIS camera", "5000 mAh, 45 W charging", "5 OS updates"],
    specs: { Display: "6.6 in AMOLED, 120 Hz", Camera: "50 MP + 12 MP UW, 32 MP front", Battery: "5000 mAh", Network: "5G, dual SIM" },
    warrantyMonths: 12, size: { w: 7.6, h: 16.2, d: 0.8 }, weightKg: 0.19, hsn: "8517",
    keywords: "mobile phone android 5g camera",
    variants: [
      v("LUM-ONE-8-128", 24999, 20, { name: "8 GB / 128 GB", attributes: { Memory: "8 GB", Storage: "128 GB" } }),
      v("LUM-ONE-12-256", 28999, 12, { name: "12 GB / 256 GB", attributes: { Memory: "12 GB", Storage: "256 GB" } }),
    ],
  },
  {
    slug: "voltix-nova-lite", name: "Voltix Nova Lite", brand: "voltix", category: "smartphones",
    summary: "Value 5G phone with a big battery and clean software.",
    highlights: ["6.7\" 90 Hz display", "6000 mAh battery", "50 MP camera", "Side fingerprint"],
    specs: { Display: "6.7 in LCD, 90 Hz", Camera: "50 MP, 8 MP front", Battery: "6000 mAh", Network: "5G, dual SIM" },
    warrantyMonths: 12, size: { w: 7.8, h: 16.8, d: 0.9 }, weightKg: 0.2, hsn: "8517",
    keywords: "mobile phone budget 5g battery",
    variants: [v("VTX-NOVA-6-128", 12499, 35)],
  },
  // ---------- Refrigerators ----------
  {
    slug: "frostline-duo-340l-double-door", name: "Frostline Duo 340 L Double Door Refrigerator", brand: "frostline", category: "refrigerators",
    summary: "Frost-free 340 L fridge with convertible freezer and inverter compressor.",
    highlights: ["340 L, family of 3 to 5", "Convertible 5-in-1 modes", "Inverter compressor", "Stabiliser-free operation"],
    specs: { Capacity: "340 L", Type: "Double door, frost free", Compressor: "Digital inverter", "Energy rating": "3 star" },
    warrantyMonths: 12, size: { w: 60.0, h: 172.0, d: 68.0 }, weightKg: 58, powerWatts: 150, annualKwh: 260, stars: 3, hsn: "8418", large: true, featured: true, has360: true,
    keywords: "fridge refrigerator double door frost free inverter",
    variants: [
      v("FRL-DUO340-SLV", 38990, 6, { name: "Silver Steel", attributes: { Colour: "Silver" }, mrp: 44990 }),
      v("FRL-DUO340-BLK", 40490, 3, { name: "Black Glass", attributes: { Colour: "Black" } }),
    ],
  },
  {
    slug: "frostline-solo-190l-single-door", name: "Frostline Solo 190 L Single Door Refrigerator", brand: "frostline", category: "refrigerators",
    summary: "Compact direct-cool fridge with base stand drawer, ideal for 2 people.",
    highlights: ["190 L", "4 star energy rating", "Base drawer for vegetables", "Toughened glass shelves"],
    specs: { Capacity: "190 L", Type: "Single door, direct cool", Compressor: "Inverter", "Energy rating": "4 star" },
    warrantyMonths: 12, size: { w: 53.0, h: 133.0, d: 63.0 }, weightKg: 34, powerWatts: 90, annualKwh: 145, stars: 4, hsn: "8418", large: true,
    keywords: "fridge refrigerator single door small",
    variants: [v("FRL-SOLO190", 16490, 15)],
  },
  {
    slug: "frostline-grand-650l-side-by-side", name: "Frostline Grand 650 L Side-by-Side Refrigerator", brand: "frostline", category: "refrigerators",
    summary: "650 L side-by-side with water dispenser and twin cooling.",
    highlights: ["650 L", "Water dispenser", "Twin cooling, separate humidity", "Door alarm"],
    specs: { Capacity: "650 L", Type: "Side-by-side, frost free", Compressor: "Digital inverter", "Energy rating": "Not rated" },
    warrantyMonths: 12, size: { w: 91.2, h: 178.0, d: 73.4 }, weightKg: 110, powerWatts: 200, annualKwh: 400, hsn: "8418", large: true,
    keywords: "fridge refrigerator side by side large",
    variants: [v("FRL-GRAND650", 84990, 2)],
  },
  // ---------- Washing machines ----------
  {
    slug: "frostline-aquawash-8kg-front-load", name: "Frostline AquaWash 8 kg Front Load Washing Machine", brand: "frostline", category: "washing-machines",
    summary: "8 kg front loader with in-built heater, steam hygiene and 1400 RPM spin.",
    highlights: ["8 kg, 1400 RPM", "In-built heater and steam", "Inverter motor, 10 yr motor warranty", "Wi-Fi app control"],
    specs: { Capacity: "8 kg", Type: "Front load, fully automatic", "Max spin": "1400 RPM", "Energy rating": "5 star", Programs: "15" },
    warrantyMonths: 24, size: { w: 59.5, h: 85.0, d: 56.5 }, weightKg: 68, powerWatts: 2000, annualKwh: 130, stars: 5, hsn: "8450", large: true, featured: true, has360: true,
    keywords: "washer washing machine front load laundry",
    variants: [v("FRL-AW8-FL", 34990, 7, { mrp: 41990 })],
  },
  {
    slug: "breezo-easywash-7kg-top-load", name: "Breezo EasyWash 7 kg Top Load Washing Machine", brand: "breezo", category: "washing-machines",
    summary: "Fully automatic 7 kg top loader with soft-close lid and quick 15-min wash.",
    highlights: ["7 kg", "Quick 15 min wash", "Rat-proof base", "Soft-close glass lid"],
    specs: { Capacity: "7 kg", Type: "Top load, fully automatic", "Max spin": "740 RPM", "Energy rating": "5 star", Programs: "10" },
    warrantyMonths: 24, size: { w: 54.0, h: 92.0, d: 56.0 }, weightKg: 32, powerWatts: 360, annualKwh: 90, stars: 5, hsn: "8450", large: true,
    keywords: "washer washing machine top load laundry",
    variants: [v("BRZ-EW7-TL", 17990, 10)],
  },
  // ---------- Air conditioners ----------
  {
    slug: "breezo-coolmax-1-5-ton-inverter-ac", name: "Breezo CoolMax 1.5 Ton 5 Star Inverter Split AC", brand: "breezo", category: "air-conditioners",
    summary: "1.5 ton inverter split AC rated for 52 °C, with copper coil and PM 2.5 filter.",
    highlights: ["1.5 ton, 5 star", "Cools at 52 °C", "100% copper coil", "Convertible 5-in-1"],
    specs: { Capacity: "1.5 ton", Type: "Split, inverter", "Energy rating": "5 star (ISEER 5.2)", Refrigerant: "R32", "Room size": "150 to 180 sq ft" },
    warrantyMonths: 12, size: { w: 99.0, h: 31.5, d: 23.0 }, weightKg: 12, powerWatts: 1450, annualKwh: 790, stars: 5, hsn: "8415", large: true, featured: true,
    keywords: "air conditioner ac split inverter cooling",
    variants: [v("BRZ-CM15-5S", 42990, 9, { mrp: 52990 })],
  },
  {
    slug: "breezo-coolmax-1-ton-inverter-ac", name: "Breezo CoolMax 1 Ton 3 Star Inverter Split AC", brand: "breezo", category: "air-conditioners",
    summary: "Compact 1 ton inverter AC for bedrooms up to 120 sq ft.",
    highlights: ["1 ton, 3 star", "Copper coil", "Sleep mode", "Auto restart"],
    specs: { Capacity: "1 ton", Type: "Split, inverter", "Energy rating": "3 star (ISEER 4.0)", Refrigerant: "R32", "Room size": "Up to 120 sq ft" },
    warrantyMonths: 12, size: { w: 80.0, h: 29.0, d: 21.0 }, weightKg: 9, powerWatts: 1050, annualKwh: 680, stars: 3, hsn: "8415", large: true,
    keywords: "air conditioner ac split inverter bedroom",
    variants: [v("BRZ-CM10-3S", 29990, 12)],
  },
  // ---------- Kitchen ----------
  {
    slug: "kitchenkraft-turbo-750w-mixer-grinder", name: "KitchenKraft Turbo 750 W Mixer Grinder", brand: "kitchenkraft", category: "kitchen-appliances",
    summary: "750 W mixer with 3 stainless steel jars and a 5-year motor warranty.",
    highlights: ["750 W copper motor", "3 jars incl. wet grinding", "Overload protection", "5 yr motor warranty"],
    specs: { Power: "750 W", Jars: "3 (1.5 L, 1 L, 0.4 L)", Speeds: "3 + pulse", Material: "Stainless steel jars" },
    warrantyMonths: 24, size: { w: 38.0, h: 30.0, d: 22.0 }, weightKg: 4.2, powerWatts: 750, annualKwh: 25, hsn: "8509",
    keywords: "mixie mixer grinder juicer kitchen",
    variants: [v("KK-TURBO750", 3999, 40)],
  },
  {
    slug: "kitchenkraft-chef-28l-convection-microwave", name: "KitchenKraft Chef 28 L Convection Microwave", brand: "kitchenkraft", category: "kitchen-appliances",
    summary: "28 L convection microwave that bakes, grills and reheats, with 200 auto menus.",
    highlights: ["28 L convection", "200 Indian auto-cook menus", "Rotisserie", "Child lock"],
    specs: { Capacity: "28 L", Type: "Convection", Power: "900 W (micro), 2100 W (convection)", Controls: "Touch" },
    warrantyMonths: 12, size: { w: 51.5, h: 30.5, d: 43.5 }, weightKg: 15, powerWatts: 1400, annualKwh: 90, hsn: "8516",
    keywords: "microwave oven otg convection baking",
    variants: [v("KK-CHEF28", 13490, 8)],
  },
  {
    slug: "kitchenkraft-airfry-5l", name: "KitchenKraft AirFry 5 L Digital Air Fryer", brand: "kitchenkraft", category: "kitchen-appliances",
    summary: "5 L air fryer with 8 presets that uses up to 90% less oil.",
    highlights: ["5 L basket", "8 presets", "Dishwasher-safe basket", "Shake reminder"],
    specs: { Capacity: "5 L", Power: "1500 W", Temperature: "80 to 200 °C", Controls: "Digital touch" },
    warrantyMonths: 24, size: { w: 30.0, h: 32.0, d: 35.0 }, weightKg: 4.5, powerWatts: 1500, annualKwh: 60, hsn: "8516",
    keywords: "air fryer airfryer healthy cooking",
    variants: [v("KK-AF5", 5490, 22)],
  },
  {
    slug: "kitchenkraft-autoclean-90cm-chimney", name: "KitchenKraft AutoClean 90 cm Kitchen Chimney", brand: "kitchenkraft", category: "kitchen-appliances",
    summary: "90 cm filterless chimney with 1350 m³/h suction and motion sensor.",
    highlights: ["1350 m³/h suction", "Filterless auto-clean", "Motion sensor control", "Free installation"],
    specs: { Width: "90 cm", Suction: "1350 m³/h", Type: "Filterless, curved glass", Noise: "58 dB" },
    warrantyMonths: 24, size: { w: 90.0, h: 50.0, d: 48.0 }, weightKg: 17, powerWatts: 200, annualKwh: 70, hsn: "8414", large: true,
    keywords: "chimney kitchen hood exhaust",
    variants: [v("KK-AC90", 16990, 5)],
  },
  // ---------- Fans & coolers ----------
  {
    slug: "breezo-silent-bldc-ceiling-fan", name: "Breezo Silent BLDC Ceiling Fan 1200 mm", brand: "breezo", category: "fans-and-coolers",
    summary: "28 W BLDC ceiling fan with remote, saving up to 65% power vs regular fans.",
    highlights: ["28 W BLDC motor", "Remote with timer", "5 star rated", "Runs longer on inverter"],
    specs: { Sweep: "1200 mm", Power: "28 W", Speed: "350 RPM", "Air delivery": "230 CMM" },
    warrantyMonths: 36, size: { w: 120.0, h: 40.0, d: 120.0 }, weightKg: 4.8, powerWatts: 28, annualKwh: 80, stars: 5, hsn: "8414",
    keywords: "ceiling fan bldc energy saving remote",
    variants: [
      v("BRZ-BLDC-WHT", 3790, 50, { name: "White", attributes: { Colour: "White" } }),
      v("BRZ-BLDC-BRN", 3990, 30, { name: "Walnut", attributes: { Colour: "Walnut" } }),
    ],
  },
  {
    slug: "breezo-arctic-70l-desert-cooler", name: "Breezo Arctic 70 L Desert Air Cooler", brand: "breezo", category: "fans-and-coolers",
    summary: "70 L desert cooler with honeycomb pads and 50 ft air throw.",
    highlights: ["70 L tank", "Honeycomb pads", "50 ft air throw", "Inverter compatible"],
    specs: { Tank: "70 L", Power: "200 W", "Air throw": "50 ft", Pads: "Honeycomb" },
    warrantyMonths: 12, size: { w: 60.0, h: 120.0, d: 45.0 }, weightKg: 16, powerWatts: 200, annualKwh: 220, hsn: "8479", large: true,
    keywords: "air cooler desert cooler summer",
    variants: [v("BRZ-ARC70", 10990, 6)],
  },
  // ---------- Water purifiers ----------
  {
    slug: "aquaveda-pure-ro-uv-purifier", name: "AquaVeda Pure RO+UV Water Purifier", brand: "aquaveda", category: "water-purifiers",
    summary: "8 L RO+UV+UF purifier with mineral guard, for borewell and municipal water.",
    highlights: ["RO + UV + UF", "Mineral guard", "8 L storage", "Up to 2000 TDS input"],
    specs: { Technology: "RO + UV + UF + TDS control", Storage: "8 L", "Purification rate": "15 L/h", "Input TDS": "Up to 2000 ppm" },
    warrantyMonths: 12, size: { w: 38.0, h: 52.0, d: 27.0 }, weightKg: 8, powerWatts: 36, annualKwh: 40, hsn: "8421",
    keywords: "water purifier ro filter drinking water",
    variants: [v("AQV-PURE-ROUV", 14990, 11)],
  },
  {
    slug: "aquaveda-mini-uv-purifier", name: "AquaVeda Mini UV Water Purifier", brand: "aquaveda", category: "water-purifiers",
    summary: "Compact UV+UF purifier for low-TDS municipal water. No water wastage.",
    highlights: ["UV + UF", "Zero water wastage", "Wall mount", "LED indicators"],
    specs: { Technology: "UV + UF", Storage: "None (on-tap)", "Purification rate": "60 L/h", "Input TDS": "Up to 300 ppm" },
    warrantyMonths: 12, size: { w: 28.0, h: 40.0, d: 12.0 }, weightKg: 4, powerWatts: 25, annualKwh: 20, hsn: "8421",
    keywords: "water purifier uv filter",
    variants: [v("AQV-MINI-UV", 6990, 18)],
  },
  {
    slug: "aquaveda-instant-3l-water-heater", name: "AquaVeda Instant 3 L Water Heater", brand: "aquaveda", category: "water-purifiers",
    summary: "3 L instant geyser for kitchens with copper element and rust-proof body.",
    highlights: ["3 L instant", "Copper heating element", "Rust-proof ABS body", "4 level safety"],
    specs: { Capacity: "3 L", Power: "3000 W", Pressure: "6.5 bar", Type: "Instant" },
    warrantyMonths: 24, size: { w: 28.0, h: 37.0, d: 20.0 }, weightKg: 3.5, powerWatts: 3000, annualKwh: 180, hsn: "8516",
    keywords: "geyser water heater instant kitchen",
    variants: [v("AQV-INST3", 3990, 20)],
  },
  // ---------- Sofas ----------
  {
    slug: "aurelia-oslo-3-seater-fabric-sofa", name: "Aurelia Oslo 3 Seater Fabric Sofa", brand: "aurelia-living", category: "sofas",
    summary: "Scandinavian 3 seater with solid wood legs and high-resilience foam.",
    highlights: ["Solid sheesham legs", "HR foam + pocket springs", "Removable cushion covers", "Free assembly"],
    specs: { Seating: "3 seater", Upholstery: "Performance fabric", Frame: "Kiln-dried pine", "Seat height": "45 cm" },
    material: "Fabric", warrantyMonths: 36, size: { w: 210.0, h: 84.0, d: 90.0 }, weightKg: 55, gstRate: 18, hsn: "9401", large: true, featured: true, has360: true,
    keywords: "sofa couch living room fabric three seater",
    variants: [
      v("AUR-OSLO3-GRY", 42990, 4, { name: "Ash Grey", attributes: { Colour: "Grey" } }),
      v("AUR-OSLO3-BLU", 42990, 3, { name: "Ink Blue", attributes: { Colour: "Blue" } }),
    ],
  },
  {
    slug: "aurelia-milan-l-shape-sofa", name: "Aurelia Milan L-Shape Sectional Sofa", brand: "aurelia-living", category: "sofas",
    summary: "5 seater L-shape sectional, left or right chaise.",
    highlights: ["5 seater", "Reversible chaise", "Deep 60 cm seat", "Stain-resistant fabric"],
    specs: { Seating: "5 seater", Upholstery: "Velvet-touch fabric", Frame: "Engineered wood + pine", "Seat height": "43 cm" },
    material: "Fabric", warrantyMonths: 36, size: { w: 280.0, h: 85.0, d: 165.0 }, weightKg: 95, hsn: "9401", large: true,
    keywords: "sofa sectional l shape couch corner",
    variants: [v("AUR-MILAN-L", 74990, 2)],
  },
  {
    slug: "aurelia-recline-single-recliner", name: "Aurelia Recline Single Seater Recliner", brand: "aurelia-living", category: "sofas",
    summary: "Manual recliner in leatherette with 3 positions and rocking base.",
    highlights: ["3 recline positions", "Rocking and swivel", "Leatherette", "Fits small rooms"],
    specs: { Seating: "1 seater", Upholstery: "Leatherette", Mechanism: "Manual, rocker-swivel" },
    material: "Leatherette", warrantyMonths: 36, size: { w: 88.0, h: 102.0, d: 95.0 }, weightKg: 38, hsn: "9401", large: true,
    keywords: "recliner chair lounge",
    variants: [
      v("AUR-RECL-BRN", 24990, 5, { name: "Tan", attributes: { Colour: "Tan" } }),
      v("AUR-RECL-BLK", 24990, 4, { name: "Black", attributes: { Colour: "Black" } }),
    ],
  },
  // ---------- Beds ----------
  {
    slug: "teakwood-heritage-queen-bed", name: "Teakwood Heritage Queen Bed with Storage", brand: "teakwood-co", category: "beds-and-mattresses",
    summary: "Solid sheesham queen bed with hydraulic storage.",
    highlights: ["Solid sheesham wood", "Hydraulic lift storage", "Honey finish", "Free installation"],
    specs: { Size: "Queen (60 x 78 in)", Storage: "Hydraulic", Finish: "Honey" },
    material: "Solid wood", warrantyMonths: 36, size: { w: 166.0, h: 100.0, d: 210.0 }, weightKg: 120, hsn: "9403", large: true, featured: true,
    keywords: "bed cot queen wooden storage bedroom",
    variants: [
      v("TWC-HER-Q", 54990, 3, { name: "Queen", attributes: { Size: "Queen" } }),
      v("TWC-HER-K", 62990, 2, { name: "King", attributes: { Size: "King" } }),
    ],
  },
  {
    slug: "teakwood-nest-engineered-bed", name: "Teakwood Nest Engineered Wood Bed", brand: "teakwood-co", category: "beds-and-mattresses",
    summary: "Minimal engineered wood bed with box storage.",
    highlights: ["Engineered wood, laminate", "Box storage", "Low height design", "Termite proof"],
    specs: { Size: "Queen (60 x 78 in)", Storage: "Box", Finish: "Walnut laminate" },
    material: "Engineered wood", warrantyMonths: 12, size: { w: 162.0, h: 85.0, d: 205.0 }, weightKg: 85, hsn: "9403", large: true,
    keywords: "bed cot engineered wood storage",
    variants: [v("TWC-NEST-Q", 21990, 6)],
  },
  {
    slug: "aurelia-cloud-orthopaedic-mattress", name: "Aurelia Cloud Orthopaedic Memory Foam Mattress", brand: "aurelia-living", category: "beds-and-mattresses",
    summary: "8-inch medium-firm memory foam mattress with breathable cover.",
    highlights: ["8 in, medium firm", "Memory foam + HR foam", "Washable cover", "100 night home trial"],
    specs: { Thickness: "8 in", Firmness: "Medium firm", Layers: "Memory foam, HR foam, support foam" },
    material: "Foam", warrantyMonths: 120, size: { w: 152.0, h: 20.0, d: 198.0 }, weightKg: 26, hsn: "9404", large: true,
    keywords: "mattress orthopaedic memory foam bed",
    variants: [
      v("AUR-CLOUD-Q", 18990, 10, { name: "Queen 78 x 60", attributes: { Size: "Queen" } }),
      v("AUR-CLOUD-K", 21990, 6, { name: "King 78 x 72", attributes: { Size: "King" } }),
    ],
  },
  // ---------- Dining ----------
  {
    slug: "teakwood-sheesham-6-seater-dining-set", name: "Teakwood Sheesham 6 Seater Dining Set", brand: "teakwood-co", category: "dining",
    summary: "Solid wood dining table with 6 cushioned chairs.",
    highlights: ["Solid sheesham", "6 cushioned chairs", "Natural finish", "Seats 6 comfortably"],
    specs: { Seating: "6", "Table top": "Solid wood", "Table size": "180 x 90 cm" },
    material: "Solid wood", warrantyMonths: 36, size: { w: 180.0, h: 76.0, d: 90.0 }, weightKg: 110, hsn: "9403", large: true,
    keywords: "dining table set chairs wooden",
    variants: [v("TWC-DIN6", 59990, 2)],
  },
  {
    slug: "aurelia-nordic-4-seater-dining-set", name: "Aurelia Nordic 4 Seater Dining Set", brand: "aurelia-living", category: "dining",
    summary: "Compact 4 seater with tempered glass top, for apartments.",
    highlights: ["Tempered glass top", "4 upholstered chairs", "Compact 120 cm table", "Metal legs"],
    specs: { Seating: "4", "Table top": "Tempered glass", "Table size": "120 x 75 cm" },
    material: "Glass and metal", warrantyMonths: 12, size: { w: 120.0, h: 75.0, d: 75.0 }, weightKg: 48, hsn: "9403", large: true,
    keywords: "dining table set four seater glass",
    variants: [v("AUR-NORD4", 26990, 5)],
  },
  // ---------- Storage ----------
  {
    slug: "teakwood-urban-3-door-wardrobe", name: "Teakwood Urban 3 Door Wardrobe with Mirror", brand: "teakwood-co", category: "storage",
    summary: "3 door wardrobe with mirror, locker and hanging space.",
    highlights: ["3 doors with mirror", "Internal locker", "Soft-close hinges", "Anti-tip wall fixing"],
    specs: { Doors: "3", Shelves: "6", Finish: "Wenge laminate" },
    material: "Engineered wood", warrantyMonths: 24, size: { w: 135.0, h: 200.0, d: 55.0 }, weightKg: 120, hsn: "9403", large: true,
    keywords: "wardrobe almirah cupboard bedroom storage",
    variants: [v("TWC-URB3", 32990, 4)],
  },
  {
    slug: "aurelia-loft-5-shelf-bookshelf", name: "Aurelia Loft 5 Shelf Bookshelf", brand: "aurelia-living", category: "storage",
    summary: "Open 5 tier bookshelf with metal frame and wood shelves.",
    highlights: ["5 shelves", "Powder-coated steel", "Holds 20 kg per shelf", "Wall anchor included"],
    specs: { Shelves: "5", "Load per shelf": "20 kg", Finish: "Oak + black" },
    material: "Metal and engineered wood", warrantyMonths: 12, size: { w: 80.0, h: 180.0, d: 30.0 }, weightKg: 22, hsn: "9403",
    keywords: "bookshelf bookcase shelf rack",
    variants: [v("AUR-LOFT5", 8990, 9)],
  },
  {
    slug: "teakwood-media-tv-unit", name: "Teakwood Media TV Unit for up to 65\"", brand: "teakwood-co", category: "storage",
    summary: "Low TV unit with cable management for TVs up to 65 inches.",
    highlights: ["Fits TVs up to 65\"", "Cable management", "2 drawers, 2 open shelves", "Solid wood top"],
    specs: { "Max TV size": "65 in", Storage: "2 drawers, 2 shelves", Finish: "Natural teak" },
    material: "Solid wood", warrantyMonths: 24, size: { w: 180.0, h: 50.0, d: 42.0 }, weightKg: 45, hsn: "9403", large: true,
    keywords: "tv unit tv stand entertainment unit",
    variants: [v("TWC-MEDIA", 19990, 7)],
  },
  // ---------- Office ----------
  {
    slug: "posture-lab-ergo-mesh-chair", name: "Posture Lab Ergo Mesh Office Chair", brand: "posture-lab", category: "office-furniture",
    summary: "Ergonomic mesh chair with adjustable lumbar support and 4D armrests.",
    highlights: ["Adjustable lumbar", "4D armrests", "Synchro tilt with lock", "BIFMA tested base"],
    specs: { Back: "Mesh", "Seat height": "44 to 54 cm", "Max load": "120 kg", Armrests: "4D" },
    material: "Mesh", warrantyMonths: 36, size: { w: 66.0, h: 120.0, d: 66.0 }, weightKg: 18, hsn: "9401",
    keywords: "office chair ergonomic desk chair work from home",
    variants: [
      v("PSL-ERGO-BLK", 14990, 15, { name: "Black", attributes: { Colour: "Black" } }),
      v("PSL-ERGO-GRY", 14990, 8, { name: "Grey", attributes: { Colour: "Grey" } }),
    ],
  },
  {
    slug: "posture-lab-lift-standing-desk", name: "Posture Lab Lift Electric Standing Desk", brand: "posture-lab", category: "office-furniture",
    summary: "Dual-motor height-adjustable desk with 4 memory presets.",
    highlights: ["Dual motor, 70 to 120 cm", "4 memory presets", "Anti-collision", "120 kg capacity"],
    specs: { "Top size": "140 x 70 cm", "Height range": "70 to 120 cm", Motors: "2", "Max load": "120 kg" },
    material: "Steel and engineered wood", warrantyMonths: 60, size: { w: 140.0, h: 120.0, d: 70.0 }, weightKg: 34, powerWatts: 5, annualKwh: 5, hsn: "9403", large: true,
    keywords: "standing desk height adjustable table office",
    variants: [
      v("PSL-LIFT-140", 32990, 5, { name: "140 x 70 cm", attributes: { Size: "140 x 70 cm" } }),
      v("PSL-LIFT-160", 36990, 3, { name: "160 x 80 cm", attributes: { Size: "160 x 80 cm" } }),
    ],
  },
  {
    slug: "teakwood-scholar-study-desk", name: "Teakwood Scholar Study Desk", brand: "teakwood-co", category: "office-furniture",
    summary: "Compact study desk with drawer and hutch, for kids and home offices.",
    highlights: ["Drawer + hutch shelf", "Cable cut-out", "Rounded edges", "Fits 100 cm wall"],
    specs: { "Top size": "100 x 50 cm", Storage: "1 drawer, 1 shelf", Finish: "Light oak" },
    material: "Engineered wood", warrantyMonths: 12, size: { w: 100.0, h: 120.0, d: 50.0 }, weightKg: 25, hsn: "9403",
    keywords: "study table desk kids home office",
    variants: [v("TWC-SCHOLAR", 9490, 12)],
  },
];

export const stores = [
  { slug: "thuraiyur", name: "Thuraiyur Showroom", address: "Thuraiyur Main Road, Thuraiyur", pincode: "621010", phone: "+91 90000 00000", hours: "Mon to Sat 10am to 9pm, Sun 11am to 7pm", lat: 11.1456, lng: 78.5987 },
];

/** Service area: [pincode, area, city, deliveryDays, largeItemDays]. Source: India Post directory. */
export const pincodes = [
  ["621010", "Thuraiyur", "Thuraiyur", 1, 1],
  ["621011", "Uppiliyapuram", "Thuraiyur", 1, 2],
  ["621012", "Vyrichettipalayam", "Thuraiyur", 1, 2],
  ["621014", "Pagalavadi", "Thuraiyur", 1, 2],
  ["621211", "Musiri", "Musiri", 2, 3],
  ["621006", "Pulivalam", "Musiri", 2, 3],
  ["620001", "Tiruchirappalli", "Tiruchirappalli", 2, 3],
] as const;

export const coupons = [
  { code: "WELCOME500", description: "₹500 off your first order above ₹5,000", type: "flat", value: 50000, minOrder: 500000, maxDiscount: null },
  { code: "HOME5", description: "5% off furniture and appliances, up to ₹3,000", type: "percent", value: 5, minOrder: 1500000, maxDiscount: 300000 },
] as const;

export const banners = [
  { title: "Make room for better", subtitle: "Furniture and appliances, delivered and installed across Thuraiyur and Trichy.", image: "/images/banners/living-room.svg", alt: "A bright living room with a sofa and a television", href: "/c/sofas", cta: "Shop living room" },
  { title: "Cool, quietly", subtitle: "5 star inverter ACs with free standard installation.", image: "/images/banners/cooling.svg", alt: "An air conditioner above a window", href: "/c/air-conditioners", cta: "Shop ACs" },
] as const;
