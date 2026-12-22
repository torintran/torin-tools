# Changelog

## Unreleased

- 26 new tools with 169 pages, each with its own URL in English and Vietnamese. **Text:** cleaner, sort and de-duplicate lines, extract emails and links, word counter, find and replace, fancy text, Unicode inspector. **Developer:** JSON validator, minifier, diff, flatten, TypeScript, Schema and SQL, CSV to SQL, URL and UTM tools, HTTP and ASCII references, chmod, SemVer, Git and SQL helpers. **Encoding:** hex, binary, octal, Base32, Unicode, Morse and more. **Calculators:** percentages, loans, savings, dates, age, statistics, BMI, business and everyday costs. Also unit converters, random generators, Lorem Ipsum and subnet tools.
- 18 more tools with 71 pages. **Data:** clean, check, sort, split and merge CSV, charts from CSV, mock data and random names, JSON viewer and JSONPath. **Markdown and code:** Markdown preview and conversion, HTML, CSS, JavaScript, XML and YAML formatters, cURL to fetch, Axios, Python and HTTPie, regex extractor and pattern library, `.gitignore`, HTML and CSS playground. **Security:** password-locked text (AES-256), key pairs and SSH keys, TOTP codes, passphrases, text redactor. **Time:** time zones, world clock, ISO 8601, stopwatch, countdown and Pomodoro. Also a scientific calculator, amounts in words, percentiles, social media character counts, thread splitter, browser information and keyboard tester.
- New **Design** and **Business** categories. **Design:** CSS gradients, mesh, patterns, noise and waves; shadows, glass, neumorphism, buttons and blobs; palettes, tint scales, WCAG contrast with a suggested fix and color blindness; type, spacing and fluid scales; SVG optimizer, inspector, PNG, data URI and JSX; placeholder images, text favicons and code pictures. **Business:** invoices, quotes, receipts, purchase orders, proforma invoices, credit notes, packing slips, bills and expense reports, printed or saved as PDF. Also Code 128, Code 39, ITF-14, EAN and UPC barcodes, and QR codes for Wi-Fi, contacts, email, SMS, events and places.
- New **Images** and **Files** categories. **Images:** convert, compress (also to a file size), resize for social media, crop, rotate, circle crop, borders; photo editor with 19 filters; watermark, logo, captions and memes; merge, split, contact sheets, sprite sheets and stitched screenshots; EXIF viewer and lossless EXIF removal; colors from a picture, ASCII art; white background, green screen and signature cut-outs; favicons, ICO and app icons; GIF maker, frames, reverse and speed; redact, blur or pixelate areas; browser, phone and laptop mockups; picture comparison and a QR code scanner. **Files:** type checker, hex viewer, duplicate finder, comparison, ZIP and unzip, batch rename and AES-256 file encryption. Many files at once, paste from the clipboard, download one by one or as a ZIP. Nothing is uploaded.
- New **PDF** category: merge, split, extract, delete, reorder, rotate and reverse pages; compress and grayscale; PDF to JPG, PNG, WebP, text and Markdown; images, text, Markdown, HTML and Word to PDF; watermarks, page numbers, headers, Bates numbers; pages per sheet, booklets, paper size, margins and crop; draw or type a signature, add text and pictures, highlight, and redact so that nothing is left underneath; AES-256 passwords; metadata, attachments and form flattening; a viewer with full-screen presenting. Also Word to HTML, Markdown and text. Files never leave the browser.
- New **Audio** and **Video** categories. **Audio:** convert MP3, WAV, M4A, OGG and FLAC, video to MP3, compress; trim, join, fade, loop, reverse and remove silence; volume, normalize, speed, pitch, mono and channels; file details, waveform and spectrogram pictures; tones, sweeps, noise, binaural beats and phone tones; a metronome and BPM counter. **Video:** convert MP4, WebM, MOV and MKV, compress to a file size, resize; trim, crop, rotate, mute and change speed; frames, contact sheets and GIFs; file details; screen, webcam and voice recording, and webcam photos. Everything runs on your device.
- New **Font Inspector** and **Font Previewer** (TTF, OTF, WOFF, WOFF2), **Folder Inspector** (tree and sizes), **Open Graph Image Maker** and **Font Pairing Tool**.
- New home page: a large search box, most used tools, and every category with its tools. Each category has its own page, such as `/text-tools/`.
- Search now finds preset pages such as JSON to YAML, by their English or Vietnamese name.
- Tool pages show related tools, and the sidebar stays in view with icons and counts for each group. JWT moved to Security & certificates; JSON, SQL, regex, cron and Postman tools are now under Developer.
- Case Converter has a page for each style, such as `/snake-case-converter/`, and `/slug-generator/`.
- The offline cache no longer downloads a copy of every page. All pages still open offline.

