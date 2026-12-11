# Property tools

- /expose/ creates an A4 summary flyer and a self-contained HTML property website. Enter monetary amounts with currency and add the public hosting URL for the QR code. Browser print ("Save as PDF") is the PDF export; use A4, 100%, backgrounds on, headers/footers off. Review the print preview before publishing.
- /floor-planner/ creates a simplified rectangular, metre-based plan with separate wall segments, door markers, windows and furniture blocks. Leave gaps in walls for doors. The interactive 3D projection is schematic; it is not CAD, a photorealistic renderer, or a certified floor area calculation.
- Export/import JSON to keep an editable project. The explicit transfer uses tab-local sessionStorage. Save an existing brochure before navigating to the planner; transfer opens a new brochure with the model. Alternatively import the model JSON into an existing brochure.
- The standalone HTML includes image data URLs, inline CSS, the local SVG renderer and the model. It has no runtime dependencies or external network requests. Hosting and choosing the final URL are manual.
- Themes are registered in expose/core.js and styled in expose/expose.css. The classic design uses an overlapping yellow title tab, anthracite price panel, three-column facts/contact area and a short image strip. Add a registry entry and style rules to extend the theme system.
- QR reuses the existing QR encoder; a four-module quiet zone and dark foreground are preserved. Test scan the printed QR, particularly with rounded modules.
