"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { Icon } from "@/components/ui/Icon";
import { NavButton } from "@/components/ui/NavButton";
import { formatCnpj } from "@/lib/companies/cnpj";
import type { CompanyChoice } from "@/lib/companies/repository";
import { matchesCompanySearch } from "@/lib/companies/search";
import { selectCompanyAction } from "../_actions/company";

// Client leaf: instant search over the companies already sent by the server
// (CNPJ, razão social, nome fantasia). Choosing still goes through the
// server action, which re-checks the global role.

export interface CompanyPickerProps {
  companies: CompanyChoice[];
  currentCompanyId: string | null;
  /** True when the server hit the limit (refine the search). */
  truncated: boolean;
}

export function CompanyPicker({ companies, currentCompanyId, truncated }: CompanyPickerProps) {
  const [term, setTerm] = useState("");
  const deferredTerm = useDeferredValue(term); // keeps typing smooth with many companies
  const visible = useMemo(
    () => companies.filter((company) => matchesCompanySearch(company, deferredTerm)),
    [companies, deferredTerm],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="relative max-w-xl">
        <label htmlFor="company-search" className="sr-only">
          Buscar empresa por CNPJ, razão social ou nome fantasia
        </label>
        <Icon d="M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm5-1 3.5 3.5" className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
        <input
          id="company-search"
          type="search"
          autoFocus
          autoComplete="off"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Buscar por CNPJ, razão social ou nome fantasia"
          className="block w-full rounded-full border-0 bg-white py-3 pl-12 pr-5 text-sm text-ink ring-1 ring-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand"
        />
      </div>
      <p className="text-sm text-gray-500" aria-live="polite">
        {term ? `${visible.length} de ${companies.length} empresas` : `${companies.length} empresas`}
        {truncated ? " — mostrando as primeiras; refine a busca no cadastro de empresas se não encontrar." : ""}
      </p>

      {visible.length === 0 ? (
        <div className="rounded-3xl bg-brand-soft px-6 py-10 text-center text-gray-500">
          Nenhuma empresa encontrada para &ldquo;{term}&rdquo;.
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((company) => {
            const current = company.id === currentCompanyId;
            return (
              <li key={company.id}>
                <NavButton
                  action={selectCompanyAction.bind(null, company.id)}
                  current={current}
                  className={`flex h-full w-full flex-col items-start gap-2 rounded-2xl bg-white p-5 text-left ring-1 transition-shadow hover:shadow-lg hover:shadow-gray-200/60 ${
                    current ? "ring-2 ring-brand" : "ring-gray-100"
                  }`}
                >
                  <span className="font-display text-base font-semibold text-ink">{company.name}</span>
                  {company.tradeName && company.tradeName !== company.legalName ? (
                    <span className="text-sm text-gray-500">{company.legalName}</span>
                  ) : null}
                  <span className="text-sm text-gray-500">
                    {formatCnpj(company.cnpj)} · {company.city}/{company.state}
                  </span>
                  <span className="mt-auto flex gap-1.5">
                    {company.active ? <Chip tone="success">Ativa</Chip> : <Chip>Inativa</Chip>}
                    {current ? <Chip tone="brand">Selecionada</Chip> : null}
                  </span>
                </NavButton>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
