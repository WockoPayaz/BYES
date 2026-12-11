import {project,publishableKey} from "../accountConfig";
import type { Enums, Json } from "./database.types";
import { client } from "./config";

export type Member = {
  id: string;
  name: string;
  dob: string;
  institution: string;
  enrollment: string;
  grade: string;
  contact: string;
  kind: string | null;
};
export type Draft = { name: string; phone: string; members: Member[] };
export type Application = Draft & {
  team: string;
  code: string | null;
  state: Enums<"application_state">;
  submitted: string | null;
  total: number | null;
  revision: number;
  resumeStep?: number | null;
  timeline: { state: Enums<"application_state">; at: string }[];
};
export type Snapshot = {
  remaining?: number;
  needsApproval?: boolean;
  verification?: Record<string, string>;
  corrections?: { id: string; member: string | null; reason: string }[];
  notices?: {
    id: string;
    at: string;
    code: string;
    read?: string | null;
    title?: string | null;
    member: string | null;
    reason: string | null;
  }[];
  email: string;
  open: boolean;
  min: number;
  max: number;
  unit: number;
  application: Application | null;
};
export const emptyMember = (): Member => ({
  id: "",
  name: "",
  dob: "",
  institution: "",
  enrollment: "",
  grade: "",
  contact: "",
  kind: null,
});
export const editable = (app: Application) =>
  ["draft", "changes_required"].includes(app.state);
export const states = {
  draft: [
    "Draft",
    "Continue your application to submit it for eligibility review.",
  ],
  submitted: [
    "Submitted",
    "We received your application. No payment is due yet. Check here for updates.",
  ],
  under_review: [
    "Under eligibility review",
    "We’re checking each participant’s details and age document. No action is needed for now.",
  ],
  changes_required: [
    "Corrections requested",
    "Update the requested details, keep any correct documents and submit again.",
  ],
  awaiting_payment: [
    "Eligibility approved",
    "Payment due. Follow the bank instructions and send one combined payment for the whole team.",
  ],
  payment_submitted: [
    "Payment under review",
    "We’re checking your transfer. Please wait for confirmation before taking any further action.",
  ],
  payment_changes_required: [
    "Payment correction requested",
    "Check the payment instructions and resubmit the corrected transfer details.",
  ],
  confirmed: [
    "Registration confirmed",
    "Download your admission pass and present it to collect participant ID cards.",
  ],
  rejected: [
    "Application rejected",
    "The review has ended. Contact the organizer with your team ID if you have questions.",
  ],
  cancelled: [
    "Application cancelled",
    "Your application is closed and any reserved seats have been released.",
  ],
  waitlisted: [
    "On the waitlist",
    "Your team is waiting for enough places for the whole roster. Check here for updates.",
  ],
} satisfies Record<Enums<"application_state">, [string, string]>;

const messages: Record<string, string> = {
  "Correct the named participant only":
    "Change identity details only for participants named in your correction requests.",
  "Registration closed":
    "Registration is closed. Your last saved draft is available in the portal.",
  "Attempt limit reached": "You have used all four applications for this edition.",
  "Application changed": "Your application changed. Refresh your status to continue.",
  "Staff authorization required": "Contact the registration team for authorization to register again.",
  "Draft changed":
    "A newer version was saved. Reload the saved draft before editing again.",
  "Capacity reached":
    "There are too few places for this team. Your draft is saved.",
  "Incomplete or ineligible roster":
    "Check each birth date and document. Every member must meet the published age limit on the submission date.",
  "Member details incomplete": "Complete the required participant details.",
  "Team details incomplete":
    "Enter a team name and a valid leader contact number.",
  "Verified account required":
    "Sign in with your verified Google account to continue.",
};
export async function registration(
  action: string,
  expected?: number,
  payload?: Json,
) {
  const { data, error } = await client!.rpc("registration", {
    action,
    expected,
    payload,
  });
  if (error)
    throw new Error(
      messages[error.message] ||
        "Could not reach your application. Check your connection and retry.",
    );
  return data as unknown as Snapshot;
}
export function fields(d: Draft) {
  return {
    name: d.name,
    phone: d.phone,
    members: d.members.map((m) => ({
      name: m.name,
      dob: m.dob,
      institution: m.institution,
      enrollment: m.enrollment,
      grade: m.grade,
      contact: m.contact,
    })),
  };
}

export async function compress(file: File): Promise<Blob> {
  if (
    !["image/jpeg", "image/png"].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw new Error(
      "Choose a JPEG or PNG photo under 20 MB. Export HEIC photos as JPEG first.",
    );
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("This photo could not be opened. Try another JPEG or PNG.");
  });
  try {
    const ratio = Math.min(
      1,
      1900 / Math.max(image.width, image.height),
      Math.sqrt(3_000_000 / (image.width * image.height)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx)
      throw new Error("Photo processing is unavailable in this browser.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    let blob: Blob | null = null;
    for (const quality of [0.9, 0.82, 0.74]) {
      blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality),
      );
      if (blob && blob.size <= 512_000) break;
    }
    if (!blob || blob.size > 2 * 1024 * 1024)
      throw new Error("Crop this image closer to the document and try again.");
    return blob;
  } finally {
    image.close();
  }
}

export async function proofRequest(
  operation:
    | "upload"
    | "remove"
    | "preview"
    | "review-preview"
    | "receipt-upload"
    | "receipt-preview",
  member: string,
  revision: number,
  kind?: string,
  file?: Blob,
  progress?: (n: number) => void,
  headers: Record<string, string> = {},
): Promise<Blob | number | string> {
  const {
    data: { session },
  } = await client!.auth.getSession();
  if (!session)
    throw new Error(
      "Your session expired. Sign in to resume your saved draft.",
    );
  return new Promise((resolve, reject) => {
    const req = new XMLHttpRequest();
    req.open(
      "POST",
      project + "/functions/v1/registration-proof",
    );
    req.setRequestHeader("Authorization", "Bearer " + session.access_token);
    req.setRequestHeader(
      "apikey",
      publishableKey,
    );
    for (const [key, value] of Object.entries(headers))
      req.setRequestHeader(key, value);
    req.setRequestHeader("x-operation", operation);
    req.setRequestHeader("x-member", member);
    req.setRequestHeader("x-revision", String(revision));
    if (kind) req.setRequestHeader("x-document-type", kind);
    req.responseType = operation.endsWith("preview") ? "blob" : "json";
    req.timeout = 60_000;
    req.upload.onprogress = (e) => {
      if (e.lengthComputable)
        progress?.(Math.round((100 * e.loaded) / e.total));
    };
    req.onerror =
      req.ontimeout =
      req.onabort =
        () =>
          reject(
            new Error("Transfer interrupted. Check your connection and retry."),
          );
    req.onload = () => {
      if (req.status === 200) resolve(req.response);
      else
        reject(
          new Error(
            req.status === 401
              ? "Session expired. Sign in again."
              : req.status === 413
                ? "The upload exceeds 2 MiB. Crop the document and try again."
                : req.status === 503 && operation === "upload"
                  ? "Upload interrupted. Retry, or crop the photo and try a smaller image."
                  : req.status === 409
                    ? "The application changed or is closed. Reload the saved draft."
                    : req.status === 422
                      ? "The server could not verify this image. Choose another JPEG or PNG."
                      : "Document request failed. Retry or choose another image.",
          ),
        );
    };
    req.send(file || null);
  });
}
