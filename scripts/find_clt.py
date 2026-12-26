#!/usr/bin/env python
import openpyxl

# Open the spreadsheet
xlsx_path = "documents/itinerario-att.xlsx"
wb = openpyxl.load_workbook(xlsx_path)
ws = wb["TROCAS DE TURNO"]

print("Procurando por registros com 'CLT' ou matrícula inválida:")
print()

clt_count = 0
empty_count = 0
invalid_count = 0

for row_idx in range(2, ws.max_row + 1):
    matricula = ws[row_idx][0].value
    nome = ws[row_idx][1].value
    
    # Verificar matrícula
    if matricula is None or str(matricula).strip() == "":
        empty_count += 1
        continue
    
    mat_str = str(matricula).strip().upper()
    
    if mat_str == "CLT":
        clt_count += 1
        print(f"Linha {row_idx}: MATRÍCULA='CLT', NOME='{nome}'")
    elif not mat_str.isdigit():
        invalid_count += 1
        if invalid_count <= 10:  # Mostrar apenas os 10 primeiros
            print(f"Linha {row_idx}: MATRÍCULA='{mat_str}' (não é número), NOME='{nome}'")

print()
print(f"Resumo:")
print(f"  - Registros com matrícula 'CLT': {clt_count}")
print(f"  - Registros com matrícula vazia: {empty_count}")
print(f"  - Registros com matrícula inválida (não numérica): {invalid_count}")
