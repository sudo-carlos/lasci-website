# CFD Studio 6.0.1 — contextual scientific layout

## Scope
The two physical modes share the case-card grid (six columns at viewport >=1200 px, three at intermediate widths, two on small phones); identical icon aspect ratio and margins. Gas/liquid properties and tank/initial settings now share the same general configuration card as the mesh, with four, two or one columns depending on available space. The classic and VOF workflows both retain configuration → execution → analysis.

The selected case and active physical models determine the visible scientific section. Data-context tags are matched to the current draft configuration and updated when a case, physical option, transport method, wind shape, surface tension or impact stage changes. Changing a case resets the solver as before. The UI does not delete the underlying scientific content. References and numeric verification tables are filtered separately; unrelated cases are hidden natively from layout and accessibility reading order. The transport verification remains available in a collapsed, explicitly supplementary panel for VOF cases. The pressure/oscillation tests for the isolated drop are gated by capillarity and deformation. The approach and post-contact impact stages display independent quantitative checks. The wind DFG table is specific to the circular cylinder; alternative shapes display a consistency check. Classical thermal and particle content appears only when the corresponding physics is enabled.

Existing solver equations, parameters, algorithms, benchmark results, exports, and A/B captures are unchanged. The source contains the previous results, with the originally combined hydrostatic/dam-break/bubble verification separated and the accidentally nested wind/Poiseuille verification tables split. An approach-stage table uses the previously documented numerical results in CFD-STUDIO-IMPACT-VALIDATION.md. Common references include Harlow & Welch (1965) for MAC background; the impact references already documented in the validation record are included only for impact.

## Verification
- Seven languages and seven viewport widths (320, 375, 768, 1024, 1280, 1440, 1920 px): 49 combinations.
- 784 case selections and 441 additional configuration variants with contextual visibility assertions.
- 14 actual solver runs (classical channel and VOF dam break at 375 px in each language).
- 5,033 visible-equation layout checks. No errors, missing runtime translations, internal/page overflow or duplicate IDs after the frame viewport settles.
- Identical grids in both modes, maximum six cards per row, two at 320–375 px and three at 768–1024 px.
- 662 static/dynamic translation pairs; zero missing keys or placeholder mismatches.
- Run tools/test-cfd-studio-context-browser.html from a local/private same-origin test host; no QA page is shipped to production.

The earlier standalone QA run initially reported transient viewport resize differences (15 px scrollbar) and a constructor error in the test harness. After fixing the event constructor and waiting for actual viewport layout, all 49 combinations passed without product changes. No physical solver files were modified for this release.
