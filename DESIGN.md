# DESIGN.md — Visual & UI Guidelines

## 1. Visual Direction
Clean, focused productivity tool (inspired by modern document/IDE workspaces). No generic heavy borders, no neon gradients, high contrast for reading long text alongside images.

## 2. Color Palette (Tailwind Classes)
- **App Background:** `bg-slate-50` (Light) / `dark:bg-slate-950` (Dark)
- **Surface / Cards / Panels:** `bg-white` / `dark:bg-slate-900`
- **Subtle Borders / Dividers:** `border-slate-200` / `dark:border-slate-800`
- **Primary Text:** `text-slate-900` / `dark:text-slate-100`
- **Muted / Helper Text:** `text-slate-500` / `dark:text-slate-400`
- **Primary Accent (Buttons, Active Focus):** `indigo-600` (`hover:indigo-700`) / `dark:indigo-500`
- **OCR Highlight Box (Overlay on Image):** Fill `rgba(250, 204, 21, 0.30)` (`yellow-400/30`), Stroke `#eab308` (`yellow-500`), `stroke-width: 2`.
- **Active Editor Line:** `bg-indigo-50/70` + `border-l-2 border-indigo-600` (`dark:bg-indigo-950/40`).

## 3. Typography
- **UI Font:** `font-sans` (Inter / system-ui)
- **Editor Text:** `text-sm leading-relaxed tracking-normal font-sans` (optional toggle to `font-mono` if needed)
- **Topbar Title / Labels:** `text-sm font-medium`

## 4. Layout Rules
- **Dashboard Mode:** Centered max-width container (`max-w-4xl mx-auto p-6`). Topbar (`h-14`), large dashed drag-and-drop zone (`min-h-[240px] rounded-xl`), OCR progress bar, text preview card below.
- **Matching Mode (Split-Screen):** Full viewport height (`h-screen flex flex-col overflow-hidden`).
  - **Topbar (`h-14 shrink-0`):** Exit button (left), segmented toggle `Highlight | Zoom` (center), zoom slider `1x–5x` visible when `matchType === 'zoom'` (right).
  - **Workspace (`flex-1 grid grid-cols-2 min-h-0`):**
    - **Left (Editor):** Independently scrollable (`overflow-y-auto p-4`), stacked line inputs with auto-resize.
    - **Right (Image Viewer):** Overflow hidden (`overflow-hidden bg-slate-100 dark:bg-slate-950`), centered canvas/image wrapper with smooth CSS transitions (`transition-transform duration-300 ease-out`).