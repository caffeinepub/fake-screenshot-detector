import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ImageIcon, Upload, Zap } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useRef, useState } from "react";

interface UploadZoneProps {
  onFileSelected: (file: File, imageEl: HTMLImageElement) => void;
  isAnalyzing: boolean;
  preview: string | null;
}

const SAMPLE_IMAGE_URL = "/assets/generated/sample-screenshot.dim_400x700.jpg";

export function UploadZone({
  onFileSelected,
  isAnalyzing,
  preview,
}: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadImageFromUrl = useCallback(
    async (url: string, filename: string) => {
      const res = await fetch(url);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: blob.type });
      const img = new Image();
      img.src = URL.createObjectURL(blob);
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
      });
      onFileSelected(file, img);
    },
    [onFileSelected],
  );

  const processFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) return;
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      img.onload = () => onFileSelected(file, img);
    },
    [onFileSelected],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) processFile(file);
    },
    [processFile],
  );

  return (
    <div className="space-y-4">
      <motion.div
        className={cn(
          "relative rounded-lg border-2 border-dashed transition-all duration-300 cursor-pointer overflow-hidden",
          isDragging
            ? "border-primary bg-primary/10 glow-cyan"
            : "border-border hover:border-primary/50 hover:bg-muted/30",
          preview ? "border-solid" : "",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !preview && inputRef.current?.click()}
        whileHover={{ scale: preview ? 1 : 1.005 }}
        whileTap={{ scale: preview ? 1 : 0.995 }}
        data-ocid="upload.dropzone"
      >
        <AnimatePresence mode="wait">
          {preview ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative"
            >
              <img
                src={preview}
                alt="Preview"
                className="w-full max-h-80 object-contain bg-black/30 rounded-lg"
              />
              {isAnalyzing && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-lg">
                  <div className="text-center space-y-3">
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin mx-auto" />
                    </div>
                    <p className="font-mono text-sm text-primary animate-pulse-glow">
                      ANALYZING...
                    </p>
                  </div>
                </div>
              )}
              {/* Scanline overlay */}
              <div className="absolute inset-0 scanline rounded-lg pointer-events-none" />
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-16 px-6 text-center"
            >
              <motion.div
                animate={{ y: [0, -8, 0] }}
                transition={{
                  duration: 2,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: "easeInOut",
                }}
                className="mb-4 w-16 h-16 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center"
              >
                <Upload className="w-7 h-7 text-primary" />
              </motion.div>
              <p className="text-lg font-semibold text-foreground mb-1">
                Drop screenshot here
              </p>
              <p className="text-sm text-muted-foreground">
                PNG, JPG, JPEG, WEBP supported
              </p>
            </motion.div>
          )}
        </AnimatePresence>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleChange}
          data-ocid="upload.input"
        />
      </motion.div>

      <div className="flex gap-3">
        <Button
          variant="outline"
          className="flex-1 border-border/60 hover:border-primary/50 hover:text-primary font-mono text-sm"
          onClick={() => inputRef.current?.click()}
          disabled={isAnalyzing}
          data-ocid="upload.primary_button"
        >
          <ImageIcon className="w-4 h-4 mr-2" />
          Choose File
        </Button>
        <Button
          variant="outline"
          className="flex-1 border-accent/40 text-accent hover:bg-accent/10 hover:border-accent/60 font-mono text-sm"
          onClick={() =>
            loadImageFromUrl(SAMPLE_IMAGE_URL, "sample-screenshot.jpg")
          }
          disabled={isAnalyzing}
          data-ocid="upload.secondary_button"
        >
          <Zap className="w-4 h-4 mr-2" />
          Try Sample
        </Button>
      </div>
    </div>
  );
}
