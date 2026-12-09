# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Charity Support System
**Generated:** 2026-12-09 21:22:35
**Category:** Non-profit/Charity

---

## Global Rules

### Color Palette (Non-profit/Charity — Compassion & Transparency)

| Role | Hex | CSS Variable | Usage |
|------|-----|--------------|-------|
| Primary | `#0891B2` | `--color-primary` | Thanh điều hướng, tiêu đề nhấn, tiến độ quyên góp, hành động chính |
| Primary Hover | `#0E7490` | `--color-primary-hover` | Trạng thái hover cho Primary |
| Secondary | `#22D3EE` | `--color-secondary` | Điểm nhấn phụ, biểu đồ, thẻ thông tin nhẹ |
| CTA / Accent | `#F97316` | `--color-cta` | Nút "Quyên góp ngay", hành động kêu gọi nổi bật |
| CTA Hover | `#EA580C` | `--color-cta-hover` | Trạng thái hover cho CTA |
| Background | `#F8FAFC` | `--color-background` | Nền trang chính sạch, dễ đọc bảng số liệu |
| Surface Tint | `#ECFEFF` | `--color-surface-tint` | Nền thẻ nổi bật / banner thống kê minh bạch |
| Surface Card | `#FFFFFF` | `--color-surface` | Thẻ chiến dịch, biểu mẫu, bảng dữ liệu |
| Text Primary | `#0F172A` | `--color-text` | Nội dung chính (độ tương phản > 12:1 chuẩn WCAG AAA) |
| Text Heading | `#164E63` | `--color-heading` | Tiêu đề mục & số liệu nổi bật |
| Text Muted | `#475569` | `--color-text-muted` | Ghi chú, nhãn phụ, thời gian |
| Success | `#16A34A` | `--color-success` | Đã duyệt (`APPROVED`), thanh toán thành công (`SUCCESS`) |
| Warning | `#D97706` | `--color-warning` | Chờ duyệt (`PENDING`), chờ thử lại (`PENDING_RETRY`) |
| Danger | `#DC2626` | `--color-danger` | Từ chối (`REJECTED`), khóa tài khoản (`LOCKED`), lỗi (`FAILED`) |

**Color Notes:** Compassion cyan-blue (`#0891B2`) tạo cảm giác tin cậy & minh bạch tài chính, kết hợp action orange (`#F97316`) cho nút quyên góp.

### Typography (Vietnamese Friendly)

- **Heading Font:** Be Vietnam Pro (thiết kế tối ưu dấu tiếng Việt)
- **Body Font:** Noto Sans (sắc nét cho bảng dữ liệu & form)
- **Numeric Style:** `font-variant-numeric: tabular-nums` (căn thẳng hàng số tiền VND trong báo cáo thu – chi)
- **Mood:** vietnamese, trustworthy, clean, accessible, readable
- **Google Fonts:** [Be Vietnam Pro + Noto Sans](https://fonts.google.com/share?selection.family=Be+Vietnam+Pro:wght@500;600;700|Noto+Sans:wght@400;500;600;700)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@500;600;700&family=Noto+Sans:wght@400;500;600;700&display=swap');
```

### Spacing Variables

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* CTA Button (Quyên góp ngay) */
.btn-cta {
  background: #F97316;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: background-color 200ms ease, box-shadow 200ms ease;
  cursor: pointer;
}

.btn-cta:hover {
  background: #EA580C;
}

/* Primary Button */
.btn-primary {
  background: #0891B2;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: background-color 200ms ease, box-shadow 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  background: #0E7490;
}

/* Secondary Button */
.btn-secondary {
  background: white;
  color: #0891B2;
  border: 1.5px solid #0891B2;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: background-color 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-sm);
  transition: box-shadow 200ms ease, border-color 200ms ease;
}

.card:hover {
  border-color: #A5F3FC;
  box-shadow: var(--shadow-md);
}
```

### Inputs

```css
.input {
  padding: 10px 14px;
  border: 1px solid #CBD5E1;
  border-radius: 8px;
  font-size: 15px;
  transition: border-color 200ms ease, box-shadow 200ms ease;
}

.input:focus {
  border-color: #0891B2;
  outline: none;
  box-shadow: 0 0 0 3px rgba(8, 145, 178, 0.2);
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Accessible & Ethical

**Keywords:** High contrast, large text (16px+), keyboard navigation, screen reader friendly, WCAG compliant, focus state, semantic

**Best For:** Government, healthcare, education, inclusive products, large audience, legal compliance, public

**Key Effects:** Clear focus rings (3-4px), ARIA labels, skip links, responsive design, reduced motion, 44x44px touch targets

### Page Pattern

**Pattern Name:** Community/Forum Landing

- **Conversion Strategy:** Show active community (member count, posts today). Highlight benefits. Preview content. Easy onboarding.
- **CTA Placement:** Join button prominent + After member showcase
- **Section Order:** 1. Hero (community value prop), 2. Popular topics/categories, 3. Active members showcase, 4. Join CTA

---

## Anti-Patterns (Do NOT Use)

- ❌ No impact data
- ❌ Hidden financials

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
