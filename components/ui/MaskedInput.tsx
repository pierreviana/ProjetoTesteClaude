"use client";

import type { KeyboardEvent } from "react";
import { MASKS, caretAfterDigits, onlyDigits, type MaskKind } from "@/lib/masks";
import { Input, type InputProps } from "./Input";

// Uncontrolled input that formats while typing (CNPJ, CPF, CEP, phone, money…).
// The DOM value is rewritten in place, so forms keep working with FormData and
// React's form reset; the default value is formatted with the same pure
// function on server and client (no hydration mismatch). Only the display
// changes — the server parses and validates the submitted text as before.

export interface MaskedInputProps extends Omit<InputProps, "defaultValue" | "value"> {
  mask: MaskKind;
  defaultValue?: string | null;
}

type InputEventOf = Parameters<NonNullable<InputProps["onInput"]>>[0];

const NUMERIC: ReadonlySet<MaskKind> = new Set(["cnpj", "cpf", "cep", "phone", "money"]);

export function MaskedInput({ mask, defaultValue, onInput, onKeyDown, inputMode, ...props }: MaskedInputProps) {
  const format = MASKS[mask];

  function handleInput(event: InputEventOf): void {
    const input = event.currentTarget;
    const raw = input.value;
    const formatted = format(raw);
    if (formatted !== raw) {
      const caret = input.selectionStart ?? raw.length;
      input.value = formatted;
      // Money fills from the right (ATM style): the caret always stays at the end.
      const position =
        mask === "money" || mask === "quantity" || mask === "percent"
          ? formatted.length
          : caretAfterDigits(formatted, onlyDigits(raw.slice(0, caret)).length);
      input.setSelectionRange(position, position);
    }
    onInput?.(event);
  }

  // Backspace/Delete right next to a separator jumps over it and removes the
  // digit (otherwise the mask would just put the separator back).
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    const input = event.currentTarget;
    const { selectionStart: start, selectionEnd: end, value } = input;
    if (mask !== "money" && start !== null && start === end) {
      if (event.key === "Backspace") {
        let position = start;
        while (position > 0 && /\D/.test(value[position - 1]!)) position--;
        if (position !== start) input.setSelectionRange(position, position);
      } else if (event.key === "Delete") {
        let position = start;
        while (position < value.length && /\D/.test(value[position]!)) position++;
        if (position !== start) input.setSelectionRange(position, position);
      }
    }
    onKeyDown?.(event);
  }

  return (
    <Input
      {...props}
      inputMode={inputMode ?? (NUMERIC.has(mask) ? "numeric" : "decimal")}
      defaultValue={defaultValue ? format(defaultValue) : ""}
      onInput={handleInput}
      onKeyDown={handleKeyDown}
    />
  );
}
