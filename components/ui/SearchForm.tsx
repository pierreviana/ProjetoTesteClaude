import Form from "next/form";
import { Button } from "./Button";
import { Input } from "./Input";

// GET form: the query lives in the URL (?q=), so lists stay Server Components
// and search needs no client state. next/form adds soft navigation.

export interface SearchFormProps {
  /** List route to submit to, e.g. "/clientes". */
  action: string;
  label: string;
  query: string;
}

export function SearchForm({ action, label, query }: SearchFormProps) {
  return (
    <Form action={action} role="search" className="flex max-w-md gap-2">
      <label htmlFor="q" className="sr-only">
        {label}
      </label>
      <Input id="q" name="q" type="search" placeholder={label} defaultValue={query} />
      <Button type="submit" variant="secondary">
        Buscar
      </Button>
    </Form>
  );
}
