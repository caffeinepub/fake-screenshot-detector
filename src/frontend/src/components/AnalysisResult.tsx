import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AnalysisResult as AnalysisResultType } from "@/lib/analyzer";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Shield,
  ShieldAlert,
  ShieldX,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

interface Props {
  result: AnalysisResultType;
  imageUrl: string;
}

function ScoreGauge({ score }: { score: number }) {
  const radius = 60;
  const stroke = 8;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const color =
    score >= 75
      ? "oklch(0.75 0.22 145)"
      : score >= 45
        ? "oklch(0.82 0.18 85)"
        : "oklch(0.62 0.22 25)";

  const glowClass =
    score >= 75 ? "glow-green" : score >= 45 ? "glow-yellow" : "glow-red";

  return (
    <div
      className={cn("relative w-40 h-40 mx-auto rounded-full", glowClass)}
      data-ocid="result.chart_point"
    >
      <svg
        className="w-full h-full -rotate-90"
        viewBox="0 0 144 144"
        role="img"
        aria-label={`Authenticity score: ${score} out of 100`}
      >
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="oklch(0.2 0.025 265)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          className="text-4xl font-mono font-bold"
          style={{ color }}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, duration: 0.4 }}
        >
          {score}
        </motion.span>
        <span className="text-xs font-mono text-muted-foreground uppercase tracking-widest">
          Score
        </span>
      </div>
    </div>
  );
}

