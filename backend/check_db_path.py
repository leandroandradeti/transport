#!/usr/bin/env python
import os
import sys
from pathlib import Path

# Add parent directory to path
sys.path.insert(0, str(Path(__file__).parent))

# Load env first
from app.config import load_env
load_env()

from app.database import DATABASE_URL, engine

print(f"Database backend: {DATABASE_URL.get_backend_name()}")

# Extract database path from URL
if engine.url.drivername == "sqlite":
    db_path = engine.url.database
    if db_path:
        print(f"Database path: {db_path}")
        print(f"File exists: {os.path.exists(db_path)}")
        if os.path.exists(db_path):
            print(f"File size: {os.path.getsize(db_path)} bytes")
