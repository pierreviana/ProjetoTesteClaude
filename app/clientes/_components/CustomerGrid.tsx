import { Chip } from "@/components/ui/Chip";
import { Initials } from "@/components/ui/Initials";
import { ItemCard } from "@/components/ui/ItemCard";
import { PillLink } from "@/components/ui/PillLink";
import type { Customer } from "@/lib/customers/repository";
import { formatPhone } from "@/lib/customers/format";
import { goToScreenAction } from "../../_actions/navigation";
import { DeleteCustomerButton } from "./DeleteCustomerButton";

export interface CustomerGridProps {
  customers: Customer[];
}

export function CustomerGrid({ customers }: CustomerGridProps) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {customers.map((customer) => (
        <li key={customer.id} className="flex">
          <div className="flex w-full flex-col [&>article]:flex-1">
            <ItemCard
              title={customer.name}
              description={customer.email}
              media={<Initials name={customer.name} />}
              details={[{ label: "Telefone", value: formatPhone(customer.phone) || "—" }]}
              chips={customer.active ? <Chip tone="success">Ativo</Chip> : <Chip>Inativo</Chip>}
              actions={
                <>
                  <PillLink action={goToScreenAction.bind(null, "clientes-editar", customer.id)}>Editar</PillLink>
                  <DeleteCustomerButton id={customer.id} name={customer.name} />
                </>
              }
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
