import openpyxl, os

xlsx = r'c:\Users\drk\Documents\GitHub\transport\ITINERÁRIOS Domain Enterprise - ATUALIZADA.xlsx'
if not os.path.exists(xlsx):
    # Tenta encontrar o xlsx
    for f in os.listdir(r'c:\Users\drk\Documents\GitHub\transport'):
        if f.endswith('.xlsx'):
            xlsx = os.path.join(r'c:\Users\drk\Documents\GitHub\transport', f)
            break

print(f'Planilha: {xlsx}')
print(f'Existe: {os.path.exists(xlsx)}')
print()

wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
print(f'=== ABAS ({len(wb.sheetnames)}) ===')
for name in wb.sheetnames:
    ws = wb[name]
    rows = list(ws.iter_rows(min_row=1))
    # Primeira linha como cabeçalho
    if rows:
        header = [str(c.value) if c.value else '' for c in rows[0]]
        data_rows = [r for r in rows[1:] if any(c.value for c in r)]
        print(f'\n--- {name}: {len(data_rows)} linhas de dados ---')
        print(f'  Colunas: {header}')
        # Amostra das 2 primeiras linhas
        for i, row in enumerate(data_rows[:2]):
            vals = [str(c.value)[:40] if c.value else '' for c in row]
            print(f'  Linha {i+1}: {vals}')
    else:
        print(f'\n--- {name}: VAZIA ---')

wb.close()
