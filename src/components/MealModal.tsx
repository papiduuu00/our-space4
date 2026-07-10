"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Check, Trash2, Star, ImagePlus, Loader2, Camera } from "lucide-react";
import { Modal } from "@/components/Modal";
import { createClient } from "@/lib/supabase/client";
import { photoUrl, fileExt } from "@/lib/storage";
import { PHOTO_BUCKET } from "@/lib/constants";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/Confirm";
import { ImageCropper } from "@/components/ImageCropper";
import type { Meal, MealPhoto } from "@/lib/types";

export function MealModal({
  open,
  onClose,
  meal,
  photos,
  meId,
  onSaved,
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  meal: Meal | null;
  photos: MealPhoto[];
  meId: string | null;
  onSaved: () => void;
  onDeleted: (id: string) => void;
}) {
  const toast = useToast();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [rating, setRating] = useState(0);
  const [cookedOn, setCookedOn] = useState("");
  const [description, setDescription] = useState("");
  const [existing, setExisting] = useState<MealPhoto[]>([]); // all stored photos
  const [cleared, setCleared] = useState(false); // existing removed, no new one
  const [newFile, setNewFile] = useState<File | null>(null); // freshly cropped
  const [cropFiles, setCropFiles] = useState<File[] | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(meal?.title ?? "");
    setRating(meal?.rating ?? 0);
    setCookedOn(meal?.cooked_on ?? format(new Date(), "yyyy-MM-dd"));
    setDescription(meal?.description ?? "");
    setExisting(photos);
    setCleared(false);
    setNewFile(null);
  }, [open, meal, photos]);

  const newFileUrl = useMemo(
    () => (newFile ? URL.createObjectURL(newFile) : null),
    [newFile]
  );
  useEffect(() => {
    return () => {
      if (newFileUrl) URL.revokeObjectURL(newFileUrl);
    };
  }, [newFileUrl]);

  // The single photo currently shown in the editor.
  const previewSrc = newFileUrl
    ? newFileUrl
    : !cleared && existing[0]
      ? photoUrl(existing[0].path)
      : null;

  async function save() {
    if (!title.trim()) return;
    setSaving(true);
    const supabase = createClient();
    const mealId = meal?.id ?? crypto.randomUUID();

    const { error: mealErr } = await supabase.from("meals").upsert({
      id: mealId,
      title: title.trim(),
      rating: rating || null,
      cooked_on: cookedOn || null,
      description: description.trim() || null,
      created_by: meal?.created_by ?? meId,
    });
    if (mealErr) {
      toast("Couldn't save the meal", "error");
      setSaving(false);
      return;
    }

    // A meal keeps at most one photo. Adding a new one (or clearing) removes any
    // previously stored photos.
    if (newFile || cleared) {
      if (existing.length) {
        await supabase
          .from("meal_photos")
          .delete()
          .in(
            "id",
            existing.map((p) => p.id)
          );
        await supabase.storage
          .from(PHOTO_BUCKET)
          .remove(existing.map((p) => p.path));
      }
    }
    if (newFile) {
      const path = `${mealId}/${crypto.randomUUID()}.${fileExt(newFile.name)}`;
      const { error: upErr } = await supabase.storage
        .from(PHOTO_BUCKET)
        .upload(path, newFile, { upsert: true, contentType: newFile.type });
      if (!upErr) {
        await supabase.from("meal_photos").insert({ meal_id: mealId, path });
      }
    }

    setSaving(false);
    toast(meal ? "Meal updated" : "Meal saved");
    onSaved();
    onClose();
  }

  async function del() {
    if (!meal) return;
    if (
      !(await confirm({
        title: "Delete this meal?",
        message: `“${meal.title}” and its photo will be permanently removed.`,
      }))
    )
      return;
    const supabase = createClient();
    const paths = existing.map((p) => p.path);
    if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
    await supabase.from("meals").delete().eq("id", meal.id);
    onDeleted(meal.id);
    toast("Meal deleted");
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={meal ? "Edit meal" : "Add a meal"}
      footer={
        <>
          {meal && (
            <button className="btn btn-danger mr-auto" onClick={del}>
              <Trash2 size={16} /> Delete
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={save}
            disabled={saving || !title.trim()}
          >
            {saving ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <Check size={17} />
            )}
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="m-title">
            What did you cook?
          </label>
          <input
            id="m-title"
            className="field"
            placeholder="Sunday carbonara, birthday cake…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="m-date">
              Cooked on
            </label>
            <input
              id="m-date"
              type="date"
              className="field"
              value={cookedOn}
              onChange={(e) => setCookedOn(e.target.value)}
            />
          </div>
          <div>
            <span className="label">How was it?</span>
            <div className="flex h-[44px] flex-wrap items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(rating === n ? 0 : n)}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  className="transition-transform hover:scale-110"
                >
                  <Star
                    size={24}
                    style={{
                      fill: n <= rating ? "var(--color-amber)" : "transparent",
                      color:
                        n <= rating
                          ? "var(--color-amber)"
                          : "var(--color-line-strong)",
                    }}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="label" htmlFor="m-desc">
            Recipe &amp; notes
          </label>
          <textarea
            id="m-desc"
            className="field min-h-[140px]"
            placeholder="Ingredients, steps, what we'd change next time…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div>
          <span className="label">Photo</span>
          {previewSrc ? (
            <div className="group relative w-full max-w-sm overflow-hidden rounded-xl border">
              <div className="aspect-[4/3] w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewSrc}
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="absolute right-2 bottom-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full bg-[rgba(30,25,20,0.62)] px-2.5 py-1 text-xs font-medium text-white"
                >
                  <Camera size={13} /> Change
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewFile(null);
                    setCleared(true);
                  }}
                  aria-label="Remove photo"
                  className="grid h-7 w-7 place-items-center rounded-full bg-[rgba(30,25,20,0.62)] text-white"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-[4/3] w-full max-w-sm flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-faint transition-colors hover:bg-surface-2"
              style={{ borderColor: "var(--color-line-strong)" }}
            >
              <ImagePlus size={26} />
              <span className="text-sm font-medium">Add a photo</span>
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              if (e.target.files?.[0]) setCropFiles([e.target.files[0]]);
              e.target.value = "";
            }}
          />
          <p className="mt-1.5 text-xs text-faint">
            One photo, framed to the card shape.
          </p>
        </div>
      </div>

      <ImageCropper
        files={cropFiles}
        aspect={4 / 3}
        cropShape="rect"
        outWidth={1200}
        title="Frame your meal photo"
        onComplete={(cropped) => {
          setCropFiles(null);
          setNewFile(cropped[0]);
          setCleared(false);
        }}
        onCancel={() => setCropFiles(null)}
      />
    </Modal>
  );
}
