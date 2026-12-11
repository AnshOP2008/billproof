/** Loads the sample trip from public/samples into the same intake path as a drop. */
import { z } from "zod";
import { addFiles } from "@/features/intake/add-files";
import { enqueueReceipts } from "@/features/intake/queue";

const manifestSchema = z.array(
  z.object({ file: z.string().regex(/^[\w-]+\.jpg$/), judgeTest: z.number(), note: z.string() }),
);

export async function loadSampleTrip(reportCurrency: string): Promise<number> {
  const manifest = manifestSchema.parse(await (await fetch("/samples/manifest.json")).json());
  const files = await Promise.all(
    manifest.map(async (entry) => {
      const blob = await (await fetch(`/samples/${entry.file}`)).blob();
      return new File([blob], entry.file, { type: "image/jpeg" });
    }),
  );
  const ids = await addFiles(files);
  enqueueReceipts(ids, reportCurrency);
  return ids.length;
}
