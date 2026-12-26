import contextlib
import io
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from backend import create_admin


class FakeQuery:
    def filter(self, *_args):
        del _args
        return self

    def first(self):
        return None


class FakeSession:
    def __init__(self):
        self.closed = False

    def query(self, *_args):
        del _args
        return FakeQuery()

    def add(self, _user):
        del _user

    def commit(self):
        pass

    def close(self):
        self.closed = True


class AdminBootstrapTests(unittest.TestCase):
    def test_requires_environment_credentials(self):
        with (
            patch.dict(os.environ, {"ADMIN_USERNAME": "", "ADMIN_PASSWORD": ""}),
            patch.object(create_admin, "SessionLocal") as session_local,
            self.assertRaises(SystemExit),
        ):
            create_admin.main()

        session_local.assert_not_called()

    def test_does_not_print_admin_password(self):
        password = "x" * 32
        session = FakeSession()
        output = io.StringIO()

        with (
            patch.dict(
                os.environ,
                {"ADMIN_USERNAME": "audit-test", "ADMIN_PASSWORD": password},
            ),
            patch.object(create_admin, "SessionLocal", return_value=session),
            contextlib.redirect_stdout(output),
        ):
            create_admin.main()

        self.assertTrue(session.closed)
        self.assertNotIn(password, output.getvalue())
        self.assertIn("Usuário admin criado", output.getvalue())


if __name__ == "__main__":
    unittest.main()
