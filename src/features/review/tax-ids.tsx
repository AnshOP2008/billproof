/**
 * The tax registration numbers the OCR check found on a receipt, with whether each check digit
 * is right. A wrong one is also an audit note; this line shows the good ones too, so a person
 * can see the number was found and checked.
 */
import { useT } from "@/features/i18n/language";
import type { TaxId } from "@/lib/receipt/tax-id";

export function TaxIds({ ids }: { readonly ids: readonly TaxId[] | undefined }) {
  const t = useT();
  if (ids === undefined || ids.length === 0) {
    return null;
  }
  return (
    <ul className="space-y-1 text-sm" aria-label={t("taxId.list")}>
      {ids.map((id) => (
        <li key={id.value}>
          {id.kind === "GSTIN" ? "GSTIN" : t("taxId.vat")}{" "}
          <span className="font-mono">{id.value}</span>{" "}
          <span
            className={
              id.valid
                ? "font-medium text-green-800 dark:text-green-300"
                : "font-medium text-red-800 dark:text-red-300"
            }
          >
            {id.valid ? t("taxId.correct") : t("taxId.wrong")}
          </span>
        </li>
      ))}
    </ul>
  );
}
