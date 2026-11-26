import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { ClientForm } from "../client-form";

export const metadata = { title: "Add client" };

export default async function NewClientPage() {
  await requireUser();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add client" back={{ href: "/clients", label: "Clients" }} />
      <ClientForm cancelHref="/clients" />
    </div>
  );
}
