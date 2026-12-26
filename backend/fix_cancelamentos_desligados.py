"""
Script de correção:
1. Cancelamentos Fretado: dados errados (contém desligados em vez dos cancelamentos reais)
2. Desligados: data_desligamento está 1 dia antes do correto
"""
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from datetime import time, timedelta
from app.database import SessionLocal, engine
from app import models

# Dados corretos da aba CANCELARAM FRETADO da planilha
# (matricula, nome, departamento, endereco, local_embarque, referencia, horario, linha, turno)
CANCELAMENTOS_CORRETOS = [
    ("22016", "PATRICIA DOS SANTOS ARAUJO", "QUALIDADE", "R. BENEDITO MARIANO DOS SANTOS, Nº 891 - JD. BOA ESPERANCA", "R. GENÉSIO MARIA", "EM FRENTE CENTRO SOCIAL - PASTORAL DO MENOR", time(5, 5), 4, "2º TB"),
    ("25097", "ANDRESSA DE LIMA RIBEIRO SANTOS", "MONTAGEM", "R. JOÃO RIBEIRO DE BARROS, Nº 950 - VL ODIM ANTÃO", "AV. JOSÉ JOAQUIM DE LACERDA - EM FRENTE A ACADEMIA R1", "EM FRENTE A ACADEMIA R1", time(5, 15), 3, "1°"),
    ("22066", "LUANA DE OLIVEIRA BALBINO", "MONTAGEM", "R. PASCOAL BARBARESCO, Nº122 - LOPES DE OLIVEIRA", "R. PASCHOAL BARBARESCO", "DE FRENTE ESTETICA AUTOMOTIVA BUENO", time(4, 35), 2, "1ºT"),
    ("26008", "KATIA CRISTINA DA SILVA", "MONTAGEM", "R. ROMEU RIBEIRO, Nº 219, JD. - SANTA MARINA", "AV. OLINDA AIRES PAULETE - SENTIDO LARANJEIRAS", "DE FRENTE SABE TUDO", time(13, 55), 1, "2ºTA"),
    ("24101", "ROBSON JOSE BRASIL", "SPARE PARTS", "R. FIRMINO MINELLI, Nº500 - JD HUNGARES", "R. PAES DE LINHARES", "EM FRENTE AÇAITERIA VERÃO VIVO", time(22, 15), 2, "3º"),
    ("1040", "CHRISTIAN DUARTE FRANCO", "EXPEDIÇÃO", "R. HAITI, Nº234 - VL BARCELONA", "R. VENEZUELA - SENTIDO R. CHILE", "PONTO DE ONIBUS EM FRENTE GARAGEM SÃO JOÃO", time(4, 55), 6, "1ºT"),
    ("24021", "ALINE DE LIMA", "INJEÇÃO", "R. ADELAIDE LAMBERT DIENER, Nº635 - JD SANTO ANDRÉ II", "AV. ULYSSES GUIMARAES - SENTIDO BAIRRO", "EM FRENTE UNIC CENTRO VETERINARIO", time(5, 20), 5, "1ºT"),
    ("25021", "LUKAS MIGUELL SILVA", "FERRAMENTARIA", "R. JOÃO GRAMADO, Nº 125 - JD ELIANA", "RUA JOÃO SILVESTRE", "EM FRENTE A ESCOLA ARY OLIVEIRA SEABRA", time(4, 40), 4, "1ºT"),
    ("22041", "DAVID WILLIANS OBARA", "PJM", "R. MIGUEL STEFAN, Nº 420 - LOPES DE OLIVEIRA", "AV. MANOEL DE CAMARGO SAMPAIO", "PONTO EM FRENTE AO SANTUÁRIO S G MAGELA", time(22, 0), 3, "ADM"),
    ("21098", "MILENA SOUSA DE OLIVEIRA PEREIRA", "MONTAGEM", "R. VALMIR VITÓRIO SEGURA, Nº100 - VANEL VILLE", "AV. PAULO EMANUEL DE ALMEIDA", "EM FRENTE CAROL REVESTIMENTOS", time(4, 55), 3, "1°T"),
    ("24144", "VANDERSON FLAVIO SANTANA DA SILVA", "MONTAGEM", "R. ROSA DE OLIVEIRA LEITE, Nº 371 - VITÓRIA RÉGIA", "R. ROSA DE OLIVEIRA LEITE", "ESQ. C/ R. JOSEFA RUBIO BATISTA", time(15, 45), 4, "2ºTB"),
    ("24002", "BRUNO LOPES DOS SANTOS", "MONTAGEM", "R. ELCIO RODRIGUES BUENO, Nº 19 - JD. SANTA LUCIA", "R. OLINDA AIRES PAULETE", "FUNILARIA DO CHICO", time(5, 15), 1, "3ºT"),
    ("21122", "ADRIAN HENRIQUE LOPES OLIVEIRA", "RH", "R. CARMO BRENGA, Nº 284 - JÚLIO DE MESQUITA", "R. JOSE CRESPO FILHO", "ESQ. C/ R. CARMEN MIRANDA - ADEGA RM", time(6, 15), 2, "ADM"),
    ("26003", "EDIPO DE SOUSA COSTA", "INJEÇÃO", "R. CONSTANTINO VERRONE, Nº 192 - IPANEMA VILLE", "AV. IPANEMA - SENTIDO BAIRRO", "EM FRENTE AO CONDOMINIO ARAUCÁRIA", time(6, 10), 3, "ADM"),
    ("23015", "GUILHERME FOGACA MARTHO", "PJM", "R. ARTIDORO MASCARENHAS, Nº86 - JULIO DE MESQUITA", "R. NILVA ZILA SILVATI VIANNA", "ESQ C RUA MARIA GERMANI", time(6, 20), 2, "ADM"),
    ("22017", "DIOGO DE SOUZA FRANÇA", "INJEÇÃO", "R. DURVALINO MANFIO, Nº 429 - JD. SANTO ANDRE II", "AV. ULYSSES GUIMARAES", "EM FRENTE UNIC CENTRO VETERINARIO", time(22, 15), 1, "3ºT"),
    ("18113", "FABRICIO ROBERTO DE LIMA", "MANUT. PLANTA", "R. LUIZ MAURO VIANA, Nº 25 - PQ. JD. NATHALIA", "R. JOÃO BAPTISTA LEITE MOURA", "ESQ. C/ R. ELOA MARIA GONÇALVES CAMARGO ALVES DA SILVA", time(4, 55), 4, "1ºT"),
    ("24124", "RAFAEL SILVANO CASSULA", "MONTAGEM", "R. ERNESTO ZANON, Nº 144 - JD. CASA GRANDE", "AV. PIRELLI", "ESQ. C/ R. OLINDA MARIA DE JESUS (SENTIDO BAIRRO)", time(15, 45), 3, "2ºTB"),
    ("1090", "RAFAEL PERES PORCEL", "TRATAMENTO", "R. ALPHEU CASTRO SANTOS, Nº 243- VILA HELENA", "R. ALPHEU CASTRO SANTOS", "ESQ. C/ R. CÉSAR AUGUSTO SERAFIM  (PROX. UBS JD. RODRIGO)", time(4, 35), 2, "1ºT"),
    ("23081", "WILLIAM SANT'ANA", "EXPEDIÇÃO", "R. ALLAN KARDEC, Nº 500 - LAR LISBOA", "R. ALTINO ARANTES", "EM FRENTE PIC PIC FESTAS", time(7, 5), 2, "ADM"),
    ("24086", "ANDERSON MARTINS MARCELINO", "TRATAMENTO", "R. JOÃO ALBERTO PIVETTA, Nº106 - JULIO DE MESQUITA", "AV. DR. AMÉRICO FIGUEIREDO - SENTIDO CENTRO", "PONTO DE ONIBUS EM FRENTE ESTAÇÃO DA ESFIRRA", time(21, 35), 2, "3ºT"),
    ("1262", "FLAVIA REGINA PIRES SILVA", "MONTAGEM", "R. EUGENIA DE OLIVEIRA CIRNE, Nº 1316 - LOPES DE OLIVEIRA", "R. EMILIA FARO MARTINS", "ESQ. C/. R RIUSAKU KANISAWA", time(15, 15), 1, "2º T B"),
    ("25130", "BRUNA GOMES PEDROSO", "INJEÇÃO", "R. AURORA GARCIA FLORES, 342 - JD.NIKKEY", "HÉLIO VANDERLEI MICELI LEONOTTI", "R. MARIA SILVA APOLINÁRIO", time(4, 15), 4, "1ºT"),
    ("22049", "JULIA EMILY MAGALHAES PEREIRA", "QUALIDADE", "R. FELISMINO BAPTISTA DA SILVA, Nº 205 - PQ SÃO BENTO", "R. SEBASTIÃO FRANÇA DA SILVA", "ESQ. C/ FELISMINO BAPTISTA SILVA", time(4, 45), 1, "1ºT"),
    ("1066", "LUCIA FABIANA ALVES DA SILVA", "QUALIDADE", "R. ANTONIO SIMÃO RODRIGUES, Nº118 - PORTAL DO ITAVUVU", "AV. ITAVUVU - SENTIDO BAIRRO", "EM FRENTE VALVERDE ESCAPAMENTOS", time(6, 45), 3, "ADM"),
    ("22091", "GABRIEL HENRIQUE LAUREANO", "MANUT. PLANTA", "AV. ANGELICA, Nº 1015 - VILA ANGELICA", "AV. ITAVUVU - SENTIDO BAIRRO", "EM FRENTE AO POSTO DE GASOLINA GNV", time(7, 0), 2, "ADM"),
    ("23007", "HIGOR HENRIQUE SILVA SANTOS", "MONTAGEM", "R. ALCINO OLIVEIRA ROSA, Nº 603 - PQ. SÃO BENTO", "R. ALCINO DE OLIVEIRA ROSA", "ESQUINA COM RUA CARLOS RENE EGG", time(4, 35), 1, "1ºT"),
    ("1132", "LEILANE MARTINS COUTINHO", "MONTAGEM", "R. ROBERTO SABADIM, Nº62 - PQ SÃO BENTO", "AV. VINICIUS DE MORAES - SENTIDO CENTRO", "PONTO DE ONIBUS EM FRENTE AUTO ESCOLA ABC", time(13, 0), 1, "2ºTA"),
    ("25066", "ALISSON ANTONIO DA SILVA", "TRATAMENTO", "R. ORLANDO DE SOUZA MORAES, Nº147 - JD. EUCALIPTOS", "AV. ITAVUVU - SENTIDO CENTRO", "PONTO DE ÔNIBUS AO LADO DO CRAS", time(13, 20), 1, "2ºTA"),
    ("22128", "PAMELA FRANCO DE CARVALHO", "INJEÇÃO", "R. FRANCISCO DE ASSIS TORRES,Nº160 - JD. NILTON TORRES", "AV. PARANA", "PONTO DE ÔNIBUS DA VILA BORGUESI", time(4, 45), 4, "1ºT"),
    ("25176", "VIVIANE PRISCILA CARDIA GODOI", "RECEBIMENTO", "R. ROSIVAL VASSÃO DE OLIVEIRA, Nº 32 - PQ SÃO BENTO", "R. ALCINO DE OLIVEIRA ROSA", "ESQ. C/  R. MARIA DE FATIMA FARIA", time(4, 35), 1, "1ºT"),
    ("25037", "KELLY FRANCINE RODRIGUES DA CRUZ", "INJEÇÃO", "R. ESDRAS GONÇALVES, Nº 89 - PQ VISTA BARBARA", "RUA LEVI MARTINS", "ESQ C RUA JOSÉ ARMIRO GOMES DA LUZ", time(22, 0), 1, "3º"),
    ("23121", "LUCAS FERREIRA DO AMARAL", "MANUT. MONT.", "R. COLORADO, N° 55 - BARCELONA", "AV. PARAGUAI", "ESQ. C/ R. VENEZUELA - EM FRENTE MOTO VELOZ", time(20, 55), 3, "3ºT"),
    ("26030", "CARLOS ALBERTO DE CAMARGO", "MANUT. MONT.", "R. ALAMEDA FAMILIA TELES, 190 - JD SANTA MARTA", "AV. DR. GUALBERTO MOREIRA", "EM FRENTE ACADEMIA GO FIT", time(14, 45), 1, "2ºTB"),
    ("24056", "FRANCINE RAFAELA LIMA ROSA", "TRATAMENTO", "R. LOURENÇO CORRÊA, Nº 140 - BRIGADEIRO TOBIAS", "R. JOAQUIM ROQUE DE OLIVEIRA", "EM FRENTE PEREIRA BURGER", time(12, 50), 3, "2ºTA"),
    ("24047", "DAVIDSON DE BARROS MENDES", "MONTAGEM", "R. JOÃO CAVALINI, Nº 305 - JD BRASILANDIA", "R. PAES DE LINHARES -", "PONTO DE ONIBUS EM FRENTE ESCOLA OSSIS SILVESTRINI", time(7, 15), 5, "ADM"),
]


