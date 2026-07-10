"use client";

import { useEffect, useMemo, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import { ZoomIn, Check, X } from "lucide-react";
import { Modal } from "@/components/Modal";
import { getCroppedBlob } from "@/lib/crop";

/**
 * Crops one or more selected images to the exact shape/size they'll display at.
 * Processes a batch one photo at a time, then hands back the cropped files.
 */
export function ImageCropper({
  files,
  aspect,
  cropShape = "rect",
  outWidth,
  title = "Position your photo",
  onComplete,
  onCancel,
}: {
  files: File[] | null;
  aspect: number;
  cropShape?: "rect" | "round";
  outWidth: number;
  title?: string;
  onComplete: (cropped: File[]) => void;
  onCancel: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [areaPixels, setAreaPixels] = useState<Area | null>(null);
  const [done, setDone] = useState<File[]>([]);
  const [working, setWorking] = useState(false);

  const outHeight = Math.round(outWidth / aspect);

  // Reset when a new batch arrives.
  useEffect(() => {
    if (files) {
      setIndex(0);
      setDone([]);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    }
  }, [files]);

  const currentFile = files?.[index] ?? null;
  const currentUrl = useMemo(
    () => (currentFile ? URL.createObjectURL(currentFile) : null),
    [currentFile]
  );

  useEffect(() => {
    return () => {
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [currentUrl]);

  if (!files || files.length === 0 || !currentUrl) return null;

  async function useThisPhoto() {
    if (!currentUrl || !areaPixels || !currentFile || !files) return;
    setWorking(true);
    const blob = await getCroppedBlob(currentUrl, areaPixels, outWidth, outHeight);
    const cropped = new File([blob], currentFile.name.replace(/\.\w+$/, "") + ".jpg", {
      type: "image/jpeg",
    });
    const nextDone = [...done, cropped];
    setWorking(false);

    if (index + 1 < files.length) {
      setDone(nextDone);
      setIndex(index + 1);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setAreaPixels(null);
    } else {
      onComplete(nextDone);
    }
  }

  const multi = files.length > 1;

  return (
    <Modal
      open
      onClose={onCancel}
      title={title}
      size="lg"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onCancel}>
            <X size={16} /> Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={useThisPhoto}
            disabled={working || !areaPixels}
          >
            <Check size={17} />
            {multi
              ? index + 1 < files.length
                ? "Next photo"
                : "Add photos"
              : "Use photo"}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        {multi && (
          <p className="text-center text-sm font-medium text-muted">
            Photo {index + 1} of {files.length}
          </p>
        )}
        <div
          className="relative w-full overflow-hidden rounded-xl"
          style={{ height: 320, background: "var(--color-surface-2)" }}
        >
          <Cropper
            image={currentUrl}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            cropShape={cropShape}
            showGrid={cropShape === "rect"}
            restrictPosition
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_area, pixels) => setAreaPixels(pixels)}
          />
        </div>
        <div className="flex items-center gap-3 px-1">
          <ZoomIn size={18} style={{ color: "var(--color-faint)" }} />
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            aria-label="Zoom"
            className="h-1.5 flex-1 cursor-pointer accent-[var(--color-primary)]"
          />
        </div>
        <p className="text-center text-xs text-faint">
          Drag to reposition · pinch or use the slider to zoom. Only the framed
          area will be shown on the site.
        </p>
      </div>
    </Modal>
  );
}
