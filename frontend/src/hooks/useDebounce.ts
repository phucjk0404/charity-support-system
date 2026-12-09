import { useEffect, useState } from 'react';

/** Hook dùng chung để trì hoãn tìm kiếm (giảm số lần gọi API khi gõ từ khóa). */
export function useDebounce<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
