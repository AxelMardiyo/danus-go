"""Aplikasi FastAPI DanusGo: /api/v1 sesuai PRD Bagian 9."""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

import psycopg
from fastapi import FastAPI, Header, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from .config import settings
from .db import close_pool, open_pool
from .errors import (
    AppError,
    app_error_handler,
    db_error_handler,
    http_error_handler,
    unhandled_error_handler,
    validation_error_handler,
)
from .jobs import run_system_jobs
from .routers import (
    admin_master,
    admin_olap,
    admin_ops,
    admin_pengajuan,
    admin_users,
    auth,
    master,
    me,
    pengajuan,
    pesanan,
    radar,
    seller_kas,
    seller_pesanan,
    seller_produk,
    seller_sesi,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger("danusgo")


async def _scheduler_loop() -> None:
    while True:
        try:
            await asyncio.to_thread(run_system_jobs)
        except asyncio.CancelledError:
            return
        except Exception:
            log.exception("Job sistem gagal")
        await asyncio.sleep(settings.scheduler_interval)


@asynccontextmanager
async def lifespan(app: FastAPI):
    open_pool()
    log.info("Pool database siap")
    task: asyncio.Task | None = None
    if settings.scheduler_enabled:
        task = asyncio.create_task(_scheduler_loop())
        log.info("Scheduler aktif tiap %ss", settings.scheduler_interval)
    try:
        yield
    finally:
        if task is not None:
            task.cancel()
            try:
                await task
            except asyncio.CancelledError:
                pass
        close_pool()
        log.info("Pool database ditutup")


app = FastAPI(
    title=settings.app_name,
    version="1.0.0",
    description=(
        "API DanusGo (Campus Danusan & Food Tracking Hub). "
        "Semua endpoint berada di bawah /api/v1 dan mengikuti PRD Bagian 9."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(AppError, app_error_handler)
app.add_exception_handler(StarletteHTTPException, http_error_handler)
app.add_exception_handler(RequestValidationError, validation_error_handler)
app.add_exception_handler(psycopg.Error, db_error_handler)
app.add_exception_handler(Exception, unhandled_error_handler)

ROUTERS = [
    auth.router,
    me.router,
    master.router,
    radar.router,
    pesanan.router,
    pengajuan.router,
    seller_produk.router,
    seller_sesi.router,
    seller_pesanan.router,
    seller_kas.router,
    admin_pengajuan.router,
    admin_master.router,
    admin_users.router,
    admin_olap.router,
    admin_ops.router,
]

for router in ROUTERS:
    app.include_router(router, prefix=settings.api_prefix)

upload_root = Path(settings.upload_dir)
try:
    upload_root.mkdir(parents=True, exist_ok=True)
    app.mount("/uploads", StaticFiles(directory=str(upload_root)), name="uploads")
except OSError:
    log.info("Filesystem read-only: mount /uploads lokal dilewati (gunakan Supabase Storage)")


@app.get(f"{settings.api_prefix}/internal/cron-jobs", tags=["Operasional"])
def trigger_cron_jobs(authorization: str | None = Header(default=None)):
    """Trigger manual/cron untuk job sistem (kedaluwarsa pesanan & sesi) di environment serverless."""
    if settings.cron_secret:
        expected = f"Bearer {settings.cron_secret}"
        if authorization != expected:
            raise HTTPException(status_code=401, detail="Unauthorized cron trigger")
    run_system_jobs()
    return {"status": "ok"}


@app.get("/health", tags=["Operasional"])
def health():
    """Healthcheck container (di luar kontrak API PRD)."""
    return {"status": "ok"}
