"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * AR preview with <model-viewer>: WebXR on Android Chrome, Quick Look on iPhone (model-viewer converts the GLB).
 * `ar-scale="fixed"` keeps the model at its real size in the room.
 */
export default function ArDialog({ glbUrl, name, sizeLabel, onClose }: { glbUrl: string; name: string; sizeLabel: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    void import("@google/model-viewer/dist/model-viewer.min.js").then(() => alive && setReady(true));
    dialog.current?.showModal();
    return () => {
      alive = false;
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="ar-title"
      className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-2xl border bg-surface p-0 shadow-lift backdrop:bg-ink/50"
    >
      <div className="flex items-center justify-between gap-4 border-b px-5 py-3">
        <h2 id="ar-title" className="text-base font-semibold">See it in your room</h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="inline-flex size-10 items-center justify-center rounded-full hover:bg-mist">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="aspect-square bg-mist sm:aspect-[4/3]">
        {ready && (
          <model-viewer
            src={glbUrl}
            alt={`Simplified 3D model of ${name}`}
            ar
            ar-modes="webxr quick-look"
            ar-scale="fixed"
            ar-placement="floor"
            camera-controls
            touch-action="pan-y"
            shadow-intensity="1"
            style={{ width: "100%", height: "100%" }}
          >
            <Button slot="ar-button" className="absolute bottom-4 left-1/2 -translate-x-1/2">
              Place it in my room
            </Button>
          </model-viewer>
        )}
      </div>
      <p className="px-5 py-4 text-sm text-muted">
        Real size: {sizeLabel}. On a phone that supports AR, tap &ldquo;Place it in my room&rdquo; and point the camera at the floor. On a computer, open this page on your phone.
      </p>
    </dialog>
  );
}
