import uvicorn
from app.config import get_int_env

if __name__ == "__main__":
    # Desabilitar reload em produção; em desenvolvimento, monitorar apenas pasta app
    # Para evitar recarregar em cada script de teste criado no workspace
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=get_int_env("PORT", 8073),
        reload=False,  # Desabilitado: evita travamentos ao criar arquivos de teste
        log_level="info"
    )