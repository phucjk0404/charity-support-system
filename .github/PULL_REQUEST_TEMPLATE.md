## Mô tả thay đổi
- **Mảng phụ trách**: (VD: Mảng 2 — Chiến dịch / Mảng 3 — Quyên góp QR / ...)
- **Use Case liên quan**: (VD: UC 2.4, UC 2.16)
- **Tóm tắt nội dung đã làm**:
  - 

## Checklist chống Conflict trước khi Merge vào `develop`
- [ ] Đã chạy `git pull origin develop` / `git rebase develop` trước khi push
- [ ] Đã kiểm tra `git status` — **không sửa nhầm** các file lõi (`pom.xml`, `package.json`, `SecurityConfig.java`, `App.tsx`, `V1__init_schema.sql`)
- [ ] Frontend build không lỗi TypeScript (`cd frontend && npm run build`)
- [ ] Backend compile/test ổn định (nếu có sửa Java)
- [ ] Giao diện tuân thủ `docs/DESIGN_SYSTEM.md` (không dùng emoji làm icon, số tiền có `tabular-nums`)
