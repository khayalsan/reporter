# Reporter design

Reporter is a local, read-only desktop instrument for developers. The core path is to find a port, identify its owner, and copy the address without leaving the list. It distinguishes operating-system results from sample data and retains the last known scan if refresh fails.

The desktop workbench pairs a sortable table with a nonmodal endpoint inspector. Narrow windows swap the table for details without losing the search and refresh controls; closing details returns keyboard focus to the port. Protocol filters and counts stay together. Process names, PIDs, and addresses use stable, selectable text rather than graphical summaries.

Use warm paper and graphite surfaces, system type with tabular values, and a rust accent for selection and focus. Use protocol colors only with visible TCP or UDP text. The sticky header is the only translucent surface; reduce transparency or increase contrast to make it solid. Keep native window chrome, responsive press feedback, and reduced-motion support. No gradients, remote assets, or telemetry.

References: [apple-design](https://github.com/emilkowalski/skills/tree/main/skills/apple-design) for direct feedback, layout predictability, and adaptive appearance; [Impeccable](https://github.com/pbakaus/impeccable) for Operate-mode hierarchy, restrained color, and rendered-state review.
