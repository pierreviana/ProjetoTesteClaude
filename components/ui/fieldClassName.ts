// Shared look for text-like controls (Input, Select, Textarea).
export function fieldClassName(invalid: boolean, extra = ""): string {
  const ring = invalid ? "ring-red-400 focus:ring-red-500" : "ring-gray-200 focus:ring-brand";
  return `block w-full rounded-xl border-0 bg-white px-4 py-3 text-sm text-ink ring-1 placeholder:text-gray-400 focus:outline-none focus:ring-2 ${ring} ${extra}`.trim();
}
