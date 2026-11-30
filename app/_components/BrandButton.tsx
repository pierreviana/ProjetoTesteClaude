import { BrandMark } from "@/components/ui/BrandMark";
import { NavButton } from "@/components/ui/NavButton";
import { getCurrentSession } from "@/lib/auth/current-user";
import { goToScreenAction } from "../_actions/navigation";

// Logged in: the wordmark goes to the home screen. Logged out: plain text.
export async function BrandButton() {
  if (!(await getCurrentSession())) return <BrandMark />;
  return (
    <NavButton action={goToScreenAction.bind(null, "home")} title="Ir para o início">
      <BrandMark />
    </NavButton>
  );
}
