# LabelGuard Inspector — Design Direction

## Three stylistic approaches

### Theme Name: Swiss Industrial Editorial
Very calm, tactile, and exact: a field instrument for officers who need to inspect evidence quickly without visual noise. Warm paper surfaces, ink structure, and one strong calibration accent make each decision legible.

**Probability:** 0.07

### Theme Name: Civic Signal Console
A denser public-sector operations console using dark graphite, signal red, and paper-white panels. It would feel immediate and alert, optimized for high-volume triage.

**Probability:** 0.04

### Theme Name: Archive Ledger
A quieter archival system built around cream paper, ink stamps, ruled lines, and tabbed records. It would emphasize traceability and institutional memory over live operational speed.

**Probability:** 0.03

## Chosen approach: Swiss Industrial Editorial

### Design Movement
Swiss International Typographic Style translated into a contemporary inspection instrument: rigorous alignment, asymmetry, generous negative space, and editorial hierarchy grounded by tactile material cues.

### Core Principles
1. **Evidence first:** imagery and extracted declarations are treated as primary evidence, never decoration.
2. **Calm authority:** use restraint, whitespace, and measured contrast so officers can decide quickly without alarm fatigue.
3. **One signal color:** saffron-orange marks the actionable point—scan, violation, review, or next step.
4. **Editorial rhythm:** use a visible system of labels, timestamps, dividers, and captions to make the interface feel auditable.

### Color Philosophy
Warm ivory is the field surface: it keeps long review sessions comfortable and evokes paper forms. Ink navy is the structural color for navigation, headings, and decision states. Muted sage provides a quiet compliant signal without looking celebratory. Saffron-orange is the ownable brand color, used sparingly as a calibration mark and action cue; it should feel like a highlighter on evidence, not an alarm.

### Layout Paradigm
A persistent left rail anchors the application while the content canvas uses offset editorial columns instead of a symmetrical centered dashboard. Key pages begin with a narrow eyebrow and large display headline, then split into evidence panels, declaration rows, and analytical modules. Tables are treated as reading surfaces with restrained rules and ample row height.

### Signature Elements
1. **Calibration tick:** tiny orange tick marks and numbered section labels appear at important boundaries.
2. **Evidence frame:** product imagery sits in a navy frame with a small caption strip, echoing a lab photo mount.
3. **Declaration ledger:** extracted fields are presented as a ruled, typographic ledger rather than generic cards.

### Interaction Philosophy
Interactions should feel like operating a precise instrument. A user always sees where an action leads, the system responds immediately, and irreversible or externally connected actions are clearly labeled. Hover states are quiet lifts; active states compress slightly; scan progress uses a thin moving rule rather than a distracting spinner.

### Animation
Use short, physical transitions under 260ms. Panels rise 8px and fade in with a strong ease-out. Stagger related sections by 40ms. Keep hover motion to translateY(-2px) and subtle shadow changes. Let the scan progress indicator move horizontally like a calibration sweep. Respect prefers-reduced-motion and remove non-essential reveal transitions when requested.

### Typography System
Display: **DM Serif Display**, used for page titles and high-value outcome statements. Interface/body: **Manrope**, used for navigation, labels, table values, and controls. Use uppercase tracking for metadata labels at 10–11px, 600 weight. Use 42–56px display headings on desktop, 30–36px on mobile. Body copy is 14–16px with 1.5 line-height. Avoid bolding entire paragraphs; emphasize only the decision or violation.

### Brand Essence
LabelGuard Inspector is an AI-assisted evidence desk for Legal Metrology officers who need fast, defensible packaging checks without losing the audit trail.

**Personality:** exacting, grounded, quietly confident.

### Brand Voice
Headlines are concise and specific. CTAs are verbs tied to evidence. Microcopy explains what the system is checking rather than overselling AI.

> “See what the label declares—and what it leaves out.”

> “Run a scan against the declaration checklist.”

### Wordmark & Logo
The mark is a shield interrupted by a reticle and checkmark cutout. In the interface, pair the mark with a compact uppercase wordmark set in Manrope with generous tracking; the icon should remain recognizable when the rail collapses.

### Signature Brand Color
**Calibration Saffron — #E5A33D.** It is warm enough to feel human and tactile, bright enough to mark the next action, and uncommon enough to own without becoming a warning red.

## Style Decisions

- Keep the app light-first with a deep navy sidebar; do not use purple gradients or generic glassmorphism.
- Use generated packaging visuals only for evidence context and empty-state texture; do not repeat one image across unrelated modules.
- Prefer offset editorial compositions to centered hero stacks.
- Use muted sage for compliant outcomes and brick red only for actual violations.
- Treat the dashboard as an officer's work surface, not a marketing landing page.
