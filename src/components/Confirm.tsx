"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "@/components/Modal";

type ConfirmOptions = {
  title?: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
};

const ConfirmCtx = createContext<(opts?: ConfirmOptions) => Promise<boolean>>(
  async () => false
);

export function useConfirm() {
  return useContext(ConfirmCtx);
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [opts, setOpts] = useState<ConfirmOptions>({});
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirm = useCallback((options: ConfirmOptions = {}) => {
    setOpts(options);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const close = useCallback((result: boolean) => {
    setOpen(false);
    resolver.current?.(result);
    resolver.current = null;
  }, []);

  const tone = opts.tone ?? "danger";
  const danger = tone === "danger";

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal
        open={open}
        onClose={() => close(false)}
        size="sm"
        title={opts.title ?? "Are you sure?"}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => close(false)}>
              {opts.cancelLabel ?? "Cancel"}
            </button>
            <button
              className="btn"
              onClick={() => close(true)}
              style={
                danger
                  ? { background: "var(--color-danger)", color: "#fff" }
                  : { background: "var(--color-primary)", color: "var(--color-on-primary)" }
              }
            >
              {opts.confirmLabel ?? "Delete"}
            </button>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
            style={{
              background: danger
                ? "var(--color-danger-soft)"
                : "var(--color-primary-soft)",
              color: danger ? "var(--color-danger)" : "var(--color-primary)",
            }}
          >
            <AlertTriangle size={20} />
          </span>
          <p className="pt-1 text-[0.95rem] leading-relaxed text-muted">
            {opts.message ?? "This can't be undone."}
          </p>
        </div>
      </Modal>
    </ConfirmCtx.Provider>
  );
}
