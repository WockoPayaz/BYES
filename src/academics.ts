import { accountsEnabled, project, publishableKey } from "./accountConfig";
import type { Database } from "./auth/database.types";
import { useEffect, useState } from "react";

type Tables = Database["public"]["Tables"];
export type Resource = Tables["study_resources"]["Row"];
export type Session = Tables["itinerary_sessions"]["Row"];
// Keep the stored competition key compatible with existing guides and uploads.
export function displayCompetition(text: string) {
  return text.replace(/\b(?:CCX Trading:\s*)?Investomania\b/gi, "Tradesmania");
}
export const competitions = ["Investomania", "Marketing Madness", "CartCraft"];
export const categories: Record<string, string> = {
  guide: "Study guide",
  rules: "Competition rules",
  reference: "Reference link",
};
export const pdfBucket = "byes-study-pdfs";

type Catalog = { study_resources: Resource; itinerary_sessions: Session };
export function usePublished<K extends keyof Catalog>(table: K, order: string) {
  const [rows, setRows] = useState<Catalog[K][]>([]);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!accountsEnabled) return;
    const controller = new AbortController();
    async function load() {
      const response = await fetch(
        project +
          "/rest/v1/" +
          table +
          "?select=*&published=eq.true&order=" +
          order,
        {
          headers: { apikey: publishableKey },
          signal: controller.signal,
          cache: "no-store",
        },
      );
      if (!response.ok) throw Error();
      const items = await response.json();
      if (!controller.signal.aborted) {
        setRows(items);
        setError(false);
      }
    }
    load().catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [table, order, attempt]);
  return { rows, error, retry: () => setAttempt((n) => n + 1) };
}

export function savePdf(blob: Blob, title: string) {
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = title + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
export async function downloadPublished(row: Resource) {
  const response = await fetch(
    project +
      "/storage/v1/object/authenticated/" +
      pdfBucket +
      "/" +
      row.pdf_path,
    {
      headers: { apikey: publishableKey },
      cache: "no-store",
    },
  );
  if (!response.ok) throw Error("The PDF could not be downloaded.");
  savePdf(await response.blob(), displayCompetition(row.title));
}

// Optional end time in the existing staff-managed session type.
export function sessionType(value: string) {
  const match = /^(.*) · until ((?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  return { kind: match?.[1] ?? value, end: match?.[2] ?? "" };
}
