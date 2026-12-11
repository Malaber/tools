# Property tools

- /expose/ creates an A4 summary flyer and a self-contained HTML property website. Enter monetary amounts with currency and add the public hosting URL for the QR code. Browser print ("Save as PDF") is the PDF export; use A4, 100%, backgrounds on, headers/footers off. Review the print preview before publishing.
- /floor-planner/ creates a simplified rectangular, metre-based plan with separate wall segments, door markers, windows and furniture blocks. Drag objects in the 2D view (5 cm snap), or enter exact dimensions and coordinates. Export the 3D view as SVG or 1600 × 1040 PNG. Leave gaps in walls for doors. The interactive 3D projection is schematic; it is not CAD, a photorealistic renderer, or a certified floor area calculation.
- Export/import JSON to keep an editable project. The explicit transfer uses tab-local sessionStorage. Save an existing brochure before navigating to the planner; transfer opens a new brochure with the model. Alternatively import the model JSON into an existing brochure.
- The standalone HTML includes image data URLs, inline CSS, the local SVG renderer and the model. It has no runtime dependencies or external network requests. Hosting and choosing the final URL are manual.
- Themes are registered in expose/core.js and styled in expose/expose.css. The classic design uses an overlapping yellow title tab, anthracite price panel, three-column facts/contact area and a short image strip. Add a registry entry and style rules to extend the theme system.
- QR reuses the existing QR encoder; a four-module quiet zone and dark foreground are preserved. Test scan the printed QR, particularly with rounded modules.

## Exposé studio projects and designs

- Use **JSON export/import** for a single portable project file (version 1, backward compatible): fields, embedded JPEG/PNG/WebP data URLs, 3D model and camera, theme, QR settings, preview mode and zoom. JSON is not compressed. Images are resized during upload. No separate image folder is needed.
- **Save locally** stores complete named projects in IndexedDB; the library can open, duplicate and delete them. Explicit save, not automatic sync. **Own design presets** are lightweight and stored in localStorage; applying one preserves all listing data and QR destination. Browser storage is device/profile/origin-specific, may be cleared or limited, and is not a backup. Keep exported JSON files.
- The two starter examples are fictional and use eight real Pexels stock photographs from different properties. Replace all sample content before publishing. See PHOTO-CREDITS.md for sources. Stock image markers are stored in the JSON file and cleared individually when the image is replaced or removed.
- Editor-only styling lives in `editor.css`; it is not included in exported property HTML. The publication layout remains in `expose.css`.

Stock photos are fetched once by `npm run fetch:example-photos` (also called by `npm run build` through prebuild), cached in the ignored `expose/example-photos/` directory, then copied into `dist` by the existing build. A fresh checkout needs network access to images.pexels.com for this step; subsequent builds reuse valid cached JPEG files. The browser only requests assets from the tool's own origin; JSON and HTML export embed the actual bytes. No stock-photo requests are made at runtime.
