# Taller for macOS · 0.1.0

The desktop build wraps **the same Taller web editor** in a locally bundled Tauri 2 application.
The web source remains the authority. No separate version of the editor, catalogue or contours is maintained.

## First build using GitHub (recommended)

The outer ZIP contains:
- `desktop/`: desktop shell, assets, Tauri configuration, npm lockfile, native menu and secure file-save bridge.
- `.github/workflows/taller-macos.yml`: macOS universal build workflow.
- `index.html`, `config.js`, `src/app.js`: a working web snapshot including the latest hover pin / footprint changes, so the ZIP is also usable as a standalone project.

**For the existing Taller repository**, add only `desktop/` and `.github/workflows/taller-macos.yml`. Keep the current website files if they are newer. Do not upload this to the public Atles catalogue repository. Finder hides folders starting with a dot; use Cmd+Shift+. to show `.github`.

1. Commit the desktop folder and workflow to the Taller repository. If GitHub's web file uploader cannot preserve nested folders, use Git locally, or create the workflow file via **Add file → Create new file** at its exact path.
2. Open the repository → **Actions → Taller · macOS**.
3. Choose **Run workflow**, select the intended branch, and run.
4. Once the build passes, click the run and download the artifact **Taller-macOS-universal**. Inside the artifact is the installer `.dmg`. It targets Intel and Apple Silicon.
5. The initial developer build is not signed/notarized for public distribution. macOS may block opening it until it receives appropriate signing/notarization. Do not bypass macOS security policies for untrusted software.

The workflow is intentionally manual (or triggered by a `taller-v*` Git tag). It does not change the Pages deployment workflow or publish a release. If desired, use push triggers for the website source paths once you want automatic desktop builds on every published web update. GitHub macOS runner costs/allowances depend on repository/account settings.

## Build directly on your Mac

Requires a Mac running macOS 13+ with Node 22+, Rust (stable) and Apple Command Line Tools. Install the prerequisites per Tauri's official instructions: https://v2.tauri.app/start/prerequisites/

From the directory containing this project's `desktop/`, run:

```sh
cd desktop
npm ci
npm run dev
```

To generate a disk image:

```sh
rustup target add aarch64-apple-darwin x86_64-apple-darwin
npm run build -- --target universal-apple-darwin --bundles dmg
```

The DMG is in `desktop/src-tauri/target/universal-apple-darwin/release/bundle/dmg/`. The first build downloads Cargo dependencies. A Rust lockfile will be generated there in `src-tauri/Cargo.lock`; commit it from the first successful build for repeatable builds.

## Same organization and shared code

- Real macOS window controls and native Catalan menu items with familiar keyboard commands.
- Desktop document opener (Cmd+O), title search, pasted Atles catalogue and Taller record URLs, and recent sheets.
- The existing navigation rail, toolbar, canvas, compact floating islands, Inspector and publication controls.
- Existing georeferencing and landmark suggestions, reference thumbnails, pin and historical footprint previews, undo/redo, and validation logic.
- Cmd+S saves the current contour if ready or the local draft otherwise. Cmd+Shift+E opens the same proposal export workflow.
- Native Save dialog writes the exact proposal JSON. The existing import button uses the system file picker. The public catalogue and institutional links open in the default browser.
- The app uses the same live public catalogue data. For supported catalogue JSON resources only, a bounded read-only native request is available as a fallback if the webview's request fails.
- The desktop appearance is **dark**, like the web Taller; app content remains in Catalan.
- Website assets are generated into an ignored `desktop/dist/` folder; the preparation step never changes the website. Any change to the root published `index.html` is included on the next Mac build.

## Limitations of this first version

- This is the first source-based desktop release candidate. Its browser UI was regression-tested with the saved catalogue fixtures and a mock native bridge. The actual Rust/macOS binary and its runtime behaviour still need validation using the supplied macOS workflow or a Mac.
- No automatic updater or signing credentials are configured yet. Do not distribute publicly until signing/notarization is set up.
- Internet access is required for catalogue records and institutional images. The app does not yet implement offline image caching, synchronization or multi-editor locks.
- The app's drafts and Recent list are local to the installed app, separate from browser storage. Export browser proposals before migrating; open the same sheet in the app and import the proposal. Publishing remains the existing reviewed proposal process. There is no silent publication.
- This version accepts catalogue links via the native document opener, but the catalogue's existing Edita link still opens the website, not the native application. Universal deep linking is a separate integration.
- The local native commands are limited to read-only public catalogue requests, user-selected JSON file saves, and http(s) link handoff. No remote webpage is permitted to navigate inside the privileged editor webview.
