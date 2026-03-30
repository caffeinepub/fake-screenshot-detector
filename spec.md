# Fake Screenshot Detector

## Current State
A client-side forensic screenshot analyzer with:
- 6 analysis checks (aspect ratio, file size ratio, JPEG artifacts, clone detection, edge consistency, color distribution)
- Upload zone with drag-and-drop, sample image
- Score gauge + verdict display
- Forensic checks list with pass/fail
- Findings list for failed checks
- Flagged regions canvas overlay
- History panel with localStorage persistence

## Requested Changes (Diff)

### Add
- **Detailed per-check explanations**: Expand each check row to show what the check means, what values are suspicious, and a recommendation
- **Progress bar per check**: Visual bar showing the check score inside each row
- **Confidence breakdown section**: A mini summary card below the score showing how many checks passed/failed/suspicious with percentages
- **Image metadata panel**: Show file type, last modified date (if available), and estimated device type based on dimensions
- **Interpretation guide**: After findings, a section explaining what each verdict means and next steps
- **More checks in analyzer**: Add a noise pattern check (detects synthetic/AI noise vs. natural camera noise), and a text sharpness check (blurry text in screenshots is suspicious)
- **Export/share summary**: A button to copy a text summary of the analysis to clipboard
- **Detailed history stats**: Stats panel above history list showing total scans, avg score, % authentic

### Modify
- **AnalysisResult**: Add progress bars to each check row, confidence breakdown card, image metadata panel, interpretation section, export button
- **analyzer.ts**: Add noise pattern check and text sharpness check (2 more checks)
- **HistoryPanel**: Add stats summary above the list
- **How It Works section**: Update to mention 8 checks instead of 5

### Remove
- Nothing removed

## Implementation Plan
1. Update `analyzer.ts` to add 2 new checks: Noise Pattern and Text Sharpness
2. Update `AnalysisResult.tsx` to add progress bars, confidence breakdown, metadata panel, interpretation guide, and export button
3. Update `HistoryPanel.tsx` to add stats summary
4. Update `App.tsx` How It Works list to reflect 8 checks
