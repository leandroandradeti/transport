import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi import HTTPException

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from backend.app import models
from backend.app.auth import (
    _load_token_signing_key,
    require_operations,
    require_reporting_access,
)
from backend.seed_database import seed_database


class AuthConfigurationTests(unittest.TestCase):
    def test_uses_configured_secret_as_signing_key(self):
        secret = "s" * 32

        self.assertEqual(_load_token_signing_key(secret, "production"), secret.encode())

    def test_requires_configured_secret_in_production(self):
        with self.assertRaisesRegex(RuntimeError, "required"):
            _load_token_signing_key("", "production")

    def test_rejects_short_configured_secret(self):
        with self.assertRaisesRegex(RuntimeError, "32 bytes"):
            _load_token_signing_key("short", "development")

    def test_generates_ephemeral_key_for_local_operation(self):
        with patch("backend.app.auth.log.warning") as warning:
            key = _load_token_signing_key("", "development")

        self.assertEqual(len(key), 32)
        warning.assert_called_once()

    def test_operator_can_access_operational_routes(self):
        user = SimpleNamespace(role=models.UserRole.OPERACAO)

        self.assertIs(require_operations(user), user)

    def test_manager_can_access_reporting_routes_but_not_operations(self):
        user = SimpleNamespace(role=models.UserRole.GESTOR)

        self.assertIs(require_reporting_access(user), user)
        with self.assertRaises(HTTPException) as error:
            require_operations(user)
        self.assertEqual(error.exception.status_code, 403)

    def test_collaborator_cannot_access_administrative_routes(self):
        user = SimpleNamespace(role=models.UserRole.COLABORADOR)

        with self.assertRaises(HTTPException) as error:
            require_reporting_access(user)
        self.assertEqual(error.exception.status_code, 403)

    def test_synthetic_seed_is_blocked_in_production(self):
        with patch.dict("os.environ", {"APP_ENV": "production"}):
            with self.assertRaisesRegex(RuntimeError, "cannot be seeded in production"):
                seed_database()


if __name__ == "__main__":
    unittest.main()
