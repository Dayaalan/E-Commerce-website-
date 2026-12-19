import type { Metadata } from "next";
import { CompareView } from "./compare-view";

export const metadata: Metadata = { title: "Compare products", robots: { index: false } };

export default function ComparePage() {
  return (
    <div className="container-page py-8 sm:py-12">
      <h1 className="mb-6 text-3xl font-bold">Compare products</h1>
      <CompareView />
    </div>
  );
}
