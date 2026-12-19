import { NextResponse, type NextRequest } from "next/server";
import { getPincode } from "@/lib/catalog";
import { estimateDeliveryDate } from "@/lib/delivery";
import { pincodeSchema } from "@/lib/validation/browse";

/** GET /api/delivery?pincode=621010&large=1 -> delivery estimate for a pincode. */
export async function GET(request: NextRequest) {
  const parsed = pincodeSchema.safeParse(request.nextUrl.searchParams.get("pincode") ?? "");
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid pincode" }, { status: 400 });
  }
  const large = request.nextUrl.searchParams.get("large") === "1";
  const info = await getPincode(parsed.data);
  if (!info) return NextResponse.json({ serviceable: false, pincode: parsed.data });

  const days = large ? info.largeItemDays : info.deliveryDays;
  return NextResponse.json(
    {
      serviceable: true,
      pincode: info.pincode,
      area: info.area,
      city: info.city,
      date: estimateDeliveryDate(new Date(), days),
      codAvailable: info.codAvailable,
      shippingPaise: info.shippingPaise,
      installation: large,
    },
    { headers: { "Cache-Control": "private, max-age=300" } },
  );
}
