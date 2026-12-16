# BirdNet UI/UX design guidelines

BN-DOC-008 · Version 1.0 · 15 December 2026 · BETA-02A

## Design direction

Use a quiet, eBird-inspired field guide layout. Give the photograph, species names and current action visual priority. Use white, grey and black for surfaces, navigation, controls, typography and illustration. Reserve colour for labelled status. Use native HTML and CSS. Prefer spacing and alignment to outlines. Avoid ornamental shadows, gradients and motion.

Follow [the architecture](BN-DOC-003-System-Architecture-v1.0.md), [development guidelines](BN-DOC-006-Development-Guidelines-v1.0.md) and [Beta roadmap](BN-DOC-007-Beta-Roadmap-v1.0.md). Native CSS is the selected styling approach for this foundation. Keep inference, taxonomy, eligibility and score policy outside presentation.

## Shared foundations

Use [foundation.css](../src/app/foundation.css) for tokens and reusable controls. Keep feature layout in [shell.css](../src/app/shell.css).

| Purpose | Tokens and usage |
| --- | --- |
| Surfaces | `--surface` page, `--subtle` groups, `--quiet` neutral badges and disabled controls |
| Text and edges | `--ink` body and primary actions, `--muted` supporting copy, `--line` dividers, `--control` interactive boundaries |
| Type | `--title` fluid page heading, `--heading` section, `--body` 1rem, `--small` 0.9rem, `--label` 0.8125rem |
| Spacing | `--xs`, `--sm`, `--md`, `--lg`, `--xl` correspond to 4, 8, 16, 24 and 32 CSS pixels at the default font size |
| Layout | `.container` centres content up to 66rem with 1rem side gutters. `.panel` groups related information. |
| Actions | Use native buttons with `.button`. Add `.primary` for the main action. Use explicit verbs and native disabled states. |
| Inputs | Use `.input` for labelled fields and selects, `.check` for checkbox labels. Keep the file input accessible by keyboard. |
| Badges | Use `.badge` for short text. Add a semantic class for a specific status. |

Start with one column. Keep model controls, photograph and results in reading order. From 44rem show the feature navigation and place the initial results area beside the photo. Use the comparison layout once matches are available. From 55rem place candidate settings beside runtime controls. Wrap long text. Never truncate a species name to fit a score.

## Themes and accessibility

Default to System. The root colour scheme follows live device changes unless the user selects Light or Dark. CSS `light-dark()` pairs provide both palettes, including native control rendering. Store only the chosen mode under `birdnet.theme` in local storage. Unknown or unavailable preferences fall back to System. Explain when storage fails and keep the current selection for this session. Changing appearance must preserve the current photo, results and model session.

Target WCAG AA contrast of at least 4.5:1 for normal text, 3:1 for large text and 3:1 for essential control boundaries and focus indicators. Provide a visible focus outline and keyboard access. Aim for touch targets at least 44 CSS pixels high, including clickable labels. Pair status colour with text. Announce progress and results politely and expose actionable errors as alerts.

Use system fonts with local Khmer fallbacks. Keep English and Khmer labels together. Mark language changes, leave room for Khmer marks with 1.8 line height and use normal letter spacing. Always use [BirdNames](../src/shared/BirdNames.tsx) in directory rows, Identify results and future details and checklists. Show English first (600, lang en), verified Khmer second (400, lang km), then italic scientific name (400, lang la). Omit the entire Khmer line if absent. Neither interface language may hide a name. Only labels and localized descriptions follow language selection. Wrap names naturally with room for Khmer marks. Keep alternative names searchable and available for future details. Keep scores aligned with equal-width digits.

## Status and identification

| Shared background | Runtime or occurrence use |
| --- | --- |
| `--green` light green | Ready, or the highest-ranked normal suggestion by position alone. |
| `--yellow` yellow | Loading or running. A separate Potential badge marks occurrence. |
| `--orange` orange | Retrying with a different provider |
| `--red` red | Error requiring attention |

Use separate labels and mappings for AI, Cambodian occurrence and IUCN conservation status. A conservation badge must use a verified IUCN category from its own source. Shared colour tokens have no biological or numerical meaning. Never infer threat from similarity, occurrence or model state. A prediction is a possible match.

### Identification and installation

Use numbered rows with all available names, a lazy primary thumbnail at its original aspect ratio and available credit. Use the neutral Directory placeholder if no permitted image loads. Apply the same publication rules as Directory. Show three suggestions initially and allow expansion to five. Use green for the leading recorded, resolved suggestion and neutral alternatives. Flag potential or unresolved entries for expert verification if eligible. Never imply reliability by colour.

Label visual similarity “Match score” and explain that it gives no probability of correctness. Show one decimal place (0.734 becomes 73.4%). Use text for negative similarity or unavailable values. Keep raw scores for diagnostics. Open details by UUID and focus the originating link on return. “None of these match” clears suggestions locally and returns to the photo controls.

Show required and transferred sizes with one decimal place in MiB, using KiB or B for smaller totals. Use a native progress bar and whole percentages rounded down from exact bytes. Keep unknown totals indeterminate. Show verification separately and reserve Installed for successful integrity checks. Localize controls, warnings and explanations in English and Khmer.

Show the on-device privacy message before photo selection. Load the model only on request. Keep the candidate count visible, with potential species opt-in and explicitly labelled. Clear old results when the scope or photo changes. Use the existing eligibility rules before ranking.

### Side-by-side comparison

After identification, select the first ranked species. Keep two equal image panels side by side at every width. The left shows the user's original photo or applied crop. The right shows the selected species' permitted primary preview, credit and all available names. Centre whole images without stretching or cropping to fill. Place suggestions underneath on small screens and alongside when space permits. Use the full editing area while adjusting a crop.

Make the row a keyboard-accessible comparison control with a pressed state and a visible ink outline. Keep the rank highlight independent. Provide a separate “View details” link at the end of each row. Changing selection updates the reference immediately without running AI again. Start each species at its primary photo and never show a previous species' image while loading. Use a localized neutral placeholder when no photo is available.

For multiple images, show previous and next buttons and the current position. Request large images only in the full-screen viewer. Keep the same photo when closing the viewer. Returning from details restores the source, crop, rankings, expansion, selected species and reference position. A new source clears the comparison.

## Photography requirements

Accept portrait, landscape and square originals. Preserve aspect ratio and orientation. Never upscale, stretch, crop to fill or overwrite the original. Keep the source archive private. Preserve copyright, creator attribution, licence and source linkage on every derivative and show credits with published photographs.

| Automatically generated WebP derivative | Maximum longest edge |
| --- | ---: |
| Thumbnail | 320 px |
| Preview | 800 px |
| Large | 1600 px |

The future media pipeline must automatically generate optimized WebP copies from reviewed originals. Scale both dimensions by the smaller of 1 and the edge limit divided by the original longest edge. Use consistent thumbnail containers and centre the whole image with `object-fit: scale-down`. Leave unused space neutral. Use a clearly identified placeholder when media is unavailable. Load on demand and request the smallest suitable derivative. Reserve large images for explicit viewing.

These derivative rules cover catalogue photography. Identify previews use a temporary local object URL and keep the source file unchanged. No media generator, catalogue gallery or change to AI preprocessing is included in BETA-02A.

## Review checklist

- Check English and Khmer at narrow phone, tablet and desktop widths in both palettes. Verify keyboard focus, zoom, readable contrast and wrapping.
- Switch system appearance, override it, reload and test denied storage.
- Confirm the unloaded state makes no model request. Check a local photo, results, errors, potential mode and session reuse. Never include private photos in test reports.
