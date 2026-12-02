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
