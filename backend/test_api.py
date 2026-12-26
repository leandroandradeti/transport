#!/usr/bin/env python
import os

import requests

from app.config import load_env

load_env()

BASE_URL = os.getenv("API_BASE_URL", "http://127.0.0.1:8073/api").rstrip("/")


def main():
    print("Testing Dashboard API Endpoints...")

    for endpoint in ("dashboard/stats", "dashboard/pendencias"):
        response = requests.get(f"{BASE_URL}/{endpoint}", timeout=5)
        print(f"{endpoint} without auth: {response.status_code}")
        if response.status_code == 200:
            print(f"WARNING: {endpoint} returned data without authentication.")

    username = os.getenv("ADMIN_USERNAME", "")
    password = os.getenv("ADMIN_PASSWORD", "")
    if not username and not password:
        print("Authenticated checks skipped; configure ADMIN_USERNAME and ADMIN_PASSWORD.")
        return
    if not username or not password:
        raise ValueError("Set both ADMIN_USERNAME and ADMIN_PASSWORD for authenticated checks.")

    response = requests.post(
        f"{BASE_URL}/auth/login",
        json={"username": username, "password": password},
        timeout=5,
    )
    print(f"Authentication: {response.status_code}")
    if response.status_code != 200:
        return

    token = response.json().get("access_token")
    if not token:
        raise ValueError("Authentication response did not contain an access token.")

    response = requests.get(
        f"{BASE_URL}/dashboard/stats",
        headers={"Authorization": f"Bearer {token}"},
        timeout=5,
    )
    print(f"dashboard/stats with auth: {response.status_code}")


if __name__ == "__main__":
    main()
