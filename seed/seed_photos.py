# -*- coding: utf-8 -*-
"""
Generator & pengunggah foto produk untuk seeder DanusGo.
Dapat diimpor oleh generate_data.py maupun dijalankan langsung (`python seed/seed_photos.py`)
untuk mengisi foto produk pada database yang sudah berisi data (lokal Docker maupun Supabase).
"""

from __future__ import annotations

import io
import os
import shutil
import struct
import subprocess
import sys
import zlib
from pathlib import Path
from typing import Iterable
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import psycopg

try:
    from PIL import Image, ImageDraw, ImageFont, ImageOps
except ImportError:  # pragma: no cover - fallback tanpa Pillow
    Image = None
    ImageDraw = None
    ImageFont = None
    ImageOps = None

ROOT_DIR = Path(__file__).resolve().parent.parent
LOCAL_PRODUK_DIR = ROOT_DIR / "backend" / "uploads" / "produk"
CUSTOM_PHOTOS_DIR = Path(__file__).resolve().parent / "photos"
ALLOWED_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".gif")


def _load_supabase_env() -> None:
    """Muat variabel dari .env.supabase di root repo jika tersedia (agar tidak perlu ketik di PowerShell)."""
    env_file = ROOT_DIR / ".env.supabase"
    if not env_file.is_file():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


_load_supabase_env()

CATEGORY_STYLE = {
    "MAKANAN_BERAT": {
        "bg": (254, 243, 232),
        "accent": (200, 90, 50),
        "soft": (252, 224, 206),
        "badge": "MAKANAN BERAT",
    },
    "SNACK": {
        "bg": (254, 249, 229),
        "accent": (196, 134, 22),
        "soft": (252, 236, 178),
        "badge": "SNACK",
    },
    "MINUMAN": {
        "bg": (235, 246, 242),
        "accent": (28, 107, 87),
        "soft": (206, 233, 224),
        "badge": "MINUMAN",
    },
    "MERCHANDISE": {
        "bg": (238, 241, 246),
        "accent": (46, 67, 96),
        "soft": (212, 220, 232),
        "badge": "MERCHANDISE",
    },
}


