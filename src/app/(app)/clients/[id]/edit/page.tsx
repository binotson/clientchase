import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { requireUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { ClientForm } from "../../client-form";

export const metadata = { title: "Edit client" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const client = await prisma.client.findFirst({ where: { id, userId: user.id } });
  if (!client) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={`Edit ${client.name}`} back={{ href: `/clients/${client.id}`, label: client.name }} />
      <ClientForm client={client} cancelHref={`/clients/${client.id}`} />
    </div>
  );
}
