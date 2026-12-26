# LaSCI — Site-wide QA and responsiveness review

Scope: 21 page URLs, including 2 redirects, with 8 viewport widths (320, 375, 430,
768, 1024, 1121, 1366 and 1920 CSS pixels) and Portuguese/English. Each matrix
contains 336 page/width/language combinations. The harness opens the actual pages
in local same-origin iframes, checks document overflow, clipped text, rendered
translation attributes, failed images, menu behavior, and the contrast of
inspectable solid-color text/background pairs. Third-party iframe content and
canvas pixel contrast are not covered. This is an engineering QA check, not an
accessibility-conformance certification or a physical-device test.

Initial audit: the 320-pixel header exceeded the viewport by 28 pixels, and
laboratory sliders/buttons had undersized touch targets. The last full matrix
after fixes had no document overflow, no undersized controls, no detected
solid-color contrast failures, no translation mismatches, and one clipped
English scenario label (Homogeneous, 320px). It was repaired using two columns
and retested on the same narrow screen: all five labels fit and document width
equals viewport width. The menu was checked to open, focus its first link, close
via Escape, and restore focus. Each of the six experiments was operated at
375px in Portuguese or English; the publication catalogue search, zero-state
and reset were tested; the contact copy action and language persistence through
navigation passed.

Changes: accessible mobile header and menu, focus-visible and scrolling
affordances, larger range controls and touch targets, better secondary-text
contrast, mobile scenario wrapping, off-screen animation throttling, shareable
language parameter, direct Maps links, static no-JavaScript publication list,
and responsive WebP derivatives of 8 large photographs/figures. The source PNGs
are retained, including as high-density candidates where beneficial. No
scientific model equations or publication records were changed.

Static audit: all 519 local href/src/poster references and responsive srcset
candidates resolved. The external check found 78 unique URLs before the direct
Maps link was added. HEAD returned 200 for 29; one Maps embed returned 404 to
HEAD but 200 to GET. Other external responses included 403/405/503/999,
which do not establish invalid links; these were preserved. Catalogue records
were not altered based on external crawler restrictions.

Numerical regressions: existing tests for two-phase regimes, settling
(1,290 combinations), erosion (3,840), wake CFD (20 verified atlases), pipe
flow (6,480), and porous media (1,620 packed-bed conditions plus 2D analytical
and stress checks) all passed.

## Reproduce

From the repository root, run the existing model tests documented in each
experiment directory. For the static audit install lxml and run
`python tests/audit/validate-site.py .`. For the responsive checks, copy
`tests/audit/responsive-harness.html` temporarily to the site root as
`_audit.html`, serve the checkout over HTTP, open that page locally, and click
Execute. Remove the temporary root-level harness afterward. The harness is
not included among the public site's navigation pages.
