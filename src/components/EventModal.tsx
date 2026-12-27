"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Trash2, Check, MapPin } from "lucide-react";
import { Modal } from "@/components/Modal";
import { useSession } from "@/hooks/useSession";
import { EVENT_OWNERS } from "@/lib/constants";
import type { CalendarEvent, EventOwner } from "@/lib/types";

export type EventDraft = {
  title: string;
  description: string | null;
  location: string | null;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  owner: EventOwner;
};

export function EventModal({
  open,
  onClose,
  event,
  defaultDate,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  event: CalendarEvent | null;
  defaultDate: Date;
  onSubmit: (draft: EventDraft) => Promise<void>;
  onDelete: (() => Promise<void>) | null;
}) {
  const { profiles } = useSession();

  // Owner options built from the two people + "Both of us".
  const ownerOptions = useMemo(() => {
    const opts: { value: EventOwner; label: string; color: string }[] = [];
    for (const key of ["kinga", "david"] as const) {
      const p = profiles.find((pr) => pr.color === key);
      opts.push({
        value: key,
        label: p?.name ?? (key === "kinga" ? "Kinga" : "Dávid"),
        color: EVENT_OWNERS[key].color,
      });
    }
    opts.push({
      value: "both",
      label: "Both of us",
      color: EVENT_OWNERS.both.color,
    });
    return opts;
  }, [profiles]);

  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [owner, setOwner] = useState<EventOwner>("both");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (event) {
      const s = new Date(event.start_at);
      const e = event.end_at ? new Date(event.end_at) : null;
      setTitle(event.title);
      setStartDate(format(s, "yyyy-MM-dd"));
      setEndDate(e ? format(e, "yyyy-MM-dd") : format(s, "yyyy-MM-dd"));
      setStart(format(s, "HH:mm"));
      setEnd(e ? format(e, "HH:mm") : "");
      setAllDay(event.all_day);
      setLocation(event.location ?? "");
      setDescription(event.description ?? "");
      setOwner(event.owner ?? "both");
    } else {
      const d = format(defaultDate, "yyyy-MM-dd");
      setTitle("");
      setStartDate(d);
      setEndDate(d);
      setStart("18:00");
      setEnd("");
      setAllDay(false);
      setLocation("");
      setDescription("");
      setOwner("both");
    }
  }, [open, event, defaultDate]);

  async function submit() {
    if (!title.trim() || !startDate) return;
    // Guard against an end date earlier than the start date.
    const effectiveEndDate =
      endDate && endDate >= startDate ? endDate : startDate;
    const multiDay = effectiveEndDate !== startDate;
    setSaving(true);

    const startISO = new Date(
      `${startDate}T${allDay ? "00:00" : start}`
    ).toISOString();

    let endISO: string | null = null;
    if (multiDay) {
      // Span across days: end on the last day (time if given, else end of day).
      endISO = new Date(
        `${effectiveEndDate}T${allDay ? "23:59" : end || "23:59"}`
      ).toISOString();
    } else if (!allDay && end) {
      endISO = new Date(`${startDate}T${end}`).toISOString();
    }

    await onSubmit({
      title: title.trim(),
      description: description.trim() || null,
      location: location.trim() || null,
      start_at: startISO,
      end_at: endISO,
      all_day: allDay,
      owner,
    });
    setSaving(false);
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={event ? "Edit event" : "New event"}
      footer={
        <>
          {onDelete && (
            <button
              className="btn btn-danger mr-auto"
              onClick={async () => {
                await onDelete();
                onClose();
              }}
            >
              <Trash2 size={16} /> Delete
            </button>
          )}
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={submit}
            disabled={saving || !title.trim()}
          >
            <Check size={17} /> Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="e-title">
            What&apos;s happening?
          </label>
          <input
            id="e-title"
            className="field"
            placeholder="Dinner date, doctor, movie night…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {/* Date range (stacked on very narrow phones so dates aren't clipped) */}
        <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2">
          <div>
            <label className="label" htmlFor="e-start-date">
              Start date
            </label>
            <input
              id="e-start-date"
              type="date"
              className="field"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                if (endDate < e.target.value) setEndDate(e.target.value);
              }}
            />
          </div>
          <div>
            <label className="label" htmlFor="e-end-date">
              End date
            </label>
            <input
              id="e-end-date"
              type="date"
              className="field"
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
        </div>

        {!allDay && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="e-start">
                From
              </label>
              <input
                id="e-start"
                type="time"
                className="field"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="e-end">
                To
              </label>
              <input
                id="e-end"
                type="time"
                className="field"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </div>
          </div>
        )}

        <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
          <input
            type="checkbox"
            checked={allDay}
            onChange={(e) => setAllDay(e.target.checked)}
            className="h-4 w-4 accent-[var(--color-primary)]"
          />
          All day
        </label>

        {/* Whose schedule */}
        <div>
          <span className="label">Whose schedule?</span>
          <div className="flex flex-wrap gap-2">
            {ownerOptions.map((o) => {
              const active = owner === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => setOwner(o.value)}
                  className="flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors"
                  style={{
                    borderColor: active ? o.color : "var(--color-line-strong)",
                    background: active ? o.color : "transparent",
                    color: active ? "#fff" : "var(--color-muted)",
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: active ? "#fff" : o.color }}
                  />
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="e-loc">
            Location <span className="font-normal text-faint">(optional)</span>
          </label>
          <div className="relative">
            <MapPin
              size={17}
              className="absolute top-1/2 left-3 -translate-y-1/2"
              style={{ color: "var(--color-faint)" }}
            />
            <input
              id="e-loc"
              className="field pl-9"
              placeholder="Where?"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="e-desc">
            Notes <span className="font-normal text-faint">(optional)</span>
          </label>
          <textarea
            id="e-desc"
            className="field"
            placeholder="Anything to remember…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>
    </Modal>
  );
}
