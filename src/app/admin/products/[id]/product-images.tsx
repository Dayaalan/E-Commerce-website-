"use client";

import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteProductImage, uploadProductImage, type AdminResult } from "@/lib/actions/admin";

export function ProductImages({ productId, images }: { productId: string; images: { id: string; url: string; alt: string }[] }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);

  return (
    <section aria-labelledby="img-h" className="rounded-2xl border border-border p-5">
      <h2 id="img-h" className="font-semibold">
        Photos
      </h2>
      <p className="mt-1 text-sm text-muted">JPG, PNG or WebP up to 2 MB. Square photos on a white background look best. The first photo is the main one.</p>
      <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((img) => (
          <li key={img.id} className="relative overflow-hidden rounded-xl border border-border bg-mist">
            <Image src={img.url} alt={img.alt} width={300} height={300} className="aspect-square w-full object-contain" unoptimized />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="absolute top-2 right-2 size-9 bg-surface"
              disabled={pending}
              aria-label={`Delete photo: ${img.alt}`}
              onClick={() =>
                start(async () => {
                  setResult(await deleteProductImage(img.id));
                  router.refresh();
                })
              }
            >
              <Trash2 aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
      <form
        ref={formRef}
        className="mt-4 flex flex-wrap items-end gap-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.currentTarget);
          fd.set("productId", productId);
          start(async () => {
            const res = await uploadProductImage(fd);
            setResult(res);
            if (res.ok) {
              formRef.current?.reset();
              router.refresh();
            }
          });
        }}
      >
        <div className="grid gap-1.5">
          <label htmlFor="img-file" className="text-sm font-medium">
            Photo
          </label>
          <input id="img-file" name="file" type="file" accept="image/jpeg,image/png,image/webp" required className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-mist file:px-3 file:py-2 file:font-medium" />
        </div>
        <div className="grid min-w-56 flex-1 gap-1.5">
          <label htmlFor="img-alt" className="text-sm font-medium">
            Photo description
          </label>
          <Input id="img-alt" name="alt" required minLength={3} maxLength={160} placeholder="Front view of the TV on a stand" />
        </div>
        <Button type="submit" disabled={pending}>
          <Upload aria-hidden /> {pending ? "Uploading…" : "Upload"}
        </Button>
      </form>
      {result && (
        <p role={result.ok ? "status" : "alert"} className={result.ok ? "mt-2 text-sm text-success" : "mt-2 text-sm text-danger"}>
          {result.message}
        </p>
      )}
    </section>
  );
}
