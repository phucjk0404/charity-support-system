import React, { useMemo } from 'react';

export type PaymentMethod = 'VIETQR' | 'VNPAY' | 'MOMO';

interface PaymentQrCodeProps {
  value: string;
  method: PaymentMethod;
  size?: number;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isFinderCell(r: number, c: number, n: number): boolean | null {
  const inTopLeft = r < 7 && c < 7;
  const inTopRight = r < 7 && c >= n - 7;
  const inBottomLeft = r >= n - 7 && c < 7;

  if (!inTopLeft && !inTopRight && !inBottomLeft) {
    if (
      (r === 7 && (c <= 7 || c >= n - 8)) ||
      (c === 7 && (r <= 7 || r >= n - 8)) ||
      (r === n - 8 && c <= 7) ||
      (c === n - 8 && r <= 7)
    ) {
      return false;
    }
    return null;
  }

  const lr = r >= n - 7 ? r - (n - 7) : r;
  const lc = c >= n - 7 ? c - (n - 7) : c;
  if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
  if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
  return false;
}

function isAlignmentCell(r: number, c: number, n: number): boolean | null {
  const center = n - 7;
  const dr = Math.abs(r - center);
  const dc = Math.abs(c - center);
  if (dr <= 2 && dc <= 2) {
    if (dr === 2 || dc === 2 || (dr === 0 && dc === 0)) return true;
    return false;
  }
  return null;
}

const METHOD_ACCENT: Record<PaymentMethod, { label: string; color: string; bg: string }> = {
  VIETQR: { label: 'VietQR', color: '#174A3A', bg: '#EDF4F1' },
  VNPAY: { label: 'VNPAY', color: '#1D4E6E', bg: '#EFF5F9' },
  MOMO: { label: 'MoMo', color: '#9D2258', bg: '#FBF1F5' },
};

export const PaymentQrCode: React.FC<PaymentQrCodeProps> = ({ value, method, size = 212 }) => {
  const modules = 29;
  const accent = METHOD_ACCENT[method];

  const cells = useMemo(() => {
    let seed = hashString(`${method}:${value}`);
    const nextBit = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return ((seed >>> 24) & 1) === 1;
    };

    const rects: { r: number; c: number; isFinder: boolean }[] = [];
    const midStart = 11;
    const midEnd = 17;

    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) {
        if (r >= midStart && r <= midEnd && c >= midStart && c <= midEnd) continue;

        const finder = isFinderCell(r, c, modules);
        if (finder !== null) {
          if (finder) rects.push({ r, c, isFinder: true });
          continue;
        }

        const align = isAlignmentCell(r, c, modules);
        if (align !== null) {
          if (align) rects.push({ r, c, isFinder: false });
          continue;
        }

        if (r === 6 || c === 6) {
          if ((r + c) % 2 === 0) rects.push({ r, c, isFinder: false });
          continue;
        }

        if (nextBit()) {
          rects.push({ r, c, isFinder: false });
        }
      }
    }
    return rects;
  }, [value, method]);

  const quiet = 2;
  const viewSize = modules + quiet * 2;

  return (
    <div className="inline-flex flex-col items-center p-4 bg-white rounded-xl border border-[#E5E7E2]">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${viewSize} ${viewSize}`}
          role="img"
          aria-label={`Mã QR thanh toán ${accent.label} cho giao dịch ${value}`}
          className="block rounded-md"
        >
          <rect width={viewSize} height={viewSize} fill="#FFFFFF" />
          {cells.map(({ r, c, isFinder }) => (
            <rect
              key={`${r}-${c}`}
              x={c + quiet}
              y={r + quiet}
              width={1}
              height={1}
              rx={0.14}
              fill={isFinder ? accent.color : '#202722'}
            />
          ))}
        </svg>

        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          aria-hidden="true"
        >
          <span
            className="px-2 py-0.5 rounded text-[11px] font-semibold border"
            style={{
              backgroundColor: accent.bg,
              color: accent.color,
              borderColor: accent.color,
            }}
          >
            {accent.label}
          </span>
        </div>
      </div>
      <span className="mt-2.5 text-xs text-[#606B65]">
        Quét bằng ứng dụng Ngân hàng hoặc {accent.label}
      </span>
    </div>
  );
};
