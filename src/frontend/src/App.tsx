import { AnalysisResult } from "@/components/AnalysisResult";
import { type HistoryEntry, HistoryPanel } from "@/components/HistoryPanel";
import { UploadZone } from "@/components/UploadZone";
import { Toaster } from "@/components/ui/sonner";
import {
  type AnalysisResult as AnalysisResultType,
  analyzeImage,
} from "@/lib/analyzer";
import { Github, History, Scan, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

const STORAGE_KEY = "screenshot-detector-history";

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(entries: HistoryEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [preview, setPreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResultType | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [activeTab, setActiveTab] = useState<"analyze" | "history">("analyze");

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  const handleFileSelected = useCallback(
    async (file: File, imageEl: HTMLImageElement) => {
      const url = URL.createObjectURL(file);
      setPreview(url);
      setResult(null);
      setIsAnalyzing(true);

      try {
        const analysis = await analyzeImage(file, imageEl);
        setResult(analysis);

        // Create thumbnail
        const canvas = document.createElement("canvas");
        canvas.width = 120;
        canvas.height = 120;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(imageEl, 0, 0, 120, 120);
        const thumbnail = canvas.toDataURL("image/jpeg", 0.6);

        const entry: HistoryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          filename: file.name,
          score: analysis.score,
          verdict: analysis.verdict,
          thumbnail,
          date: new Date().toLocaleString(),
          width: analysis.width,
          height: analysis.height,
        };

        setHistory((prev) => [entry, ...prev].slice(0, 50));

        const toastMsg =
          analysis.verdict === "LIKELY AUTHENTIC"
            ? `✓ Authentic — Score: ${analysis.score}/100`
            : analysis.verdict === "SUSPICIOUS"
              ? `⚠ Suspicious — Score: ${analysis.score}/100`
              : `✗ Likely Fake — Score: ${analysis.score}/100`;

        if (analysis.verdict === "LIKELY AUTHENTIC") toast.success(toastMsg);
        else if (analysis.verdict === "SUSPICIOUS") toast.warning(toastMsg);
        else toast.error(toastMsg);
      } catch (err) {
        toast.error("Analysis failed. Please try another image.");
        console.error(err);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [],
  );

  const handleHistorySelect = useCallback((entry: HistoryEntry) => {
    setActiveTab("analyze");
    setPreview(entry.thumbnail);
    toast.info(`Viewing history: ${entry.filename}`);
  }, []);

  const handleHistoryDelete = useCallback((id: string) => {
    setHistory((prev) => prev.filter((e) => e.id !== id));
    toast.success("Entry removed from history");
  }, []);

  const handleReset = useCallback(() => {
    setPreview(null);
    setResult(null);
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Toaster theme="dark" />

      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-sm border-b border-border">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center">
              <Scan className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-mono font-bold text-lg text-foreground leading-none">
                SCREENSHOT<span className="text-primary">SCAN</span>
              </h1>
              <p className="text-xs text-muted-foreground font-mono">
                Forensic Authenticity Detector
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://github.com"
              target="_blank"
              rel="noopener noreferrer"
              className="w-8 h-8 flex items-center justify-center rounded text-muted-foreground hover:text-foreground transition-colors"
            >
              <Github className="w-4 h-4" />
            </a>
            <div className="h-4 w-px bg-border" />
            <ShieldCheck className="w-4 h-4 text-primary" />
            <span className="text-xs font-mono text-muted-foreground hidden sm:block">
              Client-side only
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
        {/* Tabs */}
        <div className="flex gap-1 mb-8 border-b border-border">
          {(["analyze", "history"] as const).map((tab) => (
            <button
              type="button"
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`
                relative px-4 py-2 font-mono text-sm uppercase tracking-wider transition-colors
                ${activeTab === tab ? "text-primary" : "text-muted-foreground hover:text-foreground"}
              `}
              data-ocid={`${tab}.tab`}
            >
              {tab === "analyze" ? (
                <span className="flex items-center gap-2">
                  <Scan className="w-3.5 h-3.5" />
                  Analyze
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <History className="w-3.5 h-3.5" />
                  History
                  {history.length > 0 && (
                    <span className="ml-1 text-xs bg-primary/20 text-primary rounded-full px-1.5 py-0.5 font-mono">
                      {history.length}
                    </span>
                  )}
                </span>
              )}
              {activeTab === tab && (
                <motion.div
                  layoutId="tab-indicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                />
              )}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {activeTab === "analyze" ? (
            <motion.div
              key="analyze"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            >
              {/* Left: Upload */}
              <section className="space-y-6">
                <div>
                  <h2 className="font-mono text-sm uppercase tracking-wider text-muted-foreground mb-1">
                    Upload Image
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Drag & drop or click to select a screenshot to analyze
                  </p>
                </div>
                <UploadZone
                  onFileSelected={handleFileSelected}
                  isAnalyzing={isAnalyzing}
                  preview={preview}
                />
                {(preview || result) && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-xs font-mono text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
                    data-ocid="analyze.secondary_button"
                  >
                    Clear & analyze another
                  </button>
                )}

                {/* How it works */}
                {!result && !isAnalyzing && (
                  <div className="border border-border rounded-lg p-4 space-y-3">
                    <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                      8 Forensic Checks
                    </h3>
                    <ul className="space-y-2">
                      {[
                        [
                          "Aspect Ratio",
                          "Validates dimensions against common screen formats",
                        ],
                        [
                          "File Size Ratio",
                          "Validates size-to-dimension compression ratio",
                        ],
                        [
                          "JPEG Artifacts",
                          "Detects re-compression and editing artifacts",
                        ],
                        [
                          "Clone Detection",
                          "Finds duplicate tile regions via hash matching",
                        ],
                        [
                          "Edge Consistency",
                          "Measures compositing inconsistencies",
                        ],
                        [
                          "Color Distribution",
                          "Checks for unnatural color distributions",
                        ],
                        [
                          "Noise Pattern",
                          "Detects AI-generated or synthetic noise patterns",
                        ],
                        [
                          "Text Sharpness",
                          "Checks text clarity for blurring or smoothing artifacts",
                        ],
                      ].map(([name, desc], idx) => (
                        <li
                          key={name}
                          className="flex items-start gap-2 text-xs"
                        >
                          <span className="text-primary/50 font-mono w-4 flex-shrink-0 text-right">
                            {idx + 1}.
                          </span>
                          <span>
                            <span className="font-mono font-medium text-foreground">
                              {name}
                            </span>
                            <span className="text-muted-foreground">
                              {" "}
                              — {desc}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* Right: Results */}
              <section className="space-y-6">
                <div>
                  <h2 className="font-mono text-sm uppercase tracking-wider text-muted-foreground mb-1">
                    Analysis Results
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Forensic findings will appear here after upload
                  </p>
                </div>

                <AnimatePresence mode="wait">
                  {isAnalyzing && (
                    <motion.div
                      key="loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="border border-border rounded-lg p-8 text-center"
                      data-ocid="result.loading_state"
                    >
                      <div className="w-12 h-12 rounded-full border-2 border-primary/20 border-t-primary animate-spin mx-auto mb-4" />
                      <p className="font-mono text-sm text-primary">
                        Running 8-check forensic analysis...
                      </p>
                      <p className="font-mono text-xs text-muted-foreground mt-1">
                        Checking artifacts, clones, noise & text sharpness
                      </p>
                    </motion.div>
                  )}

                  {!isAnalyzing && result && preview && (
                    <motion.div
                      key="result"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      <AnalysisResult result={result} imageUrl={preview} />
                    </motion.div>
                  )}

                  {!isAnalyzing && !result && (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="border border-dashed border-border rounded-lg p-12 text-center"
                      data-ocid="result.empty_state"
                    >
                      <Scan className="w-10 h-10 mx-auto mb-3 text-muted-foreground/40" />
                      <p className="font-mono text-sm text-muted-foreground">
                        Awaiting image upload
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          ) : (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
            >
              <HistoryPanel
                entries={history}
                onDelete={handleHistoryDelete}
                onSelect={handleHistorySelect}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-6 mt-8">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <p className="text-xs text-muted-foreground font-mono">
            © {new Date().getFullYear()}. Built with{" "}
            <span className="text-destructive">♥</span> using{" "}
            <a
              href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              caffeine.ai
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
