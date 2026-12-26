import sqlite3, os

db = r'c:\Users\drk\Documents\GitHub\transport\backend\transport.db'
print(f'Arquivo existe: {os.path.exists(db)}')
print(f'Tamanho: {os.path.getsize(db)/1024:.1f} KB')
print()
conn = sqlite3.connect(db)
cur = conn.cursor()

# Lista todas as tabelas
cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
tables = [r[0] for r in cur.fetchall()]
print(f'=== TABELAS ({len(tables)}) ===')
for t in tables:
    cur.execute(f'SELECT COUNT(*) FROM [{t}]')
    count = cur.fetchone()[0]
    print(f'  {t}: {count} registros')

print()
print('=== AMOSTRA DE DADOS POR TABELA ===')
for t in tables:
    cur.execute(f'PRAGMA table_info([{t}])')
    cols = [r[1] for r in cur.fetchall()]
    cur.execute(f'SELECT * FROM [{t}] LIMIT 3')
    rows = cur.fetchall()
    print(f'\n--- {t} ({len(cols)} colunas: {", ".join(cols)}) ---')
    for row in rows:
        print(f'  {row}')

conn.close()
