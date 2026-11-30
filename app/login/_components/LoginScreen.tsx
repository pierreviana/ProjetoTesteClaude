import { LoginForm } from "./LoginForm";

// Shown by the single page ("/") whenever there is no valid session.
export function LoginScreen() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-8">
      <header className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">Entrar</h1>
        <p className="text-gray-500">Use seu e-mail e senha de usuário.</p>
      </header>
      {/* Peach frame around the white form card. */}
      <div className="rounded-3xl bg-brand-soft p-3">
        <div className="rounded-2xl bg-white p-6 sm:p-8">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
