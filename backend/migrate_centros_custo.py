"""
One-time migration: create centros_custo table and populate from existing
colaboradores.centro_custo string column, then link via centro_custo_id FK.
Safe to run multiple times (idempotent).
"""
import sqlite3
import os

DB_PATH = os.path.join(os.path.dirname(__file__), "transport.db")


def migrate():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    # 1. Create centros_custo table if not exists
    cur.execute("""
        CREATE TABLE IF NOT EXISTS centros_custo (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            codigo VARCHAR(20) UNIQUE NOT NULL
        )
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS ix_centros_custo_codigo ON centros_custo(codigo)")

    # 2. Add centro_custo_id column if not exists
    cols = [row[1] for row in cur.execute("PRAGMA table_info(colaboradores)").fetchall()]
    if "centro_custo_id" not in cols:
        cur.execute("ALTER TABLE colaboradores ADD COLUMN centro_custo_id INTEGER REFERENCES centros_custo(id)")

    # 3. Populate centros_custo from distinct values
    cur.execute("""
        INSERT OR IGNORE INTO centros_custo (codigo)
        SELECT DISTINCT centro_custo
        FROM colaboradores
        WHERE centro_custo IS NOT NULL AND centro_custo != ''
    """)

    # 4. Link colaboradores to centros_custo via FK
    cur.execute("""
        UPDATE colaboradores
        SET centro_custo_id = (
            SELECT id FROM centros_custo WHERE centros_custo.codigo = colaboradores.centro_custo
        )
        WHERE centro_custo IS NOT NULL AND centro_custo != '' AND centro_custo_id IS NULL
    """)

    conn.commit()
    rows = cur.execute("SELECT COUNT(*) FROM centros_custo").fetchone()[0]
    linked = cur.execute("SELECT COUNT(*) FROM colaboradores WHERE centro_custo_id IS NOT NULL").fetchone()[0]
    print(f"Migration complete: {rows} centros de custo, {linked} colaboradores linked.")
    conn.close()


if __name__ == "__main__":
    migrate()
