---
name: unslop
description: Anti-slop UI rules for Tailwind CSS & Nuxt 3 to avoid generic AI templates.
---

# Anti-Slop UI Rules
- **No heavy nested borders:** Avoid wrapping bordered cards inside bordered containers. Use subtle surface contrast (`bg-slate-50` vs `bg-white`) and spacing instead.
- **No generic AI gradients:** Stick to calm, high-contrast neutral surfaces with a single intentional accent (`indigo-600`) and purposeful yellow highlight (`yellow-400/30`).
- **Typography hierarchy:** Pair clear font weights and comfortable line heights (`leading-relaxed`) in the editor. Avoid cramped layouts or tiny low-contrast labels.
- **Purposeful motion:** Keep transitions subtle and functional (mode switch, highlight jump, zoom centering). No bouncy/decorative animations.
- **Realistic states:** Always design crisp empty states, clear upload dropzones, and informative OCR progress feedback.