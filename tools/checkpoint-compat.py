"""Rehearse the untagged Checkpoint preview → versioned saves transition.

python tools/checkpoint-compat.py path/to/5be299f/CHECKPOINT.html dist/CHECKPOINT.html

Both builds must be trusted local HTML files. Requires Python Playwright and
Chromium. Only an in-app fictional sample is used. No user profile, existing
archive, live server, or network is required. The first argument must be the
preview built from 5be299f because its exact simulated outcomes are asserted.
"""

import argparse
from contextlib import contextmanager
from copy import deepcopy
import json
import os
from pathlib import Path
import shutil

from playwright.sync_api import expect, sync_playwright

SITE = "http://127.0.0.1:4730/"
BEFORE, AFTER = SITE + "before", SITE + "after"
V1, V2 = "self.checkpoint.v1.", "self.checkpoint.v2."
OLD, CURRENT = V1 + "voyage.", V2 + "voyage."
ALPHA = "self.archipelago.v4.1.local"
EPOCH = 1709281200000


def check(condition, message):
    if not condition:
        raise AssertionError(message)


def raw(page, key):
    return page.evaluate("k => localStorage.getItem(k)", key)


def store(page, key, text):
    page.evaluate("([k,v]) => localStorage.setItem(k,v)", [key, text])


def slots(page, prefix):
    return page.evaluate("""prefix => Object.keys(localStorage)
        .filter(k => k.startsWith(prefix)).map(k => JSON.parse(localStorage.getItem(k)))""", prefix)


def click(page, action, value=None):
    modal = page.locator("dialog[open]")
    selector = f'[data-a="{action}"]'
    if value is not None:
        selector += f'[data-v="{value}"]'
    (modal if modal.count() else page).locator(selector).first.click()


def download(page, action, ref=None):
    click(page, action, ref)
    with page.expect_download() as pending:
        click(page, "confirm")
    return pending.value.path().read_bytes()


@contextmanager
def fresh_page(browser, builds, now=EPOCH):
    context = browser.new_context(
        locale="zh-CN", timezone_id="Asia/Shanghai", service_workers="block",
        viewport={"width": 1200, "height": 800},
    )
    page = context.new_page()
    errors = []
    page.set_default_timeout(15000)
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def serve(route):
        url = route.request.url
        if url == SITE:
            return route.fulfill(body="<!doctype html><title>Isolated</title>", content_type="text/html")
        if url in builds:
            return route.fulfill(path=builds[url], content_type="text/html; charset=utf-8")
        errors.append("Unexpected network request")
        return route.abort()

    context.route("**/*", serve)
    try:
        page.clock.set_fixed_time(now / 1000)  # Playwright Python uses seconds.
        page.goto(SITE)
        store(page, ALPHA, "alpha-sentinel")
        yield page
        check(raw(page, ALPHA) == "alpha-sentinel", "Another game's data changed")
        check(not errors, errors)
    finally:
        context.close()


def preview_sample(browser, builds):
    with fresh_page(browser, builds) as page:
        page.goto(BEFORE)
        click(page, "sample")
        click(page, "confirm")
        expect(page.locator("#game-day")).to_be_visible()
        sample = slots(page, OLD)[0]
        check("rules" not in sample and sample["seed"] == 4201781, "Expected the 5be299f preview")
        return sample


def fixture(sample, seed):
    r = deepcopy(sample)
    r.update(id=f"{seed:024x}", seed=seed, revision="a" * 24)
    r["draft"]["date"] = "2023-01-03"
    if seed == 4201781:
        # The same numeric key once referred to a different work outcome.
        r["draft"]["count"] = 8
        r["markers"] = [None, 230] + [None] * 6
        r["min"] = 2 * 1440
    else:
        r["draft"].update(name="柚圆", count=3, startMinute=600, memories=[],
                          interests=[], values=[], answers={"booking": 0, "morning": 0})
        actions = [
            dict(type="travel", island="南栖", place="码头"),
            dict(type="seek"),
            dict(type="invite", target=0, island="南栖", place="码头", at=15),
        ]
        if seed != 1:
            actions.append(dict(type="accept", target=0))
        r["min"] = 15 if seed == 1 else 0
        r["log"] = [dict(min=0, action=a) for a in actions]
    r["last"] = r["epoch"] + r["min"] * 60000
    return r


def verify_preview(page, seed):
    page.goto(BEFORE)
    click(page, "resume")
    expect(page.locator("#game-day")).to_be_visible()
    if seed == 4201781:
        click(page, "cinema")
        click(page, "filmIndex", 1)
        click(page, "filmPast")
        expect(page.locator("#cinema")).to_contain_text("找到办法")
    elif seed == 1:
        click(page, "diary")
        expect(page.locator("dialog[open]")).to_contain_text("如约相见")
    else:
        click(page, "contacts")
        when = {3: "16:29", 10: "16:52"}[seed]
        expect(page.locator(".appointment")).to_contain_text("第 1 天 · " + when)
        expect(page.locator(".appointment")).to_contain_text("约好了")


