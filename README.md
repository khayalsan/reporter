# Reporter

**Find the process behind a local port without leaving your desktop.** Reporter is a read-only utility for inspecting TCP listeners and bound UDP sockets on your computer. Its compact, native-style window puts ports, addresses, and processes in a sortable table, with details in a side inspector.

![Reporter showing local endpoints and an inspector in dark mode](docs/previews/dark-standard-selected.png)

*Interface preview with sample data.*

Search by port, address, process name, or PID; filter by protocol; refresh manually or enable Live scanning every three seconds while the window is visible. Select an endpoint to see its full socket address and every reported owner, then copy the address. `/` focuses search, Enter opens the inspector, and Escape closes it.

Reporter reads local socket information. It keeps an endpoint visible when its owner is unavailable or several processes share it. It does not capture packets, inspect connection contents, scan other devices, stop processes, or send the results off your computer.

## Download and install

Open [GitHub Releases](https://github.com/khayalsan/reporter/releases) and choose the newest **Reporter preview**. Download the installer itself, not a CI artifact ZIP:

| System | Release file | Install |
| --- | --- | --- |
| Windows x64 | `Reporter_<version>_x64-setup.exe` | Run the setup executable. |
| Ubuntu 24.04 x64 | `Reporter_<version>_amd64.deb` | Open it with your package installer, or run `sudo apt install ./Reporter_0.1.0_amd64.deb` for the current version. |

These installers are unsigned previews. Windows may show a SmartScreen warning. No macOS or ARM installer is published. Reporter has no automatic updater; download a newer preview from Releases when you want to update. Each release also includes `SHA256SUMS` for checking the downloaded files.

Preview tags use `preview-<full commit SHA>` so every passing `main` build points to its exact source commit. The app's `0.1.0` version is independent of these build tags and changes only when it is explicitly updated. Release notes summarize the first public build or list changes since the preceding published release.

## Work on Reporter

Install Node.js 22.18+ (Node 24 recommended), stable Rust, and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your system. Linux builds also need Clang/libclang for socket inspection.

```sh
npm ci
npm run tauri dev
```

For a labeled browser preview with sample data, run `npm run dev` and open `http://localhost:1420/?demo=1`. A browser tab cannot inspect local sockets.

```sh
npm test
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml -p port-inspector
```

The desktop workflow builds both installers, checks that each opens, and tests the installed Ubuntu app with live TCP and UDP loopback sockets.
