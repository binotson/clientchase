import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Button } from "@/components/ui/button";

/**
 * GET-form toolbar for search / filter / sort. Works without client JavaScript:
 * submitting updates the URL query, which the server page reads.
 */
export function ListToolbar({
  q,
  searchPlaceholder,
  filters,
}: {
  q: string;
  searchPlaceholder: string;
  filters: { name: string; label: string; value: string; options: { value: string; label: string }[] }[];
}) {
  return (
    <form method="get" className="flex flex-col gap-2 border-b p-3 sm:flex-row sm:items-center sm:p-4" role="search">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input name="q" defaultValue={q} placeholder={searchPlaceholder} className="pl-9" aria-label="Search" />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:flex">
        {filters.map((f) => (
          <NativeSelect key={f.name} name={f.name} defaultValue={f.value} aria-label={f.label} className="sm:w-44">
            {f.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        ))}
        <Button type="submit" variant="secondary" className="col-span-2 sm:col-span-1">
          Apply
        </Button>
      </div>
    </form>
  );
}