def _load_font(size: int, bold: bool = False):
    if ImageFont is None:
        return None
    candidates = (
        [
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\segoeuib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\arial.ttf",
            r"C:\Windows\Fonts\segoeui.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
    )
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


def _fallback_png(width: int, height: int, bg: tuple[int, int, int], accent: tuple[int, int, int]) -> bytes:
    rows = []
    cx, cy = width // 2, height // 2
    r_outer = int(min(width, height) * 0.34) ** 2
    for y in range(height):
        row = bytearray([0])
        for x in range(width):
            rgb = accent if (x - cx) ** 2 + (y - cy) ** 2 < r_outer else bg
            row.extend(rgb)
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


def render_product_png(name: str, kategori: str, seed_idx: int) -> bytes:
    """Buat gambar PNG 400x400 bergaya kartu produk sesuai kategori."""
    style = CATEGORY_STYLE.get(kategori, CATEGORY_STYLE["SNACK"])
    bg = style["bg"]
    accent = style["accent"]
    soft = style["soft"]

    if Image is None or ImageDraw is None:
        return _fallback_png(400, 400, bg, accent)

    w, h = 400, 400
    img = Image.new("RGB", (w, h), bg)
    draw = ImageDraw.Draw(img)

    # Latar dekoratif lembut
    draw.ellipse((-40, -40, 220, 220), fill=soft)
    draw.ellipse((220, 210, 460, 450), fill=soft)

    # Ilustrasi ikon produk di tengah sesuai kategori
    cx, cy = w // 2, 162
    if kategori == "MAKANAN_BERAT":
        draw.ellipse((cx - 86, cy - 86, cx + 86, cy + 86), fill=(255, 255, 255), outline=accent, width=6)
        draw.ellipse((cx - 60, cy - 60, cx + 60, cy + 60), fill=soft)
        draw.ellipse((cx - 34, cy - 26, cx + 10, cy + 18), fill=accent)
        draw.ellipse((cx + 2, cy - 10, cx + 40, cy + 28), fill=(234, 154, 48))
    elif kategori == "SNACK":
        draw.rounded_rectangle((cx - 82, cy - 70, cx + 82, cy + 70), radius=28, fill=(255, 255, 255), outline=accent, width=6)
        offset = (seed_idx % 3) * 6
        draw.ellipse((cx - 46, cy - 34 + offset // 2, cx - 2, cy + 10 + offset // 2), fill=accent)
        draw.ellipse((cx + 2, cy - 20 - offset // 2, cx + 48, cy + 26 - offset // 2), fill=(234, 154, 48))
    elif kategori == "MINUMAN":
        draw.rounded_rectangle((cx - 48, cy - 58, cx + 48, cy + 76), radius=18, fill=(255, 255, 255), outline=accent, width=6)
        draw.rectangle((cx - 40, cy - 16, cx + 40, cy + 68), fill=soft)
        draw.line((cx + 10, cy - 90, cx - 2, cy - 18), fill=accent, width=7)
        draw.ellipse((cx - 56, cy - 66, cx + 56, cy - 48), fill=accent)
    else:  # MERCHANDISE
        draw.arc((cx - 32, cy - 92, cx + 32, cy - 30), start=180, end=360, fill=accent, width=7)
        draw.rounded_rectangle((cx - 66, cy - 56, cx + 66, cy + 74), radius=16, fill=(255, 255, 255), outline=accent, width=6)
        draw.rounded_rectangle((cx - 28, cy - 12, cx + 28, cy + 36), radius=8, fill=accent)

    # Lencana kategori & judul produk ringkas
    font_badge = _load_font(15, bold=True)
    font_title = _load_font(22, bold=True)

    badge_text = style["badge"]
    draw.rounded_rectangle((44, 266, 356, 300), radius=14, fill=accent)
    draw.text((w // 2, 283), badge_text, fill=(255, 255, 255), font=font_badge, anchor="mm")

    short_name = name.split(" Batch ")[0].strip()
    if len(short_name) > 26:
        short_name = short_name[:25].rstrip() + "…"
    draw.text((w // 2, 336), short_name, fill=(28, 43, 39), font=font_title, anchor="mm")

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def _load_custom_photo(idx: int) -> tuple[bytes, str, str] | None:
    """Cari foto real di seed/photos/ dengan nama 00.* .. 31.* lalu kompres maks 800px."""
    if not CUSTOM_PHOTOS_DIR.exists():
        return None
    prefix = f"{idx:02d}"
    match: Path | None = None
    for ext in ALLOWED_EXTS:
        cand = CUSTOM_PHOTOS_DIR / f"{prefix}{ext}"
        if cand.is_file():
            match = cand
            break
    if match is None:
        return None

    raw = match.read_bytes()
    if Image is not None and ImageOps is not None:
        try:
            with Image.open(io.BytesIO(raw)) as img:
                img = ImageOps.exif_transpose(img).convert("RGB")
                if max(img.width, img.height) > 800:
                    img.thumbnail((800, 800), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                img.save(buf, format="JPEG", quality=85, optimize=True)
                return buf.getvalue(), f"seed-{idx:02d}.jpg", "image/jpeg"
        except Exception:
            pass
    ext = match.suffix.lower()
    mime = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
        ".gif": "image/gif",
    }.get(ext, "image/jpeg")
    return raw, f"seed-{idx:02d}{ext}", mime


def _supabase_headers(service_key: str, content_type: str) -> dict[str, str]:
    """Bangun header auth Supabase Storage untuk Legacy JWT (eyJ...) maupun Secret key baru (sb_secret_...)."""
    if service_key.startswith("sb_publishable_"):
        raise RuntimeError(
            "SUPABASE_SERVICE_KEY masih memakai Publishable key (sb_publishable_...). "
            "Ganti dengan Secret key (sb_secret_...) atau Legacy service_role key (eyJ...)."
        )
    if service_key.startswith("eyJ"):
        import base64
        import json

        try:
            payload_b64 = service_key.split(".")[1]
            payload_b64 += "=" * (-len(payload_b64) % 4)
            role = json.loads(base64.urlsafe_b64decode(payload_b64)).get("role")
            if role == "anon":
                raise RuntimeError(
                    "SUPABASE_SERVICE_KEY masih memakai Legacy 'anon' key, bukan 'service_role' key."
                )
        except RuntimeError:
            raise
        except Exception:
            pass
        return {
            "Authorization": f"Bearer {service_key}",
            "apikey": service_key,
            "Content-Type": content_type,
        }
    # Untuk sb_secret_..., jangan kirim Authorization Bearer karena bukan JWT
    return {
        "apikey": service_key,
        "Content-Type": content_type,
    }


def _ensure_supabase_bucket(supabase_url: str, service_key: str, bucket: str) -> None:
    """Buat bucket publik di Supabase Storage secara otomatis jika belum ada."""
    import json

    url = f"{supabase_url}/storage/v1/bucket"
    payload = json.dumps({"id": bucket, "name": bucket, "public": True}).encode("utf-8")
    req = Request(
        url,
        data=payload,
        method="POST",
        headers=_supabase_headers(service_key, "application/json"),
    )
    try:
        with urlopen(req, timeout=15):
            pass
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        # Abaikan jika bucket sudah ada (409 / Duplicate)
        if exc.code not in (400, 409) or "already exists" not in body.lower() and "duplicate" not in body.lower():
            if exc.code != 409:
                print(f"[Info bucket] HTTP {exc.code}: {body}")


def _upload_supabase(raw: bytes, object_name: str, content_type: str, supabase_url: str, service_key: str, bucket: str) -> str:
    url = f"{supabase_url}/storage/v1/object/{bucket}/produk/{object_name}"
    headers = _supabase_headers(service_key, content_type)
    headers["x-upsert"] = "true"
    req = Request(
        url,
        data=raw,
        method="POST",
        headers=headers,
    )
    try:
        with urlopen(req, timeout=20) as resp:
            if resp.status not in (200, 201):
                raise RuntimeError(f"HTTP {resp.status} saat upload {object_name}")
    except HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Gagal upload ke Supabase Storage ({object_name}): HTTP {exc.code} -> {detail}") from exc
    except URLError as exc:
        raise RuntimeError(f"Gagal upload ke Supabase Storage ({object_name}): {exc}") from exc
    return f"{supabase_url}/storage/v1/object/public/{bucket}/produk/{object_name}"


def _sync_local_uploads_to_docker(local_dir: Path) -> None:
    """Salin foto produk seeder ke volume /app/uploads/produk bila container backend aktif."""
    if not shutil.which("docker"):
        return
    try:
        ps = subprocess.run(
            ["docker", "compose", "ps", "-q", "backend"],
            cwd=str(ROOT_DIR),
            capture_output=True,
            text=True,
            timeout=5,
        )
        cid = ps.stdout.strip()
        if not cid:
            return
        subprocess.run(
            ["docker", "compose", "exec", "-T", "backend", "mkdir", "-p", "/app/uploads/produk"],
            cwd=str(ROOT_DIR),
            capture_output=True,
            timeout=10,
        )
        subprocess.run(
            ["docker", "compose", "cp", f"{local_dir}/.", "backend:/app/uploads/produk/"],
            cwd=str(ROOT_DIR),
            capture_output=True,
            timeout=15,
        )
    except Exception:
        pass


def ensure_catalog_photos(catalogs: Iterable[tuple]) -> list[str]:
    """Hasilkan/unggah 1 gambar per templat produk dan kembalikan daftar foto_url."""
    supabase_url = os.getenv("SUPABASE_URL", "").strip().rstrip("/")
    service_key = os.getenv("SUPABASE_SERVICE_KEY", "").strip()
    bucket = os.getenv("SUPABASE_STORAGE_BUCKET", "danusgo-uploads").strip() or "danusgo-uploads"
    use_supabase = bool(supabase_url and service_key)

    if use_supabase:
        _ensure_supabase_bucket(supabase_url, service_key, bucket)
    else:
        LOCAL_PRODUK_DIR.mkdir(parents=True, exist_ok=True)

    urls: list[str] = []
    custom_count = 0
    for idx, item in enumerate(catalogs):
        name, kategori = item[0], item[1]
        custom = _load_custom_photo(idx)
        if custom is not None:
            raw, filename, content_type = custom
            custom_count += 1
        else:
            filename = f"seed-{idx:02d}.png"
            raw = render_product_png(name, kategori, idx)
            content_type = "image/png"

        if use_supabase:
            urls.append(_upload_supabase(raw, filename, content_type, supabase_url, service_key, bucket))
        else:
            (LOCAL_PRODUK_DIR / filename).write_bytes(raw)
            urls.append(f"/uploads/produk/{filename}")

    print(f"Gambar siap: {custom_count} foto real dari seed/photos/, {len(urls) - custom_count} ilustrasi bawaan.")
    if not use_supabase:
        _sync_local_uploads_to_docker(LOCAL_PRODUK_DIR)
    return urls


def backfill_existing_products(force: bool = False) -> None:
    """Isi foto_url pada tabel produk_danus yang sudah ada di database."""
    from generate_data import PRODUCT_CATALOGS  # noqa: E402

    db_url = os.getenv(
        "DATABASE_URL",
        "postgresql://danusgo:danusgo_dev@localhost:5432/danusgo",
    )
    print("Menyiapkan 32 gambar katalog produk...")
    urls = ensure_catalog_photos(PRODUCT_CATALOGS)
    by_prefix = {item[0]: urls[idx] for idx, item in enumerate(PRODUCT_CATALOGS)}
    fallback_by_kat: dict[str, list[str]] = {}
    for idx, item in enumerate(PRODUCT_CATALOGS):
        fallback_by_kat.setdefault(item[1], []).append(urls[idx])

    with psycopg.connect(db_url) as conn:
        rows = conn.execute(
            "SELECT id_produk, nama_produk, kategori, foto_url FROM produk_danus ORDER BY id_produk"
        ).fetchall()
        updated = 0
        for id_produk, nama_produk, kategori, current_url in rows:
            if current_url and not force:
                continue
            base_name = nama_produk.split(" Batch ")[0].strip()
            foto_url = by_prefix.get(base_name)
            if not foto_url:
                pool = fallback_by_kat.get(kategori) or urls
                foto_url = pool[id_produk % len(pool)]
            conn.execute(
                "UPDATE produk_danus SET foto_url = %s WHERE id_produk = %s",
                (foto_url, id_produk),
            )
            updated += 1
        conn.commit()
    print(f"Foto produk seeder selesai: {updated} produk diperbarui (total produk: {len(rows)}).")


if __name__ == "__main__":
    backfill_existing_products(force="--force" in sys.argv[1:])
