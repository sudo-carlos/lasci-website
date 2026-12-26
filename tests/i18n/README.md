# Internationalization

LaSCI supports Brazilian Portuguese, US English, French, Spanish, German, Simplified Chinese and Japanese. The existing HTML keeps `data-pt` and `data-en` as its source and `locales/{fr,es,de,zh,ja}.json` supplies the five additional languages. Dictionary keys are the original English source (not the US-spelling-normalized string). Identical scientific symbols, names and original bibliographic titles remain identical where appropriate.

For a new UI string add `data-pt` and `data-en` for static HTML, or call `LaSCII18n.t(pt,en)` for dynamic content. For sentences with interpolated numbers use `LaSCII18n.format(pt,en,[...values])`, preserving numbered placeholders in every locale. Update all five dictionaries together. Use `LaSCII18n.locale()` with Intl for number formatting. On `lasci-language`, redraw any language-dependent chart or dynamic UI without changing the simulation state.

Language selection precedence: valid `?lang=`, remembered choice, previous explicit English selection, timezone-derived country (browser preference resolves supported multilingual countries), browser preference if timezone is unknown, then English. This works with static hosting and uses no geolocation permission, IP lookup or external service. The location is necessarily approximate. Locale dictionaries load only when selected. If a dictionary fails to load, English remains available.

From the repository root run `node tests/i18n/validate-i18n.cjs`. For preview layouts with site files in dist, pass the dist directory as the argument. The test compares all dictionaries, placeholders, locale resolution and English/Portuguese behavior.
