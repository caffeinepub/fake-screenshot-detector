import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Clock, Trash2, TrendingUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

export interface HistoryEntry {
  id: string;
  filename: string;
  score: number;
  verdict: "LIKELY AUTHENTIC" | "SUSPICIOUS" | "LIKELY FAKE";
  thumbnail: string;
  date: string;
  width: number;
  height: number;
}

interface Props {
  entries: HistoryEntry[];
  onDelete: (id: string) => void;
  onSelect: (entry: HistoryEntry) => void;
}

export function HistoryPanel({ entries, onDelete, onSelect }: Props) {
  if (entries.length === 0) {
    return (
      <div
        className="text-center py-12 text-muted-foreground"
        data-ocid="history.empty_state"
      >
        <TrendingUp className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p className="font-mono text-sm">No analysis history yet.</p>
        <p className="text-xs mt-1">Upload a screenshot to get started.</p>
      </div>
    );
  }

  const avgScore = Math.round(
    entries.reduce((sum, e) => sum + e.score, 0) / entries.length,
  );
  const authenticCount = entries.filter((e) => e.score >= 75).length;
  const suspiciousCount = entries.filter(
    (e) => e.score >= 45 && e.score < 75,
  ).length;
  const fakeCount = entries.filter((e) => e.score < 45).length;

  return (
    <div className="space-y-4" data-ocid="history.list">
      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-lg p-3 text-center">
          <p className="text-2xl font-mono font-bold text-foreground">
            {entries.length}
          </p>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Total Scans
          </p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3 text-center">
          <p className="text-2xl font-mono font-bold text-primary">
            {avgScore}
          </p>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Avg Score
          </p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3 text-center">
          <p className="text-2xl font-mono font-bold text-success">
            {authenticCount}
          </p>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Authentic
          </p>
        </div>
        <div className="bg-card border border-border rounded-lg p-3 text-center">
          <div className="flex items-center justify-center gap-2">
            <span className="text-xl font-mono font-bold text-warning">
              {suspiciousCount}
            </span>
            <span className="text-muted-foreground font-mono text-lg">/</span>
            <span className="text-xl font-mono font-bold text-destructive">
              {fakeCount}
            </span>
          </div>
          <p className="text-xs text-muted-foreground font-mono mt-0.5">
            Suspicious / Fake
          </p>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {entries.map((entry, i) => {
          const verdictColor =
            entry.verdict === "LIKELY AUTHENTIC"
              ? "text-success border-success/30"
              : entry.verdict === "SUSPICIOUS"
                ? "text-warning border-warning/30"
                : "text-destructive border-destructive/30";
          const scoreBg =
            entry.score >= 75
              ? "bg-success/10"
              : entry.score >= 45
                ? "bg-warning/10"
                : "bg-destructive/10";

          return (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20, height: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-center gap-3 bg-card border border-border rounded-lg p-3 hover:border-primary/30 transition-colors cursor-pointer group"
              onClick={() => onSelect(entry)}
              data-ocid={`history.item.${i + 1}`}
            >
              {/* Thumbnail */}
              <div className="relative flex-shrink-0 w-14 h-14 rounded overflow-hidden bg-black/30 border border-border">
                <img
                  src={entry.thumbnail}
                  alt={entry.filename}
                  className="w-full h-full object-cover"
                />
                <div
                  className={cn(
                    "absolute inset-0 flex items-center justify-center text-xs font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity",
                    scoreBg,
                    verdictColor.split(" ")[0],
                  )}
                >
                  {entry.score}
                </div>
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="font-mono text-sm font-medium truncate text-foreground">
                  {entry.filename}
                </p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Badge
                    variant="outline"
                    className={cn("font-mono text-xs", verdictColor)}
                  >
                    {entry.verdict}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {entry.width}×{entry.height}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <Clock className="w-3 h-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground font-mono">
                    {entry.date}
                  </span>
                </div>
              </div>

              {/* Score */}
              <div className="flex-shrink-0 flex flex-col items-center">
                <span
                  className={cn(
                    "text-2xl font-mono font-bold",
                    verdictColor.split(" ")[0],
                  )}
                >
                  {entry.score}
                </span>
                <span className="text-xs text-muted-foreground">score</span>
              </div>

              {/* Delete */}
              <Button
                variant="ghost"
                size="icon"
                className="flex-shrink-0 w-8 h-8 opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10 transition-all"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(entry.id);
                }}
                data-ocid={`history.delete_button.${i + 1}`}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
