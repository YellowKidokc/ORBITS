import { useRef, useState } from "react";
import { toast } from "sonner";
import { hashSource } from "@contracts/record";

export function RecordImport() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState("");
  async function load(file: File) {
    try {
      const raw = await file.text();
      const record = JSON.parse(raw);
      if (
        record.schema !== "orbits.record.v1" ||
        typeof record.source?.text !== "string" ||
        (await hashSource(record.source.text)) !==
          record.reference_points?.sha256 ||
        !Array.isArray(record.cases)
      )
        throw Error();
      setPreview(
        [
          record.source.title,
          record.cases.length + " proposed cases · local preview",
          ...record.cases.map((c: { claim: string }) => c.claim),
          record.source.text,
        ].join("\n\n")
      );
      dialog.current?.showModal();
    } catch {
      toast.error("Invalid record or source hash mismatch.");
    }
  }
  return (
    <>
      <label className="topbar-button">
        Open record
        <input
          hidden
          type="file"
          accept=".json"
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) void load(f);
            e.target.value = "";
          }}
        />
      </label>
      <dialog
        ref={dialog}
        style={{
          margin: "auto",
          padding: "2rem",
          maxWidth: "70ch",
          maxHeight: "80vh",
        }}
      >
        <button onClick={() => dialog.current?.close()}>Close</button>
        <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
          {preview}
        </pre>
      </dialog>
    </>
  );
}
