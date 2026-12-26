import os
import random
import sys
from pathlib import Path


BACKEND_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BACKEND_DIR))

from app import models
from app.auth import _hash_password
from app.database import Base, SessionLocal, engine


PASSENGERS_BY_SHIFT = {
    "1ºT": 189,
    "2º": 1,
    "2ºTA": 105,
    "2ºTB": 101,
    "3ºT": 68,
    "ADM": 76,
}
DEMO_COLLABORATOR_COUNT = 541
BUS_PASSENGER_COUNT = sum(PASSENGERS_BY_SHIFT.values())
LINE_COUNT = 6
LINE_CAPACITY = 100
SEED = 20261226

FIRST_NAMES = (
    "Adriana", "Aline", "Amanda", "Ana", "André", "Arthur", "Beatriz", "Bernardo",
    "Bianca", "Bruno", "Caio", "Camila", "Carlos", "Carolina", "Cecília", "Daniel",
    "Daniela", "Davi", "Débora", "Diego", "Eduarda", "Eduardo", "Elisa", "Felipe",
    "Fernanda", "Gabriela", "Gabriel", "Giovana", "Gustavo", "Helena", "Henrique",
    "Isabela", "João", "Juliana", "Laura", "Larissa", "Leonardo", "Letícia", "Lucas",
    "Luana", "Manuela", "Marcelo", "Mariana", "Marina", "Mateus", "Miguel", "Natália",
    "Paula", "Pedro", "Rafaela", "Rafael", "Renata", "Rodrigo", "Samuel", "Sofia",
    "Thiago", "Vanessa", "Vinícius", "Vitória", "Yasmin",
)
SURNAMES = (
    "Almeida", "Alves", "Araújo", "Azevedo", "Barbosa", "Barros", "Batista", "Borges",
    "Campos", "Cardoso", "Carvalho", "Castro", "Cavalcanti", "Costa", "Cunha", "Dias",
    "Duarte", "Fernandes", "Ferreira", "Figueiredo", "Fonseca", "Freitas", "Garcia",
    "Gomes", "Gonçalves", "Lima", "Lopes", "Machado", "Marques", "Martins", "Melo",
    "Mendes", "Monteiro", "Moraes", "Moreira", "Moura", "Nascimento", "Neves",
    "Nogueira", "Oliveira", "Pereira", "Pinto", "Ramos", "Reis", "Ribeiro", "Rocha",
    "Rodrigues", "Santana", "Santos", "Silva", "Soares", "Souza", "Teixeira", "Torres",
    "Vieira",
)
NEIGHBORHOOD_CENTERS = {
    "Sorocaba": {
        "Centro": (-23.5015, -47.4526),
        "Campolim": (-23.5358, -47.4695),
        "Vila Hortência": (-23.5090, -47.4390),
        "Vila Carvalho": (-23.4900, -47.4600),
        "Santa Rosália": (-23.4939, -47.4444),
        "Jardim Simus": (-23.5060, -47.4910),
        "Wanel Ville": (-23.5160, -47.5150),
        "Éden": (-23.4260, -47.4200),
        "Aparecidinha": (-23.4720, -47.3850),
        "Jardim Europa": (-23.5100, -47.4500),
        "Parque São Bento": (-23.4640, -47.4710),
        "Jardim Faculdade": (-23.5150, -47.4580),
    },
    "Votorantim": {
        "Centro": (-23.5445, -47.4444),
        "Parque Bela Vista": (-23.5385, -47.4365),
        "Jardim Icatu": (-23.5550, -47.4460),
        "Vila Dominguinho": (-23.5360, -47.4590),
        "Jardim Serrano": (-23.5670, -47.4470),
        "Jardim Clarice": (-23.5460, -47.4690),
        "Jardim Archilla": (-23.5340, -47.4500),
        "Vila Nova": (-23.5350, -47.4400),
        "Green Valley": (-23.5710, -47.4840),
        "Rio Acima": (-23.5650, -47.4080),
        "Vossoroca": (-23.5580, -47.4700),
        "Jardim Karolyne": (-23.5310, -47.4660),
    },
}
STREET_NAMES = (
    "Rua das Acácias", "Rua das Andorinhas", "Rua das Flores", "Rua das Hortênsias",
    "Rua das Oliveiras", "Rua das Palmeiras", "Rua das Paineiras", "Rua do Bosque",
    "Rua do Ipê", "Rua do Lago", "Rua dos Lírios", "Rua dos Pinheiros",
    "Rua Santa Clara", "Rua São Lucas", "Avenida Central", "Avenida do Parque",
)
DEPARTMENTS = (
    "Administrativo", "Almoxarifado", "Engenharia", "Expedição", "Financeiro",
    "Logística", "Manutenção", "Planejamento", "Produção", "Qualidade",
    "Recursos Humanos", "Segurança do Trabalho", "Suprimentos", "Tecnologia",
    "Comercial", "Controladoria", "Facilities", "Atendimento",
)
SHIFT_DESCRIPTIONS = {
    "1ºT": "Primeiro turno",
    "2º": "Segundo turno",
    "2ºTA": "Segundo turno - turma A",
    "2ºTB": "Segundo turno - turma B",
    "3ºT": "Terceiro turno",
    "ADM": "Administrativo",
}


