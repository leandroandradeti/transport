import sys, traceback
from backend.app.database import SessionLocal
from backend.app.routes import relatorio_gestor
from backend.app.data_management import list_sheets

print('python', sys.version)
try:
    import sqlalchemy
    print('sqlalchemy', sqlalchemy.__version__)
except Exception as e:
    print('sqlalchemy import failed', e)

print('creating db session')
db = SessionLocal()
try:
    print('\ncalling list_sheets...')
    print(list_sheets(db=db))
except Exception:
    traceback.print_exc()

try:
    print('\ncalling relatorio_gestor...')
    print(relatorio_gestor(db=db))
except Exception:
    traceback.print_exc()
finally:
    db.close()