function CheckProgressBar({ score }: { score: number }) {
  const barColor =
    score >= 75
      ? "oklch(0.75 0.22 145)"
      : score >= 50
        ? "oklch(0.82 0.18 85)"
        : "oklch(0.62 0.22 25)";
  return (
    <div className="mt-1.5 h-1 w-full rounded-full bg-border/60 overflow-hidden">
      <motion.div
        className="h-full rounded-full"
        style={{ backgroundColor: barColor }}
        initial={{ width: "0%" }}
        animate={{ width: `${score}%` }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      />
    </div>
  );
}

export function AnalysisResult({ result, imageUrl }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || result.flaggedRegions.length === 0) return;
    const img = new Image();
    img.src = imageUrl;
    img.onload = () => {
      const scale = Math.min(
        canvas.width / img.width,
        canvas.height / img.height,
      );
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const offsetX = (canvas.width - drawW) / 2;
      const offsetY = (canvas.height - drawH) / 2;

      const ctx = canvas.getContext("2d")!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

      for (const region of result.flaggedRegions) {
        const rx = offsetX + region.x * scale;
        const ry = offsetY + region.y * scale;
        const rw = region.w * scale;
        const rh = region.h * scale;
        ctx.strokeStyle =
          region.label === "Clone"
            ? "oklch(0.82 0.18 85)"
            : "oklch(0.62 0.22 25)";
        ctx.lineWidth = 2;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.fillStyle =
          region.label === "Clone"
            ? "oklch(0.82 0.18 85 / 0.15)"
            : "oklch(0.62 0.22 25 / 0.15)";
        ctx.fillRect(rx, ry, rw, rh);
        ctx.fillStyle =
          region.label === "Clone"
            ? "oklch(0.82 0.18 85)"
            : "oklch(0.62 0.22 25)";
        ctx.font = "bold 10px GeistMono, monospace";
        ctx.fillText(region.label, rx + 2, ry + 12);
      }
    };
  }, [result, imageUrl]);

  const verdictColor =
    result.verdict === "LIKELY AUTHENTIC"
      ? "text-success"
      : result.verdict === "SUSPICIOUS"
        ? "text-warning"
        : "text-destructive";

  const VerdictIcon =
    result.verdict === "LIKELY AUTHENTIC"
      ? Shield
      : result.verdict === "SUSPICIOUS"
        ? ShieldAlert
        : ShieldX;

  const passedChecks = result.checks.filter((c) => c.score >= 75).length;
  const suspiciousChecks = result.checks.filter(
    (c) => c.score >= 50 && c.score < 75,
  ).length;
  const failedChecks = result.checks.filter((c) => c.score < 50).length;

  const estimatedDevice =
    result.width > 1200
      ? "Desktop"
      : result.width < 500
        ? "Mobile"
        : "Tablet / Small Screen";

  const interpretationText =
    result.verdict === "LIKELY AUTHENTIC"
      ? "The image shows no significant signs of manipulation. The forensic checks found consistent compression patterns, no cloned regions, and natural noise characteristics."
      : result.verdict === "SUSPICIOUS"
        ? "Some checks raised concerns. The image may have been lightly edited, resaved multiple times, or captured under unusual conditions. Consider additional manual review."
        : "Multiple forensic checks failed. The image shows signs of editing, compositing, or artificial generation. Treat with caution.";

  const handleCopyReport = () => {
    const lines = [
      "SCREENSHOOTSCAN FORENSIC REPORT",
      "================================",
      `Verdict: ${result.verdict}`,
      `Score: ${result.score}/100`,
      `File: ${result.fileType} ${result.width}x${result.height}px ${(result.fileSize / 1024).toFixed(1)} KB`,
      `Analyzed: ${new Date().toLocaleString()}`,
      "",
      "FORENSIC CHECKS:",
      ...result.checks.map(
        (c) =>
          `[${c.passed ? "PASS" : "FAIL"}] ${c.name}: ${c.score}/100 — ${c.detail}`,
      ),
      "",
      "FINDINGS:",
      ...(result.findings.length > 0
        ? result.findings
        : ["No issues detected"]),
    ];
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      toast.success("Report copied to clipboard!");
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="space-y-6"
      data-ocid="result.panel"
    >
      {/* Score + Verdict */}
      <div className="bg-card border border-border rounded-lg p-6 relative">
        <Button
          variant="ghost"
          size="sm"
          className="absolute top-3 right-3 text-muted-foreground hover:text-foreground gap-1.5 font-mono text-xs"
          onClick={handleCopyReport}
          data-ocid="result.secondary_button"
        >
          <ClipboardCopy className="w-3.5 h-3.5" />
          Copy Report
        </Button>
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <ScoreGauge score={result.score} />
          <div className="flex-1 text-center sm:text-left space-y-3">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <VerdictIcon className={cn("w-6 h-6", verdictColor)} />
              <h2
                className={cn(
                  "text-2xl font-bold font-mono tracking-wide",
                  verdictColor,
                )}
              >
                {result.verdict}
              </h2>
            </div>
            <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
              <Badge
                variant="outline"
                className="font-mono text-xs border-border"
              >
                {result.width}×{result.height}px
              </Badge>
              <Badge
                variant="outline"
                className="font-mono text-xs border-border"
              >
                {(result.fileSize / 1024).toFixed(1)} KB
              </Badge>
              <Badge
                variant="outline"
                className="font-mono text-xs border-border"
              >
                {result.duration.toFixed(0)}ms
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Analysis completed across {result.checks.length} forensic checks
            </p>
          </div>
        </div>
      </div>

      {/* Confidence Breakdown */}
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground font-semibold">
          Confidence Breakdown
        </h3>
        <div className="grid grid-cols-3 gap-3">
          <div className="flex flex-col items-center gap-1 rounded-md border border-success/20 bg-success/5 py-3">
            <CheckCircle2 className="w-5 h-5 text-success" />
            <span className="text-2xl font-mono font-bold text-success">
              {passedChecks}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              Passed
            </span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-md border border-warning/20 bg-warning/5 py-3">
            <AlertTriangle className="w-5 h-5 text-warning" />
            <span className="text-2xl font-mono font-bold text-warning">
              {suspiciousChecks}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              Suspicious
            </span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-md border border-destructive/20 bg-destructive/5 py-3">
            <XCircle className="w-5 h-5 text-destructive" />
            <span className="text-2xl font-mono font-bold text-destructive">
              {failedChecks}
            </span>
            <span className="text-xs text-muted-foreground font-mono">
              Failed
            </span>
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-border/60 overflow-hidden">
          <motion.div
            className={cn(
              "h-full rounded-full",
              result.verdict === "LIKELY AUTHENTIC"
                ? "bg-success"
                : result.verdict === "SUSPICIOUS"
                  ? "bg-warning"
                  : "bg-destructive",
            )}
            initial={{ width: "0%" }}
            animate={{ width: `${result.score}%` }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        </div>
        <p className="text-xs text-muted-foreground font-mono text-center">
          Overall confidence: {result.score}/100
        </p>
      </div>

      {/* Image Metadata */}
      <div className="bg-card border border-border rounded-lg p-4 space-y-3">
        <h3 className="font-mono text-xs uppercase tracking-wider text-muted-foreground font-semibold">
          Image Metadata
        </h3>
        <div className="grid grid-cols-2 gap-x-6 gap-y-2">
          {[
            ["File Type", result.fileType || "Unknown"],
            ["Dimensions", `${result.width} × ${result.height} px`],
            ["File Size", `${(result.fileSize / 1024).toFixed(1)} KB`],
            ["Analysis Time", `${result.duration.toFixed(0)} ms`],
            [
              "Last Modified",
              result.lastModified
                ? new Date(result.lastModified).toLocaleDateString()
                : "Unknown",
            ],
            ["Estimated Device", estimatedDevice],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <span className="text-xs text-muted-foreground font-mono">
                {label}
              </span>
              <span className="text-sm font-mono text-foreground font-medium">
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Checks Breakdown */}
      <div
        className="bg-card border border-border rounded-lg overflow-hidden"
        data-ocid="result.table"
      >
        <div className="px-4 py-3 border-b border-border">
          <h3 className="font-mono text-sm font-semibold text-foreground uppercase tracking-wider">
            Forensic Checks
          </h3>
        </div>
        <div className="divide-y divide-border">
          {result.checks.map((check, i) => (
            <motion.div
              key={check.name}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
              className="px-4 py-3 flex items-start gap-3"
              data-ocid={`result.row.${i + 1}`}
            >
              {check.passed ? (
                <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-sm font-medium text-foreground">
                    {check.name}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    weight:{check.weight}%
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "font-mono text-xs ml-auto",
                      check.score >= 75
                        ? "border-success/50 text-success"
                        : check.score >= 50
                          ? "border-warning/50 text-warning"
                          : "border-destructive/50 text-destructive",
                    )}
                  >
                    {check.score}/100
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {check.description}
                </p>
                <p className="text-xs text-muted-foreground/70 mt-0.5 font-mono">
                  {check.detail}
                </p>
                <CheckProgressBar score={check.score} />
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Findings */}
      {result.findings.length > 0 && (
        <div className="bg-destructive/5 border border-destructive/30 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-destructive/20">
            <h3 className="font-mono text-sm font-semibold text-destructive uppercase tracking-wider flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Findings ({result.findings.length})
            </h3>
          </div>
          <ul className="divide-y divide-destructive/10">
            {result.findings.map((finding, i) => (
              <li
                key={finding}
                className="px-4 py-2.5 text-sm text-destructive/90 font-mono flex items-start gap-2"
                data-ocid={`result.item.${i + 1}`}
              >
                <span className="text-destructive/50 mt-0.5">›</span>
                {finding}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Interpretation Guide */}
      <details className="group bg-card border border-border rounded-lg overflow-hidden">
        <summary className="px-4 py-3 cursor-pointer font-mono text-sm font-semibold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors select-none flex items-center justify-between">
          <span>What does this mean?</span>
          <span className="font-mono text-xs text-muted-foreground/60 group-open:hidden">
            ▶ expand
          </span>
          <span className="font-mono text-xs text-muted-foreground/60 hidden group-open:inline">
            ▼ collapse
          </span>
        </summary>
        <div className="px-4 pb-4 pt-2 space-y-3 border-t border-border">
          <p className="text-sm text-foreground/90 leading-relaxed">
            {interpretationText}
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed border-l-2 border-border pl-3">
            <strong className="text-foreground/70">Note:</strong> This tool
            provides statistical signals, not absolute proof. Results should be
            used as one factor in a broader evaluation.
          </p>
        </div>
      </details>

      {/* Flagged Regions Canvas */}
      {result.flaggedRegions.length > 0 && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="font-mono text-sm font-semibold text-foreground uppercase tracking-wider">
              Flagged Regions
            </h3>
          </div>
          <div className="p-4">
            <canvas
              ref={canvasRef}
              width={600}
              height={400}
              className="w-full rounded border border-border bg-black/30"
              data-ocid="result.canvas_target"
            />
          </div>
        </div>
      )}
    </motion.div>
  );
}
