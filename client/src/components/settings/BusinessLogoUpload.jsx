import { useRef, useState } from "react";
import { Upload, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";

const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ACCEPT_STRING = "image/png, image/jpeg, image/webp";

export default function BusinessLogoUpload({ value, onChange }) {
  const inputRef = useRef(null);
  const [error, setError] = useState("");

  function pick() {
    setError("");
    inputRef.current?.click();
  }

  function handleFile(event) {
    setError("");
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const typeOk = ACCEPTED_TYPES.includes(file.type.toLowerCase());
    if (!typeOk) {
      setError("Use a PNG, JPG, JPEG or WebP image.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("Image must be 2 MB or smaller.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result || ""));
    reader.onerror = () => setError("Could not read that image. Try another file.");
    reader.readAsDataURL(file);
  }

  return (
    <section className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200/60">
        {value ? (
          <img src={value} alt="Business logo" className="h-full w-full object-contain" />
        ) : null}
      </div>
      <div className="min-w-0 flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={pick}
          >
            <Upload size={13} aria-hidden="true" />
            {value ? "Replace logo" : "Upload logo"}
          </Button>
          {value ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setError("");
                onChange("");
              }}
            >
              <Trash2 size={13} aria-hidden="true" /> Remove
            </Button>
          ) : null}
        </div>
        <p className="mt-1.5 text-[11px] text-slate-400">
          PNG, JPG, JPEG or WebP · up to 2 MB
        </p>
        {error && (
          <p className="mt-1 text-[11px] text-slate-400">{error}</p>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_STRING}
        className="hidden"
        onChange={handleFile}
        aria-hidden="true"
      />
    </section>
  );
}