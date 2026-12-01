# Port Manager

A local, read-only desktop utility for finding TCP listeners and bound UDP endpoints. Search by port, address, process name, or PID. Switch protocols in the sidebar and refresh on demand or every three seconds while the app is visible.

Some sockets have more than one owner. If the operating system doesn't report an owner or the app can't read it, the endpoint stays in the list. Nothing is sent off the device, and the app doesn't stop processes.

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