def fix():
    db = SessionLocal()
    try:
        # === 1. Fix Cancelamentos Fretado ===
        print("=== Corrigindo Cancelamentos Fretado ===")
        old_count = db.query(models.CancelamentoFretado).count()
        print(f"  Registros atuais (errados): {old_count}")

        # Antes de deletar, restaurar usa_fretado dos colaboradores antigos (que eram desligados erroneamente marcados)
        old_cancelamentos = db.query(models.CancelamentoFretado).all()
        for c in old_cancelamentos:
            if c.colaborador_id:
                colab = db.query(models.Colaborador).get(c.colaborador_id)
                if colab and not colab.ativo:
                    # Desligado - manter usa_fretado=False (correto por ser desligado)
                    pass

        db.query(models.CancelamentoFretado).delete()
        db.flush()
        print(f"  Deletados: {old_count}")

        # Build cache de colaboradores por matrícula
        colab_cache = {}
        for c in db.query(models.Colaborador).all():
            colab_cache[c.matricula] = c

        inserted = 0
        for (mat, nome, dept, end, emb, ref, hor, lin, tur) in CANCELAMENTOS_CORRETOS:
            colab = colab_cache.get(mat)
            if colab:
                colab.usa_fretado = False  # cancelou fretado

            db.add(models.CancelamentoFretado(
                colaborador_id=colab.id if colab else None,
                matricula_raw=mat,
                nome=nome,
                departamento=dept,
                endereco=end,
                local_embarque=emb,
                referencia=ref,
                horario=hor,
                linha=lin,
                turno=tur,
                data_exclusao_info=None,
                data_exclusao=None,
            ))
            inserted += 1
            found = "✓ vinculado" if colab else "✗ sem colaborador"
            print(f"  + {mat} {nome[:30]:30s} {found}")

        db.flush()
        print(f"  Inseridos: {inserted}")

        # === 2. Fix Desligados dates ===
        print("\n=== Corrigindo datas dos Desligados ===")
        desligados = db.query(models.Desligado).all()
        fixed = 0
        for d in desligados:
            if d.data_desligamento and d.data_info:
                # data_info has format "DD/MM/YYYY - User"
                # data_desligamento is 1 day behind
                new_date = d.data_desligamento + timedelta(days=1)
                # Verify: the corrected date should appear in data_info
                date_str = new_date.strftime("%d/%m/%Y")
                if date_str in d.data_info:
                    old_str = d.data_desligamento.strftime("%d/%m/%Y")
                    d.data_desligamento = new_date
                    fixed += 1
                    print(f"  {d.matricula_raw} {d.nome[:35]:35s} {old_str} → {date_str}")
                else:
                    print(f"  {d.matricula_raw} {d.nome[:35]:35s} SKIP (date mismatch: {date_str} not in '{d.data_info}')")

        print(f"  Corrigidos: {fixed}/{len(desligados)}")

        db.commit()
        print("\n✓ Correções salvas com sucesso!")

    except Exception as e:
        db.rollback()
        print(f"\n✗ Erro: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    fix()
