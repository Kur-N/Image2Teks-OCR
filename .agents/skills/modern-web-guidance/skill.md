---
name: modern-web-guidance
description: Standards for fast, accessible, and maintainable Nuxt 3 + Tailwind CSS web apps.
---

# Modern Web Guidance
- **Accessibility:** Use semantic HTML (`<main>`, `<header>`, `<button>`, `<label>`), proper `aria-label` on icon-only buttons, and visible keyboard focus rings.
- **Performance:** Keep OCR processing inside a Web Worker; avoid heavy reactive watchers on large arrays/images.
- **Responsiveness:** Ensure touch targets are at least 40px and layouts adapt cleanly without horizontal overflow.
- **Security:** Never use `v-html` on OCR output text; render user/OCR text as plain text or safe bound values.