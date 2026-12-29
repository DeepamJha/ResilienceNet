import os
from recording import Recording
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROME_BIN"))
    video = Recording() if os.getenv("WALKTHROUGH") else None

    def login(email, width=1130):
        page = browser.new_page(viewport={"width": width, "height": 860})
        page.set_default_timeout(6500)
        page.goto("http://127.0.0.1:" + os.getenv("PORT","4000") + "/login")
        if video and email.startswith("priya"):
            page.get_by_text("Replay race").wait_for()
            video.show(page, 6)
        page.get_by_text("Replay race").click()
        if video and email.startswith("priya"):
            video.show(page, 15)
        expect(page.get_by_text("Trial 1 ·")).to_be_visible()
        page.get_by_label("Email").fill(email)
        page.get_by_label("Password").fill(os.environ["SEED_USER_PASSWORD"])
        page.get_by_text("Open incident desk").click()
        page.wait_for_url("**/dashboard")
        expect(page.get_by_role("heading", name="Incident desk")).to_be_visible()
        return page

    priya = login("priya@example.test")
    if video:
        video.show(priya, 23)
    rohan = login("oncall@acme.dev", 1130 if video else 390)
    def row(page):
        return page.locator("article").filter(has_text="Checkout latency high")

    expect(row(priya)).to_have_count(1)
    expect(row(priya)).to_contain_text("10:04 IST")
    expect(row(rohan)).to_contain_text("Unassigned")
    assert rohan.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if video:
        video.show(rohan, 31)
    row(priya).get_by_role("button", name="Claim").click()
    expect(row(priya)).to_contain_text("CLAIMED")
    if os.getenv("CAPTURE_DESK"):
        priya.screenshot(path="docs/evidence/desk.png")
    if video:
        video.show(priya, 40)
        video.show(rohan, 46)
    row(rohan).get_by_role("button", name="Claim").click()
    expect(rohan.get_by_text("Incident changed.", exact=False)).to_be_visible()
    expect(row(rohan)).to_contain_text("Priya")
    if video:
        video.show(rohan, 56)
        video.show(priya, 61)
    row(priya).get_by_role("button", name="Resolve").click()
    expect(row(priya)).to_contain_text("RESOLVED")
    if video:
        video.show(priya, 69)
    priya.reload()
    expect(row(priya)).to_contain_text("RESOLVED")
    if video:
        video.show(priya, 76)
    foreign = login("kai@example.test")
    expect(foreign.get_by_text("No incidents match this view.")).to_be_visible()
    if video:
        video.show(foreign, 84)
        video.show(priya, 90)
        video.close()
    browser.close()
    print("Replay, two sessions, conflict refresh, reload and tenant isolation passed")
