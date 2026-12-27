"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  ShoppingCart,
  Check,
  Trash2,
  Tag,
  Pencil,
  SlidersHorizontal,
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
import { CATEGORY_PALETTE } from "@/lib/constants";
import type { ShoppingItem, ShoppingCategory, ShoppingUnit } from "@/lib/types";

const UNCATEGORISED = "__none__";
type Filter = "todo" | "all" | "done";

export default function ShoppingPage() {
  const items = useTable<ShoppingItem>("shopping_items", () => 0);
  const cats = useTable<ShoppingCategory>("shopping_categories", (a, b) =>
    a.name.localeCompare(b.name, "hu")
  );
  const units = useTable<ShoppingUnit>("shopping_units", (a, b) =>
    a.name.localeCompare(b.name, "hu")
  );
  const { me, profileById } = useSession();
  const toast = useToast();
  const confirm = useConfirm();

  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [unitId, setUnitId] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [filter, setFilter] = useState<Filter>("todo");

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [editItem, setEditItem] = useState<ShoppingItem | null>(null);

  const catById = useMemo(
    () => new Map(cats.rows.map((c) => [c.id, c])),
    [cats.rows]
  );
  const unitById = useMemo(
    () => new Map(units.rows.map((u) => [u.id, u])),
    [units.rows]
  );

  const visible = items.rows.filter((r) =>
    filter === "all" ? true : filter === "done" ? r.is_done : !r.is_done
  );

  const grouped = useMemo(() => {
    const map = new Map<string, ShoppingItem[]>();
    for (const item of visible) {
      const key = item.category_id ?? UNCATEGORISED;
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => {
        if (a.is_done !== b.is_done) return a.is_done ? 1 : -1;
        return a.created_at.localeCompare(b.created_at);
      });
    }
    return [...map.entries()].sort((a, b) => {
      if (a[0] === UNCATEGORISED) return 1;
      if (b[0] === UNCATEGORISED) return -1;
      return (catById.get(a[0])?.name ?? "").localeCompare(
        catById.get(b[0])?.name ?? "",
        "hu"
      );
    });
  }, [visible, catById]);

  const doneCount = items.rows.filter((r) => r.is_done).length;
  const todoCount = items.rows.length - doneCount;

  function unitLabel(id: string | null) {
    return id ? (unitById.get(id)?.name ?? "") : "";
  }

  async function addItem(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const optimistic: ShoppingItem = {
      id: crypto.randomUUID(),
      name: trimmed,
      category_id: categoryId || null,
      unit_id: unitId || null,
      quantity: amount.trim() || null,
      is_done: false,
      created_by: me?.id ?? null,
      created_at: new Date().toISOString(),
    };
    items.upsertLocal(optimistic);
    setName("");
    setAmount("");
    const { error } = await items.supabase.from("shopping_items").insert({
      id: optimistic.id,
      name: optimistic.name,
      category_id: optimistic.category_id,
      unit_id: optimistic.unit_id,
      quantity: optimistic.quantity,
      created_by: me?.id ?? null,
    });
    if (error) {
      items.removeLocal(optimistic.id);
      toast("Couldn't add that item", "error");
    }
  }

  async function toggle(item: ShoppingItem) {
    items.upsertLocal({ ...item, is_done: !item.is_done });
    await items.supabase
      .from("shopping_items")
      .update({ is_done: !item.is_done })
      .eq("id", item.id);
  }

  async function remove(item: ShoppingItem) {
    if (
      !(await confirm({
        title: "Remove this item?",
        message: `“${item.name}” will be removed from the list.`,
        confirmLabel: "Remove",
      }))
    )
      return;
    items.removeLocal(item.id);
    await items.supabase.from("shopping_items").delete().eq("id", item.id);
  }

  async function saveEdit(patch: Partial<ShoppingItem>) {
    if (!editItem) return;
    items.upsertLocal({ ...editItem, ...patch });
    await items.supabase
      .from("shopping_items")
      .update(patch)
      .eq("id", editItem.id);
    setEditItem(null);
    toast("Item updated");
  }

  async function clearBought() {
    const ids = items.rows.filter((r) => r.is_done).map((r) => r.id);
    if (
      !(await confirm({
        title: "Clear the basket?",
        message: `${ids.length} bought item${ids.length === 1 ? "" : "s"} will be removed.`,
        confirmLabel: "Clear",
      }))
    )
      return;
    ids.forEach(items.removeLocal);
    await items.supabase.from("shopping_items").delete().in("id", ids);
    toast(`Cleared ${ids.length} item${ids.length === 1 ? "" : "s"}`);
  }

  // ---- categories ----
  async function createCategory(catName: string, color: string) {
    const optimistic: ShoppingCategory = {
      id: crypto.randomUUID(),
      name: catName,
      color,
      created_by: me?.id ?? null,
      created_at: new Date().toISOString(),
    };
    cats.upsertLocal(optimistic);
    setCategoryId(optimistic.id);
    setCatModalOpen(false);
    const { error } = await cats.supabase.from("shopping_categories").insert({
      id: optimistic.id,
      name: optimistic.name,
      color: optimistic.color,
      created_by: me?.id ?? null,
    });
    if (error) {
      cats.removeLocal(optimistic.id);
      toast("Couldn't add category", "error");
    } else toast("Category added");
  }

  async function renameCategory(id: string, newName: string) {
    const c = catById.get(id);
    if (!c || !newName.trim() || newName === c.name) return;
    cats.upsertLocal({ ...c, name: newName.trim() });
    await cats.supabase
      .from("shopping_categories")
      .update({ name: newName.trim() })
      .eq("id", id);
  }

  async function deleteCategory(cat: ShoppingCategory) {
    if (
      !(await confirm({
        title: "Delete this category?",
        message: `“${cat.name}” will be removed. Its items become uncategorised.`,
      }))
    )
      return;
    cats.removeLocal(cat.id);
    await cats.supabase.from("shopping_categories").delete().eq("id", cat.id);
    if (categoryId === cat.id) setCategoryId("");
    toast("Category removed");
  }

  // ---- units ----
  async function createUnit(unitName: string) {
    const optimistic: ShoppingUnit = {
      id: crypto.randomUUID(),
      name: unitName,
      created_by: me?.id ?? null,
      created_at: new Date().toISOString(),
    };
    units.upsertLocal(optimistic);
    setUnitId(optimistic.id);
    setUnitModalOpen(false);
    const { error } = await units.supabase.from("shopping_units").insert({
      id: optimistic.id,
      name: optimistic.name,
      created_by: me?.id ?? null,
    });
    if (error) {
      units.removeLocal(optimistic.id);
      toast("Couldn't add unit", "error");
    } else toast("Unit added");
  }

  async function renameUnit(id: string, newName: string) {
    const u = unitById.get(id);
    if (!u || !newName.trim() || newName === u.name) return;
    units.upsertLocal({ ...u, name: newName.trim() });
    await units.supabase
      .from("shopping_units")
      .update({ name: newName.trim() })
      .eq("id", id);
  }

  async function deleteUnit(unit: ShoppingUnit) {
    if (
      !(await confirm({
        title: "Delete this unit?",
        message: `“${unit.name}” will be removed from the list of units.`,
      }))
    )
      return;
    units.removeLocal(unit.id);
    await units.supabase.from("shopping_units").delete().eq("id", unit.id);
    if (unitId === unit.id) setUnitId("");
    toast("Unit removed");
  }

  return (
    <div className="animate-fade-up">
      <SectionHeader
        title="Shopping list"
        subtitle={
          todoCount > 0
            ? `${todoCount} to buy${doneCount ? ` · ${doneCount} in the basket` : ""}`
            : "Nothing left to buy — nice."
        }
      />

      {/* Quick add */}
      <form
        onSubmit={addItem}
        className="card mb-5 grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_10rem_auto] sm:items-center"
      >
        <input
          className="field col-span-2 sm:col-span-1"
          placeholder="Add an item…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="Item name"
        />
        <input
          className="field"
          placeholder="Qty"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label="Amount"
        />
        <select
          className="field"
          value={unitId}
          onChange={(e) => {
            if (e.target.value === "__new__") setUnitModalOpen(true);
            else setUnitId(e.target.value);
          }}
          aria-label="Unit"
        >
          <option value="" disabled hidden>
            Unit
          </option>
          {units.rows.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
          <option value="__new__">＋ New unit…</option>
        </select>
        <select
          className="field col-span-2 sm:col-span-1"
          value={categoryId}
          onChange={(e) => {
            if (e.target.value === "__new__") setCatModalOpen(true);
            else setCategoryId(e.target.value);
          }}
          aria-label="Category"
        >
          <option value="" disabled hidden>
            Category
          </option>
          {cats.rows.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="__new__">＋ New category…</option>
        </select>
        <button
          type="submit"
          className="btn btn-primary col-span-2 shrink-0 sm:col-span-1"
        >
          <Plus size={18} /> Add
        </button>
      </form>

      {/* Filters + manage */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="segmented">
          {(
            [
              ["todo", "To buy"],
              ["all", "All"],
              ["done", "Basket"],
            ] as [Filter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className="chip"
              style={{
                background:
                  filter === key ? "var(--color-primary)" : "transparent",
                color: filter === key ? "var(--color-on-primary)" : "var(--color-muted)",
                cursor: "pointer",
                padding: "0.4rem 0.85rem",
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setManageOpen(true)}
            className="btn btn-ghost px-3 text-sm"
          >
            <SlidersHorizontal size={16} /> Manage
          </button>
          {doneCount > 0 && (
            <button onClick={clearBought} className="btn btn-ghost px-3 text-sm">
              <Trash2 size={16} /> Clear
            </button>
          )}
        </div>
      </div>

      {items.loading ? (
        <PageLoader />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={26} />}
          title={filter === "done" ? "Basket is empty" : "List is clear"}
          hint="Add the first thing you need from the shop above."
        />
      ) : (
        <div className="space-y-6">
          {grouped.map(([catKey, list]) => {
            const cat = catById.get(catKey);
            const color = cat?.color ?? "var(--color-faint)";
            return (
              <section key={catKey}>
                <div className="mb-2 flex items-center gap-2 px-1">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: color }}
                  />
                  <h2 className="text-sm font-semibold text-ink">
                    {cat?.name ?? "Uncategorised"}
                  </h2>
                  <span className="text-xs text-faint">{list.length}</span>
                  {cat && (
                    <button
                      onClick={() => deleteCategory(cat)}
                      aria-label={`Delete ${cat.name} category`}
                      className="-my-2 grid h-8 w-8 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-danger"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <ul className="card divide-y overflow-hidden">
                  {list.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 py-2 pr-1.5 pl-2 sm:gap-3 sm:pr-2.5 sm:pl-3"
                    >
                      <button
                        onClick={() => toggle(item)}
                        aria-label={item.is_done ? "Mark to buy" : "Mark bought"}
                        className="grid h-10 w-10 shrink-0 place-items-center"
                      >
                        <span
                          className="grid h-6 w-6 place-items-center rounded-md border transition-colors"
                        style={{
                          borderColor: item.is_done
                            ? color
                            : "var(--color-line-strong)",
                          background: item.is_done ? color : "transparent",
                        }}
                      >
                          {item.is_done && <Check size={15} color="#fff" />}
                        </span>
                      </button>
                      <div className="min-w-0 flex-1 py-1">
                        <p
                          className="font-medium [overflow-wrap:anywhere]"
                          style={{
                            color: item.is_done
                              ? "var(--color-faint)"
                              : "var(--color-ink)",
                            textDecoration: item.is_done
                              ? "line-through"
                              : "none",
                          }}
                        >
                          {item.name}
                          {item.quantity && (
                            <span className="block text-sm font-normal text-muted sm:ml-2 sm:inline">
                              {item.quantity} {unitLabel(item.unit_id)}
                            </span>
                          )}
                        </p>
                      </div>
                      <PersonBadge profile={profileById(item.created_by)} compact />
                      <button
                        onClick={() => setEditItem(item)}
                        aria-label="Edit item"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-ink"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => remove(item)}
                        aria-label="Remove"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-faint transition-colors hover:bg-surface-2 hover:text-danger"
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <CategoryModal
        open={catModalOpen}
        onClose={() => {
          setCatModalOpen(false);
          if (categoryId === "__new__") setCategoryId("");
        }}
        onCreate={createCategory}
      />
      <UnitModal
        open={unitModalOpen}
        onClose={() => {
          setUnitModalOpen(false);
          if (unitId === "__new__") setUnitId("");
        }}
        onCreate={createUnit}
      />
      <ManageModal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        categories={cats.rows}
        unitsList={units.rows}
        onAddCategory={() => setCatModalOpen(true)}
        onAddUnit={() => setUnitModalOpen(true)}
        onRenameCategory={renameCategory}
        onDeleteCategory={deleteCategory}
        onRenameUnit={renameUnit}
        onDeleteUnit={deleteUnit}
      />
      <EditItemModal
        item={editItem}
        onClose={() => setEditItem(null)}
        onSave={saveEdit}
        categories={cats.rows}
        unitsList={units.rows}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Create category                                                    */
/* ------------------------------------------------------------------ */
function CategoryModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, color: string) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(CATEGORY_PALETTE[0]);

  useEffect(() => {
    if (open) {
      setName("");
      setColor(
        CATEGORY_PALETTE[Math.floor(Math.random() * CATEGORY_PALETTE.length)]
      );
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="New category"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={() => onCreate(name.trim(), color)}
          >
            <Check size={17} /> Add
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="cat-name">
            Name
          </label>
          <div className="relative">
            <Tag
              size={16}
              className="absolute top-1/2 left-3 -translate-y-1/2"
              style={{ color: "var(--color-faint)" }}
            />
            <input
              id="cat-name"
              className="field pl-9"
              placeholder="Snacks, Baby, Pharmacy…"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        </div>
        <div>
          <span className="label">Colour</span>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`colour ${c}`}
                onClick={() => setColor(c)}
                className="h-8 w-8 rounded-full transition-transform"
                style={{
                  background: c,
                  transform: color === c ? "scale(1.15)" : "scale(1)",
                  boxShadow:
                    color === c
                      ? "0 0 0 3px var(--color-canvas), 0 0 0 5px " + c
                      : "none",
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Create unit                                                        */
/* ------------------------------------------------------------------ */
function UnitModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState("");
  useEffect(() => {
    if (open) setName("");
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="New unit"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={() => onCreate(name.trim())}
          >
            <Check size={17} /> Add
          </button>
        </>
      }
    >
      <label className="label" htmlFor="unit-name">
        Unit
      </label>
      <input
        id="unit-name"
        className="field"
        placeholder="pcs, g, kg, HUF, pack…"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Manage categories & units                                          */
/* ------------------------------------------------------------------ */
function ManageModal({
  open,
  onClose,
  categories,
  unitsList,
  onAddCategory,
  onAddUnit,
  onRenameCategory,
  onDeleteCategory,
  onRenameUnit,
  onDeleteUnit,
}: {
  open: boolean;
  onClose: () => void;
  categories: ShoppingCategory[];
  unitsList: ShoppingUnit[];
  onAddCategory: () => void;
  onAddUnit: () => void;
  onRenameCategory: (id: string, name: string) => void;
  onDeleteCategory: (c: ShoppingCategory) => void;
  onRenameUnit: (id: string, name: string) => void;
  onDeleteUnit: (u: ShoppingUnit) => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title="Manage lists">
      <div className="space-y-6">
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="label mb-0">Categories</h3>
            <button
              className="btn btn-ghost px-2 py-1 text-sm"
              onClick={onAddCategory}
            >
              <Plus size={15} /> Add
            </button>
          </div>
          {categories.length === 0 ? (
            <p className="text-sm text-faint">No categories yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {categories.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ background: c.color }}
                  />
                  <input
                    defaultValue={c.name}
                    onBlur={(e) => onRenameCategory(c.id, e.target.value)}
                    className="field flex-1 py-1.5"
                    aria-label={`Rename ${c.name}`}
                  />
                  <button
                    onClick={() => onDeleteCategory(c)}
                    aria-label={`Delete ${c.name}`}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-faint transition-colors hover:bg-surface-2 hover:text-danger"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="border-t pt-5">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="label mb-0">Units</h3>
            <button
              className="btn btn-ghost px-2 py-1 text-sm"
              onClick={onAddUnit}
            >
              <Plus size={15} /> Add
            </button>
          </div>
          {unitsList.length === 0 ? (
            <p className="text-sm text-faint">No units yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {unitsList.map((u) => (
                <li key={u.id} className="flex items-center gap-2">
                  <input
                    defaultValue={u.name}
                    onBlur={(e) => onRenameUnit(u.id, e.target.value)}
                    className="field flex-1 py-1.5"
                    aria-label={`Rename ${u.name}`}
                  />
                  <button
                    onClick={() => onDeleteUnit(u)}
                    aria-label={`Delete ${u.name}`}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-faint transition-colors hover:bg-surface-2 hover:text-danger"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Edit an item                                                       */
/* ------------------------------------------------------------------ */
function EditItemModal({
  item,
  onClose,
  onSave,
  categories,
  unitsList,
}: {
  item: ShoppingItem | null;
  onClose: () => void;
  onSave: (patch: Partial<ShoppingItem>) => void;
  categories: ShoppingCategory[];
  unitsList: ShoppingUnit[];
}) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [unitId, setUnitId] = useState("");
  const [categoryId, setCategoryId] = useState("");

  useEffect(() => {
    if (item) {
      setName(item.name);
      setAmount(item.quantity ?? "");
      setUnitId(item.unit_id ?? "");
      setCategoryId(item.category_id ?? "");
    }
  }, [item]);

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      title="Edit item"
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={() =>
              onSave({
                name: name.trim(),
                quantity: amount.trim() || null,
                unit_id: unitId || null,
                category_id: categoryId || null,
              })
            }
          >
            <Check size={17} /> Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="ei-name">
            Item
          </label>
          <input
            id="ei-name"
            className="field"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="ei-amount">
              Amount
            </label>
            <input
              id="ei-amount"
              className="field"
              placeholder="e.g. 2"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="ei-unit">
              Unit
            </label>
            <select
              id="ei-unit"
              className="field"
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
            >
              <option value="">—</option>
              {unitsList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="ei-cat">
            Category
          </label>
          <select
            id="ei-cat"
            className="field"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
          >
            <option value="">Uncategorised</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Modal>
  );
}
