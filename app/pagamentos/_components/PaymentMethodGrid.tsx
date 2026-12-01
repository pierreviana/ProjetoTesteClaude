import { Chip } from "@/components/ui/Chip";
import { Initials } from "@/components/ui/Initials";
import { ItemCard } from "@/components/ui/ItemCard";
import { PillLink } from "@/components/ui/PillLink";
import { givesChange, PAYMENT_KIND_LABELS } from "@/lib/payment-methods/kinds";
import type { PaymentMethod } from "@/lib/payment-methods/repository";
import { goToScreenAction } from "../../_actions/navigation";
import { DeletePaymentMethodButton } from "./DeletePaymentMethodButton";

export interface PaymentMethodGridProps {
  methods: PaymentMethod[];
}

export function PaymentMethodGrid({ methods }: PaymentMethodGridProps) {
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {methods.map((method) => (
        <li key={method.id} className="flex">
          <div className="flex w-full flex-col [&>article]:flex-1">
            <ItemCard
              title={method.name}
              description={PAYMENT_KIND_LABELS[method.kind]}
              media={<Initials name={method.name} />}
              details={[{ label: "Troco", value: givesChange(method.kind) ? "Calcula troco" : "Valor exato" }]}
              chips={method.active ? <Chip tone="success">Ativa</Chip> : <Chip>Inativa</Chip>}
              actions={
                <>
                  <PillLink action={goToScreenAction.bind(null, "pagamentos-editar", method.id)}>Editar</PillLink>
                  <DeletePaymentMethodButton id={method.id} name={method.name} />
                </>
              }
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
