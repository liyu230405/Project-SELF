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


def check_continuation(browser, builds):
    """Use the actual window build, including its pagehide handler, to save the plant."""
    with fresh_page(browser, builds) as page:
        page.set_viewport_size({"width": 340, "height": 690})
        page.goto(BEFORE)
        click(page, "sample")
        click(page, "confirm")
        click(page, "gameMenu")
        click(page, "leave")
        source = slots(page, CURRENT)[0]
        check(source["rules"] == "isles-sill-7", "Expected the e0223bf build")
        source["seed"] = 3
        source["draft"].update(dict(name="秋池", date="2023-06-01", startMinute=120, count=2,
                                    interests=["种植"], memories=[], ink=[], answers={}, values=[],
                                    probes={}, overrides={}))
        key = CURRENT + source["id"]
        store(page, key, json.dumps(source, ensure_ascii=False))
        page.reload()
        click(page, "resume")
        click(page, "go", "菜园")
        click(page, "collect")
        click(page, "make")
        click(page, "go", "住处")
        click(page, "window")
        click(page, "tryPot")
        click(page, "tryPot", "3:1")
        click(page, "placePot")
        click(page, "markPot")
        expect(page.locator("dialog[open]")).to_contain_text("入夜")
        page.goto(SITE)
        original = raw(page, key)
        old = json.loads(original)
        check(old["min"] == 0 and len(old["log"]) >= 6, "Missing previous actions")
        page.clock.set_fixed_time(EPOCH / 1000 + 8 * 3600)
        page.goto(AFTER)
        click(page, "historical", source["id"])
        expect(page.locator("dialog[open]")).to_contain_text("在副本中继续")
        page.locator("#archive-restart").click()
        expect(page.locator("dialog[open]")).to_contain_text("从共同起点新建")
        click(page, "close")
        check(len(slots(page, CURRENT)) == 1 and raw(page, key) == original, "Inspected copy was saved")
        click(page, "library")
        export = download(page, "exportArchive", source["id"])
        check(export == original.encode(), "Export changed bytes")
        click(page, "library")
        click(page, "historical", source["id"])
        click(page, "confirm")
        expect(page.locator("#game-day")).to_contain_text("10:00")
        click(page, "here")
        click(page, "window")
        expect(page.locator("dialog[open]")).to_contain_text("高过了")
        click(page, "turnPot")
        click(page, "markPot")
        page.goto(SITE)
        copies = [r for r in slots(page, CURRENT) if r["id"] != source["id"]]
        check(len(copies) == 1, "Expected exactly one continuation")
        copy = copies[0]
        check(copy["epoch"] == source["epoch"] and copy["min"] == 480, "Continuation reset the clock")
        check(copy["chapters"] == [dict(rules=old["rules"], min=480, count=len(old["log"]))],
              "Wrong moment or action count at the boundary")
        check(copy["log"][:-2] == old["log"], "Previous actions changed")
        check(raw(page, key) == original, "Old slot changed")
        new_key = CURRENT + copy["id"]
        copy_bytes = raw(page, new_key)
        page.goto(BEFORE)
        click(page, "library")
        expect(page.locator('dialog [data-a="resume"]')).to_have_count(1)
        expect(page.locator('dialog [data-a="historical"]')).to_have_count(1)
        check(raw(page, new_key) == copy_bytes, "Old client updated the new archive")
        page.goto(AFTER)
        click(page, "resume", copy["id"])
        click(page, "here")
        click(page, "window")
        expect(page.locator("dialog[open]")).to_contain_text("刻痕 2 / 8")
        click(page, "close")
        click(page, "gameMenu")
        click(page, "leave")
        page.locator("#import").set_input_files({
            "name": "synthetic.json", "mimeType": "application/json", "buffer": export,
        })
        expect(page.locator("dialog[open]")).to_contain_text("在副本中继续")
        click(page, "confirm")
        expect(page.locator("#game-day")).to_contain_text("10:00")
        click(page, "here")
        click(page, "window")
        expect(page.locator("dialog[open]")).to_contain_text("刻痕 1 / 8")
        check(len(slots(page, CURRENT)) == 3 and raw(page, key) == original, "Import changed original")
        print("✓ resumed old windows in two independent copies after eight hours, original unchanged", flush=True)


def check_wooden_draft(browser, builds):
    """Two actual clients, one unfinished journal. Neither can replace the other's edits."""
    with fresh_page(browser, builds) as page:
        page.set_viewport_size({"width": 360, "height": 740})
        v4 = "self.checkpoint.v4.draft"
        v6 = "self.checkpoint.v6.draft"
        page.goto(BEFORE)
        click(page, "new")
        page.locator('[data-field="name"]').fill("野棠")
        click(page, "forward")
        click(page, "breadHabit", "save")
        click(page, "exitDraft")
        page.goto(SITE)
        old = raw(page, v4)
        check(json.loads(old)["data"]["bread"] == "save" and raw(page, v6) is None, "Wrong earlier draft")
        page.goto(AFTER)
        click(page, "library")
        click(page, "copyOldDraft", "v4.draft")
        click(page, "confirm")
        expect(page.locator('[data-field="name"]')).to_have_value("野棠")
        click(page, "chapter", 1)
        expect(page.locator(".mark-note")).to_contain_text("木片拆开后，怎么记住顺序？")
        click(page, "markTry")
        click(page, "markPiece", 2)
        click(page, "markPlace", "edge")
        click(page, "markApply")
        click(page, "exitDraft")
        page.goto(SITE)
        newer = raw(page, v6)
        copied = json.loads(newer)["data"]
        check(copied.pop("marking") == "edge", "Missing mark on the copy")
        check(copied == json.loads(old)["data"] and raw(page, v4) == old, "Older journal changed")
        page.goto(BEFORE)
        click(page, "draft")
        page.locator('[data-field="name"]').fill("南枝")
        click(page, "exitDraft")
        page.goto(SITE)
        check(raw(page, v6) == newer, "Old journal overwrote the new one")
        revised = raw(page, v4)
        check(json.loads(revised)["data"]["name"] == "南枝", "Old draft no longer usable")
        page.goto(AFTER)
        click(page, "draft")
        expect(page.locator('[data-field="name"]')).to_have_value("野棠")
        click(page, "chapter", 1)
        expect(page.locator(".mark-note")).to_contain_text("实物边缘")
        click(page, "markTry")
        click(page, "markClear")
        click(page, "exitDraft")
        check(raw(page, v4) == revised and "marking" not in json.loads(raw(page, v6))["data"],
              "Clearing the choice crossed journal versions")
        print("✓ old journal and new wooden trial, independent edits preserved on both clients", flush=True)


