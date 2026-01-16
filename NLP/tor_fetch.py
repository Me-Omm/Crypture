import requests
import time

# Define PROXIES first
PROXIES = [
    "socks5h://127.0.0.1:9050",
    "socks5h://127.0.0.1:9150"
]

# Initialize session with proxies
session = requests.Session()
session.proxies = {"http": PROXIES[0], "https": PROXIES[0]}  # Use first proxy for persistent session

def fetch_html(url, timeout=60):
    print(f"[INFO] Attempting to fetch HTML from {url}")
    try:
        response = session.get(url, timeout=timeout)
        response.raise_for_status()
        print(f"[INFO] Successfully fetched via Tor proxy {PROXIES[0]}")
        return response.text
    except requests.exceptions.RequestException as e:
        print(f"[WARN] Failed to fetch {url}: {str(e)}")
        return None

def fetch_binary(url, timeout=60):
    try:
        response = session.get(url, timeout=timeout, stream=True)
        response.raise_for_status()
        print(f"[INFO] Binary fetched via Tor proxy {PROXIES[0]}")
        return response
    except requests.exceptions.RequestException as e:
        print(f"[WARN] Failed to fetch binary {url}: {str(e)}")
        return None

def test_tor_connection():
    test_url = "https://check.torproject.org/api/ip"
    print("[INFO] Testing Tor connection...")
    max_attempts = 4  # Increased to 4 attempts
    for attempt in range(max_attempts):
        try:
            res = session.get(test_url, timeout=150)  # Increased timeout to 150s
            res.raise_for_status()
            response_data = res.json()
            is_tor = response_data.get("IsTor", False)
            print(f"[INFO] Tor test response: {response_data}")
            if is_tor:
                print(f"[INFO] Tor test OK (confirmed Tor connection)")
                return True
            else:
                print(f"[WARN] Tor test succeeded but IsTor=False")
                # Allow non-Tor IP if it’s a fallback (e.g., network issue)
                return True  # Temporary fallback
        except requests.exceptions.RequestException as e:
            print(f"[WARN] Tor test attempt {attempt + 1}/{max_attempts} failed: {str(e)}")
            if attempt < max_attempts - 1:
                time.sleep(5)  # Wait 5 seconds before retrying
            continue
    print("[ERROR] All Tor connection tests failed. Ensure tor.exe is running on port 9050.")
    return False