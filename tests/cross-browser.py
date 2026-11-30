"""Exercise the offline journal and backup flow in local Firefox and WebKit builds."""
import argparse
from contextlib import closing
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event, Thread

from playwright.sync_api import expect, sync_playwright

APP = Path(__file__).resolve().parents[1]
REFERENCE = "Psalm 46:10"
PASSAGE = "Passage text for the cross-browser test."
PROMPT = "What phrase do I want to keep in mind today?"
ANSWER = "Pause and make time for reflection."
COMMITMENT = "Take a quiet moment after breakfast."


class Handler(SimpleHTTPRequestHandler):
    disconnected = Event()

    def do_GET(self):
        if self.disconnected.is_set():
            self.close_connection = True
            return
        super().do_GET()

    def log_message(self, *_):
        pass


def run_journey(engine, origin, backup, width):
    with closing(engine.launch(timeout=12000)) as browser:
        context = browser.new_context(viewport={"width": width, "height": 844})
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin)
        expect(page.get_by_role("heading", name="Today", exact=True)).to_be_visible()
        page.wait_for_function("Boolean(navigator.serviceWorker.controller)")
        page.get_by_role("link", name="Begin meditation", exact=True).click()
        page.get_by_label("Scripture reference").fill(REFERENCE)
        page.get_by_label("Passage text").fill(PASSAGE)
        page.get_by_role("button", name="Continue to reflection").click()
        page.get_by_label("Choose a guide").select_option(label="Morning reflection")
        page.get_by_label(PROMPT, exact=True).fill(ANSWER)
        expect(page.locator("#draft-status")).to_have_text("Draft saved on this device.")
        page.get_by_role("link", name="Finish later").click()
        expect(page.get_by_role("heading", name="Today", exact=True)).to_be_visible()

        # Cut the origin connection without changing the browser’s service-worker
        # networking behavior through an engine-specific automation override.
        Handler.disconnected.set()
        page.reload(wait_until="domcontentloaded")
        page.get_by_role("link", name="Continue meditation").click()
        expect(page.get_by_role("heading", name=REFERENCE, exact=True)).to_be_visible()
        expect(page.get_by_text(PASSAGE, exact=True)).to_be_visible()
        expect(page.get_by_label(PROMPT, exact=True)).to_have_value(ANSWER)
        page.locator("#commitment").fill(COMMITMENT)
        page.get_by_role("button", name="Save reflection").click()
        expect(page.get_by_role("heading", name="History", exact=True)).to_be_visible()
        page.get_by_role("link", name="Today", exact=True).click()
        page.get_by_role("link", name="Follow up", exact=True).first.click()
        page.get_by_label("Commitment status").select_option("completed")
        page.get_by_role("button", name="Save follow-up").click()
        page.get_by_role("link", name="Settings", exact=True).click()
        with page.expect_download() as download:
            page.get_by_role("button", name="Export data").click()
        download.value.save_as(backup)
        context.close()
        Handler.disconnected.clear()

        restored = browser.new_context(viewport={"width": width, "height": 844})
        page = restored.new_page()
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(origin + "#settings")
        page.locator("#backup-file").set_input_files(backup)
        page.get_by_role("dialog").get_by_role("button", name="Import backup").click()
        expect(page.locator("#status")).to_contain_text("imported")
        page.get_by_role("link", name="History", exact=True).click()
        page.locator(".row-title").get_by_text(REFERENCE, exact=True).click()
        expect(page.get_by_label(PROMPT, exact=True)).to_have_value(ANSWER)
        expect(page.get_by_label("Commitment status")).to_have_value("completed")
        assert not errors, errors
        restored.close()
        print(f"{engine.name} at {width}px passed offline resume, follow-up, and restore in a fresh browser context.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("engine", choices=("firefox", "webkit"))
    name = parser.parse_args().engine
    with ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(Handler, directory=str(APP))
    ) as server, TemporaryDirectory() as directory, sync_playwright() as playwright:
        thread = Thread(target=server.serve_forever)
        thread.start()
        try:
            origin = f"http://127.0.0.1:{server.server_port}/"
            backup = Path(directory) / "journal-test.json"
            engine = getattr(playwright, name)
            for width in (390, 1440):
                run_journey(engine, origin, backup, width)
        finally:
            server.shutdown()
            thread.join()


if __name__ == "__main__":
    main()
