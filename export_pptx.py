#!/usr/bin/env python3
"""Export DanusGo PPTX presentation with speaker notes and placeholder images."""

import os
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.enum.text import PP_ALIGN
from pptx.dml.color import RGBColor

# Paths
PROJECT_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_PATH = os.path.join(PROJECT_DIR, "DanusGo_Presentation_Final.pptx")
IMAGES_DIR = os.path.join(PROJECT_DIR, "images")

# Branding colors (RGB)
COLORS = {
    "primary": RGBColor(30, 136, 229),   # #1E88E5
    "accent": RGBColor(21, 101, 192),    # #1565C0
    "body": RGBColor(33, 33, 33),        # #212121
    "bg": RGBColor(255, 255, 255),       # #FFFFFF
    "bg_sec": RGBColor(248, 249, 250),   # #F8F9FA
    "divider": RGBColor(224, 224, 224),  # #E0E0E0
}

# Slide content (36 slides)
SLIDES = [
    # Cover & Agenda (1-2)
    {
        "title": "DanusGo — Sistem E-commerce Modern",
        "subtitle": "Presentasi Final Project Basis Data Lanjut",
        "content": [
            "Tim: [Nama anggota]",
            "Dosen Penguji: [Nama dosen]",
            "Tanggal: 7 Desember 2026",
        ],
        "image": "placeholder-cover.svg",
        "notes": "Waktu: 1 menit. Perkenalan tim dan topik presentasi.",
    },
    {
        "title": "Agenda Presentasi",
        "subtitle": "Alur presentasi terstruktur dalam 5 babak",
        "content": [
            "Babak 1: Registrasi & Profil",
            "Babak 2: Seller Flow (Produk, Sesi, Kasir)",
            "Babak 3: Transaksi End-to-End (Checkout, Pickup)",
            "Babak 4: Admin Control & Dashboard",
            "Babak 5: OLAP Dashboard & Benchmark",
        ],
        "notes": "Waktu: 30 detik. Ringkas alur presentasi.",
    },
    # Overview (3-7)
    {
        "title": "Latar Belakang & Masalah",
        "content": [
            "E-commerce tumbuh pesat, traffic tinggi",
            "Tantangan: concurrency, data integrity, reporting",
            "Masalah: overselling, slow query, no analytical reporting",
        ],
        "notes": "Waktu: 1 menit. Konteks industri dan gap teknis.",
    },
    {
        "title": "Arsitektur Sistem",
        "content": [
            "Frontend: React (frontend/src/App.tsx)",
            "Backend: FastAPI (backend/app/routers/*.py)",
            "Database: PostgreSQL 15+ dengan extension",
            "Cache: Redis untuk session & cache",
        ],
        "notes": "Waktu: 1 menit. Layer architecture dan separation concern.",
    },
    {
        "title": "Database Schema Overview",
        "content": [
            "12 tabel utama dengan foreign key integrity",
            "Users, Products, Categories, Sessions, Carts",
            "Orders, Payments, Addresses, ProductImages",
        ],
        "notes": "Waktu: 45 detik. Overview schema dan relasi.",
    },
    {
        "title": "ERD (Entity Relationship Diagram)",
        "content": [
            "12 tabel utama dengan relasi foreign key & cascade",
        ],
        "image": "placeholder-erd.svg",
        "notes": "Waktu: 30 detik. Visual ERD untuk validasi struktur.",
    },
    {
        "title": "User Flow & Sitemap",
        "content": [
            "Buyer: register → browse → cart → checkout → pickup",
            "Seller: register → add product → manage sesi → kasir",
            "Admin: login → dashboard → report → user/product management",
        ],
        "image": "placeholder-flow.svg",
        "notes": "Waktu: 1 menit. Alur pengguna dan struktur halaman.",
    },
    # Demo Babak 1 (8)
    {
        "title": "Demo Babak 1: Registrasi & Profil",
        "content": [
            "Regis buyer (email, password, nama, alamat)",
            "Regis seller (tambah data toko)",
            "Login & home page",
        ],
        "image": "placeholder-buyer-demo.svg",
        "notes": "Waktu: 2 menit. Demo end-to-end user onboarding.",
    },
    # Demo Babak 2 (9-11)
    {
        "title": "Demo Babak 2.1: Product Management",
        "content": [
            "Add product (nama, kategori, harga, stok)",
            "Upload product images (multi)",
            "Edit/delete product",
        ],
        "image": "placeholder-seller-product.svg",
        "notes": "Waktu: 1 menit. Seller product CRUD flow.",
    },
    {
        "title": "Demo Babak 2.2: Sesi Management",
        "content": [
            "Add session (nama, start/end time)",
            "Edit/delete session",
            "Assign product ke sesi",
        ],
        "image": "placeholder-seller-sesi.svg",
        "notes": "Waktu: 1 menit. Seller logistics flow.",
    },
    {
        "title": "Demo Babak 2.3: Kasir & Checkout",
        "content": [
            "View cart items",
            "Checkout (pilih sesi, alamat)",
            "Payment confirmation",
        ],
        "image": "placeholder-seller-kasir.svg",
        "notes": "Waktu: 1 menit. Seller transaction flow.",
    },
    # Demo Babak 3 (12-13)
    {
        "title": "Demo Babak 3.1: Buyer Checkout",
        "content": [
            "View cart summary",
            "Select address",
            "Choose session pickup",
        ],
        "image": "placeholder-checkout.svg",
        "notes": "Waktu: 1 menit. Buyer purchase flow.",
    },
    {
        "title": "Demo Babak 3.2: Pickup Process",
        "content": [
            "Order list & status",
            "Pickup confirmation",
        ],
        "image": "placeholder-pickup.svg",
        "notes": "Waktu: 30 detik. Buyer pickup verification.",
    },
    # Query Kompleks (14-16)
    {
        "title": "Query Kompleks 1: ROLLUP",
        "content": [
            "Query: SELECT category, SUM(amount) FROM orders GROUP BY ROLLUP(category)",
            "Result: subtotal per kategori + grand total",
        ],
        "notes": "Waktu: 1 menit. Agregasi penjualan per kategori.",
    },
    {
        "title": "Query Kompleks 2: CUBE",
        "content": [
            "Query: SELECT category, payment_type, SUM(amount) FROM orders GROUP BY CUBE(category, payment_type)",
            "Result: semua kombinasi subtotal",
        ],
        "notes": "Waktu: 1 menit. Multi-dimensi aggregation.",
    },
    {
        "title": "Query Kompleks 3-5: Heatmap, Constraint, Lock",
        "content": [
            "Heatmap jam sibuk: EXTRACT(hour FROM created_at), COUNT(*)",
            "Exclusion constraint (GIST): anti-overlap sesi",
            "Row-level locking: SELECT ... FOR UPDATE",
        ],
        "notes": "Waktu: 1 menit. Integrity & performance optimizations.",
    },
    # Admin & Analytics (17-21)
    {
        "title": "Demo Babak 4.1: Admin Dashboard",
        "content": [
            "Total users, products, orders, revenue",
            "Active users, recent orders",
        ],
        "image": "placeholder-admin-dashboard.svg",
        "notes": "Waktu: 1 menit. Admin overview stats.",
    },
    {
        "title": "Demo Babak 4.2: User Management",
        "content": [
            "User list (buyer/seller/admin)",
            "Change role/status",
            "Delete user",
        ],
        "notes": "Waktu: 45 detik. Admin user CRUD.",
    },
    {
        "title": "Demo Babak 4.3: Product & Report",
        "content": [
            "Product list & search",
            "Export report (CSV/Excel)",
        ],
        "image": "placeholder-admin-report.svg",
        "notes": "Waktu: 45 detik. Admin product & report export.",
    },
    {
        "title": "OLAP Dashboard",
        "content": [
            "Sales per kategori & payment type (CUBE result)",
            "Time series trend",
            "Filter: date, category, payment",
        ],
        "image": "placeholder-olap.svg",
        "notes": "Waktu: 1 menit. Multi-dimensional analytics.",
    },
    {
        "title": "Benchmark & Performance",
        "content": [
            "Query time: ROLLUP, CUBE, join-heavy",
            "Index impact: with/without index",
            "Concurrency test: 100 user parallel",
        ],
        "image": "placeholder-benchmark.svg",
        "notes": "Waktu: 1 menit. Query optimization proof.",
    },
    # Query Detail (22-24)
    {
        "title": "Query Kompleks: Heatmap Jam Sibuk",
        "content": [
            "Query: EXTRACT(hour FROM created_at), COUNT(*)",
            "Heatmap visual (table/grid)",
        ],
        "notes": "Waktu: 30 detik. Peak hour analysis.",
    },
    {
        "title": "Query Kompleks: Exclusion Constraint (GIST)",
        "content": [
            "Constraint: EXCLUDE USING GIST (session_id WITH =, tsrange(start_time, end_time) WITH &&)",
            "Insert error on overlap",
        ],
        "notes": "Waktu: 30 detik. Session conflict prevention.",
    },
    {
        "title": "Query Kompleks: Row-Level Locking",
        "content": [
            "Query: SELECT * FROM products WHERE id = ? FOR UPDATE",
            "Test concurrent transaction",
        ],
        "notes": "Waktu: 30 detik. Anti-overselling mechanism.",
    },
    # Summary (25-27)
    {
        "title": "Tantangan & Solusi",
        "content": [
            "Concurrency & overselling → Row-level lock",
            "Slow OLAP query → Index & partition",
            "Data consistency → Constraint & trigger",
            "User experience → Cache & async",
        ],
        "notes": "Waktu: 1 menit. Challenge-response summary.",
    },
    {
        "title": "Kesimpulan",
        "content": [
            "Arsitektur 4-layer terstruktur",
            "12 tabel dengan constraint & trigger",
            "Query kompleks: ROLLUP, CUBE, Heatmap, Constraint, Lock",
            "Demo 5 babak end-to-end",
            "OLAP dashboard & benchmark validasi",
        ],
        "notes": "Waktu: 1 menit. Final takeaway.",
    },
    {
        "title": "Q&A",
        "content": [
            "Terima kasih atas perhatiannya",
            "Siap menjawab pertanyaan",
        ],
        "notes": "Waktu: 30 detik. Open for questions.",
    },
    # Appendix (28-36)
    {
        "title": "Appendix: Database Schema Detail",
        "content": [
            "Users, Products, Categories, Sessions, Carts",
            "Orders, Payments, Addresses, ProductImages",
            "CartItems, SessionProducts",
        ],
        "notes": "Waktu: 30 detik. Technical reference.",
    },
    {
        "title": "Appendix: API Endpoint Summary",
        "content": [
            "Buyer: auth, product, cart, order, payment",
            "Seller: auth, product, sesi, kasir",
            "Admin: auth, user, product, report",
        ],
        "notes": "Waktu: 30 detik. API reference.",
    },
    {
        "title": "Appendix: Frontend Route Summary",
        "content": [
            "/register, /login, /profile",
            "/products, /product/:id, /cart, /checkout",
            "/seller/products, /seller/sessions, /seller/kasir",
            "/admin/dashboard, /admin/users, /admin/products",
        ],
        "notes": "Waktu: 30 detik. Frontend routing.",
    },
    {
        "title": "Appendix: Demo Script Detail (Babak 1)",
        "content": [
            "Regis buyer: input, validation, redirect",
            "Regis seller: input, toko data, redirect",
            "Login: cred, session, home",
            "Profile: view/edit",
        ],
        "notes": "Waktu: 1 menit. Script detail.",
    },
    {
        "title": "Appendix: Demo Script Detail (Babak 2)",
        "content": [
            "Add product: form, image upload, validation",
            "Manage session: CRUD, assign product",
            "Kasir: cart view, checkout, payment",
        ],
        "notes": "Waktu: 1 menit. Script detail.",
    },
    {
        "title": "Appendix: Demo Script Detail (Babak 3)",
        "content": [
            "Checkout: cart, address, session",
            "Pickup: order list, confirm pickup",
        ],
        "notes": "Waktu: 30 detik. Script detail.",
    },
    {
        "title": "Appendix: Demo Script Detail (Babak 4)",
        "content": [
            "Dashboard: stats, active users",
            "User management: list, role change",
            "Product/report: list, export",
        ],
        "notes": "Waktu: 1 menit. Script detail.",
    },
    {
        "title": "Appendix: Query Detail & Execution Plan",
        "content": [
            "ROLLUP/CUBE execution plan",
            "Index usage analysis",
            "Lock behavior trace",
        ],
        "notes": "Waktu: 1 menit. Technical deep-dive.",
    },
    {
        "title": "Terima Kasih",
        "content": [
            "Terima kasih atas perhatiannya",
            "Tim DanusGo",
        ],
        "notes": "Waktu: 30 detik. Closing.",
    },
]

