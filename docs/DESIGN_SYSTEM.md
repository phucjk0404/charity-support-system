# Design System — Quỹ Kết Nối Yêu Thương

**Visual Direction:** Human-centered, Warm Minimalism & Financial Transparency  
**Inspiration:** charity: water, GoFundMe, GlobalGiving, UNICEF

---

## 1. Color System

| Role | Name | Hex | CSS Variable | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary** | Deep Forest Green | `#174A3A` | `--color-primary` | Brand mark, primary buttons, active nav, progress fills |
| **Primary Hover** | Dark Forest | `#10382C` | `--color-primary-hover` | Primary hover & active state |
| **Accent / CTA** | Warm Terracotta | `#C65D32` | `--color-accent` | Dedicated solely to primary donation CTAs ("Quyên góp ngay") |
| **Accent Hover** | Deep Terracotta | `#A94B25` | `--color-accent-hover` | CTA hover state |
| **Background** | Warm Cream | `#FAF9F6` | `--color-background` | Page canvas across all views |
| **Surface** | Pure White | `#FFFFFF` | `--color-surface` | Cards, forms, tables, modals, sidebar |
| **Subtle Surface** | Warm Stone | `#F3F2EC` | `--color-surface-subtle` | Table headers, quiet badges, subtle hovers |
| **Text Primary** | Charcoal | `#202722` | `--color-text` | Primary body & headings (WCAG AAA on `#FFFFFF` / `#FAF9F6`) |
| **Text Secondary** | Neutral Gray | `#606B65` | `--color-text-secondary` | Captions, metadata, timestamps (WCAG AA compliant) |
| **Border** | Warm Hairline | `#E5E7E2` | `--color-border` | 1px structural dividers & input borders |
| **Success** | Pine Green | `#1E6F4E` | `--color-success` | Verified donations, approved applications, open status |
| **Warning** | Warm Ochre | `#9A5B13` | `--color-warning` | Pending review, pending payment reconciliation |
| **Danger** | Deep Brick | `#A62C2B` | `--color-danger` | Rejected, locked, failed, validation alerts |

## 2. Typography

- **Primary UI & Body:** `Be Vietnam Pro` (400, 500, 600) — base `15px–16px`, line-height `1.5–1.7`.
- **Editorial / Storytelling Headings:** `Lora` (500, 600) — reserved for Hero headline and Campaign story headings.
- **Numeric Data:** `tabular-nums` (`font-variant-numeric: tabular-nums`) on all VND amounts, dates, counts, and ledger columns.

## 3. Layout & Components

- **Container:** 12-column responsive grid, max-width `1240px` (Public) / `1280px` (Workspace).
- **Spacing:** Strict 4px/8px scale.
- **Radius:** `6px` (`rounded-md`) to `12px` (`rounded-xl`) only.
- **Two Application Shells:**
  1. **Public & Community Shell:** Clean single-row top navigation (`#FFFFFF`, 1px `#E5E7E2` divider) + editorial footer.
  2. **Admin & Accountant Workspace Shell:** Dedicated 256px left sidebar on desktop (drawer on mobile) + compact top utility bar.
- **Strict Anti-Patterns:** No multi-color gradients, no glassmorphism, no decorative blobs, no nested card-in-card, no emoji icons, no technical UC/demo labels in user-facing UI.
