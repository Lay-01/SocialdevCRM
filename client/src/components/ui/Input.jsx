"use client";

import { useId } from "react";
import FormField, { fieldClasses } from "./FormField";

/** Text input bound to FormField for label/error wiring. */
export default function Input({
  label,
  hint,
  error,
  required,
  hideLabel = false,
  type = "text",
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
      hideLabel={hideLabel}
      className={className}
    >
      {(describedBy) => (
        <input
          id={id}
          type={type}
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
