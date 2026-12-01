"""Acceptance checks against the installed Reporter binary via tauri-driver."""

import json
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request


BASE = "http://127.0.0.1:4444"
ELEMENT = "element-6066-11e4-a52e-4f735466cecf"


def request(method, path, data=None):
    body = None if data is None else json.dumps(data).encode()
    req = urllib.request.Request(BASE + path, body, {"Content-Type": "application/json"}, method)
    try:
        with urllib.request.urlopen(req, timeout=20) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        raise AssertionError(f"WebDriver {method} {path}: {error.read().decode()}") from error
    if isinstance(result.get("value"), dict) and result["value"].get("error"):
        raise AssertionError(result["value"])
    return result.get("value")


def wait_for(check, label, timeout=18):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            value = check()
        except urllib.error.URLError:
            value = None
        if value:
            return value
        time.sleep(0.25)
    raise AssertionError(f"Timed out waiting for {label}; state: {state()}")


def script(source, *args):
    return request("POST", f"/session/{session}/execute/sync", {"script": source, "args": list(args)})


def find(selector):
    return request("POST", f"/session/{session}/element", {"using": "css selector", "value": selector})


def click(element):
    request("POST", f"/session/{session}/element/{element[ELEMENT]}/click", {})


def keys(element, value):
    request("POST", f"/session/{session}/element/{element[ELEMENT]}/value", {"text": value, "value": list(value)})


def state():
    return script("""return {
      rows: [...document.querySelectorAll('tbody tr[data-endpoint]')].map(r => r.innerText),
      inspector: document.querySelector('.inspector')?.innerText,
      active: document.activeElement?.outerHTML.slice(0, 180),
      status: document.querySelector('.status-bar')?.innerText
    }""")


def search_port(port):
    field = find('input[type="search"]')
    request("POST", f"/session/{session}/element/{field[ELEMENT]}/clear", {})
    keys(field, str(port))
    return wait_for(lambda: next((row for row in state()["rows"] if str(port) in row), None), f"row for {port}")


def row_for(port):
    rows = state()["rows"]
    assert len(rows) == 1 and rows[0].split()[0] == str(port), f"Wrong filtered row for {port}: {rows}"
    return find("tbody tr[data-endpoint]")


def refresh():
    wait_for(lambda: script("return !document.querySelector('.toolbar-button').disabled"), "Refresh availability")
    click(find('button[aria-label="Refresh endpoints"]'))
    wait_for(lambda: script("return !document.querySelector('.toolbar-button').disabled"), "refresh completion")


def assert_owner(protocol, port):
    text = search_port(port)
    assert protocol in text, f"{protocol} {port} missing from row: {text}"
    row = row_for(port)
    script("arguments[0].focus()", row)
    keys(row, "\ue007")  # Enter, through WebDriver keyboard input.
    details = wait_for(lambda: state()["inspector"] if f"PID {os.getpid()}" in state()["inspector"] else None, f"PID {os.getpid()} in inspector")
    assert protocol in details and str(port) in details, details
    print(f"PASS installed UI: {protocol} {port} owned by PID {os.getpid()}", flush=True)


def assert_removed(port):
    refresh()
    wait_for(lambda: not state()["rows"], f"removal of port {port}")
    print(f"PASS installed UI: Refresh removed {port}", flush=True)


tcp = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
udp = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
tcp.bind(("127.0.0.1", 0))
tcp.listen(1)
udp.bind(("127.0.0.1", 0))
tcp_port, udp_port = tcp.getsockname()[1], udp.getsockname()[1]
print(f"Fixture PID {os.getpid()}: TCP {tcp_port}, UDP {udp_port}", flush=True)

driver = subprocess.Popen(["tauri-driver"], stdout=sys.stdout, stderr=sys.stderr)
session = None
try:
    wait_for(lambda: request("GET", "/status"), "tauri-driver startup")
    capabilities = {"browserName": "wry", "tauri:options": {"application": "/usr/bin/reporter"}}
    session = request("POST", "/session", {"capabilities": {"alwaysMatch": capabilities}})["sessionId"]
    wait_for(lambda: "This device" in script("return document.body.innerText"), "native Reporter window")

    refresh()
    assert_owner("TCP", tcp_port)
    tcp.close()
    assert_removed(tcp_port)

    assert_owner("UDP", udp_port)
    udp.close()
    assert_removed(udp_port)

    live_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    live_socket.bind(("127.0.0.1", 0))
    live_socket.listen(1)
    live_port = live_socket.getsockname()[1]
    refresh()
    click(find('.auto-refresh'))
    assert_owner("TCP", live_port)
    active = state()["active"]
    assert active and f":{live_port}" in active, f"Enter did not focus inspector title: {active}"
    print("PASS installed UI: Enter focused inspector", flush=True)
    live_socket.close()
    wait_for(lambda: not state()["rows"], f"Live removal of port {live_port}", timeout=15)
    active = state()["active"]
    assert active and 'type="search"' in active, f"FOCUS REGRESSION: Live removal left focus at {active}"
    print("PASS installed UI: Live removal returned focus to search", flush=True)

    survivor = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    survivor.bind(("127.0.0.1", 0))
    survivor_port = survivor.getsockname()[1]
    refresh()
    search_port(survivor_port)
    field = find('input[type="search"]')
    script("arguments[0].focus()", field)
    first_status = state()["status"]
    wait_for(lambda: state()["status"] != first_status, "next Live scan", timeout=15)
    assert 'type="search"' in state()["active"], f"Live refresh stole search focus: {state()}"
    print("PASS installed UI: Live refresh preserved search focus", flush=True)

    nav = find('.protocol-option[aria-pressed="true"]')
    script("arguments[0].focus()", nav)
    first_status = state()["status"]
    wait_for(lambda: state()["status"] != first_status, "next Live scan", timeout=15)
    assert 'protocol-option' in state()["active"], f"Live refresh stole navigation focus: {state()}"
    survivor.close()
    print("PASS installed UI: Live refresh preserved navigation focus", flush=True)
finally:
    if session:
        try:
            request("DELETE", f"/session/{session}")
        except Exception as error:
            print(f"WebDriver cleanup: {error}", file=sys.stderr)
    driver.terminate()
    try:
        driver.wait(timeout=5)
    except subprocess.TimeoutExpired:
        driver.kill()
