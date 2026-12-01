# Reporter

Reporter is a local, read-only desktop utility for inspecting TCP listeners and bound UDP endpoints. It shows each endpoint's protocol, local address, port, and zero, one, or multiple owning processes when the operating system reports them. Missing owners do not hide endpoints.

The primary task is to scan the list, narrow it by protocol or search, sort it, inspect one endpoint, and copy its full socket address. Refresh runs manually or every three seconds while the app is visible when Live is enabled. A normal browser cannot read device sockets; the browser preview uses sample data only with `?demo=1`.

Reporter keeps its existing `dev.khayal.reporter` app identifier. The visual direction is a compact native-feeling developer utility across macOS, Windows, and Ubuntu. The product remains read-only and does not change networking behavior.
