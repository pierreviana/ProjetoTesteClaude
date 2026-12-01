import type { FormEvent } from "react";

// Turns what is typed into uppercase right away, keeping the caret where it
// was (business-rules.md → Text in uppercase). Display only: the server
// uppercases again before saving, and the database enforces it.
export function uppercaseOnInput(event: FormEvent<HTMLInputElement | HTMLTextAreaElement>): void {
  const field = event.currentTarget;
  const upper = field.value.toUpperCase();
  if (upper === field.value) return;
  const { selectionStart, selectionEnd } = field;
  field.value = upper;
  if (selectionStart !== null && selectionEnd !== null) field.setSelectionRange(selectionStart, selectionEnd);
}
