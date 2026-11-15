---
name: human-ui-anti-slop
description: Enforce human-grade UI/UX design and eliminate AI slop across React, Tailwind, and Web components. Use whenever designing, reviewing, or styling frontend interfaces, hero sections, dashboards, landing pages, or writing user-facing product copy.
---

# Human UI/UX Design System: Anti-AI-Slop Directive

## 1. What is "AI Slop" in Web UI?
AI models defaults to a predictable, cookie-cutter aesthetic when asked to create modern websites:
- **Gratuitous Purple/Violet/Cyan Gradients:** `bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-500` splashed across every background, button, and text outline.
- **Sparkle Badge Syndrome:** Decorating arbitrary badges with `✨ AI Powered` or `✨ Next-Gen Magic` regardless of whether it adds value.
- **Empty Bento Grids:** Meaningless 3x3 grids where cards contain a generic Lucide icon, a vague 2-word buzzword title ("Seamless Synergy"), and two lines of filler Latinate prose.
- **Unreadable Low-Contrast Greys:** Using `text-zinc-500` on `bg-zinc-900` for critical telemetry or labels, failing WCAG accessibility.
- **Floating Ambient Glow Orbs:** Giant blurry radial gradient divs (`blur-3xl opacity-20 bg-purple-500`) that clutter screens without physical light logic.
- **Buzzword Soup Copy:** "Empower your workflow with revolutionary cutting-edge ambient synergy".

---

## 2. Core Rules of Human-Crafted UI

### Rule A: Color & Palette Discipline
- **Use Domain-Authentic Palettes:**
  - Medical / Clinical: Deep Slate (`slate-950`), surgical teals/emeralds (`emerald-500`, `teal-600`), amber warnings (`amber-400`), emergency crimson (`rose-500`).
  - FinTech / High Reliability: High-contrast monochrome, safety blues, brass accents.
  - Research / Data: Off-white canvas, ink blacks, subtle grid rules, stark mono counters.
- **Ban Arbitrary Neon Glows:** Never add ambient glow halos unless representing an active physical sensor state (e.g. recording mic active, high SNR warning).
- **Enforce WCAG AAA Contrast:** Data values, timestamps, vitals, and actions must always be razor sharp (`text-slate-100` or `text-slate-900`), never washed-out medium grey.

### Rule B: Typography & Data Density
- **Display vs Body Separation:**
  - Hero headings: High-character, tight tracking (`tracking-tight`), crisp font weight (bold or medium, avoid generic ultra-thin).
  - Telemetry & Measurements: Always use `font-mono tabular-nums` (e.g., `165 ms`, `72 dB`, `450 Hz`, `R06.2`).
  - Small Tags / Microcopy: Uppercase, `text-[10px]` or `text-xs`, `tracking-wider font-semibold`.
- **Information Density Over Fluff:**
  - Prefer functional HUDs, interactive scrubbers, live waveforms, and real data over empty cards with decorative SVG illustrations.

### Rule C: Tactile Component Physics
- **1px Crisp Borders:** Use precise borders with subtle transparency (`border border-slate-800/80` or `border-zinc-200/90`).
- **Physical Button Clicks:**
  - Subdued gradients or flat matte fills with 1px top highlight.
  - Real press feel: `active:scale-[0.98] transition-transform duration-75`.
- **Sensible States:** Every button and card must have distinct `hover:`, `focus-visible:`, and `disabled:` styles.

### Rule D: Human Copywriting (Unslop Voice)
- **Eliminate Latinate Fluff:** Replace "Revolutionizing the healthcare paradigm through automated synergy" with "Listens in 12 Indian dialects. Flags respiratory wheezes in 180ms."
- **Use Direct Declarative Verbs:**
  - Bad: "Unlock next-generation capabilities"
  - Good: "Open Audio-Rx Studio", "Inspect ICD-10 Crosswalk", "Download FHIR Bundle"
- **Run `unslop` CLI:** For documentation and marketing copy, execute:
  ```bash
  unslop README.md --deterministic
  unslop --mode balanced file.md
  ```

---

## 3. Human UI Component Patterns

### High-Density Clinical Telemetry Pill
```jsx
// Clean, tactile, high contrast, non-slop
<div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
  <span className="font-semibold text-slate-200">Prisma ASR v3</span>
  <span className="text-slate-500 font-mono">16 kHz • 165ms</span>
</div>
```

### Purposeful Data Card
```jsx
// High informational value, zero fake sparkles
<div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-colors">
  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
    <span className="font-medium uppercase tracking-wider">Acoustic SNR Floor</span>
    <span className="font-mono text-emerald-400 font-semibold">72 dB Safe</span>
  </div>
  <p className="text-xl font-bold font-mono text-white tabular-nums">450 Hz Peak</p>
  <p className="text-xs text-slate-400 mt-2">
    Dual-beam noise isolation filters rural PHC ceiling fan hum.
  </p>
</div>
```

---

## 4. Pre-Commit Anti-Slop Checklist
Before declaring any UI task complete, verify:
- [ ] Are all headings, labels, and badges free of AI cliché words ("seamless", "unlock", "empower", "revolutionize")?
- [ ] Is contrast at least 4.5:1 (WCAG AA) for all text and 7:1 for data telemetry?
- [ ] Are buttons tactile with real `:active` and `:focus-visible` styles?
- [ ] Do cards convey domain data rather than decorative empty placeholders?
- [ ] Does typography use `tabular-nums` for timers, counts, and metrics?
