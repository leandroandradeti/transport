import sqlite3
from pathlib import Path
path = Path('transport.db')
conn = sqlite3.connect(path)
cursor = conn.cursor()
cols = [
    ('trocas_endereco','prioridade'),
    ('trocas_endereco','status'),
    ('trocas_turno','prioridade'),
    ('trocas_turno','status'),
    ('inclusoes','prioridade'),
    ('inclusoes','status'),
    ('exclusoes','status'),
    ('desligados','status'),
    ('cancelamentos_fretado','status'),
    ('cancelamentos_fretado','prioridade'),
    ('users','role'),
]
for tbl,col in cols:
    try:
        cursor.execute(f"SELECT DISTINCT {col} FROM {tbl} LIMIT 20")
        vals = [row[0] for row in cursor.fetchall()]
        print(tbl, col, vals)
    except Exception as e:
        print('ERR', tbl, col, e)
conn.close()
