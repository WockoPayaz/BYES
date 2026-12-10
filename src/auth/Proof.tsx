import { useEffect, useRef, useState } from "react";
import { Camera, FileImage } from "lucide-react";
import { compress, proofRequest, type Member } from "./registration";

export class DraftChanged extends Error {
  constructor() {
    super(
      "The saved draft changed. Check the current document before selecting another photo.",
    );
  }
}

export function Proof({
  member,
  index,
  revision,
  locked,
  enqueue,
  stagePhoto,
}: {
  member: Member;
  index: number;
  revision: number;
  locked: boolean;
  enqueue: (
    id: string,
    kind: string | null,
    write: (revision: number) => Promise<unknown>,
  ) => Promise<void>;
  stagePhoto: (active: boolean) => void;
}) {
  const [kind, setKind] = useState(member.kind || "B-form");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [savedPhoto, setSavedPhoto] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [stage, setStage] = useState("");
  const [progress, setProgress] = useState(0);
  const shown = photo || savedPhoto;
  useEffect(() => {
    if (!shown) {
      setUrl("");
      return;
    }
    const u = URL.createObjectURL(shown);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [shown]);
  const running = useRef(false);
  async function run(label: string, action: () => Promise<void>) {
    setError("");
    if (running.current) return;
    running.current = true;
    stagePhoto(true);
    let failed = false;
    setStage(label);
    try {
      await action();
    } catch (e) {
      if (e instanceof DraftChanged) setPhoto(null);
      failed = true;
      setError(
        e instanceof Error ? e.message : "Please retry the document request.",
      );
    } finally {
      setStage("");
      running.current = false;
      if (!failed || (label !== "Uploading" && label !== "Preparing photo"))
        stagePhoto(false);
    }
  }
  async function upload(blob: Blob) {
    setPhoto(blob);
    setSavedPhoto(null);
    setStage("Waiting to upload");
    await enqueue(member.id, kind, async (current) => {
      setProgress(0);
      setStage("Uploading");
      return proofRequest(
        "upload",
        member.id,
        current,
        kind,
        blob,
        setProgress,
      );
    });
    setPhoto(null);
  }
  function choose(file?: File) {
    if (!file) return;
    void run("Preparing photo", async () => {
      setPhoto(null);
      await upload(await compress(file));
    });
  }
  return (
    <fieldset className="proof" disabled={locked || !!stage}>
      <legend>
        {index + 1}. {member.name || "Participant"}
      </legend>
      <p role="status" className="proof-status">
        {stage
          ? "Please wait"
          : photo
            ? "Upload unconfirmed"
            : member.kind
              ? "✓ " + member.kind + " saved securely"
              : "Document needed"}
      </p>
      <label>
        Document type
        <select
          disabled={!!photo}
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option>B-form</option>
          <option>CNIC</option>
          <option value="passport">Passport</option>
        </select>
      </label>
      <div className="file-actions">
        <label className="file-control">
          <FileImage size={17} />
          {member.kind ? "Choose replacement" : "Choose photo"}
          <input
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <label className="file-control">
          <Camera size={17} />
          Use camera
          <input
            type="file"
            capture="environment"
            accept="image/jpeg,image/png"
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {url && (
        <img
          className="proof-preview"
          src={url}
          alt={
            photo
              ? "Selected document for readability check"
              : "Saved verification document"
          }
        />
      )}
      {photo && !stage && (
        <>
          <p>
            This photo has not been saved. Retry the upload or discard the selection to return to the last saved document.
          </p>
          <div className="file-actions">
            <button
              type="button"
              onClick={() => void run("Uploading", () => upload(photo))}
            >
              Retry upload
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setPhoto(null);
                setKind(member.kind || kind);
                stagePhoto(false);
                setError("");
              }}
            >
              Discard photo
            </button>
          </div>
        </>
      )}
      {member.kind && !photo && (
        <div className="file-actions">
          <button
            type="button"
            className="quiet"
            onClick={() =>
              savedPhoto
                ? setSavedPhoto(null)
                : void run("Opening preview", async () => {
                    setSavedPhoto(
                      (await proofRequest(
                        "preview",
                        member.id,
                        revision,
                      )) as Blob,
                    );
                  })
            }
          >
            {savedPhoto ? "Hide preview" : "Preview saved photo"}
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => {
              if (window.confirm("Remove this participant’s saved document?"))
                void run("Removing", async () => {
                  await enqueue(member.id, null, (current) =>
                    proofRequest("remove", member.id, current),
                  );
                  setSavedPhoto(null);
                });
            }}
          >
            Remove document
          </button>
        </div>
      )}
      {stage && (
        <p role="status">
          {stage}
          {stage === "Uploading"
            ? progress === 100
              ? " · verifying image"
              : " · " + progress + "%"
            : "…"}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {error && !photo && (
        <button
          type="button"
          onClick={() => {
            setError("");
            stagePhoto(false);
            setKind(member.kind || kind);
          }}
        >
          Dismiss
        </button>
      )}
    </fieldset>
  );
}
