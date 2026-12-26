import asyncio
import json
import logging
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import app.logging_config as logging_config
from app.logging_config import JsonLineFormatter, RequestLoggingMiddleware


class RequestLoggingMiddlewareTests(unittest.TestCase):
    def _capture_logger(self) -> tuple[logging.Logger, list[logging.LogRecord]]:
        records: list[logging.LogRecord] = []

        class CaptureHandler(logging.Handler):
            def emit(self, record: logging.LogRecord) -> None:
                records.append(record)

        logger = logging.Logger("request-test", level=logging.INFO)
        logger.addHandler(CaptureHandler())
        return logger, records

    def test_logs_route_status_and_request_id_without_request_data(self) -> None:
        logger, records = self._capture_logger()
        formatter = JsonLineFormatter()

        async def app(scope, receive, send):
            del receive
            scope["route"] = SimpleNamespace(path="/api/users/{user_id}")
            await send({"type": "http.response.start", "status": 200, "headers": []})
            await send(
                {
                    "type": "http.response.body",
                    "body": b'{"private":"response-body-value"}',
                    "more_body": False,
                }
            )

        sent_messages = []

        async def send(message):
            sent_messages.append(message)

        async def receive():
            return {
                "type": "http.request",
                "body": b'{"password":"request-body-value"}',
                "more_body": False,
            }

        scope = {
            "type": "http",
            "method": "POST",
            "path": "/api/users/123",
            "query_string": b"search=query-value",
            "headers": [(b"authorization", b"Bearer token-value")],
        }
        middleware = RequestLoggingMiddleware(app, logger)
        asyncio.run(middleware(scope, receive, send))

        response_start = next(
            message for message in sent_messages if message["type"] == "http.response.start"
        )
        request_id = dict(response_start["headers"])[b"x-request-id"].decode("ascii")
        self.assertEqual(len(request_id), 32)
        self.assertEqual(len(records), 1)

        line = formatter.format(records[0])
        event = json.loads(line)
        self.assertEqual(event["event"], "http_request")
        self.assertEqual(event["route"], "/api/users/{user_id}")
        self.assertEqual(event["status_code"], 200)
        self.assertEqual(event["request_id"], request_id)
        for private_value in (
            "response-body-value",
            "request-body-value",
            "query-value",
            "token-value",
        ):
            self.assertNotIn(private_value, line)

    def test_error_response_is_recorded_as_warning(self) -> None:
        logger, records = self._capture_logger()

        async def app(scope, receive, send):
            del receive
            scope["route"] = SimpleNamespace(path="/api/auth/login")
            await send({"type": "http.response.start", "status": 401, "headers": []})
            await send({"type": "http.response.body", "body": b"", "more_body": False})

        sent_messages = []

        async def send(message):
            sent_messages.append(message)

        async def receive():
            return {"type": "http.request", "body": b"", "more_body": False}

        middleware = RequestLoggingMiddleware(app, logger)
        asyncio.run(
            middleware(
                {"type": "http", "method": "POST", "path": "/api/auth/login", "headers": []},
                receive,
                send,
            )
        )

        self.assertEqual(len(records), 1)
        self.assertEqual(records[0].levelno, logging.WARNING)
        self.assertEqual(records[0].status_code, 401)
        response_start = next(
            message for message in sent_messages if message["type"] == "http.response.start"
        )
        self.assertEqual(response_start["status"], 401)

    def test_configured_logger_writes_jsonl(self) -> None:
        logger = logging.getLogger("transport.application")
        for handler in list(logger.handlers):
            logger.removeHandler(handler)
            handler.close()

        with TemporaryDirectory() as directory:
            log_dir = Path(directory)
            log_file = log_dir / "application.jsonl"
            try:
                with (
                    patch.object(logging_config, "_LOG_DIR", log_dir),
                    patch.object(logging_config, "_LOG_FILE", log_file),
                ):
                    logger = logging_config.configure_application_logger()
                    logger.info(
                        "application_startup",
                        extra={"event_name": "application_startup"},
                    )
                    for handler in logger.handlers:
                        handler.flush()

                    event = json.loads(log_file.read_text(encoding="utf-8").strip())
                    self.assertEqual(event["event"], "application_startup")
                    self.assertEqual(event["level"], "INFO")
            finally:
                for handler in list(logger.handlers):
                    logger.removeHandler(handler)
                    handler.close()



if __name__ == "__main__":
    unittest.main()