def check_transition(browser, builds, sample, seed):
    record = fixture(sample, seed)
    slot, ref = OLD + record["id"], "v1." + record["id"]
    with fresh_page(browser, builds, record["last"]) as page:
        store(page, slot, json.dumps(record, ensure_ascii=False))
        verify_preview(page, seed)
        page.goto(SITE)  # let the old page finish its pagehide handler
        original = raw(page, slot)
        page.goto(AFTER)
        expect(page.locator('[data-a="resume"]')).to_have_count(0)
        click(page, "library")
        expect(page.locator('dialog [data-a="removeBad"],dialog [data-a="erase"]')).to_have_count(0)
        backup = download(page, "exportArchive", ref)
        check(backup == original.encode(), "The preview export changed bytes")
        click(page, "library")
        click(page, "historical", ref)
        expect(page.locator("dialog[open]")).to_contain_text("后来的经历")
        click(page, "close")
        check(not slots(page, CURRENT), "Merely inspecting a preview started a new life")
        check(raw(page, slot) == original, "Preview changed while inspecting its origin")

        if seed in (1, 4201781):
            page.locator("#import").set_input_files({
                "name": "synthetic.json", "mimeType": "application/json", "buffer": backup,
            })
        else:
            click(page, "library")
            click(page, "historical", ref)
        expect(page.locator("dialog[open]")).to_contain_text("从共同起点新建")
        click(page, "confirm")
        expect(page.locator("#game-day")).to_contain_text("第 1 天")
        check(len(slots(page, CURRENT)) == 1, "Expected exactly one current save")
        fresh = slots(page, CURRENT)[0]
        check(fresh["id"] != record["id"] and bool(fresh.get("rules")), "Missing new identity or rules")
        check(fresh["seed"] == seed and fresh["epoch"] == record["last"], "Wrong seed or clock")
        check(fresh["min"] == 0 and not fresh["log"] and not any(fresh.get("markers", [])),
              "Old time, consent, or a bookmark crossed the boundary")
        for key in ("name", "date", "startMinute", "answers", "branches", "count"):
            check(fresh["draft"][key] == record["draft"][key], "Origin changed: " + key)
        check(raw(page, slot) == original, "Current game overwrote the original")
        page.goto(SITE)
        new_slot = CURRENT + fresh["id"]
        new_bytes = raw(page, new_slot)
        verify_preview(page, seed)
        check(raw(page, new_slot) == new_bytes, "Opening the preview rewrote the new save")
        page.goto(BEFORE)
        click(page, "library")
        expect(page.locator('dialog[open] [data-a="resume"]')).to_have_count(1)
        expect(page.locator('dialog[open] [data-a="removeBad"]')).to_have_count(0)
        print("✓ preserved preview and fresh copy, seed", seed, flush=True)


def check_future(browser, builds, sample):
    with fresh_page(browser, builds) as page:
        data = fixture(sample, 1)
        data.update(rules="future-99", draft={"newField": "虚构数据"})
        slot = CURRENT + data["id"]
        text = json.dumps(data, ensure_ascii=False, indent=2)
        store(page, slot, text)
        page.goto(AFTER)
        expect(page.locator('[data-a="resume"]')).to_have_count(0)
        click(page, "library")
        expect(page.locator('dialog [data-a="removeBad"],dialog [data-a="erase"]')).to_have_count(0)
        check(download(page, "exportLegacy", data["id"]) == text.encode(), "Future export changed")
        check(raw(page, slot) == text, "Future slot changed")
        print("✓ future rule and unknown draft fields can only be backed up", flush=True)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("preview", type=Path, help="CHECKPOINT.html built from commit 5be299f")
    parser.add_argument("current", type=Path, help="CHECKPOINT.html with versioned saves")
    args = parser.parse_args()
    builds = {BEFORE: args.preview.resolve(strict=True), AFTER: args.current.resolve(strict=True)}
    with sync_playwright() as pw:
        executable = os.getenv("CHROMIUM") or shutil.which("chromium")
        browser = pw.chromium.launch(executable_path=executable, args=["--disable-webgl"])
        try:
            sample = preview_sample(browser, builds)
            for seed in (1, 3, 10, 4201781):
                check_transition(browser, builds, sample, seed)
            check_future(browser, builds, sample)
        finally:
            browser.close()


if __name__ == "__main__":
    run()
