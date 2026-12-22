# Torin Tools

Local-first developer utilities for the web and Windows, with an English and Vietnamese interface. Twenty-five tools process data on your device. Postman Backup connects to the Postman API.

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
| [Aspect Ratio Calculator](docs/tools/quick-tools/spec.md) | Find an aspect ratio and scale a width or height to match. 3 more pages. |
| [BMI Calculator](docs/tools/quick-tools/spec.md) | Calculate your body mass index and the normal weight for your height. 2 more pages. |
| [Chmod Calculator](docs/tools/quick-tools/spec.md) | Convert Unix permissions between 755 and rwxr-xr-x and see who can do what. |
| [Date Difference Calculator](docs/tools/quick-tools/spec.md) | Count the days, weeks, months and working days between two dates. 5 more pages. |
| [Fancy Text Generator](docs/tools/quick-tools/spec.md) | Turn text into 21 Unicode styles to paste into bios, posts and chats. 8 more pages. |
| [Find and Replace Text](docs/tools/quick-tools/spec.md) | Find and replace text online, with whole-word and regular expression search. |
| [Fuel Cost Calculator](docs/tools/quick-tools/spec.md) | Calculate the fuel and cost of a trip. 1 more page. |
| [Git Branch Name Generator](docs/tools/quick-tools/spec.md) | Make a clean Git branch name from a ticket and a description. 2 more pages. |
| [HTTP Status Codes](docs/tools/quick-tools/spec.md) | Look up every HTTP status code and what it means. 3 more pages. |
| [JSON Validator](docs/tools/quick-tools/spec.md) | Validate JSON and see the exact line, column and reason of an error. 9 more pages. |
| [Loan / EMI Calculator](docs/tools/quick-tools/spec.md) | Calculate the monthly payment, total interest and yearly balance of a loan. 8 more pages. |
| [Lorem Ipsum Generator](docs/tools/quick-tools/spec.md) | Generate placeholder paragraphs, sentences or words for a design. |
| [Percentage Calculator](docs/tools/quick-tools/spec.md) | Work out a percent of a number, what percent one number is of another, or the whole. 5 more pages. |
| [Profit Margin Calculator](docs/tools/quick-tools/spec.md) | Calculate margin, markup and profit from cost and price. 11 more pages. |
| [Random String Generator](docs/tools/quick-tools/spec.md) | Generate secure random strings from the characters you choose. 10 more pages. |
| [SemVer Calculator](docs/tools/quick-tools/spec.md) | Compare two semantic versions and get the next patch, minor and major. |
| [SQL IN Clause Generator](docs/tools/quick-tools/spec.md) | Turn a list of values into a quoted SQL IN (…) clause. 1 more page. |
| [Statistics Calculator](docs/tools/quick-tools/spec.md) | Calculate the mean, median, mode, standard deviation, quartiles and outliers of a list. 12 more pages. |
| [Subnet Calculator](docs/tools/quick-tools/spec.md) | Calculate the network, broadcast, host range and mask of an IPv4 CIDR block. 4 more pages. |
| [Text Cleaner](docs/tools/quick-tools/spec.md) | Clean up messy text: trim lines, collapse spaces, drop empty and duplicate lines. 10 more pages. |
| [Text Encoder / Decoder](docs/tools/quick-tools/spec.md) | Convert text to and from hex, binary, octal, byte codes, Unicode, Base32, Morse and more. 20 more pages. |
| [Text Extractor](docs/tools/quick-tools/spec.md) | Pull emails, links, phone numbers, numbers, hashtags or mentions out of any text. 6 more pages. |
| [Unicode Character Inspector](docs/tools/quick-tools/spec.md) | Inspect every character: code point, UTF-8 and UTF-16 bytes, and type. 1 more page. |
| [Unit Converter](docs/tools/quick-tools/spec.md) | Convert length, weight, area, volume, speed, data, time, pressure, energy, power and angle. 11 more pages. |
| [URL Parser](docs/tools/quick-tools/spec.md) | Break a URL into protocol, host, port, path, query parameters and fragment. 4 more pages. |
| [Word Counter](docs/tools/quick-tools/spec.md) | Count words, characters, sentences and paragraphs, with reading time. 7 more pages. |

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
