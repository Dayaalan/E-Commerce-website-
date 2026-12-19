import type { Metadata } from "next";
import { WishlistView } from "./wishlist-view";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="container-page py-8 sm:py-12">
      <h1 className="mb-8 text-3xl font-bold">Your wishlist</h1>
      <WishlistView />
    </div>
  );
}
