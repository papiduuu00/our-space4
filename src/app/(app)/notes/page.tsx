"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  NotebookPen,
  Pin,
  PinOff,
  Trash2,
  Check,
  Pencil,
  ChevronDown,
} from "lucide-react";
import { useTable } from "@/hooks/useTable";
import { useSession } from "@/hooks/useSession";
import { useToast } from "@/components/Toast";
import { useConfirm } from "@/components/Confirm";
import { Modal } from "@/components/Modal";
import {
  SectionHeader,
  EmptyState,
  PageLoader,
  PersonBadge,
} from "@/components/ui";
import { fmtRelative } from "@/lib/format";
import type { Note } from "@/lib/types";

// Long notes are collapsed in the list so one shopping list doesn't take
// over the whole page; the full text is one tap away.
const CLAMP_LINES = 10;
const CLAMP_CHARS = 420;

function isLong(body: string) {
  return body.split("\n").length > CLAMP_LINES || body.length > CLAMP_CHARS;
}

function compare(a: Note, b: Note) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return b.updated_at.localeCompare(a.updated_at);
}

export default function NotesPage() {
  const { rows, loading, upsertLocal, removeLocal, supabase } =
    useTable<Note>("notes", compare);
  const { me, profileById } = useSession();
  const toast = useToast();
  const confirm = useConfirm();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  useEffect(() => {
    if (open) {
      setTitle(editing?.title ?? "");
      setBody(editing?.body ?? "");
    }
  }, [open, editing]);

  function openNew() {
    setEditing(null);
    setOpen(true);
  }
  function openEdit(n: Note) {
    setEditing(n);
    setOpen(true);
  }

  async function save() {
    if (!body.trim() && !title.trim()) return;
    const now = new Date().toISOString();
    if (editing) {
      const updated = {
        ...editing,
        title: title.trim() || null,
        body: body.trim(),
        updated_at: now,
      };
      upsertLocal(updated);
      await supabase
        .from("notes")
        .update({ title: updated.title, body: updated.body, updated_at: now })
        .eq("id", editing.id);
    } else {
      const optimistic: Note = {
        id: crypto.randomUUID(),
        title: title.trim() || null,
        body: body.trim(),
        pinned: false,
        created_by: me?.id ?? null,
        created_at: now,
        updated_at: now,
      };
      upsertLocal(optimistic);
      const { error } = await supabase.from("notes").insert({
        id: optimistic.id,
        title: optimistic.title,
        body: optimistic.body,
        created_by: me?.id ?? null,
      });
      if (error) {
        removeLocal(optimistic.id);
        toast("Couldn't save note", "error");
        return;
      }
    }
    setOpen(false);
    toast("Note saved");
  }

  async function togglePin(n: Note) {
    upsertLocal({ ...n, pinned: !n.pinned });
    await supabase.from("notes").update({ pinned: !n.pinned }).eq("id", n.id);
  }

  async function del(n: Note) {
    if (
      !(await confirm({
        title: "Delete this note?",
        message: "This note will be permanently removed.",
      }))
    )
      return;
    removeLocal(n.id);
    await supabase.from("notes").delete().eq("id", n.id);
    toast("Note deleted");
  }

  return (
    <div className="animate-fade-up">
      <SectionHeader
        title="Notes"
        subtitle="A shared notepad for the little things."
        action={
          <button className="btn btn-primary" onClick={openNew}>
            <Plus size={18} /> New note
          </button>
        }
      />

      {loading ? (
        <PageLoader />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<NotebookPen size={26} />}
          title="No notes yet"
          hint="Jot down a reminder, a thought, or something sweet."
          action={
            <button className="btn btn-primary" onClick={openNew}>
              <Plus size={18} /> Write a note
            </button>
          }
        />
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4">
          {rows.map((n) => {
            const long = isLong(n.body);
            const isExpanded = expanded.has(n.id);
            return (
            <article
              key={n.id}
              className="card break-inside-avoid p-4"
              style={
                n.pinned
                  ? { borderColor: "var(--color-amber)" }
                  : undefined
              }
            >
              <div className="mb-1 flex items-start justify-between gap-2">
                {n.title ? (
                  <h3 className="min-w-0 font-semibold break-words text-ink">
                    {n.title}
                  </h3>
                ) : (
                  <span />
                )}
                <button
                  onClick={() => togglePin(n)}
                  aria-label={n.pinned ? "Unpin" : "Pin"}
                  className="btn-ghost -mt-1.5 -mr-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-full"
                  style={n.pinned ? { color: "var(--color-amber)" } : undefined}
                >
                  {n.pinned ? <Pin size={16} /> : <PinOff size={16} />}
                </button>
              </div>
              <button
                onClick={() => openEdit(n)}
                className="block w-full text-left"
              >
                <p
                  className={`text-[0.95rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap text-ink ${
                    long && !isExpanded ? "line-clamp-[10]" : ""
                  }`}
                >
                  {n.body}
                </p>
              </button>
              {long && (
                <button
                  onClick={() => toggleExpanded(n.id)}
                  className="mt-1.5 inline-flex min-h-9 items-center gap-1 text-sm font-medium text-muted transition-colors hover:text-ink"
                  aria-expanded={isExpanded}
                >
                  {isExpanded ? "Show less" : "Show more"}
                  <ChevronDown
                    size={15}
                    className="transition-transform"
                    style={{ transform: isExpanded ? "rotate(180deg)" : "none" }}
                  />
                </button>
              )}
              <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2">
                <span className="text-xs text-faint">
                  {fmtRelative(n.updated_at)}
                </span>
                <div className="flex items-center gap-1">
                  <PersonBadge profile={profileById(n.created_by)} compact />
                  <button
                    onClick={() => openEdit(n)}
                    aria-label="Edit note"
                    className="grid h-9 w-9 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => del(n)}
                    aria-label="Delete note"
                    className="grid h-9 w-9 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-danger"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </article>
            );
          })}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit note" : "New note"}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={save}>
              <Check size={17} /> Save
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <input
            className="field"
            placeholder="Title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            className="field min-h-[200px] sm:min-h-[320px]"
            placeholder="Write it down…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