## 0.9.1

- Fixed: in JSON Formatter (since 0.9.0) the Input box sat far below Output. Input and Output start level again, and the precision-loss warning now appears under Output.

## 0.9.0

- The web app now notices a new deploy on its own: it checks when it opens, when you come back to the tab and every hour, then shows **"Torin Tools X.Y.Z is ready · Reload"**. Nothing reloads until you press Reload, so nothing you typed is lost; pending history is saved first. Before this, the offline cache kept the old version until every tab was closed or you pressed Ctrl+F5.
- History also saves pending typing when you leave or hide the page, instead of only after a 2-second pause.
- Tools that work on your own data now open with an empty field, so you can paste straight away instead of clearing an example first. Every one of them has a **Load example** button. UUID and Password Generator still show a result on arrival, and Date-Time Converter still starts at the current time.
- Input and Output now always line up side by side; JSON ↔ YAML ↔ CSV shows them in two columns like the other converters.
- New file drop area in Base64, Hash, Certificate Decoder, CSR Decoder and P12 to PEM: it spans the whole row, opens the file dialog from anywhere inside it, highlights clearly while you drag, and shows the chosen file's name and size with Change and Remove.
- The From / To row in JSON ↔ YAML ↔ CSV keeps the swap button level with both fields and stacks neatly on narrow screens. A lone option no longer stretches across the whole panel.

## 0.8.0

- New **History & data** drawer (clock icon in the header, and a History button on every tool page). History is off until you turn it on; on first visit Torin asks once. When on, what you create is kept only in this browser (IndexedDB, newest 100 items within 2 MB) and is never sent to a server. Search, filter by tool, restore an item into its tool, copy its input or output, delete one item or a tool's history, see the storage used, or clear all local data. Every tool saves to history, including the keys and passwords you type (HMAC key, JWT secret, P12 password, Postman API key), so a restore brings back the full result. File contents and backup ZIPs are never kept, only the file name and the result.
- About now has a Privacy section, and the privacy note on each tool says when history is on.
- Tools now open ready to use. UUID Generator shows a fresh UUID on arrival and makes a new one when you switch versions. JSON Formatter, JSON ↔ YAML ↔ CSV, Base64, URL, HTML entities, JWT Decoder, Regex Tester, Hash, QR Code, SQL, Case Converter, Number Base, Whitespace Remover and Text Diff start with a working example. Pasting replaces the example in one step, and Clear keeps the field empty for the rest of your visit. Examples are never stored.
- X.509 Certificate Decoder has a **Load example** button, and Color Converter has **Random color**.
- Text Diff's added/removed counts now meet WCAG contrast.

## 0.7.0

