#!/usr/bin/env python
import openpyxl
from pathlib import Path

# Open the spreadsheet
xlsx_path = Path("documents/itinerario-att.xlsx")

if not xlsx_path.exists():
    print(f"❌ Arquivo não encontrado: {xlsx_path}")
    exit(1)

wb = openpyxl.load_workbook(xlsx_path)

# Check if "TROCAS DE TURNO" sheet exists
if "TROCAS DE TURNO" not in wb.sheetnames:
    print(f"❌ Sheet 'TROCAS DE TURNO' não encontrado")
    print(f"Sheets disponíveis: {wb.sheetnames}")
    exit(1)

ws = wb["TROCAS DE TURNO"]

print(f"Sheet: TROCAS DE TURNO")
print(f"Total de linhas: {ws.max_row}")
print(f"Total de colunas: {ws.max_column}")
print()

# Print header
print("HEADER (linha 1):")
for col_idx, cell in enumerate(ws[1], 1):
    print(f"  Col {col_idx}: {cell.value}")

print()
print("PRIMEIROS 5 REGISTROS:")
for row_idx in range(2, min(7, ws.max_row + 1)):
    print(f"\nLinha {row_idx}:")
    for col_idx, cell in enumerate(ws[row_idx], 1):
        print(f"  Col {col_idx}: {cell.value}")
