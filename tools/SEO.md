# LaSCI international discoverability

The public website remains a static GitHub Pages project. Root pages retain
language selection from local browser/time-zone preferences, with a manual
choice; localized paths such as /fr/publicacoes.html always load their explicit
language directly. Switching a language on a localized URL preserves the active
interactive state and changes the address and local navigation accordingly.

## Regenerate after changes
Run from the public repository root:
    python3 tools/build-localized.py .
The script is Python standard library only. Commit the root HTML, translated
pages under pt/, en/, fr/, es/, de/, zh/ and ja/, and sitemap.xml together.
Do not hand-edit generated localized HTML. The private preview uses
    python3 tools/build-localized.py dist --private
and retains its owner-only access and noindex. The public output excludes the
preview banner and noindex; never copy private preview-only markup to production.

Each page has a self-referencing canonical URL, reciprocal hreflang
annotations including x-default, localized title and description, Open Graph
and Twitter metadata, and a sitemap entry. Source publication titles, author
names, equations and scientific figure labels intentionally preserve their
original form. There are 20 primary pages, each in seven languages, plus
20 adaptive x-default URLs. Legacy redirects are excluded.

After GitHub Pages deployment, submit the sitemap in the verified Google
Search Console property:
    https://sudo-carlos.github.io/lasci-website/sitemap.xml
Search engine crawling and indexing are separate processes and are not
guaranteed by the site implementation. Because this is a GitHub Pages project
under /lasci-website/, a project-local robots.txt is not a host-root robots
policy; do not use it to claim control of the whole github.io host.
