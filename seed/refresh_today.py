# -*- coding: utf-8 -*-
"""
Refresh sesi jualan OPEN & stok hari ini tanpa menghapus data historis (100k+ pesanan tetap aman).
Cocok dijalankan kapan saja saat sesi OPEN hari sebelumnya sudah lewat atau kuota menipis.
"""

from __future__ import annotations

import os
import random
import sys
from datetime import datetime, time, timedelta, timezone

import psycopg

if os.path.dirname(__file__) not in sys.path:
    sys.path.insert(0, os.path.dirname(__file__))
from seed_photos import _load_supabase_env  # noqa: E402


def refresh_today_sessions(target_open_count: int = 12) -> None:
    _load_supabase_env()
    db_url = os.getenv(
        "DATABASE_URL",
        "postgresql://danusgo:danusgo_dev@localhost:5432/danusgo",
    )
    target_label = "Supabase" if "supabase" in db_url else "database lokal"
    print(f"Menghubungkan ke {target_label}...", flush=True)

    wib = timezone(timedelta(hours=7))
    now_wib = datetime.now(wib)
    today = now_wib.date()
    start_hour = max(8, min(22, now_wib.hour))
    live_start = time(start_hour, 0)
    live_end = time(23, 30)

    with psycopg.connect(db_url, connect_timeout=10) as conn:
        print("Koneksi berhasil, memperbarui sesi hari ini...", flush=True)
        with conn.cursor() as cur:
            # 1. Tutup sesi OPEN dari hari-hari sebelumnya
            cur.execute(
                """
                UPDATE sesi_jualan
                   SET status_sesi = 'CLOSED'
                 WHERE status_sesi = 'OPEN'
                   AND tanggal_jualan < %s
                """,
                (today,),
            )
            closed_old = cur.rowcount

            # 2. Hitung sesi OPEN yang masih aktif hari ini
            cur.execute(
                """
                SELECT id_sesi, id_spot, id_organisasi
                  FROM sesi_jualan
                 WHERE status_sesi = 'OPEN'
                   AND tanggal_jualan = %s
                   AND jam_selesai > %s
                """,
                (today, now_wib.time()),
            )
            active_rows = cur.fetchall()
            active_spots = {r[1] for r in active_rows}
            active_orgs = {r[2] for r in active_rows}

            # Top-up kuota_sisa jika ada sesi aktif hari ini yang stoknya habis
            if active_rows:
                cur.execute(
                    """
                    UPDATE sesi_produk
                       SET kuota_awal = GREATEST(kuota_awal, 25),
                           kuota_sisa = 25
                     WHERE id_sesi = ANY(%s)
                       AND kuota_sisa < 5
                    """,
                    ([r[0] for r in active_rows],),
                )

            need = max(0, target_open_count - len(active_rows))
            created = 0

            if need > 0:
                cur.execute("SELECT id_spot FROM spot_lokasi ORDER BY id_spot")
                all_spots = [r[0] for r in cur.fetchall()]

                cur.execute(
                    """
                    SELECT DISTINCT p.id_organisasi
                      FROM produk_danus p
                     ORDER BY p.id_organisasi
                    """
                )
                all_orgs = [r[0] for r in cur.fetchall()]

                # Pastikan org_id=1 (BEM Fakultas Teknik) ikut terbuka jika belum ada
                prioritized_orgs = [o for o in all_orgs if o not in active_orgs]
                if 1 in prioritized_orgs:
                    prioritized_orgs.remove(1)
                    prioritized_orgs.insert(0, 1)
                if not prioritized_orgs:
                    prioritized_orgs = all_orgs

                # Cek spot yang masih punya slot bentrok hari ini
                cur.execute(
                    """
                    SELECT id_spot, jam_mulai, jam_selesai
                      FROM sesi_jualan
                     WHERE tanggal_jualan = %s
                       AND status_sesi IN ('OPEN', 'UPCOMING')
                    """,
                    (today,),
                )
                busy_today: dict[int, list[tuple[time, time]]] = {}
                for s_id, jm, js in cur.fetchall():
                    busy_today.setdefault(s_id, []).append((jm, js))

                def is_free(spot_id: int) -> bool:
                    for jm, js in busy_today.get(spot_id, []):
                        if jm < live_end and js > live_start:
                            return False
                    return True

                candidate_spots = [s for s in all_spots if s not in active_spots and is_free(s)]
                rng = random.Random()

                for i in range(min(need, len(candidate_spots))):
                    spot_id = candidate_spots[i]
                    org_id = prioritized_orgs[i % len(prioritized_orgs)]
                    cur.execute(
                        """
                        SELECT id_produk, tipe_penjualan
                          FROM produk_danus
                         WHERE id_organisasi = %s
                         ORDER BY id_produk
                         LIMIT 5
                        """,
                        (org_id,),
                    )
                    prods = cur.fetchall()
                    if not prods:
                        continue

                    cur.execute(
                        """
                        INSERT INTO sesi_jualan (id_organisasi, id_spot, tanggal_jualan, jam_mulai, jam_selesai, status_sesi)
                        VALUES (%s, %s, %s, %s, %s, 'OPEN')
                        RETURNING id_sesi
                        """,
                        (org_id, spot_id, today, live_start, live_end),
                    )
                    sesi_id = cur.fetchone()[0]

                    for prod_id, tipe in prods:
                        kuota = rng.randint(20, 40)
                        if tipe == "PRE_ORDER":
                            buka = now_wib - timedelta(hours=1)
                            tutup = datetime.combine(today, live_end, tzinfo=wib)
                            cur.execute(
                                """
                                INSERT INTO sesi_produk (id_sesi, id_produk, kuota_awal, kuota_sisa, buka_pesan_pada, tutup_pesan_pada)
                                VALUES (%s, %s, %s, %s, %s, %s)
                                """,
                                (sesi_id, prod_id, kuota, kuota, buka, tutup),
                            )
                        else:
                            cur.execute(
                                """
                                INSERT INTO sesi_produk (id_sesi, id_produk, kuota_awal, kuota_sisa)
                                VALUES (%s, %s, %s, %s)
                                """,
                                (sesi_id, prod_id, kuota, kuota),
                            )
                    created += 1

        conn.commit()
    print(
        f"Refresh sesi hari ini ({today}) selesai: "
        f"{closed_old} sesi lama ditutup, {created} sesi OPEN baru dibuat "
        f"(total aktif hari ini: {len(active_rows) + created})."
    )


if __name__ == "__main__":
    refresh_today_sessions()
