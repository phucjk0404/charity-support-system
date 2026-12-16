import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useAppStore();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const iconMap = {
          success: <CheckCircle2 className="w-4 h-4 text-[#1E6F4E] shrink-0 mt-0.5" />,
          error: <AlertCircle className="w-4 h-4 text-[#A62C2B] shrink-0 mt-0.5" />,
          warning: <AlertTriangle className="w-4 h-4 text-[#9A5B13] shrink-0 mt-0.5" />,
          info: <Info className="w-4 h-4 text-[#174A3A] shrink-0 mt-0.5" />,
        };
        const borderMap = {
          success: 'border-[#CDE2D7] bg-white',
          error: 'border-[#EFCAC9] bg-white',
          warning: 'border-[#EED9B7] bg-white',
          info: 'border-[#E5E7E2] bg-white',
        };
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-lg border shadow-md transition-all duration-200 ${borderMap[t.type]}`}
          >
            {iconMap[t.type]}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-[#202722]">{t.title}</p>
              {t.description && <p className="text-xs text-[#606B65] mt-0.5 leading-relaxed">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Đóng thông báo"
              className="text-[#606B65] hover:text-[#202722] cursor-pointer p-0.5 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
