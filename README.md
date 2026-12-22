# Torin Tools

Local-first developer utilities for the web and Windows, with an English and Vietnamese interface. Every tool processes data on your device, except one: Postman Backup connects to the Postman API.

[Downloads](https://github.com/torintran/torin-tools/releases) · [Roadmap](docs/roadmap.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Tools

| Tool | What it does |
| --- | --- |
| [Base64](docs/tools/base64/spec.md) | Encode and decode text or files up to 100 MiB in standard or URL-safe Base64. |
| [URL encoder](docs/tools/url-encoder/spec.md) | Encode and decode URL components, full URIs, and form values. |
| [Date-time converter](docs/tools/date-time-converter/spec.md) | Convert between Unix timestamps, ISO/RFC date strings, Excel serial dates, and ObjectId timestamps. |
| [JSON formatter](docs/tools/json-formatter/spec.md) | Format or minify JSON, with optional JSONC input. |
| [Whitespace remover](docs/tools/whitespace-remover/spec.md) | Strip whitespace and line breaks from text. |
| [JWT Decoder](docs/tools/jwt/spec.md) | Inspect claims, sign JWTs, and verify signatures with a supplied key. |
| [UUIDs generator](docs/tools/uuid/spec.md) | Generate Nil, Max, and UUID versions 1, 3, 4, 5, 6, and 7. |
| [CSR Generator](docs/tools/csr/spec.md) | Generate a PKCS #10 CSR and RSA private key locally. |
| [CSR Decoder](docs/tools/csr-decoder/spec.md) | Inspect a CSR's subject, SANs, public key, extensions and signature locally. |
| [X.509 Certificate Decoder](docs/tools/certificate-decoder/spec.md) | Decode certificates and chains: subject, SANs, expiry, key, extensions, fingerprints and chain order. |
| [Hash Generator](docs/tools/hash-generator/spec.md) | MD5, SHA-1, SHA-2, SHA-3 and HMAC of text or files, with checksum comparison. |
| [Password Generator](docs/tools/password-generator/spec.md) | Strong random passwords, API keys and secrets. |
| [P12 to PEM](docs/tools/pkcs12/spec.md) | Extract certificates and private keys from a `.p12` or `.pfx` file locally. |
| [MAC address lookup](docs/tools/mac-address-lookup/spec.md) | Find the registered organization for a MAC address or OUI. |
| [Regex Tester](docs/tools/regex-tester/spec.md) | Test JavaScript regular expressions: highlighted matches, capture groups and replacement. |
| [Cron Expression Parser](docs/tools/cron-expression-parser/spec.md) | Explain a cron expression and list its next runs in any time zone. |
| [JSON ↔ YAML ↔ CSV Converter](docs/tools/json-yaml-csv-converter/spec.md) | Convert JSON, YAML and CSV in any direction, with nested keys and delimiter detection. |
| [SQL Formatter](docs/tools/sql-formatter/spec.md) | Format SQL for MySQL, PostgreSQL, SQL Server, SQLite, Oracle, BigQuery and more. |
| [Number Base Converter](docs/tools/number-base-converter/spec.md) | Binary, octal, decimal, hex and bases 2–36 at any size, with two's complement. |
| [Color Converter](docs/tools/color-converter/spec.md) | HEX, RGB, HSL, HWB, OKLCH and CMYK, with a picker and WCAG contrast. |
| [HTML Entity Encoder / Decoder](docs/tools/html-entities/spec.md) | Escape text for HTML or decode named and numeric entities. |
| [Case Converter & Slug Generator](docs/tools/case-converter/spec.md) | camelCase, snake_case, kebab-case and more, plus URL slugs without accents. |
| [QR Code Generator](docs/tools/qr-code-generator/spec.md) | QR codes from text or links as PNG or SVG. |
| [Temperature converter](docs/tools/temperature-converter/spec.md) | Convert Celsius, Fahrenheit, and kelvin. |
| [Text diff](docs/tools/text-diff/spec.md) | Compare texts and highlight added and removed lines. |
| [Postman Backup](docs/tools/postman/spec.md) | Export workspace metadata, collections, environments, and globals to a ZIP. |
| [.gitignore Generator](docs/tools/quick-tools/spec.md) | Build a .gitignore file for your language, editor and system. |
| [Add Watermark to PDF](docs/tools/quick-tools/spec.md) | Put text or a logo across PDF pages. 3 more pages. |
| [Aspect Ratio Calculator](docs/tools/quick-tools/spec.md) | Find an aspect ratio and scale a width or height to match. 3 more pages. |
| [Audio Converter](docs/tools/quick-tools/spec.md) | Convert between MP3, WAV, M4A and OGG, many files at once. 7 more pages. |
| [Audio Inspector](docs/tools/quick-tools/spec.md) | See length, codec, bitrate, loudness and tags. 2 more pages. |
| [Audio Trimmer](docs/tools/quick-tools/spec.md) | Cut a part out of a song or recording, with fades. 5 more pages. |
| [Barcode Generator](docs/tools/quick-tools/spec.md) | Make Code 128, Code 39 and ITF-14 barcodes as SVG or PNG. 2 more pages. |
| [BMI Calculator](docs/tools/quick-tools/spec.md) | Calculate your body mass index and the normal weight for your height. 2 more pages. |
| [Browser Mockup Generator](docs/tools/quick-tools/spec.md) | Put a screenshot in a browser window on a nice background. 5 more pages. |
| [Chmod Calculator](docs/tools/quick-tools/spec.md) | Convert Unix permissions between 755 and rwxr-xr-x and see who can do what. |
| [Color Palette Generator](docs/tools/quick-tools/spec.md) | Build a matching color palette from one color. 3 more pages. |
| [Compare Two Images](docs/tools/quick-tools/spec.md) | Find and mark every pixel that differs between two pictures. |
| [Compress PDF](docs/tools/quick-tools/spec.md) | Make a PDF smaller by re-saving its pictures. 1 more page. |
| [CSS Box Shadow Generator](docs/tools/quick-tools/spec.md) | Adjust a box shadow and copy the CSS. 7 more pages. |
| [CSS Gradient Generator](docs/tools/quick-tools/spec.md) | Make a linear, radial or conic gradient and copy the CSS. 4 more pages. |
| [CSV Cleaner](docs/tools/quick-tools/spec.md) | Trim cells, drop empty rows and remove duplicates in a CSV file. 12 more pages. |
| [cURL Converter](docs/tools/quick-tools/spec.md) | Turn a cURL command into code for JavaScript, Python and more. 5 more pages. |
| [Date Difference Calculator](docs/tools/quick-tools/spec.md) | Count the days, weeks, months and working days between two dates. 5 more pages. |
| [Encrypt File](docs/tools/quick-tools/spec.md) | Lock a file with a password using AES-256. 1 more page. |
| [Encrypt Text](docs/tools/quick-tools/spec.md) | Lock a message with a password using AES-256. 1 more page. |
| [EXIF Viewer](docs/tools/quick-tools/spec.md) | See the camera, date, settings and GPS location stored in a photo. 2 more pages. |
| [Fancy Text Generator](docs/tools/quick-tools/spec.md) | Turn text into 21 Unicode styles to paste into bios, posts and chats. 8 more pages. |
| [Favicon Generator](docs/tools/quick-tools/spec.md) | Make favicon.ico, phone icons, a web manifest and the HTML from one picture. 2 more pages. |
| [File Type Checker](docs/tools/quick-tools/spec.md) | See what a file really is from its content, with size and SHA-256. 5 more pages. |
| [Find and Replace Text](docs/tools/quick-tools/spec.md) | Find and replace text online, with whole-word and regular expression search. |
| [Font Inspector](docs/tools/quick-tools/spec.md) | See the names, languages, features and licence in a font file. 1 more page. |
| [Fuel Cost Calculator](docs/tools/quick-tools/spec.md) | Calculate the fuel and cost of a trip. 1 more page. |
| [GIF Maker](docs/tools/quick-tools/spec.md) | Turn pictures into an animated GIF. 3 more pages. |
| [Git Branch Name Generator](docs/tools/quick-tools/spec.md) | Make a clean Git branch name from a ticket and a description. 2 more pages. |
| [HTML Formatter](docs/tools/quick-tools/spec.md) | Indent and tidy HTML code. 8 more pages. |
| [HTML Playground](docs/tools/quick-tools/spec.md) | Write HTML and CSS and see the page as you type. 1 more page. |
| [HTTP Status Codes](docs/tools/quick-tools/spec.md) | Look up every HTTP status code and what it means. 3 more pages. |
| [Image Color Extractor](docs/tools/quick-tools/spec.md) | Get the main colors of a picture as HEX and RGB. 1 more page. |
| [Image Compressor](docs/tools/quick-tools/spec.md) | Make JPG, PNG and WebP files smaller and see how much you save. 4 more pages. |
| [Image Converter](docs/tools/quick-tools/spec.md) | Convert images to JPG, PNG, WebP, BMP or ICO, many at once. 15 more pages. |
| [Image Cropper](docs/tools/quick-tools/spec.md) | Crop a picture by dragging, by ratio or by exact pixels. 7 more pages. |
| [Image Resizer](docs/tools/quick-tools/spec.md) | Resize pictures to exact pixels, many at once. 4 more pages. |
| [Image to PDF Converter](docs/tools/quick-tools/spec.md) | Put pictures into one PDF, one on each page. 2 more pages. |
| [Invoice Generator](docs/tools/quick-tools/spec.md) | Fill in an invoice and save it as PDF, without an account. 8 more pages. |
| [JSON Validator](docs/tools/quick-tools/spec.md) | Validate JSON and see the exact line, column and reason of an error. 11 more pages. |
| [Key Pair Generator](docs/tools/quick-tools/spec.md) | Generate Ed25519, ECDSA or RSA keys in PEM format. 2 more pages. |
| [Keyboard Tester](docs/tools/quick-tools/spec.md) | Press every key to check it works, and see its key and code. |
| [Loan / EMI Calculator](docs/tools/quick-tools/spec.md) | Calculate the monthly payment, total interest and yearly balance of a loan. 8 more pages. |
| [Lorem Ipsum Generator](docs/tools/quick-tools/spec.md) | Generate placeholder paragraphs, sentences or words for a design. |
| [Markdown Preview](docs/tools/quick-tools/spec.md) | Write Markdown and see the formatted page beside it. 5 more pages. |
| [Merge Images](docs/tools/quick-tools/spec.md) | Join pictures side by side or one below the other. 4 more pages. |
| [Merge PDF](docs/tools/quick-tools/spec.md) | Join several PDF files into one, in the order you choose. 1 more page. |
| [Metronome](docs/tools/quick-tools/spec.md) | Keep time at any tempo and bar length. 1 more page. |
| [Mock Data Generator](docs/tools/quick-tools/spec.md) | Generate realistic test rows with names, emails, dates and more. 3 more pages. |
| [My Browser Information](docs/tools/quick-tools/spec.md) | See your browser, system, screen and settings as websites see them. 1 more page. |
| [Organize PDF Pages](docs/tools/quick-tools/spec.md) | Reorder, turn, duplicate and remove pages. 2 more pages. |
| [Passphrase Generator](docs/tools/quick-tools/spec.md) | Generate strong passwords made of random words you can remember. |
| [Password Protect PDF](docs/tools/quick-tools/spec.md) | Lock a PDF with a password and AES-256 encryption. 2 more pages. |
| [PDF Inspector](docs/tools/quick-tools/spec.md) | See the pages, sizes, fonts, version and metadata of a PDF. 5 more pages. |
| [PDF Pages per Sheet](docs/tools/quick-tools/spec.md) | Print 2, 4 or more pages on one sheet. 4 more pages. |
| [PDF to JPG Converter](docs/tools/quick-tools/spec.md) | Save each PDF page as a JPG picture. 4 more pages. |
| [PDF to Text Converter](docs/tools/quick-tools/spec.md) | Copy the text out of a PDF. 3 more pages. |
| [PDF Viewer](docs/tools/quick-tools/spec.md) | Read a PDF or present it full screen like slides. |
| [Percentage Calculator](docs/tools/quick-tools/spec.md) | Work out a percent of a number, what percent one number is of another, or the whole. 5 more pages. |
| [Photo Editor](docs/tools/quick-tools/spec.md) | Adjust brightness, contrast, color, sharpness and more, on one photo or many. 19 more pages. |
| [Placeholder Image Generator](docs/tools/quick-tools/spec.md) | Make a placeholder image of any size as SVG or PNG. 3 more pages. |
| [Profit Margin Calculator](docs/tools/quick-tools/spec.md) | Calculate margin, markup and profit from cost and price. 13 more pages. |
| [QR Code Scanner](docs/tools/quick-tools/spec.md) | Read QR codes from a photo or screenshot. |
| [Random String Generator](docs/tools/quick-tools/spec.md) | Generate secure random strings from the characters you choose. 10 more pages. |
| [Redact Image](docs/tools/quick-tools/spec.md) | Black out names, numbers and faces before you share a screenshot. 2 more pages. |
| [Regex Match Extractor](docs/tools/quick-tools/spec.md) | Pull every match, or one capture group, out of a text. 2 more pages. |
| [Remove White Background](docs/tools/quick-tools/spec.md) | Make the white or plain background of a picture transparent. 2 more pages. |
| [Screen Recorder](docs/tools/quick-tools/spec.md) | Record your screen, a window or a tab as MP4 or WebM. 3 more pages. |
| [SemVer Calculator](docs/tools/quick-tools/spec.md) | Compare two semantic versions and get the next patch, minor and major. |
| [Sign PDF](docs/tools/quick-tools/spec.md) | Draw or type a signature and place it on a page. 4 more pages. |
| [Social Media Character Counter](docs/tools/quick-tools/spec.md) | See whether a post fits X, Instagram, LinkedIn and other networks. 3 more pages. |
| [Split PDF](docs/tools/quick-tools/spec.md) | Split a PDF into single pages, equal parts or page ranges. 3 more pages. |
| [SQL IN Clause Generator](docs/tools/quick-tools/spec.md) | Turn a list of values into a quoted SQL IN (…) clause. 1 more page. |
| [Statistics Calculator](docs/tools/quick-tools/spec.md) | Calculate the mean, median, mode, standard deviation, quartiles and outliers of a list. 15 more pages. |
| [Stopwatch](docs/tools/quick-tools/spec.md) | Time anything and record laps. 2 more pages. |
| [Subnet Calculator](docs/tools/quick-tools/spec.md) | Calculate the network, broadcast, host range and mask of an IPv4 CIDR block. 4 more pages. |
| [SVG Optimizer](docs/tools/quick-tools/spec.md) | Make SVG files smaller by removing editor data and extra digits. 4 more pages. |
| [Text Cleaner](docs/tools/quick-tools/spec.md) | Clean up messy text: trim lines, collapse spaces, drop empty and duplicate lines. 10 more pages. |
| [Text Encoder / Decoder](docs/tools/quick-tools/spec.md) | Convert text to and from hex, binary, octal, byte codes, Unicode, Base32, Morse and more. 20 more pages. |
| [Text Extractor](docs/tools/quick-tools/spec.md) | Pull emails, links, phone numbers, numbers, hashtags or mentions out of any text. 6 more pages. |
| [Text Redactor](docs/tools/quick-tools/spec.md) | Hide emails, phone numbers, cards and keys before you share a text. |
| [Text to PDF Converter](docs/tools/quick-tools/spec.md) | Turn plain text into a PDF with text you can select. 3 more pages. |
| [Time Zone Converter](docs/tools/quick-tools/spec.md) | Convert a date and time between cities and time zones. 3 more pages. |
| [Tone Generator](docs/tools/quick-tools/spec.md) | Make a sine, square, triangle or sawtooth tone at any pitch. 4 more pages. |
| [TOTP Code Generator](docs/tools/quick-tools/spec.md) | Generate two-factor codes from a secret key to test your setup. |
| [Type Scale Generator](docs/tools/quick-tools/spec.md) | Get a set of matching font sizes from a base size and ratio. 5 more pages. |
| [Unicode Character Inspector](docs/tools/quick-tools/spec.md) | Inspect every character: code point, UTF-8 and UTF-16 bytes, and type. 1 more page. |
| [Unit Converter](docs/tools/quick-tools/spec.md) | Convert length, weight, area, volume, speed, data, time, pressure, energy, power and angle. 11 more pages. |
| [URL Parser](docs/tools/quick-tools/spec.md) | Break a URL into protocol, host, port, path, query parameters and fragment. 4 more pages. |
| [Video Converter](docs/tools/quick-tools/spec.md) | Convert between MP4, WebM, MOV and MKV on your own device. 6 more pages. |
| [Video Inspector](docs/tools/quick-tools/spec.md) | See size, frame rate, codecs and bitrate. |
| [Video to Images](docs/tools/quick-tools/spec.md) | Save frames from a video as JPG, PNG or WebP. 2 more pages. |
| [Video Trimmer](docs/tools/quick-tools/spec.md) | Keep only the part of a video you need. 4 more pages. |
| [Volume Changer](docs/tools/quick-tools/spec.md) | Make sound files louder or quieter. 5 more pages. |
| [Watermark Images](docs/tools/quick-tools/spec.md) | Put your name or copyright on many photos at once. 4 more pages. |
| [Wi-Fi QR Code Generator](docs/tools/quick-tools/spec.md) | Let guests join your Wi-Fi by scanning a QR code. 5 more pages. |
| [Word Counter](docs/tools/quick-tools/spec.md) | Count words, characters, sentences and paragraphs, with reading time. 7 more pages. |
| [Word to HTML Converter](docs/tools/quick-tools/spec.md) | Turn a DOCX file into clean HTML. 2 more pages. |
| [ZIP File Creator](docs/tools/quick-tools/spec.md) | Pack files into a ZIP archive. 2 more pages. |

Use **Ctrl+K** or **⌘K** to find a tool. Local tools work offline once the web app has cached their assets. Postman Backup requires network access and an API key. [Data handling and privacy](docs/privacy.md).

## Cheat Sheets

Use **Cheat Sheets** in the app for offline command examples with copy buttons and official references. [Docker, Kubernetes, and Git & GitHub](docs/cheat-sheets/README.md).

## Run it

**Windows x64.** Get the installer or portable ZIP from [GitHub Releases](https://github.com/torintran/torin-tools/releases).

**Docker.** From the repository root:

```sh
docker compose up --build -d
```

Open [localhost:4289](http://localhost:4289/).

**Develop locally.** With Node.js (version in `.nvmrc`) and npm:

```sh
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). For a production build, gateway setup, or Windows packaging, see [Deployment](docs/deployment.md).

## Project documentation

- [Tool specifications and archived references](docs/tools/README.md)
- [Architecture](docs/design.md) and [tool development rules](docs/tool-development.md)
- [Changelog](CHANGELOG.md) and [verification history](docs/verification.md)

## License

[Apache License 2.0](LICENSE) · [Copyright notice](NOTICE). Maintained by Torin Tran.
