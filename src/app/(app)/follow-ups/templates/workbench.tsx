"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Check, Copy, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { FormMessage, SubmitButton } from "@/components/forms";
import { resetTemplate, updateTemplate } from "@/lib/server/actions/templates";
import { initialActionState, type ActionState } from "@/lib/validation";
import { renderTemplate, TEMPLATE_VARIABLES, type TemplateVariable } from "@/lib/templates";
import { cn } from "@/lib/utils";

type Template = { id: string; key: string; name: string; subject: string; body: string };
type Context = { id: string; label: string; vars: Partial<Record<TemplateVariable, string>> };

export function TemplateWorkbench({
  templates,
  contexts,
  initialContext,
  initialTemplateKey,
}: {
  templates: Template[];
  contexts: Context[];
  initialContext: string;
  initialTemplateKey?: string;
}) {
  const [selectedId, setSelectedId] = useState(() => templates.find((t) => t.key === initialTemplateKey)?.id ?? templates[0]?.id ?? "");
  const [contextId, setContextId] = useState(initialContext);
  const selected = templates.find((t) => t.id === selectedId);
  const context = contexts.find((c) => c.id === contextId) ?? contexts[0];

  if (!selected) return <p className="text-sm text-muted-foreground">No templates available.</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <nav aria-label="Templates" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
        {templates.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSelectedId(t.id)}
            className={cn(
              "shrink-0 rounded-md border px-3 py-2 text-left text-sm transition-colors lg:w-full",
              t.id === selectedId ? "border-primary/40 bg-accent font-medium text-accent-foreground" : "bg-card hover:bg-muted",
            )}
            aria-pressed={t.id === selectedId}
          >
            {t.name}
          </button>
        ))}
      </nav>
      {/* key resets the editor state when switching templates */}
      <Editor key={selected.id} template={selected} contexts={contexts} context={context} onContext={setContextId} />
    </div>
  );
}

function Editor({ template, contexts, context, onContext }: { template: Template; contexts: Context[]; context: Context; onContext: (id: string) => void }) {
  const [name, setName] = useState(template.name);
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [copied, setCopied] = useState<"" | "message" | "subject">("");
  const [saveState, saveAction] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await updateTemplate(prev, fd);
    if (result.ok) toast.success(result.message ?? "Template saved.");
    else if (result.message && !result.fieldErrors) toast.error(result.message);
    return result;
  }, initialActionState);
  const [, resetAction] = useActionState(async (prev: ActionState, fd: FormData) => {
    const result = await resetTemplate(prev, fd);
    if (result.ok && result.values) {
      setName(result.values.name ?? "");
      setSubject(result.values.subject ?? "");
      setBody(result.values.body ?? "");
      toast.success(result.message ?? "Template restored.");
    } else if (result.message) toast.error(result.message);
    return result;
  }, initialActionState);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const preview = useMemo(() => ({ subject: renderTemplate(subject, context.vars), body: renderTemplate(body, context.vars) }), [subject, body, context]);
  const dirty = name !== template.name || subject !== template.subject || body !== template.body;

  async function copy(text: string, what: "message" | "subject") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for browsers without async clipboard permission.
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(what);
    toast.success(what === "message" ? "Message copied — paste it into your email or WhatsApp." : "Subject copied.");
    setTimeout(() => setCopied(""), 2000);
  }

  function insertVariable(v: string) {
    const el = bodyRef.current;
    const token = `{{${v}}}`;
    if (!el) return setBody((b) => b + token);
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  const unresolved = Array.from(new Set(preview.body.match(/\{\{\s*[a-z_]+\s*\}\}/g) ?? []));

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Edit template</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={saveAction} className="space-y-4">
            <input type="hidden" name="id" value={template.id} />
            <div className="space-y-2">
              <Label htmlFor="t-name">Name</Label>
              <Input id="t-name" name="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-subject">Email subject</Label>
              <Input id="t-subject" name="subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="t-body">Message</Label>
              <Textarea id="t-body" name="body" ref={bodyRef} rows={12} value={body} onChange={(e) => setBody(e.target.value)} className="font-mono text-[13px]" />
            </div>
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">Insert variable</p>
              <div className="flex flex-wrap gap-1.5">
                {TEMPLATE_VARIABLES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => insertVariable(v)}
                    className="rounded border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  >
                    {`{{${v}}}`}
                  </button>
                ))}
              </div>
            </div>
            {!saveState.ok && saveState.fieldErrors ? <FormMessage state={saveState} /> : null}
            <div className="flex flex-wrap justify-end gap-2">
              <SubmitButton pendingLabel="Saving…" variant={dirty ? "default" : "secondary"}>
                Save template
              </SubmitButton>
            </div>
          </form>
          <form action={resetAction} className="mt-2 flex justify-end">
            <input type="hidden" name="id" value={template.id} />
            <SubmitButton variant="ghost" size="sm" pendingLabel="Restoring…">
              <RotateCcw /> Restore default wording
            </SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Preview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="t-context">Fill variables from</Label>
            <NativeSelect id="t-context" value={context.id} onChange={(e) => onContext(e.target.value)}>
              {contexts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
          </div>
          {preview.subject ? (
            <div className="rounded-lg border bg-muted/40 p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm">
                  <span className="text-muted-foreground">Subject: </span>
                  <span className="font-medium">{preview.subject}</span>
                </p>
                <Button type="button" size="sm" variant="ghost" onClick={() => copy(preview.subject, "subject")} aria-label="Copy subject">
                  {copied === "subject" ? <Check /> : <Copy />}
                </Button>
              </div>
            </div>
          ) : null}
          <div className="rounded-lg border bg-card p-4">
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap" data-testid="template-preview">
              {preview.body}
            </p>
          </div>
          {unresolved.length > 0 ? (
            <p className="text-xs text-amber-700 dark:text-warning">
              Still to fill in: {unresolved.join(", ")}. Choose a record above or edit the text after copying.
            </p>
          ) : null}
          <Button type="button" className="w-full" onClick={() => copy(preview.body, "message")}>
            {copied === "message" ? <Check /> : <Copy />} {copied === "message" ? "Copied" : "Copy message"}
          </Button>
          <p className="text-xs text-muted-foreground">Review the message, then paste it into your email or WhatsApp and send it yourself.</p>
        </CardContent>
      </Card>
    </div>
  );
}
