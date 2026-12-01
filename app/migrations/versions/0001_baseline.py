"""baseline: mevcut seemanin tamami (idempotent SQL)

Migration öncesi dönemde schema, uygulamada biriktirilen CREATE/ALTER IF NOT EXISTS
listesiyle kuruluyordu. Bu baseline o durumu tek sürüme dondurur; IF NOT EXISTS
korumalari sayesinde MIGRASYON ÖNCESI kurulmus veritabanlarinda da (staging/production)
güvenli kosar. Bundan sonra semaya degisiklik yeni bir revision ile eklenir.

Revision ID: 0001
Revises:
Create Date: 2026-12-01
"""
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

STMTS = [
    """CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now())""",
    """CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL)""",
    """CREATE TABLE IF NOT EXISTS devices (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        asset_tag TEXT NOT NULL UNIQUE,
        device_type TEXT NOT NULL,
        owner TEXT,
        location TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now())""",
    "ALTER TABLE devices ADD COLUMN IF NOT EXISTS serial_number TEXT",
    "ALTER TABLE devices ADD COLUMN IF NOT EXISTS notes TEXT",
    "ALTER TABLE devices ADD COLUMN IF NOT EXISTS purchase_date DATE",
    "ALTER TABLE devices ADD COLUMN IF NOT EXISTS warranty_until DATE",
    "CREATE UNIQUE INDEX IF NOT EXISTS devices_serial_uidx "
    "ON devices (serial_number) WHERE serial_number IS NOT NULL",
    """CREATE TABLE IF NOT EXISTS device_history (
        id SERIAL PRIMARY KEY,
        device_id INTEGER NOT NULL,
        device_name TEXT NOT NULL,
        asset_tag TEXT NOT NULL,
        action TEXT NOT NULL,
        changes JSONB,
        username TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now())""",
    "CREATE INDEX IF NOT EXISTS device_history_device_idx "
    "ON device_history (device_id, id DESC)",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT",
    "UPDATE users SET role = 'admin' WHERE role IS NULL",
    "ALTER TABLE users ALTER COLUMN role SET DEFAULT 'viewer'",
    "ALTER TABLE users ALTER COLUMN role SET NOT NULL",
    "ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check",
    "ALTER TABLE users ADD CONSTRAINT users_role_check "
    "CHECK (role IN ('admin', 'editor', 'viewer'))",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS "
    "failed_attempts INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ",
    """CREATE TABLE IF NOT EXISTS user_events (
        id SERIAL PRIMARY KEY,
        action TEXT NOT NULL,
        target_username TEXT NOT NULL,
        detail TEXT,
        username TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now())""",
]


def upgrade() -> None:
    for stmt in STMTS:
        op.execute(stmt)


def downgrade() -> None:
    raise NotImplementedError("baseline downgrade destklenmez")
