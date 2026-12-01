# Reporter interface

Reporter uses a restrained, cool neutral workspace modeled on a native source-list and split-view utility. The application toolbar, protocol rail, endpoint table, and inspector are four continuous surfaces separated by subtle tonal shifts and structural hairlines. The selected row is a full-width tint; its tone quiets when the window is inactive.

Technical records lead the hierarchy. System UI typography carries controls; monospaced numerals and addresses are reserved for data. The compact toolbar contains identity, search, Live, and Refresh. The protocol rail is narrow and carries counts. The table has sticky sortable headers, 35 px rows, and its own scroll region. The right inspector exposes the full socket address and binding scope, a copy action with manual-selection fallback, and every owner and PID.

Light mode uses white data against gray chrome and a pale inspector. Dark mode uses close-valued charcoal surfaces and a quiet blue selection. Blue marks TCP and active controls; green marks UDP. Small text uses measured high-contrast neutral tones. Hover and focus are immediate; detail changes use a short, reduced-motion-aware transition.

At the 640 × 460 minimum, protocol navigation becomes a strip below the toolbar and the inspector becomes a horizontal detail deck below the list. The owner's details remain visible in this compact arrangement. The platform provides real window chrome; Reporter draws none.

The three pre-implementation compositions and reference links are in [docs/design-directions.md](docs/design-directions.md).
