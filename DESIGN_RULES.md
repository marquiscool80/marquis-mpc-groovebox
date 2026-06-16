# MC-SQ01 Design Rules

## Core Principle

Build the interface as a disciplined instrument panel: Swiss grid first, hardware realism second, decorative style last.

## Decision Order

1. Define the functional zone before moving an element.
2. Draw a small ASCII map in the chat before complex layout edits.
3. Identify the relevant top, center, bottom, and side reference lines.
4. Align to the grid unless a deliberate hardware or usability reason overrides it.
5. Verify visually in the browser after changes.

## Layout Hierarchy

- Global controls belong in meta zones, not inside transport or track grids.
- Primary performance controls such as Play may lead visually.
- Hardware modules such as knobs, VU meters, and faders need their own plate logic.
- Track rows should repeat a stable order: Name, M/S, Drop, Gen/Clear, Steps, Snapshots, Length.

## Alignment Rules

- Prefer shared top and bottom edges for repeated row controls.
- Use center lines for hardware controls when top alignment creates worse balance.
- Do not let labels, buttons, or meters touch plate edges; use mounting gaps.
- Side lines matter as much as top lines. Avoid controls drifting into panel borders.
- Small secondary controls may follow subordinate lines; they should not define the main grid.

## Hardware Realism

- VU meters, knobs, and faders must look mounted, not pasted on.
- Keep visible inner gaps around hardware parts.
- Knob and fader plates should have consistent inset spacing.
- Hardware details must support the grid instead of breaking it.

## Color System

Use color as functional information first, atmosphere second. The interface may look like hardware, but every strong color must explain state, priority, or interaction.

- Cyan / electric blue: primary performance controls, active transport, current focus, playable instrument energy.
- Magenta: creative accent, synth/FX character, active generated material, expressive modulation.
- Amber / yellow: memory, mute, saved state hints, values, non-danger attention.
- Red: solo, destructive actions, warnings, hard interruption states. Use sparingly.
- Green: loaded, valid, confirmed, success, safe active state.
- Metal / dark neutral: surfaces, panels, inactive controls, structural separation.

Do not let one hue dominate the full screen. A good section should have one dominant neutral surface, one main accent, and at most one secondary accent. If every control glows, nothing is important.

## Contrast & Readability

- Text labels must remain readable before glow, texture, or hardware effect is considered.
- Small labels should sit on stable dark or metal surfaces, not on noisy gradients.
- Neon color is acceptable for state, but not as the only readability mechanism.
- Disabled or inactive controls may be dim, but must still reveal their shape and role.
- Use stronger contrast for performance controls than for setup controls.

## Surface & Depth

- Use dark metal, brushed metal, and panel plates to group controls.
- Strong highlights belong on hardware parts such as knobs, faders, VU glass, and active buttons.
- Avoid decorative gradients that do not clarify grouping or depth.
- Repeated controls should share the same material logic; one-off styling must have a functional reason.

## Workflow

For layout work, show the intended ASCII map first and wait for approval before editing. After implementation, open the browser and compare the result against the map.
