import { MAX_ARGUMENTS } from "@contracts/paper";
import { splitSections } from "@contracts/record";
import { useRef, useState } from "react";
import { FileText, Globe2, LoaderCircle, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { MAX_SOURCE_CHARS } from "@contracts/orbits";
import { trpc } from "@/providers/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type IntakeTab = "paste" | "url" | "file";
type SourceKind = "paper" | "news" | "essay" | "web" | "story" | "report" | "other";

interface NewAnalysisDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStarted: (id: string) => void;
}

function fileTitle(name: string) {
  return name.replace(/\.(pdf|txt|md|markdown|html?)$/i, "").replace(/[-_]+/g, " ");
}

export function NewAnalysisDialog({ open, onOpenChange, onStarted }: NewAnalysisDialogProps) {
  const [tab, setTab] = useState<IntakeTab>("paste");
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<SourceKind>("paper");
  const [locator, setLocator] = useState("Pasted text");
  const [author, setAuthor] = useState("");
  const [publishedAt, setPublishedAt] = useState("");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [originalCharCount, setOriginalCharCount] = useState(0);
  const [truncated, setTruncated] = useState(false);
  const [error, setError] = useState("");
  const [readingFile, setReadingFile] = useState(false);
  const [modelId, setModelId] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const models = trpc.analysis.models.useQuery(undefined, { enabled: open, staleTime: 300_000 });

  const fetchUrl = trpc.source.fetchUrl.useMutation({
    onError: (mutationError) => setError(mutationError.message),
  });
  const parsePdf = trpc.source.parsePdf.useMutation({
    onError: (mutationError) => setError(mutationError.message),
  });
  const start = trpc.analysis.start.useMutation({
    onSuccess: ({ id }) => {
      toast.success("Paper added", { description: "Papers are scanned one at a time. If another is running, this one waits its turn." });
      onStarted(id);
      onOpenChange(false);
      setError("");
    },
    onError: (mutationError) => setError(mutationError.message),
  });

  const busy = fetchUrl.isPending || parsePdf.isPending || start.isPending || readingFile;

  function applySource(source: { title: string; text: string; locator: string; truncated: boolean; charCount: number }, sourceKind?: SourceKind) {
    setTitle(source.title);
    setText(source.text);
    setLocator(source.locator);
    setOriginalCharCount(source.charCount);
    setTruncated(source.truncated);
    if (sourceKind) setKind(sourceKind);
    setError("");
  }

  function updatePastedText(value: string) {
    setOriginalCharCount(value.length);
    setTruncated(value.length > MAX_SOURCE_CHARS);
    setText(value);
  }

  async function handleFetch() {
    if (!url.trim()) {
      setError("Enter a paper or article URL first.");
      return;
    }
    setError("");
    try {
      const source = await fetchUrl.mutateAsync({ url: url.trim() });
      applySource(source, "web");
      toast.success("Source imported", { description: `${source.charCount.toLocaleString()} characters read.` });
    } catch {
      // The mutation's onError keeps the message beside the URL field.
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError("");
    if (file.size > 12 * 1024 * 1024) {
      setError("Choose a file no larger than 12 MB.");
      return;
    }
    setReadingFile(true);
    try {
      if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("The PDF could not be read in this browser."));
          reader.readAsDataURL(file);
        });
        const source = await parsePdf.mutateAsync({ name: file.name, base64: dataUrl });
        applySource(source, "paper");
      } else if (/\.(txt|md|markdown|html?)$/i.test(file.name) || file.type.startsWith("text/")) {
        let raw = await file.text();
        if (/\.html?$/i.test(file.name) || file.type === "text/html") {
          const document = new DOMParser().parseFromString(raw, "text/html");
          document.querySelectorAll("script, style, nav, footer, svg, iframe").forEach((element) => element.remove());
          raw = (document.querySelector("article") || document.querySelector("main") || document.body).textContent || "";
        }
        applySource({
          title: fileTitle(file.name),
          text: raw,
          locator: `Uploaded file · ${file.name}`,
          charCount: raw.length,
          truncated: raw.length > MAX_SOURCE_CHARS,
        }, "paper");
      } else {
        setError("Use a PDF, TXT, MD, or HTML file.");
      }
    } catch (fileError) {
      setError(fileError instanceof Error ? fileError.message : "The file could not be imported.");
    } finally {
      setReadingFile(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function handleStart() {
    setError("");
    if (text.trim().length < 120) {
      setError("Add at least 120 characters of source text before running the battery.");
      return;
    }
    const finalTitle = title.trim() || "Untitled ORBITS analysis";
    start.mutate({
      title: finalTitle,
      kind,
      locator: locator.trim() || "Pasted text",
      author: author.trim() || "Not supplied",
      publishedAt: publishedAt.trim() || "Not supplied",
      text,
      originalCharCount: originalCharCount || text.trim().length,
      truncated,
      modelId: modelId || models.data?.defaultModelId,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="analysis-dialog" showCloseButton={false}>
        <DialogHeader className="analysis-dialog-head">
          <div>
            <DialogTitle>New ORBITS analysis</DialogTitle>
            <DialogDescription>{text ? `${splitSections(text).length * 4 + 2} to ${splitSections(text).length * 4 + 3 + MAX_ARGUMENTS * 4} planned calls, depending on how many arguments the paper makes.` : "The whole paper first, then each argument, then each section."}</DialogDescription>
          </div>
          <button className="icon-button" type="button" aria-label="Close new analysis" onClick={() => onOpenChange(false)}>
            <X size={19} />
          </button>
        </DialogHeader>

        <div className="intake-tabs" role="tablist" aria-label="Source intake method">
          {([
            ["paste", FileText, "Paste text"],
            ["url", Globe2, "Fetch URL"],
            ["file", Upload, "Upload file"],
          ] as const).map(([value, Icon, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              className={tab === value ? "active" : ""}
              onClick={() => { setTab(value); setError(""); }}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>

        <div className="analysis-dialog-body">
          {tab === "paste" && (
            <label className="field-label">
              Source text
              <textarea
                className="source-textarea"
                value={text}
                onChange={(event) => updatePastedText(event.target.value)}
                placeholder="Paste a paper, article, essay, transcript, or passage here…"
              />
            </label>
          )}

          {tab === "url" && (
            <div className="url-intake">
              <label className="field-label">
                Paper or article URL
                <div className="inline-field">
                  <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.org/paper" inputMode="url" />
                  <button className="secondary-button" type="button" onClick={handleFetch} disabled={busy}>
                    {fetchUrl.isPending ? <LoaderCircle className="spin" size={16} /> : <Globe2 size={16} />}
                    Fetch source
                  </button>
                </div>
              </label>
              <p className="field-note">Public web pages, text files, and PDFs up to 12 MB. Private-network addresses are blocked.</p>
            </div>
          )}

          {tab === "file" && (
            <div className="file-intake">
              <input
                ref={fileRef}
                className="sr-only"
                id="source-file"
                type="file"
                accept=".pdf,.txt,.md,.markdown,.html,.htm,text/plain,text/markdown,text/html,application/pdf"
                onChange={(event) => handleFile(event.target.files?.[0])}
              />
              <label htmlFor="source-file" className="file-drop">
                {readingFile || parsePdf.isPending ? <LoaderCircle className="spin" size={25} /> : <Upload size={25} />}
                <strong>{readingFile || parsePdf.isPending ? "Reading source…" : "Choose a source file"}</strong>
                <span>PDF, TXT, MD, or HTML · 12 MB maximum</span>
              </label>
            </div>
          )}

          {text && (
            <div className="source-ready">
              <div className="source-ready-head">
                <span>Source ready</span>
                <span>{(originalCharCount || text.length).toLocaleString()} characters</span>
              </div>
              {truncated && <p>Source exceeds {MAX_SOURCE_CHARS.toLocaleString()} characters. Split it before running.</p>}
              <div className="metadata-grid">
                <label className="field-label">
                  Working title
                  <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Untitled source" />
                </label>
                <label className="field-label">
                  Source type
                  <select value={kind} onChange={(event) => setKind(event.target.value as SourceKind)}>
                    <option value="paper">Research paper</option>
                    <option value="news">News article</option>
                    <option value="essay">Essay</option>
                    <option value="web">Web page</option>
                    <option value="story">Story / transcript</option>
                    <option value="report">Report</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="field-label">
                  Analysis model
                  <select value={modelId || models.data?.defaultModelId || ""} onChange={(event) => setModelId(event.target.value)} disabled={models.isLoading || !!models.error}>
                    {!models.data && <option value="">{models.isLoading ? "Discovering models…" : "Default available model"}</option>}
                    {models.data?.models.map((model) => (
                      <option key={model.id} value={model.id}>{model.displayName || model.id}{model.id === models.data.defaultModelId ? " · default" : ""}</option>
                    ))}
                  </select>
                </label>
                <label className="field-label">
                  Author <span>(optional)</span>
                  <input value={author} onChange={(event) => setAuthor(event.target.value)} placeholder="Not supplied" />
                </label>
                <label className="field-label">
                  Published <span>(optional)</span>
                  <input value={publishedAt} onChange={(event) => setPublishedAt(event.target.value)} placeholder="Date or venue" />
                </label>
              </div>
              <details className="source-preview">
                <summary>Review imported text</summary>
                <textarea className="source-textarea compact" value={text} onChange={(event) => updatePastedText(event.target.value)} aria-label="Imported source text" />
              </details>
            </div>
          )}

          {error && <div className="form-error" role="alert">{error}</div>}
        </div>

        <div className="analysis-dialog-foot">
          <p><strong>Full battery</strong> · source survey → ORBITS map → adversarial audit → executive verdict. AI calls consume the site owner’s quota; no automatic retries.</p>
          <button className="primary-button" type="button" onClick={handleStart} disabled={busy || truncated || text.trim().length < 120}>
            {start.isPending ? <LoaderCircle className="spin" size={17} /> : <span className="button-orbit">O</span>}
            Run analysis
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
