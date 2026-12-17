<!-- ppt-master-schema: spec-lock/v1 -->
# Execution Lock

## canvas
- viewBox: `0 0 1280 720`
- format: PPT 16:9

## communication
- primary_language: id-ID
- audience: Dosen penguji, tim teknis
- objective: Presentasi demo end-to-end: arsitektur, workflow demo, query kompleks, OLAP, benchmark → pemahaman lengkap arsitektur, workflow, dan optimasi database
- core_message: DanusGo: sistem e-commerce dengan database scaling, OLAP, dan constraint anti-overselling
- consumption_mode: presentation

## mode
- mode: custom
- mode_behavior: Presentasi formal-profesional dengan alur 5 babak: overview, seller flow, transaction, admin/analytics, summary. Fokus pada data integrity (constraint/trigger/lock) dan analytics (ROLLUP/CUBE/Heatmap).

## visual_style
- visual_style: modern minimalis
- visual_style_behavior: Modern minimalis dengan palet biru-putih. Headline biru (#1E88E5), body text hitam (#212121), background putih (#FFFFFF). Layout: top-down, balanced center-left, visual weight kanan untuk ilustrasi. Typography: Inter (fallback: Calibri, Arial). Spacing: margin 40 px, block gap 32 px, column gutter 24 px, corner radius 8 px, body leading 32 px.

## colors
- background: #FFFFFF
- secondary_background: #F8F9FA
- primary: #1E88E5
- accent: #1565C0
- secondary_accent: #29B6F6
- body_text: #212121
- secondary_text: #757575
- divider: #E0E0E0

## typography
- font_family: Inter, Calibri, Arial, sans-serif
- body_family: Inter, Calibri, Arial, sans-serif
- title_family: Inter, Calibri, Arial, sans-serif
- body: 24
- title: 44
- subtitle: 32
- annotation: 18

## icons
- library: tabler-filled
- inventory: product, order, store, database, chart

## page_rhythm
- P01: anchor
- P02: anchor
- P03: anchor
- P04: anchor
- P05: anchor
- P06: anchor
- P07: anchor
- P08: anchor
- P09: anchor
- P10: anchor
- P11: anchor
- P12: anchor
- P13: anchor
- P14: anchor
- P15: anchor
- P16: anchor
- P17: anchor
- P18: anchor
- P19: anchor
- P20: anchor
- P21: anchor
- P22: anchor
- P23: anchor
- P24: anchor
- P25: anchor
- P26: anchor
- P27: anchor
- P28: anchor
- P29: anchor
- P30: anchor
- P31: anchor
- P32: anchor
- P33: anchor
- P34: anchor
- P35: anchor
- P36: anchor

## pptx_structure
- mode: flat

## forbidden
- `mask`, `<style>`, `class`, external CSS, `<foreignObject>`, `textPath`, `@font-face`, `<animate*>`, `<set>`, `<script>` / event attributes, `<iframe>`
- HTML named entities in text; write typography as raw Unicode and escape XML reserved characters
- Tidak gunakan阴影 dan glow (user)
- Placeholder tidak boleh berisi teks asli — hanya label `[Screenshot: nama halaman]` (user)
- Nomor slide harus konsisten 01–36 (user)

## images
- p01: images/placeholder-cover.png | source=placeholder | crop=no-crop
- p06: images/placeholder-erd.png | source=placeholder | crop=no-crop
- p07: images/placeholder-flow.png | source=placeholder | crop=no-crop
- p08: images/placeholder-sitemap.png | source=placeholder | crop=no-crop
- p09: images/placeholder-buyer-demo.png | source=placeholder | crop=no-crop
- p10: images/placeholder-seller-product.png | source=placeholder | crop=no-crop
- p11: images/placeholder-seller-sesi.png | source=placeholder | crop=no-crop
- p12: images/placeholder-seller-kasir.png | source=placeholder | crop=no-crop
- p13: images/placeholder-checkout.png | source=placeholder | crop=no-crop
- p14: images/placeholder-pickup.png | source=placeholder | crop=no-crop
- p18: images/placeholder-admin-dashboard.png | source=placeholder | crop=no-crop
- p19: images/placeholder-admin-report.png | source=placeholder | crop=no-crop
- p21: images/placeholder-olap.png | source=placeholder | crop=no-crop
- p22: images/placeholder-benchmark.png | source=placeholder | crop=no-crop
- p23: images/placeholder-benchmark.png | source=placeholder | crop=no-crop

## page_visualizations
- P14: chart/rollup_chart
- P15: chart/cube_chart
- P22: chart/heatmap_chart
