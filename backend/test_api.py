#!/usr/bin/env python
import requests
import json

BASE_URL = "http://192.168.90.20:8073/api"

print("Testing Dashboard API Endpoints...")
print()

# Test 1: Try to get stats without authentication
print("1. Testing /dashboard/stats (without auth):")
try:
    resp = requests.get(f"{BASE_URL}/dashboard/stats")
    print(f"   Status: {resp.status_code}")
    if resp.status_code == 200:
        data = resp.json()
        print(f"   Data: {json.dumps(data, indent=2)}")
    else:
        print(f"   Error: {resp.text}")
except Exception as e:
    print(f"   Exception: {e}")

print()

# Test 2: Try to get pendencias without authentication
print("2. Testing /dashboard/pendencias (without auth):")
try:
    resp = requests.get(f"{BASE_URL}/dashboard/pendencias")
    print(f"   Status: {resp.status_code}")
    if resp.status_code == 200:
        data = resp.json()
        print(f"   Data: {json.dumps(data, indent=2)}")
    else:
        print(f"   Error: {resp.text}")
except Exception as e:
    print(f"   Exception: {e}")

print()

# Test 3: Try to login first
print("3. Testing authentication:")
try:
    resp = requests.post(
        f"{BASE_URL}/auth/login",
        json={"username": "admin", "password": "admin"}
    )
    print(f"   Status: {resp.status_code}")
    if resp.status_code == 200:
        auth_data = resp.json()
        print(f"   Auth Data: {json.dumps(auth_data, indent=2)}")
        token = auth_data.get("access_token")
        
        if token:
            # Test 4: Try to get stats with authentication
            print()
            print("4. Testing /dashboard/stats (with auth):")
            headers = {"Authorization": f"Bearer {token}"}
            resp = requests.get(f"{BASE_URL}/dashboard/stats", headers=headers)
            print(f"   Status: {resp.status_code}")
            if resp.status_code == 200:
                data = resp.json()
                print(f"   Data: {json.dumps(data, indent=2)}")
            else:
                print(f"   Error: {resp.text}")
    else:
        print(f"   Error: {resp.text}")
except Exception as e:
    print(f"   Exception: {e}")
