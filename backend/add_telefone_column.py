#!/usr/bin/env python3
"""
Script para adicionar a coluna 'telefone' na tabela 'colaboradores' se ela não existir.
Execute isto após atualizar o models.py.
"""
import os
import sys
from sqlalchemy import inspect, text

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import engine

def add_telefone_column():
    """Adiciona coluna telefone se não existir"""
    inspector = inspect(engine)
    
    # Verificar se a tabela colaboradores existe
    if 'colaboradores' not in inspector.get_table_names():
        print("✗ Tabela 'colaboradores' não encontrada!")
        return False
    
    # Verificar se coluna já existe
    columns = {col['name'] for col in inspector.get_columns('colaboradores')}
    if 'telefone' in columns:
        print("✓ Coluna 'telefone' já existe em 'colaboradores'")
        return True
    
    # Adicionar coluna
    try:
        with engine.begin() as conn:
            conn.execute(text('ALTER TABLE colaboradores ADD COLUMN telefone VARCHAR(20)'))
        print("✓ Coluna 'telefone' adicionada com sucesso!")
        return True
    except Exception as e:
        print(f"✗ Erro ao adicionar coluna: {e}")
        return False

if __name__ == "__main__":
    print("Adicionando coluna 'telefone' em colaboradores...")
    add_telefone_column()
