"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import Button from "./Button";
import { cn } from "@/lib/utils";

export default function Modal({ open, isOpen, onClose, title, children, className, size = "md" }) {
  const dialogRef = useRef(null);
  const show = Boolean(open ?? isOpen ?? false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (show && !dialog.open) {
      dialog.showModal();
    } else if (!show && dialog.open) {
      dialog.close();
    }
    return undefined;
  }, [show]);

  const sizeClasses = {
    sm: "w-[min(24rem,calc(100vw-2rem))]",
    md: "w-[min(32rem,calc(100vw-2rem))]",
    lg: "w-[min(40rem,calc(100vw-2rem))]",
    xl: "w-[min(48rem,calc(100vw-2rem))]",
    "2xl": "w-[min(56rem,calc(100vw-2rem))]",
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      aria-labelledby="modal-title"
      className={cn(
        "m-auto rounded-xl bg-surface p-0 shadow-xl backdrop:bg-slate-950/50",
        sizeClasses[size] || sizeClasses.md,
        className
      )}
    >
      <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 id="modal-title" className="text-sm font-semibold text-slate-900">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-brand-600 cursor-pointer"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="p-5">{children}</div>
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  isOpen,
  onClose,
  onConfirm,
  title = "Are you sure?",
  message,
  confirmLabel = "Confirm",
  danger = true,
}) {
  return (
    <Modal open={open} isOpen={isOpen} onClose={onClose} title={title}>
      <p className="text-sm leading-relaxed text-slate-600">{message}</p>
      <footer className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          onClick={() => {
            onConfirm?.();
            onClose?.();
          }}
        >
          {confirmLabel}
        </Button>
      </footer>
    </Modal>
  );
}
