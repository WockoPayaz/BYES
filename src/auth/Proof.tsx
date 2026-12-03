import { useEffect, useState } from "react";
import { Camera, FileImage, Upload } from "lucide-react";
import { compress, proofRequest, type Member } from "./registration";

export function Proof({
  member,
  index,
  revision,
  locked,
  busy,
  refresh,
  stagePhoto,
}: {
  member: Member;
  index: number;
  revision: number;
  locked: boolean;
  busy: (active: boolean) => void;
  refresh: () => Promise<void>;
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
  async function run(label: string, action: () => Promise<void>) {
    setError("");
    busy(true);
    setStage(label);
    try {
      await action();
    } catch (e) {
      // A timeout can follow a committed replacement. Fetch the current
      // revision before a retry, keeping the selected image in this tab.
      if (label === "Uploading" || label === "Removing")
        await refresh().catch(() => {});
      setError(
        e instanceof Error ? e.message : "Please retry the document request.",
      );
    } finally {
      setStage("");
      busy(false);
    }
  }
  function choose(file?: File) {
    if (!file) return;
    void run("Preparing photo", async () => {
      setPhoto(await compress(file));
      stagePhoto(true);
      setSavedPhoto(null);
    });
  }
  return (
    <fieldset className="proof" disabled={locked}>
      <legend>
        {index + 1}. {member.name || "Participant"}
      </legend>
      <p className="proof-status">
        {member.kind ? member.kind + " saved" : "Document needed"}
      </p>
      <label>
        Document type
        <select value={kind} onChange={(e) => setKind(e.target.value)}>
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
      {photo && (
        <>
          <p>Check that the name and birth date are readable.</p>
          <div className="file-actions">
            <button
              type="button"
              onClick={() =>
                void run("Uploading", async () => {
                  setProgress(0);
                  await proofRequest(
                    "upload",
                    member.id,
                    revision,
                    kind,
                    photo,
                    setProgress,
                  );
                  await refresh();
                  setPhoto(null);
                  stagePhoto(false);
                  setSavedPhoto(null);
                })
              }
            >
              <Upload size={16} />
              {error ? "Retry upload" : "Upload photo"}
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                setPhoto(null);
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
                  await proofRequest("remove", member.id, revision);
                  await refresh();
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
    </fieldset>
  );
}
