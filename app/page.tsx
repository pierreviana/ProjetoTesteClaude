import Link from "next/link";

// Home: static Server Component (prerendered) linking to each CRUD. It shows
// no data, so proxy.ts (login redirect) is enough protection here.

const sections = [
  {
    href: "/clientes",
    title: "Clientes",
    description: "Cadastre, busque, edite e exclua clientes.",
    newHref: "/clientes/novo",
    newLabel: "Novo cliente",
  },
  {
    href: "/produtos",
    title: "Produtos",
    description: "Gerencie produtos com valor, unidade de medida e até 3 imagens.",
    newHref: "/produtos/novo",
    newLabel: "Novo produto",
  },
  {
    href: "/usuarios",
    title: "Usuários",
    description: "Controle quem pode entrar no sistema: cadastre, edite senhas e desative acessos.",
    newHref: "/usuarios/novo",
    newLabel: "Novo usuário",
  },
] as const;

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-zinc-900">Projeto Teste</h1>
        <p className="text-sm text-zinc-600">Escolha o que deseja gerenciar.</p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => (
          <li
            key={section.href}
            className="relative flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <h2 className="text-lg font-semibold text-zinc-900">
              {/* Stretched link: the whole card opens the list. */}
              <Link href={section.href} className="after:absolute after:inset-0 hover:underline">
                {section.title}
              </Link>
            </h2>
            <p className="text-sm text-zinc-600">{section.description}</p>
            <div className="mt-auto flex gap-4 text-sm font-medium">
              <span className="text-zinc-900">Ver lista →</span>
              {/* Above the stretched link so it stays clickable on its own. */}
              <Link href={section.newHref} className="relative z-10 text-zinc-600 hover:text-zinc-900 hover:underline">
                + {section.newLabel}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
