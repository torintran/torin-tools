# Deployment

## Web and PWA

Use Node.js (version in `.nvmrc`) and npm.

```sh
npm ci
npm run build
npm run serve
```

The Node server binds to localhost on port 4173 by default. Set `PORT` and `LISTEN_HOST` as needed. For a static deployment, serve `dist/` from an HTTPS origin and apply the headers in [Privacy and data flow](privacy.md).

Each page is a folder with its own `index.html` (`/json-formatter/`, `/vi/json-formatter/`, `/cheat-sheets/docker/`), so the host must serve a folder's `index.html` and should redirect `/json-formatter` to `/json-formatter/`. The bundled Node server and most static hosts do both. Old links such as `/#json-formatter` still work: the app rewrites them to the page URL.

For search engines, set `SITE_URL` to the public address when building, for example `SITE_URL=https://tools.example.com/ npm run build`. The build then adds canonical and `hreflang` links to every page and writes `sitemap.xml`. Without it, pages keep their own title, description and H1, and `robots.txt` has no sitemap line. Open the Downloads page for PWA installation guidance and update checks.

With Docker, run `docker compose up --build -d` from the repository root. The Compose stack binds the web service to `127.0.0.1:4289`. The Docker image checks health through `/version.json`.

## Optional Postman gateway

Direct browser requests are the default. If the browser blocks them, deploy the gateway on the same origin as the web app and select **Self-hosted gateway** in Postman Backup. Set `POSTMAN_GATEWAY_ENABLED=1` and `POSTMAN_GATEWAY_ORIGIN` to the public HTTPS origin before starting the server. In Compose, set them in the service's environment block. Configure the reverse proxy to disable access logging and caching for `/api/postman/*`. [Postman Backup specification](tools/postman/spec.md) · [Privacy and data flow](privacy.md).

## Windows x64

Install the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for Windows, including Rust MSVC and Microsoft C++ Build Tools.

```sh
npm ci
npm run tauri -- build --target x86_64-pc-windows-msvc --bundles nsis -- --locked
```

Output is under `src-tauri/target/x86_64-pc-windows-msvc/release/`. The NSIS installer is under `bundle/nsis/`; the portable executable needs WebView2. The [CI workflow](../.github/workflows/verify-and-package.yml) builds both Windows packages and the web ZIP. A version tag publishes those three packages and a combined `SHA256SUMS.txt` to [GitHub Releases](https://github.com/torintran/torin-tools/releases/latest) after the build and verification jobs pass.

To host packages in the app's Downloads page, place them under `dist/downloads/` after the web build and run `node scripts/checksums.mjs dist/downloads --portal`. For Docker, mount that directory and its generated `downloads.json` read-only as shown in [docker-compose.yml](../docker-compose.yml).

The update button reads the latest stable GitHub Release. A Windows build can use a fixed HTTPS manifest when `UPDATE_MANIFEST_URL` is set at build time. Keep `https://api.github.com` in the web CSP for the default check. These checks report update availability. Installation starts when the user downloads and opens the package.
