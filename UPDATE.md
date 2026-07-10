# Our Space — v4 changes 🤍

This is **version 4**, in the `our-space4` folder. Your `our-space` (v1),
`our-space2` (v2) and `our-space3` (v3) folders are left untouched as backups.

## What changed in v4

- **Shopping dropdowns** — the plain “Unit” and “Uncategorised” first entries are
  gone. Each dropdown now shows a faint prompt that isn't a selectable option;
  a unit and category are still optional (an item can have neither, and items
  with no category still group under “Uncategorised”).
- **Neater on phones & tablets** — the shopping add form (and other cramped
  spots) now lay out cleanly on small screens instead of shifting around.
- **Cookbook photos** — now **one photo per meal**, framed with the same crop
  tool as the profile picture, matching the wide card shape exactly. Tapping a
  meal's photo opens it in the pop-up viewer (like the Gallery) instead of a new
  browser tab.
- Everything else is unchanged.

## Deploying

**No database changes are needed for v4** — nothing to run in Supabase.

Put the new code live the same way you did last time (publish the `our-space4`
folder and point your host at it). If you're self-hosting, rebuild from the
`our-space4` folder. That's all.
