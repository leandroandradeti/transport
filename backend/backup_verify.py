"""
Backup and integrity verification for SQLite DB used by the app.
- Copies the DB file to `backups/transport-YYYYmmdd-HHMMSS.db`.
- Runs `PRAGMA integrity_check`.
- Prints row counts for key tables.
- Checks for orphaned FK references (colaborador_id, turno_id, linha references).
"""
import os
import sys
import shutil
from datetime import datetime
import sqlite3

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)
DB_PATH = None
try:
    from app.database import DATABASE_URL
    if DATABASE_URL and DATABASE_URL.startswith('sqlite:///'):
        DB_PATH = DATABASE_URL.replace('sqlite:///', '')
        DB_PATH = os.path.abspath(DB_PATH)
except Exception:
    DB_PATH = None
if not DB_PATH:
    DB_PATH = os.path.join(BASE_DIR, 'transport.db')
BACKUP_DIR = os.path.join(os.path.dirname(BASE_DIR), 'backups')

KEY_TABLES = ['colaboradores','turnos','linhas','trocas_turno','trocas_endereco','inclusoes','exclusoes','desligados']


def ensure_backup_dir():
    os.makedirs(BACKUP_DIR, exist_ok=True)


def make_backup():
    ts = datetime.now().strftime('%Y%m%d-%H%M%S')
    dest = os.path.join(BACKUP_DIR, f'transport-{ts}.db')
    shutil.copy2(DB_PATH, dest)
    return dest


def run_integrity_check(conn):
    cur = conn.cursor()
    try:
        cur.execute("PRAGMA integrity_check;")
        rows = cur.fetchall()
        return [r[0] for r in rows]
    finally:
        cur.close()


def row_counts(conn):
    cur = conn.cursor()
    out = {}
    for t in KEY_TABLES:
        try:
            cur.execute(f'SELECT COUNT(*) FROM {t};')
            out[t] = cur.fetchone()[0]
        except Exception as e:
            out[t] = f'ERROR: {e}'
    cur.close()
    return out


def find_orphans(conn):
    cur = conn.cursor()
    problems = {}
    # trocas_turno.colaborador_id -> colaboradores.id
    try:
        cur.execute('SELECT COUNT(*) FROM trocas_turno WHERE colaborador_id IS NOT NULL AND colaborador_id NOT IN (SELECT id FROM colaboradores);')
        problems['trocas_turno.orphans_colaborador'] = cur.fetchone()[0]
    except Exception as e:
        problems['trocas_turno.orphans_colaborador'] = f'ERROR: {e}'
    # colaboradores.turno_id -> turnos.id
    try:
        cur.execute('SELECT COUNT(*) FROM colaboradores WHERE turno_id IS NOT NULL AND turno_id NOT IN (SELECT id FROM turnos);')
        problems['colaboradores.orphans_turno'] = cur.fetchone()[0]
    except Exception as e:
        problems['colaboradores.orphans_turno'] = f'ERROR: {e}'
    # trocas_endereco linha_nova -> linhas.numero (note: linhas.numero is integer unique)
    try:
        cur.execute('SELECT COUNT(*) FROM trocas_endereco WHERE linha_nova IS NOT NULL AND linha_nova NOT IN (SELECT numero FROM linhas);')
        problems['trocas_endereco.orphans_linha'] = cur.fetchone()[0]
    except Exception as e:
        problems['trocas_endereco.orphans_linha'] = f'ERROR: {e}'

    cur.close()
    return problems


if __name__ == '__main__':
    print('Backup + Integrity Check - iniciando')
    if not os.path.exists(DB_PATH):
        print('ERRO: banco não encontrado em', DB_PATH)
        raise SystemExit(1)
    ensure_backup_dir()
    backup_file = make_backup()
    print('Backup criado em:', backup_file)

    conn = sqlite3.connect(DB_PATH)
    try:
        print('\n== PRAGMA integrity_check ==')
        checks = run_integrity_check(conn)
        for c in checks:
            print(c)

        print('\n== Row counts ==')
        counts = row_counts(conn)
        for k, v in counts.items():
            print(f'{k}: {v}')

        print('\n== Orphan FK checks ==')
        orphans = find_orphans(conn)
        for k, v in orphans.items():
            print(f'{k}: {v}')

    finally:
        conn.close()
    print('\nBackup + Integrity Check - finalizado')
