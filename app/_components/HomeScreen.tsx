import { Icon } from "@/components/ui/Icon";
import { NavButton } from "@/components/ui/NavButton";
import type { Screen } from "@/lib/navigation/state";
import { goToScreenAction } from "../_actions/navigation";

// Home screen (single page "/"): shortcuts to each registry. Shows no data.

const sections: readonly { screen: Screen; title: string; cta: string; gradient: string; icon: string }[] = [
  {
    screen: "pdv",
    title: "Realizar venda",
    cta: "Abrir o caixa",
    gradient: "from-violet-600 to-fuchsia-500",
    icon: "M3 4h2l2 9h9l2-6H6.5M8 17a1 1 0 1 0 0 .01M15 17a1 1 0 1 0 0 .01",
  },
  {
    screen: "vendas",
    title: "Vendas",
    cta: "Ver vendas",
    gradient: "from-sky-600 to-cyan-400",
    icon: "M4 4h12v12H4V4Zm3 4h6M7 11h6M7 14h3",
  },
  {
    screen: "dashboard",
    title: "Dashboard de vendas",
    cta: "Ver indicadores",
    gradient: "from-amber-500 to-yellow-400",
    icon: "M4 16V9m4 7V5m4 11v-5m4 5V7",
  },
  {
    screen: "clientes",
    title: "Clientes",
    cta: "Ver clientes",
    gradient: "from-orange-500 to-amber-400",
    icon: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
  },
  {
    screen: "produtos",
    title: "Produtos",
    cta: "Ver produtos",
    gradient: "from-rose-500 to-orange-400",
    icon: "M3 7.5 10 4l7 3.5v8L10 19l-7-3.5v-8ZM3 7.5 10 11l7-3.5M10 11v8",
  },
  {
    screen: "pagamentos",
    title: "Formas de pagamento",
    cta: "Ver formas",
    gradient: "from-emerald-600 to-lime-500",
    icon: "M3 6h14v9H3V6Zm0 3h14M6 12h3",
  },
  {
    screen: "usuarios",
    title: "Usuários",
    cta: "Ver usuários",
    gradient: "from-teal-600 to-emerald-400",
    icon: "M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6.5 8a6.5 6.5 0 0 1 13 0",
  },
];

const shortcuts: readonly { screen: Screen; label: string; icon: string }[] = [
  { screen: "pdv", label: "Realizar venda", icon: "M10 4v12M4 10h12" },
  { screen: "vendas", label: "Buscar vendas", icon: "M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm5-1 3.5 3.5" },
  { screen: "clientes-novo", label: "Novo cliente", icon: "M10 4v12M4 10h12" },
  { screen: "produtos-novo", label: "Novo produto", icon: "M10 4v12M4 10h12" },
  { screen: "usuarios-novo", label: "Novo usuário", icon: "M10 4v12M4 10h12" },
  { screen: "produtos", label: "Buscar produtos", icon: "M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm5-1 3.5 3.5" },
  { screen: "clientes", label: "Buscar clientes", icon: "M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm5-1 3.5 3.5" },
];


export function HomeScreen() {
  return (
    <div className="flex flex-col gap-10">
      <header className="mx-auto flex max-w-3xl flex-col gap-3 text-center">
        <h1 className="text-3xl font-semibold leading-tight text-ink sm:text-4xl">
          Tudo o que você gerencia, em um só lugar
        </h1>
        <p className="text-gray-500">Clientes, produtos e acessos ao sistema — escolha por onde começar.</p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map((section) => (
          <li key={section.screen}>
            <NavButton
              action={goToScreenAction.bind(null, section.screen)}
              className={`group relative flex h-48 w-full flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-br p-5 text-left text-white ${section.gradient}`}
            >
              <span className="font-display text-lg font-semibold drop-shadow-sm">{section.title}</span>
              <Icon d={section.icon} className="absolute -bottom-4 -right-4 size-36 text-white/25 transition-transform group-hover:scale-105" />
              <span className="relative inline-flex w-fit items-center gap-2 rounded-full bg-white px-4 py-1.5 font-display text-sm text-ink">
                {section.cta}
                <Icon d="m8 5 5 5-5 5" className="size-4" />
              </span>
            </NavButton>
          </li>
        ))}
      </ul>

      <section className="flex flex-col items-center gap-4">
        <h2 className="text-center text-lg text-ink">Atalhos para o dia a dia</h2>
        <ul className="flex flex-wrap justify-center gap-2">
          {shortcuts.map((shortcut) => (
            <li key={shortcut.label}>
              <NavButton
                action={goToScreenAction.bind(null, shortcut.screen)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 font-display text-sm text-ink ring-1 ring-gray-200 transition-colors hover:ring-brand"
              >
                <Icon d={shortcut.icon} className="size-4 text-brand" />
                {shortcut.label}
              </NavButton>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col items-start gap-3 rounded-3xl bg-brand-soft p-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold text-ink">Acesso controlado</h2>
          <p className="max-w-xl text-gray-600">
            Só usuários ativos entram no sistema. Desative um acesso a qualquer momento — as sessões dele são encerradas na hora.
          </p>
        </div>
        <NavButton action={goToScreenAction.bind(null, "usuarios")} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 font-display text-sm text-ink">
          Gerenciar usuários
          <Icon d="m8 5 5 5-5 5" className="size-4" />
        </NavButton>
      </section>
    </div>
  );
}
