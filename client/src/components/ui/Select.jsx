"use client";

import { useId } from "react";
import FormField, { fieldClasses } from "./FormField";

/** Select input; options: [{ value, label }] or plain strings. */
export default function Select({
  label,
  hint,
  error,
  required,
  hideLabel,
  placeholder,
  options = [],
  children,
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
        <select
          id={id}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={fieldClasses}
          {...rest}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {children}
          {options.map((option) => {
            const value = typeof option === "string" ? option : option.value;
            const text = typeof option === "string" ? option : option.label;
            return (
              <option key={value} value={value}>
                {text}
              </option>
            );
          })}
        </select>
      )}
    </FormField>
  );
}
