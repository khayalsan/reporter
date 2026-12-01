# Reporter

A local, read-only desktop utility for finding TCP listeners and bound UDP endpoints. Search by port, address, process name, or PID. Switch protocols in the sidebar and refresh on demand or every three seconds while the app is visible.

Sort any column to find an endpoint. Select a row to inspect its binding address and all owners, and copy the socket address for use in other tools. Press `/` to focus search, or Escape to close details.

Some sockets have more than one owner. If the operating system doesn't report an owner or the app can't read it, the endpoint stays in the list. Nothing is sent off the device, and the app doesn't stop processes.

## Install a test build

Open a successful [Desktop checks run on `main`](https://github.com/khayalsan/reporter/actions/workflows/desktop.yml?query=branch%3Amain) and download your ZIP from **Artifacts**. You need to be signed in to GitHub with access to this repository. Artifacts expire after 30 days. Run the workflow again on `main` if you need a fresh build.

- **Windows x64:** Extract `reporter-windows-x64` and run the setup executable. It's an unsigned test build, so Windows may show a SmartScreen warning.
- **Ubuntu 24.04 x64:** Extract `reporter-ubuntu-24.04-x64` and install the `.deb` with your package installer or `sudo apt install ./<filename>.deb` from the extracted folder (replace `<filename>` with the actual name).

If you installed an earlier preview called Port Manager, uninstall it before installing Reporter.

These are test builds, not signed releases. No macOS or ARM builds are published by this workflow.

## Run locally

Install Node.js 22.18+ (Node 24 recommended), stable Rust, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform. On Linux, socket enumeration also requires Clang/libclang to build.

```sh
npm ci
npm run tauri dev
```

For an explicitly labeled preview with sample data, run `npm run dev` and open `http://localhost:1420/?demo=1`. A regular browser tab can't inspect local sockets.

## Checks

```sh
npm test
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml -p port-inspector
cargo check --locked --manifest-path src-tauri/Cargo.toml -p reporter
```

The Rust test opens actual loopback TCP and UDP sockets and verifies PID attribution. The core tests don't need a desktop webview.
