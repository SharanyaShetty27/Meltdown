"""Checks Meltdown's promise in a real browser: what you type never leaves the tab."""

import threading
import tomllib
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CONFIG = tomllib.loads((ROOT / "netlify.toml").read_text(encoding="utf-8"))
HEADERS = CONFIG["headers"][0]["values"]
WORRY = "Too many deadlines this week"


class Handler(SimpleHTTPRequestHandler):
    """Serves the site with the same security headers as Netlify, and notes every request."""

    def do_GET(self):
        self.server.seen.append(self.path)
        super().do_GET()

    def end_headers(self):
        for name, value in HEADERS.items():
            self.send_header(name, value)
        super().end_headers()

    def log_message(self, *args):
        pass


@pytest.fixture(scope="session")
def site():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=ROOT))
    server.seen = []
    server.url = f"http://127.0.0.1:{server.server_port}/"
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield server
    server.shutdown()


@pytest.fixture
def meltdown(page, site):
    page.goto(site.url, wait_until="networkidle")
    return page


@pytest.mark.parametrize("effect", ["shred", "burn", "rain", "toss"])
def test_words_are_destroyed_and_never_sent(meltdown, effect):
    requests = []
    meltdown.on("request", lambda request: requests.append(request.url))

    meltdown.fill("#dump", WORRY)
    meltdown.click(f"[data-mode={effect}]")
    assert meltdown.input_value("#dump") == ""

    meltdown.wait_for_selector("#done", state="visible", timeout=120_000)
    meltdown.click("#again")
    meltdown.keyboard.press("ControlOrMeta+z")
    assert meltdown.input_value("#dump") == "", "undo brought the words back"
    assert requests == []


def test_nothing_is_stored(meltdown):
    meltdown.fill("#dump", WORRY)
    stored = meltdown.evaluate(
        "async () => [localStorage.length, sessionStorage.length,"
        " document.cookie.length, (await indexedDB.databases()).length]"
    )
    assert stored == [0, 0, 0, 0]


def test_policy_blocks_scripts_from_sending(meltdown, site):
    sent = meltdown.evaluate("() => fetch('/leak').then(() => true, () => false)")
    assert sent is False
    assert "/leak" not in site.seen


def test_leaving_the_page_clears_it(meltdown):
    meltdown.fill("#dump", WORRY)
    meltdown.click("#noteT")
    meltdown.fill("#step", "Email my guide")
    meltdown.evaluate("() => dispatchEvent(new Event('pagehide'))")  # sent when a visitor leaves
    assert meltdown.input_value("#dump") == ""
    assert meltdown.input_value("#step") == ""
