"use client";

import { useId } from "react";
import FormField, { fieldClasses } from "./FormField";

/** Multiline text input (used for notes, lost reasons, etc.). */
export default function Textarea({
  label,
  hint,
  error,
  required,
  rows = 3,
  className,
  ...rest
}) {
  const id = useId();
  return (
    <FormField
      label={label}
      htmlFor={id}
      hint={hint}
      error={error}
      required={required}
      className={className}
    >
      {(describedBy) => (
        <textarea
          id={id}
          rows={rows}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={fieldClasses}
          {...rest}
        />
      )}
    </FormField>
  );
}
