from pathlib import Path
p = Path('app/models.py')
t = p.read_text(encoding='utf-8')
p.write_text(t.replace('SAEnum(', 'EnumType('), encoding='utf-8')
print('done')
