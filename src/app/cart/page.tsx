import type { Metadata } from "next";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="container-page py-8 sm:py-12">
      <h1 className="mb-8 text-3xl font-bold">Your cart</h1>
      <CartView />
    </div>
  );
}
