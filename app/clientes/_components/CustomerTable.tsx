import Link from "next/link";
import type { Customer } from "@/lib/customers/repository";
import { formatPhone } from "@/lib/customers/format";
import { DeleteCustomerButton } from "./DeleteCustomerButton";

export interface CustomerTableProps {
  customers: Customer[];
}

export function CustomerTable({ customers }: CustomerTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
      <table className="min-w-full divide-y divide-zinc-200 text-sm">
        <thead className="bg-zinc-50 text-left text-xs font-semibold uppercase tracking-wide text-zinc-600">
          <tr>
            <th scope="col" className="px-4 py-3">Nome</th>
            <th scope="col" className="px-4 py-3">E-mail</th>
            <th scope="col" className="px-4 py-3">Telefone</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100">
          {customers.map((customer) => (
            <tr key={customer.id} className="hover:bg-zinc-50">
              <td className="px-4 py-3 font-medium text-zinc-900">{customer.name}</td>
              <td className="px-4 py-3 text-zinc-700">{customer.email}</td>
              <td className="whitespace-nowrap px-4 py-3 text-zinc-700">
                {formatPhone(customer.phone) || <span className="text-zinc-400">—</span>}
              </td>
              <td className="px-4 py-3">
                {customer.active ? (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                    Ativo
                  </span>
                ) : (
                  <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-700">
                    Inativo
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-start justify-end gap-4">
                  <Link
                    href={`/clientes/${customer.id}/editar`}
                    className="text-sm font-medium text-zinc-900 underline-offset-2 hover:underline"
                  >
                    Editar
                  </Link>
                  <DeleteCustomerButton id={customer.id} name={customer.name} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
