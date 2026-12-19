"use client";

import { SlidersHorizontal } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { FilterPanel } from "./filter-panel";
import type { ComponentProps } from "react";

export function FilterSheet({ activeCount, ...props }: ComponentProps<typeof FilterPanel> & { activeCount: number }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="secondary" size="sm" className="lg:hidden">
          <SlidersHorizontal /> Filters{activeCount > 0 ? ` (${activeCount})` : ""}
        </Button>
      </SheetTrigger>
      <SheetContent side="left">
        <div className="border-b px-5 py-4">
          <SheetTitle className="font-display text-lg font-bold">Filters</SheetTitle>
          <SheetDescription className="sr-only">Narrow down products</SheetDescription>
        </div>
        <div className="flex-1 overflow-y-auto px-5">
          <FilterPanel {...props} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
