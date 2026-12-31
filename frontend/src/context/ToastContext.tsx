import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
}

const ToastContext = createContext<{
  pushToast: (message: string, kind?: ToastKind) => void;
} | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const pushToast = useCallback((message: string, kind: ToastKind = "success") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, kind, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="alert"
            className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg border ${
              t.kind === "success"
                ? "bg-emerald-50 text-emerald-900 border-emerald-200"
                : t.kind === "error"
                ? "bg-rose-50 text-rose-900 border-rose-200"
                : "bg-indigo-50 text-indigo-900 border-indigo-200"
            }`}
          >
            {t.kind === "success" && <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-600 shrink-0" />}
            {t.kind === "error" && <AlertCircle className="h-4 w-4 mt-0.5 text-rose-600 shrink-0" />}
            {t.kind === "info" && <Info className="h-4 w-4 mt-0.5 text-indigo-600 shrink-0" />}
            <span className="flex-1">{t.message}</span>
            <button
              aria-label="Dismiss notification"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
