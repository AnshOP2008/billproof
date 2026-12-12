"use client";
/**
 * "Drove for work?": a mileage entry. The person types the route, distance and rate per km or
 * mile; the total is distance × rate, worked out in code, and the row says so.
 */
import { useId, useState, type FormEvent } from "react";
import type { DistanceUnit, MileageInput } from "@/lib/pipeline/mileage";
import { localIsoDate } from "@/lib/shared/dates";
import { addMileage } from "./actions";

const INPUT_CLASS =
  "mt-1 w-full rounded-md border border-neutral-500 bg-white px-2 py-1.5 text-sm text-neutral-950 dark:bg-neutral-900 dark:text-neutral-50";

const FIELDS = [
  ["from", "Drove from"],
  ["to", "Drove to"],
  ["date", "Date (today if empty)"],
  ["distance", "Distance"],
  ["rate", "Rate per km or mile"],
] as const;

function text(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}

function formValues(form: HTMLFormElement, currency: string): MileageInput {
  const data = new FormData(form);
  const unit: DistanceUnit = text(data, "unit") === "mi" ? "mi" : "km";
  return {
    from: text(data, "from"),
    to: text(data, "to"),
    date: text(data, "date") || localIsoDate(new Date()),
    distance: text(data, "distance"),
    unit,
    rate: text(data, "rate"),
    currency,
  };
}

export function MileageForm({ reportCurrency }: { readonly reportCurrency: string }) {
  const id = useId();
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await addMileage(formValues(form, reportCurrency));
    if (result.ok) {
      form.reset();
      setMessage("Added. The total is distance × rate, worked out in code.");
    } else {
      setMessage(`Not added: ${result.error}.`);
    }
  }

  return (
    <details
      data-tour="mileage"
      className="rounded-xl border border-neutral-300 p-4 dark:border-neutral-700"
    >
      <summary className="cursor-pointer font-semibold">Drove for work? Add mileage</summary>
      <form onSubmit={(event) => void onSubmit(event)} className="mt-3 grid gap-2 sm:grid-cols-2">
        {FIELDS.map(([name, label]) => (
          <div key={name} className="text-sm font-medium">
            <label htmlFor={`${id}-${name}`}>
              {name === "rate" ? `${label} (${reportCurrency})` : label}
            </label>
            <input
              id={`${id}-${name}`}
              name={name}
              type={name === "date" ? "date" : "text"}
              inputMode={name === "distance" || name === "rate" ? "decimal" : undefined}
              autoComplete="off"
              className={INPUT_CLASS}
            />
          </div>
        ))}
        <div className="text-sm font-medium">
          <label htmlFor={`${id}-unit`}>Unit</label>
          <select id={`${id}-unit`} name="unit" className={INPUT_CLASS}>
            <option value="km">km</option>
            <option value="mi">miles</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" className="rounded-md border border-current px-3 py-1 font-medium">
            Add mileage
          </button>
          <p role="status" className="text-sm">
            {message}
          </p>
        </div>
      </form>
    </details>
  );
}