def check_seat_draft(browser, builds):
    """A draft may be copied and changed. A running voyage keeps its past."""
    with fresh_page(browser, builds) as page:
        page.set_viewport_size({"width": 1366, "height": 768})
        page.emulate_media(reduced_motion="reduce")
        page.set_default_timeout(45000)
        v5 = "self.checkpoint.v5.draft"
        v6 = "self.checkpoint.v6.draft"
        page.goto(BEFORE)
        click(page, "new")
        page.locator('[data-field="name"]').fill("南枝")
        page.locator('[data-field="startMinute"]').fill('08:20')
        click(page, "forward")
        click(page, "breadHabit", "save")
        click(page, "markTry")
        click(page, "markPlace", "edge")
        click(page, "markApply")
        click(page, "forward")
        click(page, "chapter", 2)
        click(page, "group", 1)
        for i, key in [(8, "1"), (15, "2")]:
            click(page, "jumpQ", i)
            page.keyboard.press(key)
        click(page, "exitDraft")
        page.goto(SITE)
        original = raw(page, v5)
        data = json.loads(original)["data"]
        check(data["answers"] == dict(unwind=0, reading=1) and data["marking"] == "edge" and
              data["bread"] == "save" and raw(page, v6) is None, "Expected the edition 22 journal")
        page.goto(AFTER)
        click(page, "library")
        click(page, "copyOldDraft", "v5.draft")
        click(page, "confirm")
        click(page, "chapter", 1)
        expect(page.locator('[data-a="seatTopic"][data-v="reading"]')).to_contain_text("略偏窗边")
        click(page, "seatWhen")
        click(page, "seatTest", "window")
        click(page, "seatKeep")
        click(page, "exitDraft")
        page.goto(SITE)
        fresh = raw(page, v6)
        check(json.loads(fresh)["data"] == dict(data, tiredSeat="window"), "Other answers changed")
        check(raw(page, v5) == original, "Copy changed the first journal")

        page.goto(BEFORE)
        click(page, "draft")
        click(page, "chapter", 6)
        click(page, "forward")
        click(page, "confirm")
        click(page, "collect")
        click(page, "make")
        click(page, "peekNext")
        click(page, "filmMark")
        click(page, "returnHere")
        page.goto(SITE)
        old = slots(page, CURRENT)[0]
        key = CURRENT + old["id"]
        before = raw(page, key)
        check(old["rules"] == "isles-nod-22" and old["min"] == 0 and old["draft"] == data,
              "Expected an original voyage with two seat answers")
        check(raw(page, v6) == fresh, "Launching an old draft damaged the new one")
        page.clock.set_fixed_time(EPOCH / 1000 + 8 * 3600)
        page.goto(AFTER)
        click(page, "library")
        click(page, "historical", old["id"])
        click(page, "confirm")
        expect(page.locator("#game-day")).to_contain_text("16:20", timeout=30000)
        click(page, "diary")
        click(page, "origin")
        expect(page.locator("dialog .self-page")).to_contain_text("和熟人小聚")
        expect(page.locator("dialog .tired-seat")).to_have_count(0)
        page.goto(SITE)
        copies = [r for r in slots(page, CURRENT) if r["id"] != old["id"]]
        check(len(copies) == 1 and raw(page, key) == before, "Lost the original voyage")
        copy = copies[0]
        check(copy["chapters"] == [dict(rules=old["rules"], min=480, count=2)], "Wrong chapter boundary")
        for field in ("epoch", "draft", "log", "glimpses", "markers"):
            check(old[field] == copy[field], "Lost a part of the previous journey: " + field)
        check(raw(page, v6) == fresh, "The current draft was replaced")
        print("✓ edition 22 journal copy and an eight-hour continuation without crossing histories", flush=True)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("preview", type=Path, help="CHECKPOINT.html built from commit 5be299f")
    parser.add_argument("current", type=Path, help="CHECKPOINT.html with versioned saves")
    parser.add_argument("--sill", type=Path, help="Also rehearse continuation from the e0223bf window build")
    parser.add_argument("--folds", type=Path, help="Check a real v4 draft made in the 5ed1897 build")
    parser.add_argument("--seats", type=Path, help="Check an edition 22 draft and voyage from before the seat trials")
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
            if args.sill:
                check_continuation(browser, {BEFORE: args.sill.resolve(strict=True), AFTER: builds[AFTER]})
            if args.folds:
                check_wooden_draft(browser, {BEFORE: args.folds.resolve(strict=True), AFTER: builds[AFTER]})
            if args.seats:
                check_seat_draft(browser, {BEFORE: args.seats.resolve(strict=True), AFTER: builds[AFTER]})
        finally:
            browser.close()


if __name__ == "__main__":
    run()
