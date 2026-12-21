import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import { computeFacets, mapListingRow } from "./browse";
import type { CatalogSource } from "./source";
import type { BrowseQuery, ProductDetail, VariantInfo } from "./types";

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
    async summaries(ids) {
      if (ids.length === 0) return [];
      const { data, error } = await client.from("product_listing").select("*").in("id", ids);
      if (error) throw new Error(`summaries query failed: ${error.message}`);
      return data.map((r) => mapListingRow(r as Record<string, unknown>));
    },
    async variants(ids) {
      if (ids.length === 0) return [];
      const { data, error } = await client
        .from("product_variants")
        .select("id, sku, name, price_paise, mrp_paise, stock, product:products!inner(id, slug, name, gst_rate, is_large_item, is_active, brand:brands(name), category:categories(slug, department), images:product_images(url, alt, sort_order), variants:product_variants(count))")
        .in("id", ids)
        .eq("product.is_active", true);
      if (error) throw new Error(`variants query failed: ${error.message}`);
      return data.map((v) => {
        const p = v.product;
        const img = [...p.images].sort((a, b) => a.sort_order - b.sort_order)[0];
        return {
          variantId: v.id, sku: v.sku, variantName: v.name, pricePaise: Number(v.price_paise),
          mrpPaise: v.mrp_paise === null ? null : Number(v.mrp_paise), stock: v.stock,
          productId: p.id, productSlug: p.slug, productName: p.name, brandName: p.brand?.name ?? "",
          categorySlug: p.category?.slug ?? "", department: (p.category?.department ?? "electronics") as VariantInfo["department"],
          imageUrl: img?.url ?? null, imageAlt: img?.alt ?? null, gstRate: Number(p.gst_rate), isLargeItem: p.is_large_item,
          variantCount: Number((p.variants as unknown as { count: number }[])[0]?.count ?? 1),
        };
      });
    },
    async reviews(productId) {
      const { data, error } = await client
        .from("reviews")
        .select("id, rating, title, body, author_name, created_at")
        .eq("product_id", productId)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw new Error(`reviews query failed: ${error.message}`);
      return data.map((r) => ({ id: r.id, rating: r.rating, title: r.title, body: r.body, authorName: r.author_name, createdAt: r.created_at }));
    },
    async priceHistory(variantIds) {
      if (!variantIds.length) return {};
      const since = new Date(Date.now() - 400 * 86_400_000).toISOString();
      const { data, error } = await client
        .from("price_history")
        .select("variant_id, price_paise, mrp_paise, recorded_at")
        .in("variant_id", variantIds)
        .gte("recorded_at", since)
        .order("recorded_at", { ascending: true })
        .limit(2000);
      // The table arrives with migration 0007; before that, show no history rather than fail the page.
      if (error) return {};
      const out: Record<string, { pricePaise: number; mrpPaise: number | null; recordedAt: string }[]> = {};
      for (const r of data) (out[r.variant_id] ??= []).push({ pricePaise: Number(r.price_paise), mrpPaise: r.mrp_paise === null ? null : Number(r.mrp_paise), recordedAt: r.recorded_at });
      return out;
    },
    async banners() {
      const { data, error } = await client.from("banners").select("*").order("sort_order").limit(6);
      if (error) throw new Error(`banners query failed: ${error.message}`);
      return data.map((b) => ({ id: b.id, title: b.title, subtitle: b.subtitle, imageUrl: b.image_url, imageAlt: b.image_alt, href: b.href, ctaLabel: b.cta_label }));
    },
  };
}
