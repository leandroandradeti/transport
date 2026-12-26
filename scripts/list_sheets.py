#!/usr/bin/env python
import openpyxl

xlsx_path = "documents/itinerario-att.xlsx"
wb = openpyxl.load_workbook(xlsx_path)

print("Sheets disponíveis:")
for i, sheet_name in enumerate(wb.sheetnames, 1):
    print(f"  {i}. {sheet_name}")
