import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import { computeFacets, mapListingRow } from "./browse";
import type { CatalogSource } from "./source";
import type { BrowseQuery, ProductDetail } from "./types";

type Client = NonNullable<ReturnType<typeof createPublicClient>>;

function toRpcParams(q: Omit<BrowseQuery, "page" | "pageSize">, limit: number, offset: number) {
  return {
    category: q.category ?? null,
    department: q.department ?? null,
    q: q.q ?? null,
    brands: q.brands,
    materials: q.materials,
    specs: q.specs,
    min_price: q.minPrice ?? null,
    max_price: q.maxPrice ?? null,
    min_rating: q.minRating ?? null,
    max_width: q.maxWidth ?? null,
    in_stock: q.inStock,
    sort: q.sort,
    limit,
    offset,
  };
}

async function rpcBrowse(client: Client, params: ReturnType<typeof toRpcParams>) {
  const { data, error } = await client.rpc("browse_products", { p: params });
  if (error) throw new Error(`browse_products failed: ${error.message}`);
  const result = data as { total: number; items: Record<string, unknown>[] };
  return { total: Number(result.total), items: result.items.map(mapListingRow) };
}

export function createSupabaseSource(client: Client): CatalogSource {
  return {
    kind: "supabase",
    async browse(query) {
      const { total, items } = await rpcBrowse(client, toRpcParams(query, query.pageSize, (query.page - 1) * query.pageSize));
      return { items, total, page: query.page, pageCount: Math.max(1, Math.ceil(total / query.pageSize)) };
    },
    async facets(scope, specKeys) {
      const base = { ...scope, brands: [], materials: [], specs: {}, minPrice: undefined, maxPrice: undefined, minRating: undefined, maxWidth: undefined, inStock: false };
      const { items } = await rpcBrowse(client, toRpcParams(base, 500, 0));
      return computeFacets(items, specKeys);
    },
    async product(slug) {
      const { data, error } = await client
        .from("products")
        .select(
          "*, brand:brands(slug,name), category:categories(slug,name,department), variants:product_variants(*, store_stock(quantity, store:stores(slug,name,is_active))), images:product_images(url,alt,width,height,sort_order)",
        )
        .eq("slug", slug)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw new Error(`product query failed: ${error.message}`);
      if (!data) return null;
      const variants = [...data.variants].sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.sort_order - b.sort_order);
      const images = [...data.images].sort((a, b) => a.sort_order - b.sort_order);
      const n = (v: number | null) => (v === null ? null : Number(v));
      return {
        id: data.id,
        slug: data.slug,
        name: data.name,
        summary: data.summary,
        description: data.description,
        highlights: data.highlights,
        brandSlug: data.brand?.slug ?? "",
        brandName: data.brand?.name ?? "",
        categorySlug: data.category?.slug ?? "",
        categoryName: data.category?.name ?? "",
        department: (data.category?.department ?? "electronics") as ProductDetail["department"],
        specs: data.specs as Record<string, string>,
        material: data.material,
        warrantyMonths: data.warranty_months,
        widthCm: n(data.width_cm),
        heightCm: n(data.height_cm),
        depthCm: n(data.depth_cm),
        weightKg: n(data.weight_kg),
        powerWatts: data.power_watts,
        annualKwh: data.annual_kwh,
        energyStars: data.energy_star_rating,
        gstRate: Number(data.gst_rate),
        hsnCode: data.hsn_code,
        ratingAvg: Number(data.rating_avg),
        ratingCount: data.rating_count,
        isFeatured: data.is_featured,
        isDemo: data.is_demo,
        isLargeItem: data.is_large_item,
        has360: data.has_360,
        createdAt: data.created_at,
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          name: v.name,
          attributes: v.attributes as Record<string, string>,
          pricePaise: Number(v.price_paise),
          mrpPaise: v.mrp_paise === null ? null : Number(v.mrp_paise),
          stock: v.stock,
          isDefault: v.is_default,
          storeStock: v.store_stock
            .filter((s) => s.store?.is_active)
            .map((s) => ({ storeSlug: s.store!.slug, storeName: s.store!.name, quantity: s.quantity })),
        })),
        images: images.map((i) => ({ url: i.url, alt: i.alt, width: i.width, height: i.height })),
      };
    },
    async slugs() {
      const { data, error } = await client.from("products").select("slug").eq("is_active", true).limit(5000);
      if (error) throw new Error(`slugs query failed: ${error.message}`);
      return data.map((r) => r.slug);
    },
    async pincode(pin) {
      const { data, error } = await client.from("serviceable_pincodes").select("*").eq("pincode", pin).maybeSingle();
      if (error) throw new Error(`pincode query failed: ${error.message}`);
      if (!data) return null;
      return {
        pincode: data.pincode,
        area: data.area,
        city: data.city,
        deliveryDays: data.delivery_days,
        largeItemDays: data.large_item_days,
        codAvailable: data.cod_available,
        shippingPaise: Number(data.shipping_paise),
      };
    },
    async banners() {
      const { data, error } = await client.from("banners").select("*").order("sort_order").limit(6);
      if (error) throw new Error(`banners query failed: ${error.message}`);
      return data.map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle, imageUrl: b.image_url, imageAlt: b.image_alt, href: b.href, ctaLabel: b.cta_label }));
    },
  };
}
