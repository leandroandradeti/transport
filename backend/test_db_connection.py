#!/usr/bin/env python
import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent))

from app.database import DATABASE_URL, engine, SessionLocal
from app.main import Base
from sqlalchemy import text

print(f"Database backend: {DATABASE_URL.get_backend_name()}")
print()

try:
    # Try to connect
    with engine.begin() as conn:
        result = conn.execute(text("SELECT sqlite_version()"))
        version = result.scalar()
        print(f"✓ Database connection successful!")
        print(f"SQLite version: {version}")
        print()
        
        # List tables
        result = conn.execute(text("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"))
        tables = [row[0] for row in result.fetchall()]
        print(f"Tables ({len(tables)}):")
        for table in tables:
            result = conn.execute(text(f"SELECT COUNT(*) FROM [{table}]"))
            count = result.scalar()
            print(f"  - {table}: {count} rows")
        
        if not tables:
            print("  (No tables found)")
            
except Exception as e:
    print(f"✗ Error connecting to database:")
    print(f"  {type(e).__name__}: {e}")
    sys.exit(1)
