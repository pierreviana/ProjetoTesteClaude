/** Legend for the required-field marker used by FormField. */
export function RequiredNote() {
  return (
    <p className="text-xs text-gray-500">
      Campos com <span className="font-semibold text-red-600">*</span> são obrigatórios.
    </p>
  );
}
