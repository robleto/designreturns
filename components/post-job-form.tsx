"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EMPLOYMENT, SECTORS, SPECIALTIES, WORKPLACE } from "@/lib/taxonomy";
import { STATE_CODES, US_STATES } from "@/lib/us-states";

/**
 * Job submissions. Netlify Forms registers "post-job" from the static
 * public/__forms.html (keep field names in sync). Each one is reviewed and
 * turned into content/jobs/<slug>.json by hand.
 */
export const FORM_NAME = "post-job";

const field =
  "mt-1.5 block w-full rounded-md border border-input bg-transparent px-3 py-2 text-base text-foreground shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm";
const label = "block text-sm font-medium";
const hint = "mt-1 text-sm text-muted-foreground";

function Fieldset({ legend, note, children }: { legend: string; note?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-6 border-t py-10 lg:grid-cols-12">
      <legend className="sr-only">{legend}</legend>
      <div aria-hidden="true" className="lg:col-span-4">
        <p className="font-display text-h2">{legend}</p>
        {note && <p className="mt-2 max-w-xs text-sm text-muted-foreground">{note}</p>}
      </div>
      <div className="space-y-6 lg:col-span-8">{children}</div>
    </fieldset>
  );
}

export function PostJobForm() {
  const router = useRouter();
  const uid = useId();
  const errorRef = useRef<HTMLDivElement>(null);
  const [workplace, setWorkplace] = useState<string>(WORKPLACE[0]);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "sending" | "failed">("idle");
  const remote = workplace === "Remote (US)";

  function validate(data: FormData): string[] {
    const problems: string[] = [];
    const min = Number(data.get("salary_min"));
    const max = Number(data.get("salary_max"));
    if (!(min > 0 && max > 0)) problems.push("Add a pay range — every listing shows one.");
    else if (max < min) problems.push("The top of the pay range is below the bottom.");
    if (!remote && !data.get("state")) problems.push("Pick the state the role sits in.");
    if (data.getAll("specialties").length === 0) problems.push("Pick at least one specialty.");
    return problems;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const problems = validate(data);
    setErrors(problems);
    if (problems.length) {
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setStatus("sending");
    const body = new URLSearchParams();
    for (const [k, v] of data.entries()) if (k !== "specialties") body.append(k, String(v));
    body.set("specialties", data.getAll("specialties").join(", "));
    try {
      const res = await fetch("/__forms.html", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.push("/jobs/post/thanks/");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <form name={FORM_NAME} method="POST" action="/jobs/post/thanks/" onSubmit={onSubmit} className="mt-4">
      <input type="hidden" name="form-name" value={FORM_NAME} />
      <p hidden>
        <label>
          Don’t fill this out: <input name="bot-field" tabIndex={-1} autoComplete="off" />
        </label>
      </p>

      <Fieldset legend="The company" note="Banks, investment firms, insurers, fintechs — teams whose work ships through US regulation.">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-company`} className={label}>Company</label>
            <input id={`${uid}-company`} name="company" required autoComplete="organization" className={field} />
          </div>
          <div>
            <label htmlFor={`${uid}-company_url`} className={label}>Company website</label>
            <input id={`${uid}-company_url`} name="company_url" type="url" required placeholder="https://" className={field} />
          </div>
        </div>
        <div>
          <p className={label} id={`${uid}-sector`}>Sector</p>
          <div role="radiogroup" aria-labelledby={`${uid}-sector`} className="mt-2 flex flex-wrap gap-2">
            {SECTORS.map((s, i) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm has-checked:border-foreground has-checked:bg-accent">
                <input type="radio" name="sector" value={s.id} required defaultChecked={i === 0} className="sr-only" />
                <span className="size-2 rounded-full" style={{ background: `var(--sector-${s.id})` }} aria-hidden="true" />
                {s.label}
              </label>
            ))}
          </div>
        </div>
      </Fieldset>

      <Fieldset legend="The role" note="Pay range required. Listings run 60 days.">
        <div>
          <label htmlFor={`${uid}-title`} className={label}>Job title</label>
          <input id={`${uid}-title`} name="title" required maxLength={90} placeholder="e.g. Design Engineer, Design System" className={field} />
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-workplace`} className={label}>Workplace</label>
            <select id={`${uid}-workplace`} name="workplace" value={workplace} onChange={(e) => setWorkplace(e.target.value)} className={field}>
              {WORKPLACE.map((w) => <option key={w}>{w}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${uid}-employment`} className={label}>Type</label>
            <select id={`${uid}-employment`} name="employment" className={field}>
              {EMPLOYMENT.map((w) => <option key={w}>{w}</option>)}
            </select>
          </div>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-location`} className={label}>Location</label>
            <input id={`${uid}-location`} name="location" required placeholder={remote ? "Remote (US)" : "City, state"} className={field} />
          </div>
          <div>
            <label htmlFor={`${uid}-state`} className={label}>State {remote && <span className="font-normal text-muted-foreground">(optional)</span>}</label>
            <select id={`${uid}-state`} name="state" required={!remote} defaultValue="" className={field}>
              <option value="">{remote ? "None — fully remote" : "Choose a state"}</option>
              {STATE_CODES.map((c) => <option key={c} value={c}>{US_STATES[c].name}</option>)}
            </select>
            <p className={hint}>Pins the role on the map.</p>
          </div>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <label htmlFor={`${uid}-min`} className={label}>Pay from (USD)</label>
            <input id={`${uid}-min`} name="salary_min" type="number" min={1} required inputMode="numeric" placeholder="140000" className={field} />
          </div>
          <div>
            <label htmlFor={`${uid}-max`} className={label}>Pay to (USD)</label>
            <input id={`${uid}-max`} name="salary_max" type="number" min={1} required inputMode="numeric" placeholder="180000" className={field} />
          </div>
          <div>
            <label htmlFor={`${uid}-period`} className={label}>Per</label>
            <select id={`${uid}-period`} name="salary_period" className={field}>
              <option value="year">Year</option>
              <option value="hour">Hour</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor={`${uid}-summary`} className={label}>Summary</label>
          <textarea id={`${uid}-summary`} name="summary" required maxLength={280} rows={3} className={field} />
          <p className={hint}>Up to 280 characters: what the person will own.</p>
        </div>
        <div>
          <label htmlFor={`${uid}-compliance`} className={label}>
            What ships through review <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input id={`${uid}-compliance`} name="compliance_note" maxLength={200} placeholder="e.g. Fund fact sheets and disclosures, approved as components" className={field} />
        </div>
        <fieldset>
          <legend className={label}>Specialties</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {SPECIALTIES.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="specialties" value={s} className="size-4 accent-foreground" />
                {s}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor={`${uid}-apply`} className={label}>Where to apply</label>
          <input id={`${uid}-apply`} name="apply_url" type="url" required placeholder="https://… (your careers page or ATS link)" className={field} />
        </div>
      </Fieldset>

      <Fieldset legend="You" note="For questions about the listing only. Never shown.">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-name`} className={label}>Your name</label>
            <input id={`${uid}-name`} name="contact_name" required autoComplete="name" className={field} />
          </div>
          <div>
            <label htmlFor={`${uid}-email`} className={label}>Work email</label>
            <input id={`${uid}-email`} name="contact_email" type="email" required autoComplete="email" className={field} />
          </div>
        </div>
      </Fieldset>

      <div className="border-t py-10">
        {errors.length > 0 && (
          <div ref={errorRef} tabIndex={-1} role="alert" className="mb-6 rounded-xl border border-alert p-4 text-sm">
            <p className="font-medium text-alert">Before you send, fix these:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {errors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          </div>
        )}
        {status === "failed" && (
          <p role="alert" className="mb-6 rounded-xl border border-alert p-4 text-sm">
            The listing didn’t send. Check your connection and try again — nothing you entered was lost.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-5">
          <Button type="submit" size="lg" disabled={status === "sending"}>
            {status === "sending" ? "Sending…" : "Submit the listing"}
          </Button>
          <p className="text-sm text-muted-foreground">We review every listing by hand, usually within two business days.</p>
        </div>
      </div>
    </form>
  );
}
