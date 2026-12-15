"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { isFirsthand, linkRuleProblems } from "@/lib/rubric";
import { AVAILABILITY, CLEARED_LABEL, EVIDENCE_KINDS, INDUSTRIES, SPECIALTIES, type EvidenceKind } from "@/lib/taxonomy";

/**
 * The application form. Netlify Forms registers "apply" from the static
 * public/__forms.html (keep its field names in sync with this file).
 * With JavaScript we validate the link rule and POST to that file; without
 * it, the browser posts straight to /apply/thanks/ and Netlify still
 * captures the submission via the form-name field.
 */

export const FORM_NAME = "apply";
const MIN_ROWS = 2;
const MAX_ROWS = 5;
const START_ROWS = 3;

type Row = { key: number; url: string; role: string; kind: EvidenceKind | ""; live: boolean; cleared: boolean };
const emptyRow = (key: number): Row => ({ key, url: "", role: "", kind: "", live: false, cleared: false });

const field =
  "mt-1.5 block w-full rounded-md border border-input bg-transparent px-3 py-2 text-base text-foreground shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm";
const label = "block text-sm font-medium";
const hint = "mt-1 text-sm text-muted-foreground";

function Fieldset({ legend, note, children }: { legend: string; note?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-6 border-t border-border py-10 lg:grid-cols-12">
      <legend className="sr-only">{legend}</legend>
      <div aria-hidden="true" className="lg:col-span-4">
        <p className="font-display text-2xl tracking-tight">{legend}</p>
        {note && <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">{note}</p>}
      </div>
      <div className="space-y-6 lg:col-span-8">{children}</div>
    </fieldset>
  );
}

export function ApplyForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: START_ROWS }, (_, i) => emptyRow(i)));
  const [nextKey, setNextKey] = useState(START_ROWS);
  const [otherChecked, setOtherChecked] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "sending" | "failed">("idle");

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const filled = rows.filter((r) => r.url.trim() !== "");

  function validate(form: HTMLFormElement): string[] {
    const problems: string[] = [];
    const data = new FormData(form);
    if (data.getAll("specialties").length === 0 && !String(data.get("specialties_other") ?? "").trim()) {
      problems.push("Pick at least one specialty.");
    }
    if (data.getAll("industries").length === 0) problems.push("Pick at least one industry.");

    for (const [i, r] of filled.entries()) {
      if (!r.role.trim()) problems.push(`Evidence link ${i + 1}: add a one-line note on your role.`);
      if (!r.kind) problems.push(`Evidence link ${i + 1}: choose what kind of evidence it is.`);
    }
    problems.push(
      ...linkRuleProblems(filled.map((r) => ({ kind: r.kind || "shipped", isLive: r.live }))),
    );
    return problems;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    // Native constraint validation first (required fields, email, URL formats).
    if (!form.reportValidity()) return;

    const problems = validate(form);
    setErrors(problems);
    if (problems.length) {
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setStatus("sending");
    const data = new FormData(form);
    // Flatten checkbox groups to one readable value each for the Netlify inbox.
    const body = new URLSearchParams();
    for (const [k, v] of data.entries()) {
      if (k === "specialties" || k === "industries") continue;
      body.append(k, String(v));
    }
    body.set("specialties", data.getAll("specialties").join(", "));
    body.set("industries", data.getAll("industries").join(", "));

    try {
      const res = await fetch("/__forms.html", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.push("/apply/thanks/");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <form
      ref={formRef}
      name={FORM_NAME}
      method="POST"
      action="/apply/thanks/"
      onSubmit={onSubmit}
      noValidate={false}
      className="mt-4"
    >
      <input type="hidden" name="form-name" value={FORM_NAME} />
      {/* Honeypot: humans never see or fill this. */}
      <p hidden>
        <label>
          Don’t fill this out: <input name="bot-field" tabIndex={-1} autoComplete="off" />
        </label>
      </p>

      <Fieldset legend="About you" note="This becomes the top of your profile if you’re admitted.">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor={`${uid}-name`} className={label}>
              Name
            </label>
            <input id={`${uid}-name`} name="name" required autoComplete="name" className={field} />
          </div>
          <div>
            <label htmlFor={`${uid}-email`} className={label}>
              Email
            </label>
            <input
              id={`${uid}-email`}
              name="email"
              type="email"
              required
              autoComplete="email"
              className={field}
            />
            <p className={hint}>For the decision only. Never shown.</p>
          </div>
        </div>
        <div>
          <label htmlFor={`${uid}-headline`} className={label}>
            Headline
          </label>
          <input
            id={`${uid}-headline`}
            name="headline"
            required
            maxLength={140}
            placeholder="e.g. Design systems for a regulated asset manager"
            className={field}
          />
          <p className={hint}>One line, up to 140 characters.</p>
        </div>
        <div>
          <label htmlFor={`${uid}-location`} className={label}>
            Location
          </label>
          <input
            id={`${uid}-location`}
            name="location"
            required
            placeholder="City, state"
            autoComplete="address-level2"
            className={field}
          />
        </div>
        <div>
          <label htmlFor={`${uid}-linkedin`} className={label}>
            LinkedIn
          </label>
          <input
            id={`${uid}-linkedin`}
            name="linkedin"
            type="url"
            required
            pattern={"https://(www\\.)?linkedin\\.com/in/.+"}
            placeholder="https://www.linkedin.com/in/your-name"
            className={field}
          />
          <p className={hint}>Your profile photo and role history come from here when we build your listing.</p>
        </div>
      </Fieldset>

      <Fieldset legend="Your work">
        <fieldset>
          <legend className={label}>Specialties</legend>
          <div className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-3">
            {SPECIALTIES.map((s) => (
              <label key={s} className="flex items-center gap-2.5 text-[0.95rem]">
                <input type="checkbox" name="specialties" value={s} className="size-4 accent-ledger" />
                {s}
              </label>
            ))}
            <label className="flex items-center gap-2.5 text-[0.95rem]">
              <input
                type="checkbox"
                checked={otherChecked}
                onChange={(e) => setOtherChecked(e.target.checked)}
                className="size-4 accent-ledger"
              />
              Other
            </label>
          </div>
          {otherChecked && (
            <div className="mt-4">
              <label htmlFor={`${uid}-other`} className={label}>
                Other specialty
              </label>
              <input id={`${uid}-other`} name="specialties_other" required className={field} />
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend className={label}>Industries you’ve shipped in</legend>
          <div className="mt-3 grid gap-x-6 gap-y-2.5 sm:grid-cols-3">
            {INDUSTRIES.map((s) => (
              <label key={s} className="flex items-center gap-2.5 text-[0.95rem]">
                <input type="checkbox" name="industries" value={s} className="size-4 accent-ledger" />
                {s}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={label}>Availability</legend>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2.5">
            {AVAILABILITY.map((a) => (
              <label key={a} className="flex items-center gap-2.5 text-[0.95rem]">
                <input
                  type="radio"
                  name="availability"
                  value={a}
                  required
                  className="size-4 accent-ledger"
                />
                {a}
              </label>
            ))}
          </div>
        </fieldset>
      </Fieldset>

      <Fieldset
        legend="Evidence"
        note="2–5 links. At least one live, and at least one live product or system in use — or three links if all are shipped work."
      >
        <ol className="space-y-5">
          {rows.map((r, i) => (
            <li key={r.key} className="rounded-xl border bg-card p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-4">
                <p className="text-small text-muted-foreground">Link {i + 1}</p>
                {rows.length > MIN_ROWS && (
                  <button
                    type="button"
                    onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                    className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
                  >
                    Remove<span className="sr-only"> link {i + 1}</span>
                  </button>
                )}
              </div>
              <div className="mt-3 grid gap-4">
                <div>
                  <label htmlFor={`${uid}-u${r.key}`} className={label}>
                    URL
                  </label>
                  <input
                    id={`${uid}-u${r.key}`}
                    name={`evidence_${i + 1}_url`}
                    type="url"
                    required={i < MIN_ROWS}
                    placeholder="https://"
                    value={r.url}
                    onChange={(e) => update(r.key, { url: e.target.value })}
                    className={field}
                  />
                </div>
                <div>
                  <label htmlFor={`${uid}-r${r.key}`} className={label}>
                    Your role, in one line
                  </label>
                  <input
                    id={`${uid}-r${r.key}`}
                    name={`evidence_${i + 1}_role`}
                    maxLength={200}
                    required={i < MIN_ROWS}
                    placeholder="e.g. Led design and front-end build of the component library"
                    value={r.role}
                    onChange={(e) => update(r.key, { role: e.target.value })}
                    className={field}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <div>
                    <label htmlFor={`${uid}-t${r.key}`} className={label}>
                      Kind of evidence
                    </label>
                    <select
                      id={`${uid}-t${r.key}`}
                      name={`evidence_${i + 1}_kind`}
                      required={i < MIN_ROWS}
                      value={r.kind}
                      onChange={(e) => update(r.key, { kind: e.target.value as EvidenceKind | "" })}
                      className={field}
                    >
                      <option value="">Choose…</option>
                      {(Object.keys(EVIDENCE_KINDS) as EvidenceKind[]).map((k) => (
                        <option key={k} value={k}>
                          {EVIDENCE_KINDS[k].label} — {EVIDENCE_KINDS[k].blurb}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 pb-2.5">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        name={`evidence_${i + 1}_live`}
                        value="yes"
                        checked={r.live}
                        onChange={(e) => update(r.key, { live: e.target.checked })}
                        className="size-4 accent-ledger"
                      />
                      Live today
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        name={`evidence_${i + 1}_cleared`}
                        value="yes"
                        checked={r.cleared}
                        onChange={(e) => update(r.key, { cleared: e.target.checked })}
                        className="size-4 accent-ledger"
                      />
                      {CLEARED_LABEL} (passed compliance or legal review)
                    </label>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ol>
        {rows.length < MAX_ROWS && (
          <button
            type="button"
            onClick={() => {
              setRows((rs) => [...rs, emptyRow(nextKey)]);
              setNextKey((k) => k + 1);
            }}
            className="rounded-md border px-4 py-2 text-sm hover:bg-accent"
          >
            + Add another link
          </button>
        )}
        <p className="text-small text-muted-foreground tabular" aria-live="polite">
          {filled.length} of {MAX_ROWS} links filled · {filled.filter((r) => r.live).length} live ·{" "}
          {filled.filter((r) => r.kind && isFirsthand(r.kind)).length} live product or system
        </p>
      </Fieldset>

      <div className="border-t border-border py-10">
        {errors.length > 0 && (
          <div
            ref={errorRef}
            tabIndex={-1}
            role="alert"
            className="mb-6 border border-alert bg-white/60 p-4 text-sm"
          >
            <p className="font-medium text-alert">Before you send, fix these:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        {status === "failed" && (
          <p role="alert" className="mb-6 border border-alert bg-white/60 p-4 text-sm">
            Your application didn’t send. Check your connection and try again — nothing you entered was lost.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="submit"
            disabled={status === "sending"}
            className="inline-flex items-center gap-2 bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-ledger disabled:opacity-60"
          >
            {status === "sending" ? "Sending…" : "Send application"}
          </button>
          <p className="text-sm text-muted-foreground">A decision within 14 days, citing the rubric line it rests on.</p>
        </div>
      </div>
    </form>
  );
}