def _synthetic_name(rng: random.Random, existing_names: set[str]) -> str:
    while True:
        surnames = [rng.choice(SURNAMES)]
        if rng.random() < 0.6:
            surnames.append(rng.choice(SURNAMES))
        name = " ".join((rng.choice(FIRST_NAMES), *surnames))
        if name not in existing_names:
            existing_names.add(name)
            return name


def _synthetic_address(
    city: str,
    rng: random.Random,
    neighborhood: str | None = None,
) -> tuple[str, str, str, str, float, float]:
    neighborhood = neighborhood or rng.choice(tuple(NEIGHBORHOOD_CENTERS[city]))
    latitude, longitude = NEIGHBORHOOD_CENTERS[city][neighborhood]
    street = rng.choice(STREET_NAMES)
    number = str(rng.randint(10, 1499))
    # Jitter stays near a neighborhood center; it is not an address-level geocode.
    latitude += rng.uniform(-0.002, 0.002)
    longitude += rng.uniform(-0.002, 0.002)
    address = f"{street}, {number} - {neighborhood} - {city} - SP"
    return address, street, number, neighborhood, latitude, longitude


def seed_demo_database() -> None:
    if engine.dialect.name == "sqlite" and engine.url.database:
        database_path = Path(engine.url.database)
        if database_path.exists():
            raise FileExistsError(
                f"{database_path} already exists; refusing to overwrite a database."
            )

    admin_username = os.getenv("ADMIN_USERNAME", "admin").strip()
    admin_password = os.getenv("ADMIN_PASSWORD")
    if engine.dialect.name != "sqlite" and (
        not admin_password or len(admin_password) < 12
    ):
        raise ValueError(
            "Set an ADMIN_PASSWORD with at least 12 characters before seeding a hosted database."
        )
    if os.getenv("APP_ENV") == "production" and (
        not admin_password or len(admin_password) < 12
    ):
        raise ValueError(
            "Set an ADMIN_PASSWORD with at least 12 characters before seeding a production database."
        )
    if not admin_username or not admin_password:
        raise ValueError("ADMIN_USERNAME and ADMIN_PASSWORD must not be empty.")

    Base.metadata.create_all(bind=engine)
    rng = random.Random(SEED)

    with SessionLocal() as db:
        existing_records = [
            mapper.class_.__tablename__
            for mapper in Base.registry.mappers
            if db.query(mapper.class_).first() is not None
        ]
        if existing_records:
            raise RuntimeError(
                "Refusing to seed a database that already contains application data: "
                + ", ".join(sorted(existing_records))
            )

        departments = [models.Departamento(nome=name) for name in DEPARTMENTS]
        cost_centers = [
            models.CentroCusto(codigo=f"DEMO-CC-{number:03d}")
            for number in range(1, 26)
        ]
        shifts = {
            code: models.Turno(
                codigo=code,
                descricao=SHIFT_DESCRIPTIONS[code],
            )
            for code in PASSENGERS_BY_SHIFT
        }
        lines = [
            models.Linha(
                numero=number,
                descricao=f"Linha fictícia {number:02d}",
                tipo="Demonstração",
                capacidade=LINE_CAPACITY,
            )
            for number in range(1, LINE_COUNT + 1)
        ]
        db.add_all([*departments, *cost_centers, *shifts.values(), *lines])
        db.flush()

        demo_admin = models.User(
            username=admin_username,
            password_hash=_hash_password(admin_password),
            role=models.UserRole.ADMIN,
            is_active=True,
        )
        db.add(demo_admin)

        passenger_shifts = [
            shift
            for shift, count in PASSENGERS_BY_SHIFT.items()
            for _ in range(count)
        ]
        rng.shuffle(passenger_shifts)
        existing_names: set[str] = set()

        for index in range(1, DEMO_COLLABORATOR_COUNT + 1):
            uses_bus = index <= BUS_PASSENGER_COUNT
            shift_code = passenger_shifts[index - 1] if uses_bus else None
            city = rng.choice(("Sorocaba", "Votorantim"))
            name = _synthetic_name(rng, existing_names)
            (
                address,
                street,
                number,
                neighborhood,
                home_latitude,
                home_longitude,
            ) = _synthetic_address(city, rng)

            collaborator = models.Colaborador(
                matricula=f"DEMO-{index:04d}",
                nome=name,
                centro_custo=f"DEMO-CC-{((index - 1) % len(cost_centers)) + 1:03d}",
                centro_custo_rel=cost_centers[(index - 1) % len(cost_centers)],
                departamento=departments[(index - 1) % len(departments)],
                turno=shifts[shift_code] if shift_code else None,
                endereco=address,
                endereco_logradouro=street,
                endereco_numero=number,
                endereco_bairro=neighborhood,
                endereco_cidade=city,
                endereco_estado="SP",
                latitude=home_latitude,
                longitude=home_longitude,
                ativo=True,
                usa_fretado=uses_bus,
            )
            db.add(collaborator)
            db.flush()

            if uses_bus:
                line = lines[(index - 1) % LINE_COUNT]
                (
                    boarding_address,
                    boarding_street,
                    boarding_number,
                    boarding_neighborhood,
                    board_latitude,
                    board_longitude,
                ) = _synthetic_address(city, rng, neighborhood)
                db.add(
                    models.Itinerario(
                        colaborador_id=collaborator.id,
                        linha_id=line.id,
                        local_embarque=boarding_address,
                        local_embarque_logradouro=boarding_street,
                        local_embarque_numero=boarding_number,
                        local_embarque_bairro=boarding_neighborhood,
                        local_embarque_cidade=city,
                        local_embarque_estado="SP",
                        latitude=board_latitude,
                        longitude=board_longitude,
                        referencia="Endereço e coordenadas sintéticos para demonstração.",
                    )
                )

        db.commit()

    print(
        f"Demo database created: {DEMO_COLLABORATOR_COUNT} synthetic collaborators, "
        f"{BUS_PASSENGER_COUNT} use the bus, {LINE_COUNT} fictional lines, "
        f"and {len(PASSENGERS_BY_SHIFT)} shifts."
    )
    print("All request and history tables are empty. No imported personal data was copied.")
    if engine.dialect.name == "sqlite":
        print(f"Demo login user: {admin_username}. Database: {engine.url.database}")
    else:
        print(f"Demo login user: {admin_username}. Database dialect: {engine.dialect.name}")


if __name__ == "__main__":
    seed_demo_database()