def set_font(obj, font_type="body", color=None):
    """Set font properties for text frame or paragraph."""
    if hasattr(obj, 'paragraphs'):
        font = obj.paragraphs[0].font
    else:
        font = obj.font
    if font_type == "title":
        font.size = Pt(44)
        font.color.rgb = COLORS["primary"]
    elif font_type == "subtitle":
        font.size = Pt(32)
        font.color.rgb = COLORS["accent"]
    else:  # body
        font.size = Pt(24)
        font.color.rgb = color if color else COLORS["body"]

def add_placeholder_image(slide, image_name):
    """Add placeholder image to slide."""
    # Skip images (no PNG available, SVG not supported by python-pptx directly)
    pass

def create_presentation():
    """Create DanusGo PPTX presentation."""
    prs = Presentation()
    prs.slide_width = Inches(12.8)
    prs.slide_height = Inches(7.2)

    # Create slide master for branding
    slide_layout = prs.slide_layouts[5]  # Blank layout
    for i, slide_data in enumerate(SLIDES, 1):
        slide = prs.slides.add_slide(slide_layout)
        
        # Background color
        background = slide.background
        fill = background.fill
        fill.solid()
        fill.fore_color.rgb = COLORS["bg"]
        
        # Slide number
        slide.shapes.placeholders[0].text = f"Slide {i:02d}"
        
        # Title
        title_shape = slide.shapes.title
        title_shape.text = slide_data["title"]
        set_font(title_shape.text_frame, "title")
        
        # Subtitle (if present)
        if "subtitle" in slide_data and slide_data["subtitle"]:
            left = Inches(1.0)
            top = Inches(1.0)
            width = Inches(10.8)
            height = Inches(0.5)
            subtitle_box = slide.shapes.add_textbox(left, top, width, height)
            text_frame = subtitle_box.text_frame
            text_frame.text = slide_data["subtitle"]
            text_frame.paragraphs[0].alignment = PP_ALIGN.CENTER
            set_font(text_frame, "subtitle")
        
        # Content bullets
        if "content" in slide_data:
            left = Inches(1.0)
            top = Inches(1.8)
            width = Inches(10.8)
            height = Inches(5.0)
            content_box = slide.shapes.add_textbox(left, top, width, height)
            text_frame = content_box.text_frame
            text_frame.clear()  # Clear default paragraph
            
            for item in slide_data["content"]:
                p = text_frame.add_paragraph()
                p.text = item
                p.level = 0
                p.space_before = Pt(12)
                p.space_after = Pt(12)
                set_font(p, "body")
        
        # Placeholder image
        if "image" in slide_data:
            add_placeholder_image(slide, slide_data["image"])
        
        # Speaker notes
        notes_slide = slide.notes_slide
        text_frame = notes_slide.notes_text_frame
        text_frame.text = slide_data.get("notes", "")

    # Save
    prs.save(OUTPUT_PATH)
    print(f"PPTX saved: {OUTPUT_PATH}")

if __name__ == "__main__":
    create_presentation()
