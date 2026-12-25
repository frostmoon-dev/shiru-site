# Working on this site

## UI work

For any UI or copy, work in this order. The first two are skills in `.claude/skills/`; the third is `antislop.md` in the project root.

1. **Direction:** `ui-ux-pro-max`, for design direction, palette and typography. Its search script needs Python 3.
2. **Build:** `better-design`, to maintain `DESIGN.md`, build the UI, and test the layout and interactions on mobile and desktop.
3. **Gate:** `antislop.md`, before shipping any UI or copy.
   - Declare the Design Read with its three dials, each from 1 to 3: `ENERGY / RHYTHM / MOTION`.
   - Run the full Delivery Gate over all 40 rules (R-01 to R-40) and report PASS or FAIL with evidence for each. Fix every FAIL and run it again. Nothing ships with a FAIL.
   - Always check:
     - no em dashes
     - no fake stats, testimonials or avatars
     - no dead buttons or fake links
     - tap targets of at least 44px on mobile
     - WCAG AA contrast
     - real empty, loading and error states
     - no generic AI template layouts, CTAs or buzzwords

antislop runs in `during` mode in this project, so there is no need to ask which mode to use. `antislop.md` and `.claude/skills/antislop/SKILL.md` hold the same rules: read one, and update both together.

<!-- antislop:start -->
## antislop
For UI, copy, people, mobile layout, code comments, or a pixel clone from a reference, read these installed skill files directly (use these paths even if a same-named global skill exists):
- Core filter, UI, copy, or code comments: `antislop`: `.claude/skills/antislop/SKILL.md`
Before starting UI, web, copy, or code comment work, follow the core's "Two Usage Modes" section in strict order: explicit session instruction first, then global preference, then ask. A session instruction always wins. For a resolved mode, say `antislop active: <mode> (session override).` or `antislop active: <mode> (global preference).` once before presenting findings or making edits, using the actual mode and source. Acknowledging the user's request without naming the source does not replace this notice. For a task with no UI, copy, interface, or comment surface, do not load or apply antislop and do not ask the mode question.
Only an explicit choice of antislop during or after selects a session mode. A request to review, audit, or avoid file edits does not select a mode; read the global preference in that case. Another skill's mode does not select antislop's mode.
If the mode is unresolved, ask during/after and end the response; wait for the answer before any UI review, planning, or concept. For read-only tasks, put the active-mode notice only at the start of the final answer, never in progress messages. For editing tasks, announce before the first edit and omit it from the final answer.
To update antislop later: `npx antislop-ai --update`, or run `npx antislop-ai` and pick Overwrite them.
<!-- antislop:end -->
