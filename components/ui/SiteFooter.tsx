// Dark footer, static (no session or data).
export function SiteFooter() {
  return (
    <footer className="mt-12 bg-ink text-gray-300">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="font-display font-semibold text-white">Projeto Teste</p>
        <p className="text-gray-400">Sandbox para testar o fluxo de desenvolvimento com Claude Code.</p>
      </div>
    </footer>
  );
}
