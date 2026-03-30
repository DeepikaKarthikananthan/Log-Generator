import React, { createContext, useContext, useMemo, useState } from "react";

type ToastType = "success" | "error" | "info";
type Toast = { id: string; type: ToastType; title: string; message?: string };

type ToastContextValue = {
  toast: (t: Omit<Toast, "id">) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const value = useMemo<ToastContextValue>(
    () => ({
      toast: (t) => {
        const id = crypto.randomUUID();
        const toast: Toast = { id, ...t };
        setToasts((prev) => [toast, ...prev].slice(0, 4));
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((x) => x.id !== id));
        }, 3500);
      },
    }),
    [],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed right-4 top-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={[
              "w-[340px] rounded-xl border px-4 py-3 shadow-lg",
              t.type === "success" && "border-emerald-500/40 bg-emerald-500/10",
              t.type === "error" && "border-rose-500/40 bg-rose-500/10",
              t.type === "info" && "border-sky-500/40 bg-sky-500/10",
            ].join(" ")}
            role="status"
          >
            <div className="text-sm font-semibold">{t.title}</div>
            {t.message ? <div className="mt-1 text-xs opacity-90">{t.message}</div> : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