- Typing stays responsive with large inputs: auto-convert waits for a 300 ms pause once the input passes 100,000 characters, and large outputs no longer re-measure their height on every keystroke (5 keystrokes with a 2 MB JSON → YAML output went from about 12 s of CPU to 2 s).
- The Docker image now serves Brotli or gzip copies made at build time, cutting the first page load from about 830 KB to about 260 KB. Lighthouse mobile scores rose from 51–57 to 80–86. The offline cache no longer stores the unused .woff font fallbacks.
- Added **HTML Entity Encoder / Decoder** (minimal or non-ASCII encoding as named, decimal or hex references; WHATWG decoding with a double-encoding check), **Case Converter & Slug Generator** (12 naming styles line by line, slugs that drop Vietnamese accents), **Number Base Converter** (BigInt, bases 2–36, two's complement), **Color Converter** (any CSS color to HEX, RGB, HSL, HWB, OKLCH and CMYK, picker, WCAG contrast) and **QR Code Generator** (L/M/Q/H, size, quiet zone, colors with scan warnings, PNG and SVG download).
- Added **SQL Formatter** for Standard SQL, MySQL, MariaDB, PostgreSQL, SQL Server, SQLite, Oracle PL/SQL and BigQuery, with indentation and keyword case options. Comments and ?, :name, @name and $1 placeholders are kept.
- Added **JSON ↔ YAML ↔ CSV Converter** with its own pages for each direction (`/json-to-yaml/`, `/csv-to-json/` and four more). Nested objects become dotted CSV columns and back, the CSV delimiter is detected, leading zeros and long IDs stay text, and warnings cover YAML 1.1 booleans, lost comments, large numbers and spreadsheet formulas.
- Added **Regex Tester**: JavaScript regular expressions with highlighted matches, numbered and named groups, all flags and a Replace mode. Matching runs in a worker and stops after 1 second, so a runaway pattern cannot freeze the page.
- Added **Cron Expression Parser**: 5- or 6-field cron and @macros explained in English or Vietnamese, a field table, and the next 5 or 10 runs in this device's zone, UTC or any IANA zone.
- Added **X.509 Certificate Decoder**: paste a PEM certificate or chain, or open a .crt/.der file, to see subject, SANs, expiry, key, extensions and SHA-256/SHA-1 fingerprints, with a signature check between each certificate and the next.
- Added **Hash Generator**: MD5, SHA-1, SHA-224/256/384/512, SHA3-256/512 and HMAC for text, hex, Base64 or files of any size, with checksum comparison.
- Added **Password Generator**: random passwords with character-set rules and entropy, plus hex, Base64url and alphanumeric secrets.
- Every tool now has its own web address, such as `/json-formatter/` and `/vi/json-formatter/`, with its own title, description and heading, so search engines can find each tool. Old `#tool` links keep working, and the desktop app is unchanged. Set `SITE_URL` at build time to add canonical links, language alternates and `sitemap.xml`.
- New **Security & certificates** group for CSR Generator, CSR Decoder and P12 to PEM.
- Added CSR Decoder: paste or drop a PEM/DER certificate signing request to see its subject, SANs, public key, requested extensions and signature status, all on device.
- Every tool now shares one layout: primary action, Copy and Clear in the same place, one Auto-convert switch (on by default) with a visible auto-processing status, and consistent error and warning messages.
- Date-time defaults to Auto detect and offers to switch when a fixed format does not match. JSON warns about precision loss on large numbers and suggests JSONC for trailing commas. Temperature accepts comma decimals and gains Copy and Clear. JWT shows the unverified-signature warning only after decoding and explains missing parts.
- Search understands variants such as "base 64" and "uuid v4", synonyms, and Vietnamese without diacritics, with suggestions when nothing matches. Mobile has a dedicated search button.
- The sidebar opens one group at a time with valid ARIA, mobile layouts show the input sooner, touch targets are larger and placeholder contrast is higher.
- Recently used and pinned tools are remembered by tool ID only. Non-sensitive tool settings can be shared through the URL.
- English tool names now lead with common search terms, such as "JSON Formatter" and "UUID Generator".
- Added automated accessibility (axe) and UX browser tests.

## 0.6.0

- Added offline PKCS #12 (.p12 / .pfx) to PEM conversion for certificates and private keys.

## 0.5.0

- Added offline Docker, Kubernetes and Git & GitHub cheat sheets with English and Vietnamese explanations, command copy buttons and official references.
- Added file drag and drop to Base64, including Windows WebView2 configuration. Small UTF-8 results can be previewed and copied, and all conversions remain downloadable.
- Added a copy button for the CSR PEM alongside its download.
- Simplified search on All tools to a single catalog field and kept quick navigation on other pages.
- GitHub Actions now publishes the tagged web ZIP, Windows installer and portable package with checksums to GitHub Releases.

## 0.3.0

- Added URL encoding, date-time conversion, JSON and JSONC formatting, whitespace removal, and UUID generation.
- Includes Base64 text and file conversion, local JWT inspection, signing and signature verification, and Postman workspace backup.
- Added English and Vietnamese, keyboard tool search, responsive navigation, and a shared interface using Mantine, Lucide, and the Torin Brand Kit.
- Provides an installable web app, a Docker Compose setup, and Windows x64 installer and portable packages.
- Added contribution and security guidance, plus source and verification records for each tool.
