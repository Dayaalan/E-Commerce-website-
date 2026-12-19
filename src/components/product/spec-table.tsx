import type { ProductDetail } from "@/lib/catalog/types";

export function specRows(p: ProductDetail): [string, string][] {
  const rows: [string, string][] = [["Brand", p.brandName], ...Object.entries(p.specs)];
  if (p.material) rows.push(["Material", p.material]);
  if (p.widthCm && p.heightCm && p.depthCm) rows.push(["Dimensions (W x H x D)", `${p.widthCm} x ${p.heightCm} x ${p.depthCm} cm`]);
  if (p.weightKg) rows.push(["Weight", `${p.weightKg} kg`]);
  if (p.powerWatts) rows.push(["Rated power", `${p.powerWatts} W`]);
  if (p.annualKwh) rows.push(["Typical energy use", `${p.annualKwh} kWh per year`]);
  if (p.energyStars) rows.push(["BEE star rating", `${p.energyStars} star`]);
  rows.push(["Warranty", `${p.warrantyMonths} months`]);
  rows.push(["HSN code", p.hsnCode]);
  return rows;
}

export function SpecTable({ product }: { product: ProductDetail }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Specifications of {product.name}</caption>
      <tbody className="divide-y">
        {specRows(product).map(([k, v]) => (
          <tr key={k} className="align-top">
            <th scope="row" className="w-2/5 py-3 pr-4 text-left font-medium text-muted">{k}</th>
            <td className="py-3 text-ink">{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
