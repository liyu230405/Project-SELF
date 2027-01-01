"""Exercise only built games, synthetic data, fresh browser profiles, no live network.

Run npm run build && npm run build:next, then python3 tools/checkpoint-smoke.py.
Requires Python Playwright and either its Chromium or CHROMIUM=/path/to/chromium.
"""
import json
import os
import shutil
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = "http://127.0.0.1:4730/"
NEXT = SITE + "CHECKPOINT.html"
ALPHA = SITE + "SELF.html"
SLOT = "self.checkpoint.v2.voyage."
DRAFT = "self.checkpoint.v6.draft"
LEGACY = "self.archipelago.v4.1.local"
EPOCH = 1798617600  # A fixed wall clock. Time in the game should start on the chosen date.


def check(value, message):
    if not value:
        raise AssertionError(message)


class Game:
    def __init__(self, page):
        self.page = page
        self.modal = page.locator("dialog[open]")

    def click(self, action, value=None):
        container = self.modal if self.modal.count() else self.page
        selector = f'[data-a="{action}"]'
        if value is not None:
            selector += f'[data-v="{value}"]'
        container.locator(selector).first.click()
        if action == "resume":
            expect(self.page.locator("[data-progress]")).to_have_count(0, timeout=20000)
            expect(self.page.locator("#game-day")).to_be_visible(timeout=20000)

    def field(self, key):
        return self.page.locator(f'[data-field="{key}"]')

    def raw(self, key):
        return self.page.evaluate("k => localStorage.getItem(k)", key)

    def set_raw(self, key, value):
        self.page.evaluate("([k,v]) => localStorage.setItem(k,v)", [key, value])

    def records(self):
        return self.page.evaluate("""prefix => Object.keys(localStorage)
            .filter(k => k.startsWith(prefix)).map(k => JSON.parse(localStorage.getItem(k)))""", SLOT)

    def backup(self, action):
        self.click(action)
        with self.page.expect_download() as pending:
            self.click("confirm")
        return pending.value.path().read_text(encoding="utf-8")


@contextmanager
def isolated(browser, width=1190, height=768):
    context = browser.new_context(
        viewport={"width": width, "height": height}, timezone_id="Asia/Shanghai", locale="zh-CN",
        service_workers="block",
    )
    page = context.new_page()
    errors, requests = [], []
    page.set_default_timeout(15000)
    page.on("pageerror", lambda err: errors.append(str(err)))
    # Keep request interception at the browser boundary. Never serve arbitrary paths.
    def serve(route):
        if route.request.url == SITE:
            return route.fulfill(body="<!doctype html><title>Idle</title>", content_type="text/html")
        if route.request.url not in (NEXT, ALPHA):
            requests.append(route.request.url[:120])
            return route.abort()
        route.fulfill(path=ROOT / "dist" / route.request.url.split("/")[-1], content_type="text/html; charset=utf-8")
    context.route("**/*", serve)
    page.clock.set_fixed_time(EPOCH)
    page.goto(NEXT)
    try:
        yield Game(page)
        check(not errors, f"Uncaught exceptions {errors}")
        check(not requests, f"Unexpected requests {requests}")
    finally:
        context.close()


def direct_choices(page):
    # Check the rendered structure, even for hidden nodes. Each question leads
    # straight to choices. Data, costs and the player's own words can remain.
    chapter = page.locator(".chapter")
    expect(chapter).to_have_count(1)
    expect(chapter.locator(
        ".section-name p, .section-name + p, .section-name small, .info-line, .quiet, "
        "h3 + p, .field > p, .field > small, .chips + small, .chips + p, "
        ".seat-study small, .seat-title, .bread-note small, .mark-note small, .memories > .note, "
        ".waiting-room > p, .list-row small, .question h2 + p, .split-intro + p, "
        ".answers + p, .answers + small, .list-row + .note"
    )).to_have_count(0)
    if chapter.locator(".seat-study").count():
        expect(chapter.locator("h3 + .chips")).to_have_count(2)
        expect(chapter.locator(".bread-note b + .chips")).to_have_count(2)
        expect(chapter.locator(".bread-note p, .mark-note p, .seat-study p")).to_have_count(0)
        text = chapter.locator("h3, button, .bread-note, .seat-study, .section-name, .chips + *").all_text_contents()
        for phrase in ("按在意的顺序", "再点一次", "可留空", "只带走", "这里只记录", "试着把"):
            check(not any(phrase in t for t in text), f"Instruction repeated next to a choice: {phrase}")


def custom(game):
    p, click = game.page, game.click
    game.set_raw(LEGACY, "alpha2-isolated")
    click("new")
    direct_choices(p)
    game.field("name").fill("江<&>棠")
    game.field("date").fill("2023-01-03")
    game.field("startMinute").fill("08:20")
    click("style", 4)
    click("forward")
    direct_choices(p)
    click("interests", "种植")
    click("values", "创造")
    click("values", "自由")
    expect(p.locator('[data-a="values"][data-v="自由"]')).to_have_text("2 · 自由")
    click("values", "创造")
    expect(p.locator('[data-a="values"][data-v="自由"]')).to_have_text("1 · 自由")
    click("values", "自由")
    click("values", "创造")
    direct_choices(p)
    click("addMemory")
    expect(p.locator(".memory-privacy")).to_have_text("本机明文保存")
    game.field("memories.0.title").fill("旧篱笆")
    game.field("memories.0.meaning").fill("私人句子 / 苔痕")
    game.field("memories.0.axis").select_option("social")
    game.field("memories.0.shift").press("End")
    click("forward")
    # Free composition leads to a portrait. A longer interview is opt-in.
    expect(p.locator(".self-name")).to_contain_text("江<&>棠")
    expect(p.locator(".self-page")).to_contain_text("旧篱笆")
    click("chapter", 2)
    direct_choices(p)
    expect(p.locator(".answer").last).to_have_attribute("data-number", "2")
    expect(p.locator(".answer")).to_have_count(2)
    p.keyboard.press("5")
    expect(p.locator(".question > small")).to_contain_text("01 / 56")
    expect(p.locator(".test-head")).to_contain_text("0 / 56")
    click("skipQ")
    p.keyboard.press("1")
    expect(p.locator(".question > small")).to_contain_text("03 / 56")
    click("exitDraft")
    click("sample")
    click("confirm")
    expect(p.locator("#game-day")).to_contain_text("08:20")
    click("gameMenu")
    click("leave")
    check(len(json.loads(game.raw(DRAFT))["data"]["answers"]) == 1, "Sample game changed the draft")
    click("draft")
    expect(game.field("name")).to_have_value("江<&>棠")
    click("chapter", 4)
    click("chapter", 2)
    click("jumpQ", 1)
    expect(p.locator(".answer").first).to_have_attribute("aria-pressed", "true")
    click("clearQ")
    click("jumpQ", 0)
    # Every key must reach a new situation. Blind probes never go in the 56 answers.
    p.keyboard.down("1")
    p.keyboard.down("1")  # auto-repeat cannot choose an answer to the next question
    p.keyboard.up("1")
    for i in range(1, 64):
        if i == 56:
            expect(p.locator(".more-scenes")).to_contain_text("56 / 56")
            expect(p.locator(".probe-comparison")).to_have_count(0)
            click("chapter", 3)
        n, size = (i + 1, 56) if i < 56 else (i - 55, 8)
        expect(p.locator(".question > small")).to_contain_text(f"{n:02d} / {size:02d}")
        if i in (8, 47, 48, 55, 56):
            options = 5 if i < 48 else 2
            expect(p.locator(".answer")).to_have_count(options)
            expect(p.locator(".answer").last).to_have_attribute("aria-keyshortcuts", str(options))
            expect(p.locator(".answer").last).to_have_attribute("data-number", str(options))
            direct_choices(p)
        p.keyboard.press(str(1 + i % 2))
    expect(p.locator(".more-scenes")).to_contain_text("56 / 56")
    expect(p.locator(".more-scenes")).to_contain_text("8 / 8")
    expect(p.locator(".self-page")).not_to_contain_text("修改画像会重新推测")
    expect(p.locator(".probe-comparison article")).to_have_count(8)
    expect(p.locator(".probe-comparison")).to_be_focused()
    expect(p.locator(".probe-comparison article").first).to_be_in_viewport()
    expect(p.locator(".self-page")).not_to_contain_text("MBTI")
    p.locator(".day-habits summary").click()
    expect(p.locator(".day-habits article")).to_have_count(7)
    seats = p.locator('[data-pair="seats"]')
    expect(seats.locator(".said")).to_have_count(2)
    expect(seats).to_contain_text("忙完之后")
    expect(seats).to_contain_text("读完一本书")
    p.locator(".day-habits summary").click()
    p.locator(".preferences > summary").click()
    axes = p.locator('[data-axis="social"]')
    axes.locator("summary").click()
    game.field("overrides.social").press("End")
    expect(game.field("overrides.social")).to_have_value("100")
    click("forward")
    click("count", 8)
    click("custom")
    direct_choices(p)
    p.locator(".trip-names summary").click()
    game.field("branches.1.island").fill("南栖")
    click("forward")
    expect(p.locator("#trip-issue")).to_contain_text("第 1 位自己的落脚处和第 2 位自己的落脚处")
    expect(game.field("branches.0.island")).to_be_focused()
    game.field("branches.1.island").fill("篱下")
    click("forward")
    board = p.locator("#departure-paper .ink-board")
    expect(board).to_be_visible()
    direct_choices(p)
    board.focus()
    for key in ("Space", "ArrowRight", "ArrowUp", "Space"):
        board.press(key)
    expect(p.locator(".ink-count")).to_contain_text("1 / 8")
    click("chapter", 5)
    click("forward")
    expect(p.locator(".ink-count")).to_contain_text("1 / 8")
    click("forward")
    expect(game.modal.locator(".launch-list li")).to_have_count(8)
    expect(game.modal.locator(".launch-list")).to_contain_text("工坊留有待修的小船")
    click("confirm")
    expect(p.locator("#game-day")).to_contain_text("1月3日")
    check(game.raw(DRAFT) is None, "Departed draft was not cleared")
    record = next(r for r in game.records() if r["draft"]["name"] == "江<&>棠")
    draft = record["draft"]
    check(len(draft["ink"]) == 1 and len(draft["ink"][0]["points"]) > 1, "Departure ink lost")
    check(len(draft["answers"]) == 56 and len(draft["probes"]) == 8, "Missing choices")
    check(draft["memories"][0]["shift"] == 15 and draft["overrides"]["social"] == 100, "Calibration lost")
    click("cinema")
    expect(game.modal.locator(".film-row")).to_have_count(0)
    expect(game.modal.locator('[data-a="peekNext"]')).to_have_count(1)
    click("filmFind")
    expect(game.modal.locator('[data-a="peekFirst"]')).to_have_count(8)
    click("peekFirst", 1)
    expect(p.locator("#cinema")).not_to_contain_text("苔痕")
    p.keyboard.press("m")
    p.keyboard.press("f")
    expect(game.modal).to_have_count(0)
    click("returnHere")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")
    click("close")
    click("gameMenu")
    first_save = game.backup("backup")
    check(json.loads(first_save)["log"] == [], "Watching or reading changed the simulation")
    check(json.loads(first_save)["glimpses"] == [1], "The roster became a viewing history")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 8 * 3600)
    p.locator("#import").set_input_files({
        "name": "test.json", "mimeType": "application/json", "buffer": first_save.encode("utf-8")
    })
    click("confirm")
    expect(p.locator("#game-day")).to_contain_text("16:20")
    expect(p.locator("#first-steps")).to_contain_text("8 小时")
    records = game.records()
    check(len(records) == 3 and len({r["id"] for r in records}) == 3, "Import replaced an old slot")
    check(sorted(r["min"] for r in records) == [0, 0, 480], "Bad offline elapsed time")
    check(next(r for r in records if r["min"] == 480)["glimpses"] == [1], "Viewing history lost on import")
    check(game.raw(LEGACY) == "alpha2-isolated", "Legacy save was touched")


def play(game, webgl):
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    if webgl:
        expect(p.locator("#isle canvas")).to_be_visible()
        p.keyboard.down("w")
        p.wait_for_function("() => document.querySelector('#here').innerText.includes('散步中')", timeout=12000)
        p.keyboard.up("w")
        check(game.records()[0]["log"][-1]["action"]["type"] == "stepAway", "Departure was only cosmetic")
        p.keyboard.press("f")
        expect(game.modal.locator('[data-a="collect"]')).to_have_count(0)
        click("close")
        p.keyboard.press("p")
        click("filmFind")
        click("peekFirst", 0)
        p.keyboard.press("Escape")
        expect(p.locator("#here")).to_contain_text("散步中")
    else:
        expect(p.locator(".paper-map")).to_be_visible()
    p.keyboard.press("g")
    click("go", "工坊")
    expect(game.modal.locator("h2").first).to_contain_text("工坊", timeout=20000)
    click("collect")
    click("bag")
    game.modal.locator('[data-a="item"]').filter(has_text="松木").click()
    click("make")
    click("bag")
    expect(game.modal).to_contain_text("鲸尾书签")
    click("close")
    click("cross")
    click("openDays")
    expect(game.modal).to_contain_text("明天")
    expect(game.modal).to_contain_text("今天")
    expect(game.modal).not_to_contain_text("阿澜")
    click("cross")
    click("sail", 1)
    click("here")
    click("person", 0)
    click("hello")
    click("close")
    click("contacts")
    click("person", 0)
    click("letter", 0)
    p.fill("#letter", "想知道你今天过得怎么样。<b>晴</b>")
    click("send")
    click("contacts")
    click("person", 0)
    expect(game.modal).to_contain_text("<b>晴</b>")
    click("close")
    click("gameMenu")
    click("leave")
    p.reload()
    click("resume")
    expect(p.locator("#game-day")).to_contain_text("南栖")
    click("diary")
    expect(game.modal).to_contain_text("鲸尾书签")
    check(game.records()[0]["log"][-1]["action"]["type"] == "write", "Last action lost")
    if not webgl:
        click("close")
        click("contacts")
        click("person", 0)
        click("invite", 0)
        expect(p.locator("#a-time")).to_have_value("15")
        p.clock.set_fixed_time(EPOCH + 10 * 60)
        click("offer", 0)
        action = game.records()[0]["log"][-1]["action"]
        check(action["type"] == "invite" and action["at"] == 15, "Invitation time shifted during composition")
        click("contacts")
        click("person", 0)
        click("letter", 0)
        p.fill("#letter", "这几天我想一个人安静，请暂时不要邀请我见面。")
        p.select_option("#intent", "space")
        click("send")
        click("contacts")
        click("person", 0)
        expect(game.modal).to_contain_text("请对方先别主动来找我")
        check(game.records()[0]["log"][-1]["action"]["intent"] == "space", "Letter lost its chosen intent")


def camera_reading(game):
    """Count real WebGL calls without exposing any simulation details to production."""
    p, click = game.page, game.click
    p.add_init_script("""(() => {
        const base = WebGL2RenderingContext.prototype
        window.islandDraws = 0
        for (const method of ['drawElements','drawArrays']) {
            const original = base[method]
            base[method] = function(...args) {
                if (this.canvas.parentElement?.id === 'isle') window.islandDraws++
                return original.apply(this, args)
            }
        }
    })()""")
    p.reload()
    p.set_default_timeout(30000)
    click("sample")
    click("confirm")
    canvas = p.locator("#isle canvas")
    expect(canvas).to_be_visible()

    def count():
        return p.evaluate("islandDraws")

    def repainted(before):
        p.wait_for_function("n=>islandDraws>n", arg=before, timeout=15000)

    def check_rest():
        p.wait_for_timeout(550)
        before = count()
        p.wait_for_timeout(1400)
        check(count() == before, "A covered or still scene kept drawing")

    repainted(0)
    click("gameMenu")
    check_rest()
    before = count()
    p.clock.set_fixed_time(EPOCH + 8 * 3600)
    # Time advances from the original departure, even in a covered scene.
    expect(p.locator("#game-day")).to_contain_text("16:20", timeout=15000)
    expect(game.modal.locator("[data-save-stamp]")).to_contain_text("16:20")
    check(game.records()[0]["min"] == 480 and not game.records()[0]["log"], "The menu cost a real action")
    repainted(before)
    check_rest()
    before = count()
    click("close")
    repainted(before)
    p.emulate_media(reduced_motion="reduce")
    p.wait_for_timeout(1400)
    check_rest()
    before = count()
    p.set_viewport_size({"width": 568, "height": 320})
    repainted(before)
    expect(canvas).to_have_js_property("width", 568)
    expect(canvas).to_have_js_property("height", 320)
    check_rest()
    before = count()
    p.keyboard.press("q")
    repainted(before)
    p.keyboard.press("g")
    click("go", "图书馆")
    expect(p.locator("#here")).to_contain_text("散步中", timeout=30000)
    p.keyboard.press("i")
    expect(game.modal).to_contain_text("我的背包")
    check_rest()
    check([r["action"]["type"] for r in game.records()[0]["log"]] == ["stepAway"],
          "Paused navigation walked through a dialog")
    click("close")
    expect(game.modal.locator("h2")).to_contain_text("图书馆", timeout=45000)
    check([r["action"]["type"] for r in game.records()[0]["log"]] == ["stepAway", "travel"],
          "Resuming the same walk wrote extra commands")
    click("close")
    p.wait_for_timeout(2000)
    check_rest()
    before = count()
    p.emulate_media(reduced_motion="no-preference")
    repainted(before)
    repainted(count())
    # Simulate the browser reclaiming graphics resources while a route
    # is in progress. Only the renderer may change; the player must land.
    p.keyboard.press("g")
    click("go", "码头")
    expect(p.locator("#here")).to_contain_text("散步中", timeout=30000)
    canvas.evaluate("""canvas => {
        const gl = canvas.getContext("webgl2")
        const extension = gl.getExtension("WEBGL_lose_context")
        if(!extension) throw Error("Missing WebGL test extension")
        extension.loseContext()
    }""")
    expect(p.locator(".paper-map")).to_be_visible()
    check_rest()
    expect(p.locator("#here")).to_contain_text("散步中")
    check(game.records()[0]["log"][-1]["action"]["type"] == "stepAway",
          "An invisible walk reached the next door")
    click("places")
    click("go", "面包店")
    expect(game.modal.locator("h2")).to_contain_text("面包店")
    click("close")
    before = count()
    click("viewMap")
    expect(canvas).to_be_visible()
    repainted(before)
    expect(p.locator("#here")).to_contain_text("面包店")
    check([r["action"]["type"] for r in game.records()[0]["log"]] ==
          ["stepAway", "travel", "stepAway", "travel"], "Recovery moved me a second time")


def cross_version(game):
    p, click = game.page, game.click
    click("new")
    game.field("name").fill("白露")
    click("exitDraft")
    draft = game.raw(DRAFT)
    p.goto(ALPHA)
    p.get_by_text("先逛示例岛", exact=True).click()
    expect(p.locator("body")).to_contain_text("示例")
    # Alpha writes once more during pagehide. Measure from a neutral document
    # after the outgoing page has finished, before Checkpoint has started.
    p.goto(SITE)
    old = game.raw("self.archipelago.v4.1.demo")
    check(old and game.raw(DRAFT) == draft, "Opening Alpha 2 changed Checkpoint")
    p.goto(NEXT)
    click("sample")
    click("confirm")
    click("gameMenu")
    click("leave")
    check(game.raw("self.archipelago.v4.1.demo") == old, "Opening Checkpoint changed Alpha 2")
    records = game.records()
    p.goto(ALPHA)
    p.get_by_text("继续试住", exact=True).click()
    expect(p.locator("body")).to_contain_text("示例")
    check(records == game.records() and draft == game.raw(DRAFT), "Reading Alpha changed the newer save")


def recovery(game):
    p, click = game.page, game.click
    game.set_raw(DRAFT, "")
    key = SLOT + "a" * 24
    game.set_raw(key, "{broken")
    p.reload()
    click("library")
    click("removeBad", "draft")
    click("close")
    check(game.raw(DRAFT) == "", "Cancelling recovery removed a draft")
    click("library")
    click("backupBad", "draft")
    with p.expect_download() as pending:
        click("confirm")
    check(pending.value.path().read_bytes() == b"", "Recovery changed the original text")
    click("library")
    click("removeBad", "draft")
    click("confirm")
    check(game.raw(DRAFT) is None and game.raw(key) == "{broken", "Recovery touched another record")
    click("new")
    game.field("name").fill("能重新开始了")
    click("exitDraft")
    click("library")
    click("removeBad", "a" * 24)
    game.set_raw(key, "changed-in-another-window")
    click("confirm")
    check(game.raw(key) == "changed-in-another-window", "Concurrent repair overwritten")


def drawing(game):
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    click("bag")
    click("cardDesk")
    click("cardPencil")
    click("cardTurn")
    box = p.locator("#card-draw .ink-board").bounding_box()
    x, y = box["x"], box["y"]
    p.mouse.move(x+72, y+110)
    p.mouse.down()
    p.mouse.move(x+145, y+98, steps=10)
    p.mouse.move(x+226, y+110, steps=10)
    p.mouse.up()
    p.locator(".ink-undo").click()
    expect(p.locator('[data-a="cardProof"]')).to_be_disabled()
    p.locator(".ink-redo").click()
    check(game.records()[0]["pencil"]["turn"], "Paper orientation lost")
    click("close")
    click("gameMenu")
    click("leave")
    click("resume")
    click("bag")
    click("cardDesk")
    click("cardPencil")
    expect(p.locator(".ink-count")).to_contain_text("1 / 24")
    check(not game.records()[0]["log"], "An uncommitted sketch changed an original")
    click("cardProof")
    click("cardRevise")
    click("cardProof")
    click("cardCommit")
    click("cardPublish")
    p.fill("#print-title", "一弯<眉>")
    click("cardIssue")
    expect(game.modal).to_contain_text("一弯<眉>")
    expect(p.locator("dialog 眉")).to_have_count(0)
    click("cardWithdraw")
    click("cardPublish")
    click("cardIssue")
    click("close")
    click("gameMenu")
    click("leave")
    before = game.records()[0]
    check("pencil" not in before, "Committed sketch still marked as pending")
    check([e["action"]["type"] for e in before["log"]] ==
          ["drawCard", "issueCard", "pullCard", "issueCard"], "Wrong edition history")
    p.clock.set_fixed_time(EPOCH + 86400)
    click("resume")
    click("cinema")
    click("filmFind")
    click("filmIndex", 2)
    click("filmPaper")
    click("newer")
    expect(p.locator("#cinema h2")).to_contain_text("在码头夹了一张画")
    if not p.locator("#isle canvas").count():
        expect(p.locator(".still-print svg")).to_be_visible()
    click("returnHere")
    click("bag")
    click("cardDesk")
    expect(game.modal.locator('[data-a="myPrint"]')).to_have_count(0)
    click("close")
    check(game.records()[0]["log"] == before["log"], "Watching issued a print or an action")
    click("cross")
    click("sail", 3)
    click("here")
    click("pierBoard")
    click("cardTake")
    click("cardCompare")
    p.locator(".ink-stack").click()
    expect(p.locator(".ink-help")).to_contain_text("相同的 1 笔")
    p.locator("#rotate-light").click()
    expect(p.locator("#rotate-light")).to_have_text("对齐底稿")
    click("close")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")
    click("close")
    click("gameMenu")
    click("leave")
    click("resume")
    click("here")
    click("pierBoard")
    expect(game.modal.locator('[data-a="cardTake"]')).to_have_count(0)
    expect(game.modal).not_to_contain_text("纸袋里也有一份")
    expect(game.modal.locator('[data-a="cardCompare"]')).to_have_text("和我的对光")
    click("cardCompare")
    p.locator(".ink-stack").click()
    expect(p.locator(".ink-help")).to_contain_text("相同的 1 笔")
    check(game.records()[0]["log"][-1]["action"]["type"] == "copyCard", "Held impression lost")


def make_rope(game):
    click = game.click
    click("here")
    click("collect")
    click("bag")
    game.modal.locator('[data-a="item"]').filter(has_text="缆绳").click()
    click("make")
    expect(game.page.locator('#first-steps [data-a="knotStart"]')).to_be_visible()
    check([x["action"]["type"] for x in game.records()[0]["log"]] == ["collect", "make"],
          "A rope should only cost its material")


def paper_boat(game):
    p, click, d = game.page, game.click, game.modal
    click("sample")
    click("confirm")
    make_rope(game)
    before = game.records()[0]["log"]
    click("knotStart")
    canvas = d.locator(".knot-canvas")
    expect(canvas).to_have_accessible_name("纸上从左往右。左桩 135，右桩 135，锚点 240，2 处墨迹，1 座桥。碰到 2 处墨，缺 1 座桥。")
    click("knotHelp")
    expect(d).to_contain_text("旧缆绳")
    click("knotBack")

    def drag(start, finish):
        canvas.scroll_into_view_if_needed()
        box = canvas.bounding_box()

        def xy(pos):
            return box["x"] + box["width"] * pos[0] / 480, box["y"] + box["height"] * pos[1] / 300
        p.mouse.move(*xy(start))
        p.mouse.down()
        p.mouse.move(*xy(finish), steps=5)
        p.mouse.up()

    def nail(name):
        return d.locator(f'[data-peg="{name}"]')

    def charm():
        return canvas.locator("[data-knot-anchor]").evaluate("n => [+n.dataset.x, +n.dataset.y]")

    # A displaced eye must follow a horizontal drag. Its hidden attachment
    # must not steal a vertical pull on the painted peg.
    drag(charm(), (160, 139))
    check(abs(charm()[0] - 160) < 3 and abs(charm()[1] - 135) > 25, "Eye still on peg")
    drag((160, 135), (160, 208))
    check(abs(int(nail("left").input_value()) - 208) < 3, "Could not pull the peg")
    drag(charm(), (240, 160))
    check(abs(charm()[0] - 240) < 3, "Could not pull the charm")
    nail("anchor").press("End")
    d.locator("#knot-hook").uncheck()
    click("knotReset")
    d.locator("#knot-hook").check()
    expect(nail("anchor")).to_have_value("415")
    nail("anchor").fill("240")
    nail("left").press("Home")
    nail("right").press("End")
    expect(d.locator('[data-a="knotRun"]')).to_be_disabled()
    expect(d.locator(".knot-status")).to_contain_text("绳短了")
    click("knotReset")
    click("knotRun")
    expect(d.locator(".knot-status")).to_contain_text("第 2 处")
    expect(canvas.locator("[data-knot-boat]")).to_have_attribute("transform", "translate(305 135) rotate(0)")
    click("knotKeep")
    click("knotReplace")
    expect(d.locator(".knot-status")).to_contain_text("暂留")
    check(d.locator("#notice.show").count() == 0, "The paper covered its own controls")
    click("knotTurn")
    click("knotSheets")
    expect(d.locator('[data-a="knotSheet"][aria-pressed="true"]')).to_contain_text("已转半圈")
    click("knotSheet", 0)
    expect(d.locator('[data-a="knotTurn"]')).to_have_attribute("aria-pressed", "true")
    click("knotTurn")
    nail("left").press("ArrowUp")
    expect(nail("left")).to_have_value("134")
    click("knotRecall")
    expect(nail("left")).to_have_value("135")
    d.locator("#knot-hook").uncheck()
    click("knotRun")
    expect(d.locator(".knot-status")).to_contain_text("过了 2 座桥")
    click("knotKeep")
    click("knotBack")
    click("knotRecall")
    expect(d.locator("#knot-hook")).to_be_checked()
    click("knotTurn")
    p.set_viewport_size({"width": 568, "height": 320})
    click("knotRun")
    click("knotProof")
    click("knotColor", 3)
    click("knotTrim")
    expect(d).to_contain_text("航路跟着转了半圈")
    check("pencil" not in game.records()[0] and game.records()[0]["log"] == before,
          "A trial drew on the original or created a memory")
    click("knotSave")
    lines = game.records()[0]["pencil"]["strokes"]
    check(lines == [{"color": 3, "points": [[455, 165], [320, 165], [320, 165], [160, 165],
                                                [160, 165], [25, 165]]}], "Wrong paper edge")
    d.locator(".ink-undo").click()
    check("pencil" not in game.records()[0], "Pencil could not be undone")
    d.locator(".ink-redo").click()
    return_later(game, 8)
    click("here")
    click("knotStart")
    expect(d.locator('[data-a="knotRecall"]')).to_have_count(0)
    click("knotRun")
    click("knotProof")
    expect(d).to_contain_text("原有 1 笔草稿还在")
    click("knotSave")
    more = game.records()[0]["pencil"]["strokes"]
    check(len(more) == 3 and more[:1] == lines, "Prior sketch did not survive")
    click("cardProof")
    click("cardCommit")
    record = game.records()[0]
    check("pencil" not in record and record["log"][:-1] == before and
          record["log"][-1]["action"] == dict(type="drawCard", version=0, turn=False, strokes=more),
          "The final print was not my own")


def new_ink(game):
    p, click, d = game.page, game.click, game.modal
    p.emulate_media(reduced_motion="reduce")
    click("sample")
    click("confirm")
    make_rope(game)
    return_later(game, 90 * 24)
    click("cross")
    click("sail", 3)
    click("here")
    click("knotStart")
    click("knotSheets")
    expect(d.locator('[data-a="knotSheet"]')).to_have_count(1)
    click("close")
    click("here")
    click("pierBoard")
    click("cardTake")
    click("knotPrint")
    expect(d).to_contain_text("云角 · 《歇脚的地方》")
    click("knotSheets")
    click("knotSheet", 0)

    def adjust(left, right):
        for key, value in [("left", left), ("right", right)]:
            d.locator(f'[data-peg="{key}"]').fill(str(value))

    def sail(title):
        click("knotRun")
        expect(d.locator(".knot-status")).to_contain_text(title)

    adjust(157, 152)
    sail("第 2 处")
    click("knotSheets")
    expect(d.locator('[data-a="knotSheet"]')).to_have_count(2)
    click("knotSheet", 1)
    expect(d).to_contain_text("云角 · 《歇脚的地方》")
    sail("过了 1 座桥")
    click("knotKeep")
    click("knotReplace")
    expect(d).to_contain_text("云角 · 《歇脚的地方》")
    d.locator("#knot-hook").uncheck()
    adjust(184, 82)
    sail("第 3 处")
    click("knotSheets")
    click("knotSheet", 0)
    sail("过了 2 座桥")
    click("knotSheets")
    click("knotSheet", 2)
    adjust(110, 82)
    sail("过了 2 座桥")
    click("knotProof")
    expect(d).to_contain_text("摹本不会印进来")
    click("knotSave")
    click("cardProof")
    click("cardCommit")
    recent = [entry["action"] for entry in game.records()[0]["log"]]
    check([a["type"] for a in recent] == ["collect", "make", "travel", "copyCard", "drawCard"] and
          recent[-1]["strokes"] == [dict(color=1, points=[[25, 135], [160, 110], [160, 110],
                                                             [320, 82], [320, 82], [455, 135]])],
          "The anonymous print got into my image or book")
    click("close")
    click("contacts")
    expect(d).to_contain_text("没有通信地址")


def last_pencil_space(game):
    """Eight original marks and twenty-three in pencil. Keep all of them."""
    p, click, d = game.page, game.click, game.modal
    p.emulate_media(reduced_motion="reduce")
    dots = [dict(color=i % 6, points=[[30+i*5, 80]]) for i in range(23)]
    blank_fixture(game, 19, ink=dots[:8], startMinute=600)
    make_rope(game)
    click("gameMenu")
    click("leave")
    r = game.records()[0]
    r["pencil"] = dict(type="drawCard", version=0, turn=True, strokes=dots)
    game.set_raw(SLOT + r["id"], json.dumps(r, ensure_ascii=False))
    p.reload()
    click("resume")

    def try_line():
        click("bag")
        d.locator('[data-a="item"]').filter(has_text="双环绳结").click()
        click("knotStart")
        click("knotRun")
        click("knotProof")

    try_line()
    expect(d).to_contain_text("只剩一笔")
    expect(d.locator('[data-a="knotSave"]')).to_be_disabled()
    click("knotTrim")
    expect(d).to_contain_text("这是最后一笔")
    click("knotSave")
    click("close")
    record = game.records()[0]
    pencil = record["pencil"]
    check(pencil["turn"] and len(pencil["strokes"]) == 24 and pencil["strokes"][:-1] == dots, "Draft lost")
    try_line()
    expect(d).to_contain_text("草稿把纸占满了")
    expect(d.locator('[data-a="knotSave"]')).to_have_count(0)
    click("knotEdit")
    d.locator(".ink-undo").click()
    check(game.records()[0]["pencil"] == r["pencil"], "Wrong pencil undone")
    d.locator(".ink-redo").click()
    click("cardProof")
    click("cardCommit")
    click("close")
    try_line()
    expect(d).to_contain_text("原件已经画满了")
    expect(d.locator('[data-a="knotColor"]')).to_have_count(0)
    click("knotBack")
    click("knotKeep")
    click("knotReplace")
    check(game.records()[0]["log"][-1]["action"] == pencil, "Trial on a full page replaced a stroke")


def pencil_in_full_book(game):
    p, click, d = game.page, game.click, game.modal
    p.emulate_media(reduced_motion="reduce")
    click("sample")
    click("confirm")
    make_rope(game)
    click("gameMenu")
    click("leave")
    record = game.records()[0]
    record["log"].extend({"min": 0, "action": {"type": "travel", "place": "码头" if i % 2 else "图书馆"}}
                         for i in range(24998))
    game.set_raw(SLOT + record["id"], json.dumps(record, ensure_ascii=False, separators=(",", ":")))
    p.reload()
    click("resume")
    expect(p.locator("#game-day")).to_contain_text("行动记录已满")
    click("here")
    click("knotStart")
    click("knotRun")
    click("knotProof")
    click("knotSave")
    click("cardProof")
    expect(d).to_contain_text("行动记录放不下这次落笔")
    expect(d.locator('[data-a="cardCommit"]')).to_have_count(0)
    click("cardRevise")
    d.locator(".ink-undo").click()
    changed = game.records()[0]
    check(changed["log"] == record["log"] and len(changed["pencil"]["strokes"]) == 1, "Final draft lost")


def historical(game):
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    del data["rules"]
    data["draft"]["name"] = "未标记的老档"
    data["log"] = [{"min": 0, "action": {"type": "neverInterpretThis"}}]
    original = json.dumps(data, ensure_ascii=False, indent=2)
    slot = "self.checkpoint.v1.voyage." + data["id"]
    key = "self.checkpoint.v1.draft"
    old = json.dumps(dict(data=data["draft"], at=data["epoch"], revision="d"*24))
    game.set_raw(key, old)
    game.set_raw(slot, original)
    p.reload()
    click("library")
    expect(game.modal).to_contain_text("其他版本")
    expect(game.modal.locator('[data-a="removeBad"]')).to_have_count(0)
    check(game.backup("exportArchive") == original, "Archive export changed the old bytes")
    click("library")
    click("historical")
    expect(game.modal).to_contain_text("后来的经历")
    click("confirm")
    expect(p.locator("#game-day")).to_contain_text("第 1 天")
    click("gameMenu")
    click("leave")
    records = game.records()
    check(len(records) == 2 and not any(r["log"] for r in records), "Older actions were imported")
    check(len({r["id"] for r in records}) == 2, "Archive origin replaced an active slot")
    click("library")
    click("copyOldDraft")
    click("confirm")
    expect(game.field("name")).to_have_value("未标记的老档")
    game.field("name").fill("新草稿")
    click("exitDraft")
    check(json.loads(game.raw(DRAFT))["data"]["name"] == "新草稿", "Current draft lost")
    check(game.raw(slot) == original and game.raw(key) == old, "Old client data changed")


def supper_guide(game):
    p, click, d = game.page, game.click, game.modal
    p.emulate_media(reduced_motion="reduce")
    click("new")
    game.field("name").fill("行舟")
    game.field("date").fill("2024-06-01")
    game.field("startMinute").fill("16:59")
    click("forward")
    click("breadHabit", "save")
    for _ in range(4):
        click("forward")
    click("confirm")
    guide = p.locator("#first-steps")
    expect(guide).to_contain_text("我是行舟")
    expect(guide).not_to_contain_text("明早")
    p.clock.set_fixed_time(EPOCH + 60)
    expect(guide).to_contain_text("面包店", timeout=8000)
    expect(guide).to_contain_text("留给明早")
    click("go", "面包店")
    expect(d.locator('[data-a="breadTable"]')).to_be_visible(timeout=45000)
    click("breadTable")
    click("breadPick", "save")
    click("breadPick", "warm")
    click("close")
    expect(guide).to_contain_text("坐下来吃")
    check(len(game.records()[0]["log"]) == 1, "Looking at a meal ate it")
    click("breadTable")
    click("breadPick", "warm")
    click("breadDo")
    click("close")
    expect(guide).to_contain_text("蘸着热汤吃完了")
    click("peekNext")
    click("returnHere")
    click("diary")
    click("origin")
    expect(d).to_contain_text("明早")
    data = game.records()[0]
    check([s["action"]["type"] for s in data["log"]] == ["travel", "breadSupper"]
          and data["draft"]["bread"] == "save" and data["log"][-1]["action"]["choice"] == "warm",
          "A personal choice overwrote everyone's original bread habit")


def landing_keyboard(game):
    p, click = game.page, game.click
    blank_fixture(game, 33, count=3, startMinute=1439, interests=[], bread="save")
    guide = p.locator("#first-steps")
    guide.locator('[data-a="go"][data-v="面包店"]').focus()
    p.clock.set_fixed_time(EPOCH + 60)
    expect(guide.locator("article")).to_be_focused(timeout=8000)
    p.keyboard.press("Enter")
    check(not game.records()[0]["log"], "At midnight a supper trip became a pickup")
    guide.locator('[data-a="collect"]').focus()
    for _ in range(4):
        p.keyboard.down("Enter")
    p.keyboard.up("Enter")
    expect(guide.locator(".landing-kept")).to_be_focused()
    expect(guide.locator('[data-a="make"]')).to_be_visible()
    check([v["action"]["type"] for v in game.records()[0]["log"]] == ["collect"],
          "Holding Enter spent the material just picked up")
    click("peekNext")
    click("filmMark")
    click("returnHere")
    expect(guide).to_contain_text("打算或书签")
    click("chooseWork")
    expect(game.modal.locator('[data-a="peekMarked"]')).to_have_count(1)
    expect(game.modal.locator('[data-a="firstWork"]')).to_have_count(1)
    click("peekMarked")
    click("returnHere")
    guide.locator('[data-a="make"]').press("Enter")
    expect(guide.locator(".landing-kept")).to_contain_text("双环")


def landing_routes(game):
    p, click = game.page, game.click
    p.emulate_media(reduced_motion="reduce")
    click("sample")
    click("confirm")
    guide = p.locator("#first-steps")
    expect(guide).to_contain_text("我是小满")
    if p.locator("#isle canvas").count():
        click("viewMap")
    expect(guide).to_contain_text("示例")
    expect(guide).to_contain_text("我住在白鹭屿")
    expect(guide).to_contain_text("另外三个我")
    expect(guide.locator("button small, button p")).to_have_count(0)
    expect(guide).to_contain_text("画画")
    expect(guide).to_contain_text("彩绘贝壳")

    def reachable():
        p.wait_for_function("""() => {
            const places = document.querySelectorAll('[data-map]')
            if(places.length !== 10) return false
            return [...places, ...document.querySelectorAll(
                '#first-steps [data-route], .dock button, #here button, [data-local]'
            )].every(b => {
                const {x,y,width,height}=b.getBoundingClientRect()
                return [.25, .5, .75].every(f => b.contains(document.elementFromPoint(x+width*f,y+height/2)))
            })
        }""", timeout=5000)

    for width, height in [(1920, 1080), (1440, 900), (1366, 768), (1280, 720), (1024, 640), (820, 600)]:
        p.set_viewport_size({"width": width, "height": height})
        reachable()
    guide.locator('[data-a="foldArrival"]').press("Enter")
    expect(guide.locator('[data-a="openArrival"]')).to_be_focused()
    check(not game.records()[0]["log"], "Dismissing tips must be private")
    reachable()
    click("gameMenu")
    click("openArrival")
    expect(guide.locator('[data-a="go"]')).to_be_focused()
    guide.locator('[data-a="peekNext"]').press("Enter")
    click("returnHere")
    expect(guide).to_contain_text("重看第一幕")
    expect(guide).to_contain_text("去海边")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")
    click("close")
    click("places")
    expect(game.modal.locator('[data-v="海边"]')).to_contain_text("彩绘贝壳")
    click("go", "工坊")
    expect(game.modal).to_contain_text("一截松木")
    click("close")
    expect(guide).to_contain_text("鲸尾书签")
    click("collect")
    expect(guide).to_contain_text("一截松木")
    expect(guide.locator('[data-a="make"]')).to_have_text("用一截松木做鲸尾书签")
    expect(guide.locator("button small, button p")).to_have_count(0)
    click("item")
    expect(game.modal).to_contain_text("工坊")
    click("close")
    click("foldArrival")
    p.reload()
    click("resume")
    if p.locator("#isle canvas").count():
        click("viewMap")
    expect(guide.locator('[data-a="openArrival"]')).to_be_visible()
    click("openArrival")
    click("make")
    expect(guide.locator(".landing-kept")).to_contain_text("鲸尾书签")
    expect(guide.locator(".landing-kept .pocket-art")).to_be_visible()
    reachable()
    check([s["action"]["type"] for s in game.records()[0]["log"]] == ["travel", "collect", "make"],
          "Opening a guide, leaving or watching changed my travel or item log")
    click("cross")
    click("sail", 2)
    expect(guide.locator('[data-a="seek"]')).to_be_visible()
    expect(p.locator("[data-local]").first).to_contain_text("熟悉的身影")
    reachable()
    # On resize, the old padding used to put two destinations on top of
    # each other. The cursor must stay distinct from the current location.
    p.set_viewport_size({"width": 1280, "height": 720})
    reachable()
    radio = p.locator('[data-map="7"]')
    radio.hover()
    pier = p.locator('[data-map="1"][aria-current="location"]')
    fill = 'el=>getComputedStyle(el).backgroundColor'
    check(radio.evaluate(fill) != pier.evaluate(fill), "Hover looked the same as my current place")
    box = radio.bounding_box()
    p.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
    expect(game.modal).to_contain_text("望潮岛 · 电台")


def first_project(game):
    p, click, d = game.page, game.click, game.modal
    p.emulate_media(reduced_motion="reduce")
    blank_fixture(game, 3, name="星露", count=2, startMinute=500, interests=["天文", "摄影"], bread="save")
    guide = p.locator("#first-steps")
    expect(guide).to_contain_text("我是星露")
    expect(guide).to_contain_text("袖珍星图")
    click("go", "灯塔")
    expect(d).to_contain_text("可制作袖珍星图", timeout=45000)
    click("collect")
    expect(guide).to_contain_text("一张空白相纸")
    click("make")
    expect(guide.locator(".landing-kept")).to_contain_text("袖珍星图")
    before = game.records()[0]["log"]
    click("peekNext")
    expect(p.locator("#cinema")).to_contain_text("阿澜")
    expect(p.locator("#cinema")).to_contain_text("没有人的窗")
    expect(p.locator("#cinema")).to_contain_text("一张空白相纸")
    click("returnHere")
    click("contacts")
    expect(d).to_contain_text("没有通信地址")
    return_later(game, 8)
    expect(guide).to_contain_text("8 小时")
    expect(guide).to_contain_text("袖珍星图")
    click("firstWork")
    expect(d).to_contain_text("没有人的窗")
    expect(d).to_contain_text("12:05")
    expect(d).to_contain_text("13:51")
    d.locator('footer [data-a="filmWorkStep"]').click()
    expect(p.locator("#cinema")).to_contain_text("阿澜")
    expect(p.locator("#cinema")).to_contain_text("没有人的窗")
    click("returnHere")
    click("cinema")
    expect(d.locator('[data-a="firstWork"]')).to_contain_text("没有人的窗")
    click("close")
    check(before == game.records()[0]["log"], "Following a film gave my character an action")
    click("cross")
    click("sail", 1)
    click("seek")
    expect(d).to_contain_text("已记下通信地址，尚未见面", timeout=15000)
    check([s["action"]["type"] for s in game.records()[0]["log"][len(before):]] == ["travel", "seek"],
          "The guide sent a message or recorded an introduction")


def first_glimpse(game):
    p, click = game.page, game.click
    blank_fixture(game, 10, count=8, startMinute=120)
    film = p.locator("#cinema")
    expect(p.locator("#first-steps [data-a='peekNext']")).to_be_visible()
    p.locator("#first-steps [data-a='peekNext']").press("Enter")
    expect(film).to_contain_text("小苇")
    expect(film).to_contain_text("做了第一个决定")
    expect(film).to_contain_text("02:00")
    expect(film).to_contain_text("住处")
    expect(film).to_contain_text("1 / 2")
    expect(film.locator(".cinema-head > div")).to_be_focused()
    if not p.locator("#isle canvas").count():
        art = p.locator(".beginning-art")
        expect(art).to_be_visible()
        for width, height in [(320, 568), (568, 320)]:
            p.set_viewport_size({"width": width, "height": height})
            p.wait_for_function("""() => {
                const box = q => document.querySelector(q).getBoundingClientRect()
                const drawing = box('.beginning-art'), text = box('#cinema .subtitle')
                return drawing.width > 130 && drawing.left >= 0 && drawing.right <= innerWidth
                    && drawing.top >= box('#cinema .cinema-head').bottom && drawing.bottom <= innerHeight
                    && (drawing.right <= text.left || drawing.bottom <= text.top)
            }""", timeout=5000)
    click("newer")
    expect(film).to_contain_text("熄了灯")
    expect(film).to_contain_text("2 / 2")
    p.keyboard.press("Escape")
    expect(p.locator(".dock [data-a='cinema']")).to_be_focused()
    click("cinema")
    expect(game.modal.locator(".film-row")).to_have_count(1)
    expect(game.modal).to_contain_text("小苇")
    expect(game.modal).not_to_contain_text("阿岑")
    click("filmFind")
    click("filmIndex", 3)
    click("filmDates")
    click("close")
    check(game.records()[0]["glimpses"] == [7], "Browsing the calendar revealed another life")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 8 * 3600)
    click("resume")
    click("cinema")
    click("peekNext")
    expect(film).to_contain_text("阿岑")
    expect(film).to_contain_text("做了第一个决定")
    click("filmMark")
    click("returnHere")
    click("chooseWork")
    expect(game.modal.locator('[data-a="firstWork"]')).to_have_count(2)
    expect(game.modal.locator('[data-a="peekMarked"]')).to_have_count(1)
    click("peekMarked", 4)
    expect(film).to_contain_text("阿岑")
    click("returnHere")
    click("cinema")
    click("chooseWork")
    click("firstWork", 7)
    expect(game.modal).to_contain_text("小苇")
    click("close")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")
    saved = game.records()[0]
    check(not saved["log"] and saved["glimpses"] == [7, 4], "Observation affected identity or order")


def cuts_between_pauses(game):
    p, click = game.page, game.click
    blank_fixture(game, 10, count=8, startMinute=480, interests=["木工"], answers={"unwind": 0})
    return_later(game, 90 * 24)
    click("cinema")
    click("filmFind")
    click("filmIndex", 7)
    click("filmDates")
    days = sorted(int(v) for v in p.locator("#reel-date option").evaluate_all("els => els.map(x => x.value)"))
    a, b = max(zip(days, days[1:]), key=lambda pair: pair[1] - pair[0])
    check(b > a + 1, "This fixture no longer spans a gap")
    p.select_option("#reel-date", str(a))
    forward = game.modal.locator(f'[data-a="filmDates"][data-v="{b}"]')
    expect(forward).to_have_text(f"到第 {b} 天")
    forward.click()
    expect(p.locator("#reel-date")).to_have_value(str(b))
    expect(game.modal.locator(f'[data-a="filmDates"][data-v="{a}"]')).to_have_text(f"到第 {a} 天")
    click("filmIndex", 7)
    click("filmWork", "work:7:1")
    check(game.modal.locator('[data-a="filmWorkStep"]').count() > 5, "Expected a longer work history")
    expect(game.modal.locator('[data-a="filmShort"]')).to_contain_text("精选")
    click("filmIndex", 7)
    click("breakFilm")
    film = p.locator("#cinema")
    run = film.locator('[data-a="filmRun"]')
    cuts = film.locator(".pause-cut")
    click("newer")
    expect(film).to_contain_text("2 /")
    run.press("Enter")
    expect(run).to_have_text("暂停")
    expect(run).to_have_text("续看", timeout=18000)
    expect(run).to_be_focused()
    expect(film).to_contain_text("3 /")
    expect(film).to_contain_text("面包店")
    # In the separate-seat edition this person's first change is day 26.
    # The unrelated social preference is still neutral at departure.
    expect(cuts).to_contain_text("此后略去 21 回")
    p.keyboard.press("Enter")
    expect(run).to_be_focused()
    expect(run).to_have_text("续看")
    expect(film).to_contain_text("4 /")
    expect(film).to_contain_text("第 26 天")
    expect(film).to_contain_text("住处")
    expect(cuts).to_contain_text("此前略去 21 回")
    expect(cuts).to_contain_text("此后略去 50 回")
    click("filmMark")
    click("newer")
    expect(cuts).to_contain_text("此前略去 50 回")
    click("returnHere")
    click("cinema")
    click("peekMarked", 7)
    expect(film).to_contain_text("第 26 天")
    expect(film).to_contain_text("已标记")
    expect(film.locator(".pause-cut")).to_have_count(0)
    data = game.records()[0]
    check(not data["log"] and data["markers"][7] == 4046, "Watching altered the scene or wrote actions")


def two_friends(game):
    p, click = game.page, game.click
    blank_fixture(game, 4, startMinute=480, interests=["木工", "绘画"], name="台生")
    return_later(game, 12 * 24)
    before = game.records()[0]
    click("cinema")
    click("filmFind")
    click("filmIndex", 0)
    click("offerFilms")
    choices = game.modal.locator('[data-a="offerFilm"]')
    expect(choices).to_have_count(2)
    expect(choices.last).to_contain_text("另一位自己递给阿澜")
    expect(game.modal).not_to_contain_text("小屿")
    expect(game.modal).not_to_contain_text("没收下")
    choices.last.click()
    for pose, location, text, side in (("decline", "灯塔", "送信的平底船", "maker"),
                                       ("take", "码头", "会漂的工具箱", "recipient")):
        if pose == "take":
            click("newer")
        expect(p.locator("#film-detail")).to_contain_text(text)
        expect(p.locator("#cinema")).to_contain_text(location)
        shown_gesture(p, pose)
        if p.locator(".game.use-map").count():
            expect(p.locator(f'.meet-art .meet-{side} .meet-parcel')).to_have_count(1)
            expect(p.locator('.meet-art .meet-parcel')).to_have_count(1)
            expect(p.locator('.meet-art .meet-myself')).to_have_count(0)
        check(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Still spilled across window")
    click("older")
    click("filmList")
    expect(game.modal.locator('[data-a="peekBeside"]')).to_contain_text("也看看小屿")
    click("resumeFilm")
    check(game.records()[0] == before, "Shared film recorded a solo screening or changed a life")
    click("filmMark")
    marker = game.records()[0]["markers"][0]
    click("returnHere")
    return_later(game, 90 * 24)
    click("cinema")
    click("peekMarked", 0)
    expect(p.locator("#film-detail")).to_contain_text("小屿把作品收了回来")
    shown_gesture(p, "decline")
    click("filmList")
    click("peekBeside")
    expect(p.locator("#cinema")).to_contain_text("做了第一个决定")
    click("returnHere")
    actual = game.records()[0]
    check(actual["markers"][0] == marker and actual["log"] == before["log"] == [] and
          actual["glimpses"] == [1], "Following the other person from a film left a false history")


def film_library(game):
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    # Use the same fictional reader as the two-person film test. Give
    # this reader an interest in company before the first screening.
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    check(data["min"] == 0 and not data["log"], "Expected an untouched departure")
    data["draft"]["overrides"]["social"] = 55
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False))
    p.reload()
    click("resume")
    click("cinema")
    click("filmFind")
    click("peekFirst", 0)
    click("filmMark")
    click("returnHere")
    click("gameMenu")
    click("leave")
    mark = game.records()[0]["markers"][0]
    p.clock.set_fixed_time(EPOCH + 30 * 86400)
    click("resume")
    expect(p.locator("#game-day")).to_contain_text("第 31 天")
    click("cinema")
    click("filmIndex", 0)
    click("filmAfter")
    expect(p.locator("#cinema")).to_contain_text("上次放下书签之后")
    click("filmIndex", 0)
    click("filmFirst")
    expect(p.locator("#cinema")).to_contain_text("做了第一个决定")
    click("filmIndex", 0)
    click("filmWork", "work:0:1")
    click("filmShort")
    expect(p.locator("#cinema")).to_contain_text("做了第一个决定")
    p.keyboard.press("ArrowRight")
    click("filmIndex", 0)
    click("filmDates")
    p.select_option("#reel-date", "1")
    click("filmDayShot", 0)
    expect(p.locator("#cinema")).to_contain_text("第 1 天")
    click("filmList")
    click("filmFind")
    click("filmIndex", 1)
    expect(game.modal.locator('[data-a="filmTalk"][data-v="2"]')).to_contain_text("另一位自己")
    expect(game.modal.locator('[data-a="filmTalk"]').first).to_contain_text("又聊起了那天的事")
    click("filmTalk", 2)
    expect(p.locator("#cinema")).to_contain_text("说过的话")
    expect(p.locator("#film-detail")).to_contain_text("插图")
    click("newer")
    expect(p.locator("#cinema")).to_contain_text("又提起上次聊过的事")
    expect(p.locator("#film-detail")).to_contain_text("开头的插图")
    click("filmList")
    check(game.records()[0]["glimpses"] == [0], "A two-person conversation counted as a solo viewing")
    expect(game.modal.locator('[data-a="peekBeside"]')).to_have_count(1)
    click("peekBeside")
    expect(p.locator("#cinema")).to_contain_text("做了第一个决定")
    check(game.records()[0]["glimpses"] == [0, 2], "The other person's solo story did not start")
    click("filmList")
    expect(game.modal.locator('[data-a="peekBeside"]')).to_have_count(0)
    click("resumeFilm")
    click("returnHere")
    check(game.records()[0]["markers"][0] == mark, "Viewing changed the manual bookmark")
    check(not game.records()[0]["log"], "Viewing over time created an action")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")


def remember_and_read(game):
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 120 * 60)
    click("resume")
    click("cinema")
    click("filmFind")
    click("filmIndex", 0)
    click("showFilm", 0)
    frame = p.locator("#cinema .subtitle p").inner_text()
    expect(p.locator("#cinema .subtitle h2 + small")).to_have_count(0)
    expect(p.locator("#cinema .film-strip small")).to_be_visible()
    click("filmMark")
    click("returnHere")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 90 * 86400)
    p.reload()
    click("resume")
    click("cinema")
    click("filmIndex", 0)
    click("filmPast")
    expect(p.locator("#cinema .subtitle p")).to_have_text(frame)
    expect(p.locator("#cinema")).to_contain_text("已标记")
    click("filmMark")
    expect(game.modal).to_contain_text("只留在这枚书签里")
    click("resumeFilm")
    expect(p.locator("#cinema .subtitle p")).to_have_text(frame)
    click("filmMark")
    click("filmReplace")
    expect(game.modal.locator('[data-a="filmPast"]')).to_have_count(0)
    click("close")
    check(game.records()[0]["markers"][0] is None, "Film mark was not cleared")
    check(not game.records()[0]["log"], "Reading a saved still affected life")
    click("cross")
    click("sail", 1)
    click("here")
    click("pages")
    click("readPage")
    expect(game.modal).to_contain_text("一位岛民")
    click("diary")
    expect(game.modal).to_contain_text("读到制作笔记")
    click("close")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")
    click("close")
    click("places")
    click("go", "电台")
    click("broadcast")
    expect(p.locator("#beacon")).to_have_value("no")
    p.fill("#letter", "海边今天风不大。")
    p.select_option("#beacon", "yes")
    click("send")
    log = game.records()[0]["log"]
    check(any(x["action"]["type"] == "readPage" for x in log), "Missing actual visit to a notebook")
    check(log[-1]["action"].get("beacon") is True, "Opt-in for a radio visit was lost")
    click("gameMenu")
    click("leave")
    click("resume")
    click("diary")
    expect(game.modal).to_contain_text("广播并附上电台路线")
    expect(game.modal).to_contain_text("读到制作笔记")


def blank_fixture(game, seed=3, **choices):
    """Prepare a fictional zero-action save in an isolated profile, then use the normal resume flow."""
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    check(not data["log"] and data["min"] == 0, "Fixture already has a history")
    data["seed"] = seed
    data["draft"].update(dict(name="秋池", date="2024-06-01", startMinute=120, count=2,
                              interests=["种植"], memories=[], ink=[], answers={}, values=[], probes={}, overrides={}))
    data["draft"].update(choices)
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False))
    p.reload()
    click("resume")
    expect(p.locator("#game-day")).to_contain_text("第 1 天")


def full_bag_fixture(game):
    """A synthetic trip through 31 public places. No garden, no letters or trades."""
    p, click = game.page, game.click
    blank_fixture(game, 4201781, name="小满", startMinute=500, count=3, interests=["绘画", "阅读", "航海"])
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    draft = data["draft"]
    islands = [draft["island"]] + [b["island"] for b in draft["branches"][:3]]
    places = ["码头", "工坊", "海边", "潮汐站", "灯塔", "面包店", "电台", "图书馆"]
    stops = [(island, place) for island in islands for place in places][:31]
    for minute, (island, place) in enumerate(stops):
        if minute:
            data["log"].append(dict(min=minute, action=dict(type="travel", island=island, place=place)))
        data["log"].append(dict(min=minute, action=dict(type="collect")))
    data["log"].append(dict(min=31, action=dict(type="travel", island=islands[0], place="菜园")))
    for item in range(2, 33):
        data["log"].append(dict(min=31, action=dict(type="make", item=item)))
    data["min"] = 31
    data["last"] = 1000 * (EPOCH + 60 * data["min"])
    p.goto(SITE)
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False))
    p.clock.set_fixed_time(EPOCH + 60 * 31 + 90 * 86400)
    p.goto(NEXT)
    click("resume")
    return data["log"]


def four_knots(game):
    p, click = game.page, game.click
    before = full_bag_fixture(game)
    click("bag")
    expect(game.modal).to_contain_text("32 / 32")
    knots = game.modal.locator('[data-a="item"]').filter(has_text="双环绳结")
    expect(knots).to_have_count(4)
    for i, island in enumerate(("云角", "望潮岛", "南栖", "白鹭屿")):
        expect(knots.nth(i)).to_contain_text("取材于" + island)
        expect(knots.nth(i).locator(".pocket-art")).to_have_count(1)
    p.select_option("#pocket-from", label="取材于望潮岛")
    expect(knots).to_have_count(1)
    knots.focus()
    p.keyboard.press("Enter")
    tag = game.modal.locator(".item-tag")
    for text in ("拾到一段旧缆绳", "望潮岛 · 码头", "08:36", "白鹭屿 · 菜园", "08:51"):
        expect(tag).to_contain_text(text)
    click("bagBack")
    expect(knots).to_have_count(1)
    expect(knots).to_be_focused()
    expect(knots).to_be_in_viewport()
    check(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Pocket spilled outside view")
    check(game.records()[0]["log"] == before, "Filtering or looking at an item wrote an action")


def home_chest(game):
    """Only the actual owner may pack things. An exchange needs one explicit confirmation."""
    p, click = game.page, game.click
    full_bag_fixture(game)
    log = lambda: game.records()[0]["log"]
    click("bag")
    expect(game.modal).to_contain_text("背包满了")
    expect(game.modal.locator('[data-a="chest"]')).to_have_count(0)
    click("go", "住处")
    expect(game.modal).to_contain_text("门后的木箱", timeout=30000)
    last = log()
    click("chest")
    search, pieces = p.locator("#chest-search"), game.modal.locator(".chest-piece")
    expect(pieces).to_have_count(12)
    expect(game.modal.locator(".chest-art .pocket-art")).to_have_count(0)
    expect(game.modal.locator('[data-a="chestReview"]')).to_be_disabled()
    p.select_option("#chest-jump", value="2")
    expect(pieces).to_have_count(8)
    pieces.first.click()
    p.select_option("#chest-jump", value="0")
    for index in range(7):
        pieces.nth(index).click()
    pieces.nth(7).click()
    expect(pieces.nth(7)).to_have_attribute("aria-pressed", "false")
    expect(game.modal).to_contain_text("已经选了 8 件")
    click("chestReview")
    expect(pieces).to_have_count(8)
    pieces.first.click()
    expect(pieces).to_have_count(7)
    click("chestBack")
    expect(game.modal).to_contain_text("7/8")
    click("close")
    check(last == log(), "Leaving a packing list moved something")
    click("bag")
    click("chest")
    search.fill("双环 第 1 天")
    expect(pieces).to_have_count(4)
    from_coast = pieces.filter(has_text="望潮岛")
    coast_id = int(from_coast.get_attribute("data-v"))
    from_coast.focus()
    p.keyboard.press("Space")
    expect(from_coast).to_have_attribute("aria-pressed", "true")
    click("chestReview")
    expect(pieces).to_have_count(1)
    expect(pieces).to_contain_text("08:36")
    check(log() == last, "Review moved the item before the owner agreed")
    click("chestApply")
    expect(game.modal).to_contain_text("放下 1 件")
    expect(game.modal.locator(".chest-art .pocket-art")).to_have_count(1)
    check(log()[-1]["action"] == dict(type="sortChest", turn=1, put=[coast_id], take=[]),
          "Unexpected item or extra trip home")
    click("close")
    click("places")
    click("go", "菜园")
    click("collect")
    if game.modal.count():
        click("close")
    return_later(game, 180 * 24)
    click("bag")
    expect(game.modal).to_contain_text("32 / 32")
    click("go", "住处")
    click("chest")
    click("chestTab", "take")
    search.fill("望潮岛 第1天")
    expect(pieces).to_have_count(1)
    expect(pieces).to_contain_text("入箱 · 第 91 天")
    before = log()
    pieces.first.click()
    expect(game.modal).to_contain_text("背包还差 1 格")
    click("chestReview")
    expect(game.modal.locator('[data-a="chestApply"]')).to_be_disabled()
    click("chestBack")
    click("chestTab", "put")
    search.fill("双环 南栖")
    expect(pieces).to_have_count(1)
    other_id = int(pieces.get_attribute("data-v"))
    pieces.first.click()
    click("chestReview")
    expect(pieces).to_have_count(2)
    expect(game.modal).to_contain_text("确认交换")
    check(log() == before, "One half of an exchange was applied first")
    click("chestApply")
    check(log()[len(before):] == [dict(min=180 * 1440, action=dict(type="sortChest", turn=3,
                                                                   put=[other_id], take=[coast_id]))],
          "Wrong physical item, time or number of exchanges")
    click("chestTab", "take")
    expect(pieces).to_have_count(1)
    expect(pieces).to_contain_text("南栖")
    expect(pieces).to_contain_text("入箱 · 第 181 天")
    return_later(game, 181 * 24)
    click("bag")
    expect(game.modal).to_contain_text("32 / 32")
    click("item", coast_id)
    expect(game.modal).to_contain_text("望潮岛 · 码头")
    expect(game.modal).to_contain_text("08:36")
    click("bagBack")
    click("chest")
    click("chestTab", "take")
    expect(pieces).to_have_count(1)
    expect(pieces).to_have_attribute("data-v", str(other_id))
    check(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Chest overflow")


def introduction_fixture(game, seed, minute, **choices):
    """Fictional contact cards, three minutes apart. Play every subsequent action through the UI."""
    p, click = game.page, game.click
    blank_fixture(game, seed, startMinute=540, name="初冬", interests=[], **choices)
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    draft = data["draft"]
    for i, branch in enumerate(draft["branches"][:draft["count"]]):
        for action in [dict(type="travel", island=branch["island"], place="码头"),
                       dict(type="seek"), dict(type="write", target=i, text="我是初冬，写来问个好。")]:
            data["log"].append(dict(min=i * 3, action=action))
    data["min"] = 3 * draft["count"]
    data["log"].append(dict(min=data["min"], action=dict(type="travel", island=draft["island"], place="码头")))
    data["last"] = 1000 * (EPOCH + 60 * data["min"])
    p.goto(SITE)
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False))
    p.clock.set_fixed_time(EPOCH + 60 * minute)
    p.goto(NEXT)
    click("resume")
    return len(data["log"])


def clipping_returns(game):
    p, click = game.page, game.click
    start = introduction_fixture(game, 2, 183 * 1440)
    log = lambda: game.records()[0]["log"][start:]
    expect(p.locator("#game-day")).to_contain_text("第 184 天")
    click("diary")
    click("myLines")
    click("savedPages", 1)
    expect(game.modal).to_contain_text("无人岛志")
    expect(game.modal).not_to_contain_text("同一扇门")
    expect(game.modal.locator('[data-a="readLetterPage"]')).to_have_count(0)
    check(not log(), "Opening mail counted as reading a sheet")
    click("visitBook")
    click("pages")
    expect(game.modal).to_contain_text("来信提过的页")
    click("readLetterPage")
    expect(game.modal).to_contain_text("同一扇门")
    expect(game.modal.locator("svg.word-art")).to_be_visible()
    click("clipPlan")
    click("readPage")
    check([e["action"]["type"] for e in log()] == ["travel", "readPage"], "Preview changed the notebook")
    click("clipPlan")
    click("copyLine")
    expect(game.modal).to_contain_text("已夹在手记里")
    game.modal.locator('[data-a="clipPlan"]').last.click()
    expect(game.modal).to_contain_text("换掉原来的摘句")
    expect(game.modal.locator(".clip-before")).to_contain_text("同一扇门")
    expect(game.modal.locator(".clip-before")).to_contain_text("发表")
    expect(game.modal.locator(".clipping")).to_contain_text("没再被那处长句绊住")
    click("copyLine")
    click("savedPages")
    click("removeLinePlan")
    click("savedPages")
    check([e["action"]["type"] for e in log()] == ["travel", "readPage", "copyLine", "copyLine"],
          "Previewing removal rewrote history")
    click("close")
    p.reload()
    click("resume")
    click("diary")
    click("myLines")
    click("savedPages", 1)
    expect(game.modal.locator("blockquote")).to_contain_text("没再被那处长句绊住")
    click("removeLinePlan")
    click("putLineBack")
    expect(game.modal.locator("blockquote")).to_have_count(0)
    click("readLetterPage")
    expect(game.modal).to_contain_text("同一扇门")
    check([e["action"]["type"] for e in log()][4:] == ["putLineBack"], "Reopening the same page added a receipt")


def return_later(game, hours):
    p, click = game.page, game.click
    if game.modal.count():
        click("close")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 3600 * hours)
    click("resume")
    expect(p.locator("#game-day")).to_be_visible()


def failed_first_write(game):
    """Fill a disposable profile, preserve the actual original, then free only the filler."""
    p, click = game.page, game.click
    blank_fixture(game, 3, startMinute=1140)
    click("gameMenu")
    click("leave")
    original = game.records()[0]
    key = SLOT + original["id"]
    raw = game.raw(key)
    # The browser's own QuotaExceededError, not a mocked game response.
    filled = p.evaluate("""() => {
        let limited=false, n=0
        for (let length=262144;length>=64;length/=2) {
            while (n<128) {
                try {localStorage.setItem('fill-' + n,'草'.repeat(length));n++}
                catch(e) {
                    if (e.name !== 'QuotaExceededError') throw e
                    limited=true
                    break
                }
            }
        }
        return limited && n<128
    }""")
    check(filled, "A real browser storage limit was not reached")
    p.locator("#import").set_input_files({
        "name": "fictional.json", "mimeType": "application/json", "buffer": raw.encode("utf-8")
    })
    click("confirm")
    badge = p.locator("#game-day .ledger")
    expect(badge).to_contain_text("未保存")
    expect(p.locator("#notice.show")).to_have_count(0, timeout=9000)
    expect(badge).to_be_visible()
    badge.click()
    expect(game.modal).to_contain_text("只在此窗口")
    expect(game.modal).to_contain_text("空间不足")
    expect(game.modal).not_to_contain_text("行动后自动存档")
    expect(game.modal).not_to_contain_text("本机独立存档")
    click("saveNow")
    expect(game.modal.locator('[data-a="saveNow"]')).to_be_focused()
    click("close")
    click("places")
    click("go", "面包店")
    click("breadTable")
    click("breadPick", "save")
    click("breadDo")
    click("close")
    badge.click()
    copy = json.loads(game.backup("backup"))
    check(copy["id"] != original["id"] and copy["log"][-1]["action"]["choice"] == "save",
          "Export did not keep my in-memory decision")
    check(game.raw(key) == raw and len(game.records()) == 1, "A failed import touched an existing slot")
    p.evaluate("""() => Object.keys(localStorage).filter(k=>k.startsWith('fill-'))
                  .forEach(k => localStorage.removeItem(k))""")
    badge.click()
    click("saveNow")
    expect(badge).to_have_count(0)
    saved = game.records()
    check(len(saved) == 2 and game.raw(key) == raw, "Retry changed the original")
    current = next(r for r in saved if r["id"] == copy["id"])
    check(current["log"] == copy["log"], "Retry lost an in-memory action")
    click("gameMenu")
    expect(game.modal).to_contain_text("本机独立存档")
    expect(game.modal).not_to_contain_text("行动后自动存档")
    expect(game.modal).not_to_contain_text("只在此窗口")
    expect(game.modal.locator('[data-a="saveNow"]')).to_have_text("保存到本机")
    expect(game.modal.locator('[data-a="saveNow"] .row-fact')).to_have_count(0)
    click("leave")
    click("library")
    click("resume", copy["id"])
    click("bag")
    expect(game.modal).to_contain_text("留给早饭")
    click("close")
    click("gameMenu")
    # A different window has resumed our copy while the save menu is open.
    with p.context.new_page() as tab:
        tab.clock.set_fixed_time(EPOCH)
        tab.goto(NEXT)
        sibling = Game(tab)
        sibling.click("library")
        sibling.click("resume", copy["id"])
        revised = sibling.raw(SLOT + copy["id"])
    p.bring_to_front()
    game.modal.locator('[data-a="origin"]').focus()
    p.clock.set_fixed_time(EPOCH + 60)
    expect(game.modal).to_contain_text("只在此窗口")
    expect(game.modal).to_contain_text("已在别处更新")
    expect(game.modal.locator('[data-a="origin"]')).to_be_focused()
    check(game.raw(SLOT + copy["id"]) == revised, "The old tab wrote over a newer revision")


def last_chest(game):
    """A 25,000th action can be the last. State this before the owner decides."""
    p, click = game.page, game.click
    blank_fixture(game)
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    data["log"] = [dict(min=0, action=dict(type="travel", place="码头" if i % 2 else "图书馆"))
                   for i in range(24998)]
    data["log"].append(dict(min=0, action=dict(type="travel", place="住处")))
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False, separators=(",", ":")))
    p.reload()
    click("resume")
    click("bag")
    click("chest")
    click("chestPick", 1)
    click("chestReview")
    p.evaluate("document.documentElement.style.fontSize='22px'")
    note = game.modal.locator(".chest-review-note")
    expect(note).to_contain_text("最后一笔")
    expect(note).to_contain_text("无法再存取")
    check(note.evaluate("e => e.clientHeight >= e.scrollHeight"), "Last action warning clipped")
    click("chestBack")
    click("chestReview")
    check(len(game.records()[0]["log"]) == 24999, "Revisiting checklist used the last action")
    click("chestApply")
    expect(game.modal).to_contain_text("行动记录已满")
    click("chestTab", "take")
    click("chestPick", 1)
    click("chestReview")
    expect(game.modal.locator('[data-a="chestApply"]')).to_be_disabled()
    expect(game.modal).to_contain_text("导出")
    click("close")
    click("gameMenu")
    copied = json.loads(game.backup("backup"))
    check(len(copied["log"]) == 25000 and copied["log"][-1]["action"] ==
          dict(type="sortChest", turn=1, put=[1], take=[]), "Lost the last action")


def last_place(game, webgl=False):
    p, click = game.page, game.click
    blank_fixture(game)
    click("gameMenu")
    click("leave")
    d = game.records()[0]
    d["log"] = [{"min": 0, "action": {"type": "travel", "place": "码头" if i % 2 else "图书馆"}}
                for i in range(24999)]
    raw = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
    game.set_raw(SLOT + d["id"], raw)
    p.reload()
    p.locator('[data-a="resume"]').first.click()
    expect(p.locator("[data-progress]")).to_contain_text("/ 24999 笔")
    expect(p.locator("[data-progress]")).not_to_contain_text("NaN")
    game.modal.locator('footer [data-a="close"]').click()
    expect(p.locator("#game-day")).to_have_count(0)
    check(game.raw(SLOT + d["id"]) == raw, "Cancelling same-minute replay wrote into the original")
    click("resume")
    expect(p.locator("#here")).to_contain_text("图书馆")
    badge = p.locator("#game-day .ledger")
    expect(badge).to_contain_text("记录将满")
    badge.click()
    expect(game.modal).to_contain_text("最多再记 1 笔")
    click("close")
    if webgl:
        check(p.locator("#isle canvas").count() == 1, "3D walk test used the flat map")
        click("places")
        click("go", "菜园")
        expect(p.locator("#notice")).to_contain_text("还在原地", timeout=55000)
        expect(p.locator("#here")).to_contain_text("图书馆")
        check(len(game.records()[0]["log"]) == 24999, "The first step took the last spot")
        click("viewMap")
    click("places")
    click("go", "菜园")
    expect(game.modal).to_contain_text("菜园")
    click("close")
    expect(badge).to_contain_text("行动记录已满")
    stored = game.records()[0]
    check(len(stored["log"]) == 25000 and stored["log"][-1]["action"]["place"] == "菜园",
          "Direct travel did not save the destination")
    p.locator('[data-map]').filter(has_text="图书馆").first.click()
    expect(p.locator("#here")).to_contain_text("菜园")
    expect(p.locator("#notice")).to_contain_text("行动记录已满")
    badge.click()
    expect(game.modal).to_contain_text("仍能旁观")
    check(json.loads(game.backup("backup"))["log"] == stored["log"], "Failed action was retained")
    click("cinema")
    click("peekNext")
    expect(p.locator("#cinema")).to_be_visible()
    click("returnHere")
    check(len(game.records()[0]["log"]) == 25000, "Watching wrote to a full action log")


def last_bench(game):
    """A bookmarked scene can outlive its entire calendar day."""
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    data["seed"] = 206
    data["draft"].update(count=8, date="2024-06-01", startMinute=500, marking="edge", interests=["阅读"])
    data["draft"]["answers"].update(unwind=3, reading=0)
    data["draft"].pop("tiredSeat", None)
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False))
    p.clock.set_fixed_time(EPOCH + 90 * 86400)
    p.reload()
    click("resume")
    click("cinema")
    click("filmFind")
    click("filmIndex", 6)
    click("benchFilms")
    click("benchFilm", 7888)
    expect(p.locator("#film-detail")).to_contain_text("索引卡")
    expect(p.locator("#film-detail")).to_contain_text("从家里带来的纸")
    click("filmMark")
    click("returnHere")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 365 * 86400)
    click("resume")
    click("cinema")
    click("peekMarked", 6)
    expect(p.locator("#cinema")).to_contain_text("第 48 天")
    click("filmThisDay")
    expect(game.modal).to_contain_text("只剩书签里的这一幕")
    click("resumeFilm")
    expect(p.locator("#film-detail")).to_contain_text("索引卡")
    click("filmMark")
    click("resumeFilm")
    click("returnHere")
    data = game.records()[0]
    check(not data["log"] and data["markers"][6] == 7888, "The archived day changed its own bookmark")


def new_exhibit(game, wait=True):
    p, click = game.page, game.click
    blank_fixture(game, 8, name="白桨", count=8, startMinute=480, interests=[], marking="edge")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 119717 * 60)
    click("resume")
    click("cross")
    click("sail", 3)
    click("places")
    click("go", "图书馆")
    expect(game.modal).to_contain_text("可制作折页短笺")
    prior = game.records()[0]["log"]
    p.clock.set_fixed_time(EPOCH + 119718 * 60)
    if wait:
        expect(game.modal).to_contain_text("这里有变化")
    click("collect")
    check(game.records()[0]["log"] == prior, "A changed exhibit substituted a different craft")
    expect(game.modal).to_contain_text("群岛阅读地图")
    expect(game.modal).to_contain_text("可制作索引书签")
    click("collect")
    expect(p.locator('#first-steps [data-a="make"]')).to_contain_text("索引书签")
    expect(p.locator('#first-steps .landing-kept')).to_contain_text("空白卡纸")
    expect(p.locator("#notice")).not_to_have_class("show")
    check(len(game.records()[0]["log"]) == len(prior) + 1, "Gather lost or repeated")


def first_portrait(game):
    p, click = game.page, game.click
    p.emulate_media(reduced_motion="reduce")
    click("new")
    game.field("name").fill("澄雨")
    game.field("date").fill("2021-06-01")
    game.field("startMinute").fill("08:20")
    click("forward")
    click("interests", "烹饪")
    click("breadHabit", "save")
    click("taste", 0)
    expect(p.locator('[data-a="taste"][aria-pressed="true"]')).to_be_focused()
    direct_choices(p)
    click("forward")
    direct_choices(p)
    expect(p.locator(".more-scenes")).to_contain_text("已选 1 / 56，含食堂试吃")
    expect(p.locator(".self-page")).not_to_contain_text("XXXX")
    expect(p.locator(".bread-note")).to_contain_text("留给明早")
    expect(p.locator(".bread-note")).to_contain_text("没吃过的")
    click("chapter", 2)
    for _ in range(7):
        p.keyboard.press("1")
    expect(p.locator(".question > small")).to_contain_text("09 / 56")
    click("backQ")
    expect(p.locator(".question > small")).to_contain_text("08 / 56")
    expect(p.locator(".answer").first).to_have_attribute("aria-pressed", "true")
    p.keyboard.press("2")
    click("forward")
    expect(p.locator(".bread-note")).to_contain_text("喜欢熟悉的做法")
    expect(p.locator(".more-scenes")).to_contain_text("已选 8 / 56")
    click("editHabit")
    expect(p.locator('.bread-note [data-a="breadHabit"][aria-pressed="true"]')).to_be_focused()
    expect(p.locator('.tasting [aria-pressed="true"]')).to_contain_text("常吃的那种做法")
    click("taste", 1)
    expect(p.locator('.tasting [aria-pressed="true"]')).to_have_count(0)
    direct_choices(p)
    click("forward")
    expect(p.locator(".more-scenes")).to_contain_text("已选 7 / 56")
    click("chapter", 2)
    expect(p.locator(".question > small")).to_contain_text("08 / 56")
    click("forward")
    click("chapter", 3)
    p.keyboard.press("2")
    click("forward")
    expect(p.locator(".probe-comparison")).to_be_focused()
    expect(p.locator(".probe-comparison article").first).to_be_in_viewport()
    original = json.loads(game.raw(DRAFT))["data"]
    click("reviewProbe", 0)
    p.keyboard.press("Escape")
    check(json.loads(game.raw(DRAFT))["data"] == original, "Escape changed a choice")
    expect(p.locator('[data-a="reviewProbe"]')).to_be_focused()
    click("reviewProbe", 0)
    click("clearQ")
    expect(p.locator(".probe-comparison")).to_have_count(0)
    click("forward")
    click("forward")
    click("forward")
    expect(game.modal.locator(".departure-rule")).to_be_in_viewport()
    expect(game.modal).to_contain_text("不能再改")
    expect(game.modal).to_contain_text("4 个人去 4 座岛")
    expect(game.modal).to_contain_text("留给明早")
    expect(game.modal).not_to_contain_text("XXXX")
    click("close")
    check(game.raw(DRAFT) is not None and not game.records(), "Cancelled voyage still sailed")
    click("forward")
    click("confirm")
    draft = game.records()[0]["draft"]
    check(draft["answers"] == original["answers"] and not draft["probes"], "Probe leaked into answers")
    check("supper" not in draft["answers"] and draft["bread"] == "save", "Bread and taste were conflated")
    click("diary")
    click("origin")
    expect(game.modal.locator(".bread-note")).to_contain_text("留给明早")
    expect(game.modal.locator(".self-page button, .self-page input")).to_have_count(0)
    check(not game.records()[0]["log"], "Reading about my origin must not cause world actions")


def seat_case(game):
    p, click, modal = game.page, game.click, game.modal
    p.emulate_media(reduced_motion="reduce")
    click("new")
    game.field("name").fill("小梧")
    game.field("date").fill("2023-02-06")
    game.field("startMinute").fill("08:20")
    click("color", "coat:6")
    click("forward")

    def part(n, focus):
        click("lifePart", n)
        expect(p.locator(f'[data-a="{focus}"]:focus')).to_be_in_viewport()
        expect(p.locator(f'[data-a="lifePart"][data-v="{n}"]')).to_have_attribute("aria-current", "location")

    def draft():
        return json.loads(game.raw(DRAFT))["data"]

    def position(action, value):
        box = p.locator(f'[data-a="{action}"][data-v="{value}"]').bounding_box()
        return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2

    def place(topic, chair, cancel=False):
        p.mouse.move(*position("seatTopic", topic))
        p.mouse.down()
        p.mouse.move(*position("seatChair", chair), steps=7)
        expect(p.locator(".seat-float")).to_have_count(1)
        if cancel:
            p.keyboard.press("Escape")
            expect(p.locator(".seat-float")).to_have_count(0)
        p.mouse.up()
        expect(p.locator(".seat-float")).to_have_count(0)

    expect(p.locator('[data-a="seatChair"][aria-pressed="true"]')).to_have_count(0)
    expect(p.locator(".seat-act")).to_have_count(0)
    place("unwind", "table")
    expect(p.locator(".seat-act")).to_have_count(2)
    expect(p.locator('[data-a="seatWhen"]')).to_be_in_viewport()
    original = draft()
    check(original["answers"] == {"unwind": 0}, "The cup changed a different part of my day")
    place("reading", "window", cancel=True)
    expect(p.locator('[data-a="seatTopic"][data-v="unwind"]')).to_be_focused()
    check(draft() == original, "Cancelling a drag changed my book or exited the journal")
    place("reading", "window")
    expect(p.locator('.seat-act[data-as="reading"]')).to_have_count(1)
    expect(p.locator('[data-a="seatChair"][data-v="table"]')).to_contain_text("图书馆")
    original = draft()
    check(original["answers"] == {"unwind": 0, "reading": 0}, "Inverted reading scale")
    click("seatSwitch")
    expect(p.locator(".seat-act").first).to_have_attribute("data-as", "unwind")
    click("seatWhen")
    click("seatSleep")
    expect(modal).to_contain_text("小睡")
    click("seatAgain")
    click("seatTest", "window")
    expect(modal.locator(".seat-result [data-side]").last).to_have_attribute("data-side", "window")
    click("seatOther")
    expect(modal.locator(".seat-said")).to_contain_text("青衣")
    expect(modal.locator(".seat-claim, .seat-effect, button small, button p")).to_have_count(0)
    expect(modal.locator(".seat-result [data-side]").last).to_have_attribute("data-side", "table")
    click("seatOther")
    expect(modal.locator(".seat-result [data-side]").last).to_have_attribute("data-side", "window")
    p.keyboard.press("Escape")
    expect(p.locator('[data-a="seatWhen"]')).to_be_focused()
    check(draft() == original, "A rehearsal leaked into the shared past")
    p.keyboard.press("Enter")
    modal.locator('[data-a="seatTest"][data-v="window"]').press("Space")
    modal.locator('[data-a="seatKeep"]').press("Enter")
    check(draft() == dict(original, tiredSeat="window"), "Only the special case should be stored")
    for w, h in [(1920, 1080), (1280, 720), (1366, 768)]:
        p.set_viewport_size({"width": w, "height": h})
        for key in ('.seat-places', '.seat-when', '.seat-act'):
            expect(p.locator(key).first).to_be_in_viewport(ratio=0.98)
    for n, focus in [(1, "interests"), (2, "breadHabit"), (3, "markTry"), (4, "addMemory"), (0, "seatTopic")]:
        part(n, focus)
    click("forward")
    expect(p.locator(".more-scenes")).to_contain_text("2 / 56，含忙完、读完书")
    expect(p.locator(".tired-seat")).to_contain_text("窗边")
    click("reviewQ", 15)
    p.keyboard.press("4")
    expect(p.locator('[data-from="pair-reading"]')).to_be_focused()
    expect(p.locator('[data-pair="seats"]')).to_contain_text("略偏向去图书馆")
    click("editSeats")
    expect(p.locator('[data-a="seatTopic"][data-v="reading"]')).to_contain_text("略偏长桌")
    click("exitDraft")
    p.reload()
    click("draft")
    click("chapter", 1)
    direct_choices(p)
    click("seatWhen")
    click("seatRemove")
    expect(p.locator('[data-a="seatWhen"]')).to_be_focused()
    check(draft() == dict(original, answers={"reading": 3, "unwind": 0}),
          "Removing the exception should keep the ordinary places intact")
    click("seatWhen")
    click("seatTest", "window")
    click("seatKeep")
    d = draft()
    click("forward")
    click("forward")
    click("forward")
    click("forward")
    expect(modal).to_contain_text("有点累")
    click("confirm")
    click("diary")
    click("origin")
    expect(modal.locator(".tired-seat")).to_contain_text("窗边")
    expect(modal.locator(".self-page button, .self-page input")).to_have_count(0)
    save = game.records()[0]
    check(save["draft"] == d and not save["log"], "Departure used a rehearsal instead of my own habits")


def midpoints(game):
    p, click = game.page, game.click
    click("new")
    game.field("name").fill("栖叶")
    click("chapter", 4)
    click("chapter", 2)
    click("group", 1)
    for i in (8, 15):
        click("jumpQ", i)
        p.keyboard.press("3")
    click("chapter", 4)
    habits = p.locator('[data-pair="seats"]')
    expect(habits.locator(".said")).to_have_count(2)
    for i in range(2):
        expect(habits.locator(".said").nth(i)).to_contain_text("两边都行")
    expect(p.locator(".more-scenes")).to_contain_text("2 / 56，含忙完、读完书")
    p.locator(".preferences > summary").click()
    p.locator('[data-axis="social"] summary').click()
    game.field("overrides.social").press("End")
    for i in range(2):
        expect(habits.locator(".said").nth(i)).to_contain_text("两边都行")
    expect(p.locator('[data-axis="social"] [data-a="reviewQ"]')).to_have_count(0)
    habits.locator('[data-a="reviewQ"]').first.click()
    expect(p.locator(".question > small")).to_contain_text("09 / 56")
    expect(p.locator(".answer").nth(2)).to_have_attribute("aria-pressed", "true")
    p.keyboard.press("1")
    expect(habits.locator('[data-a="reviewQ"]').first).to_be_focused()
    expect(habits.locator(".said").first).to_contain_text("去面包店找人聊聊")
    expect(habits.locator(".said").last).to_contain_text("两边都行")
    expect(game.field("overrides.social")).to_have_value("100")
    check(json.loads(game.raw(DRAFT))["data"]["answers"] == dict(unwind=0, reading=2),
          "A correction may not change a second answer")


def bench_origin(game):
    p, click = game.page, game.click
    click("new")
    game.field("name").fill("白桨")
    click("forward")
    btn = p.locator('[data-a="markTry"]')
    expect(btn).to_contain_text("木片拆开后，怎么记住顺序？")
    expect(btn.locator("small")).to_have_count(0)
    click("breadHabit", "warm")
    click("markTry")
    expect(game.modal.locator('[data-a="markApply"]')).to_be_disabled()
    click("markPlace", "paper")
    click("markPiece", "2")
    expect(game.modal.locator(".mark-hint")).to_contain_text("纸上还有图")
    click("markPlace", "edge")
    expect(game.modal.locator(".mark-hint")).to_contain_text("一截红线")
    p.keyboard.press("Escape")
    expect(btn).to_be_focused()
    expect(btn).to_contain_text("木片拆开后，怎么记住顺序？")
    expect(btn.locator("small")).to_have_count(0)
    click("exitDraft")
    old = "self.checkpoint.v4.draft"
    before = game.raw(DRAFT)
    check("marking" not in json.loads(before)["data"], "Trying the slats left a habit")
    p.evaluate("k=>localStorage.removeItem(k)", DRAFT)
    game.set_raw(old, before)
    p.reload()
    click("library")
    click("copyOldDraft", "v4.draft")
    click("confirm")
    click("chapter", 1)
    expect(btn).to_contain_text("木片拆开后，怎么记住顺序？")
    expect(btn.locator("small")).to_have_count(0)
    expect(p.locator('.bread-note [aria-pressed="true"]')).to_contain_text("蘸着汤")
    click("markTry")
    click("markPlace", "edge")
    click("markPiece", 4)
    click("markApply")
    expect(btn).to_contain_text("实物边缘")
    click("markTry")
    click("markClear")
    expect(btn).to_contain_text("木片拆开后，怎么记住顺序？")
    expect(btn.locator("small")).to_have_count(0)
    click("markTry")
    click("markPlace", "paper")
    click("markApply")
    click("exitDraft")
    raw = json.loads(game.raw(DRAFT))["data"]
    check(raw["marking"] == "paper" and raw["bread"] == "warm", "Optional gestures interfered")
    check(game.raw(old) == before, "The source of the copy changed")


def another_boat(game, mark="edge", webgl=False):
    p, click = game.page, game.click
    blank_fixture(game, 211, name="白桨", count=8, startMinute=480, interests=[], marking=mark)
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 90 * 86400)
    click("resume")
    expect(p.locator("#game-day")).to_contain_text("第 91 天")
    click("cinema")
    click("filmFind")
    click("filmIndex", 1)
    click("benchFilms")
    expect(game.modal.locator('[data-a="benchFilm"]')).to_have_count(6)
    click("benchFilm", 4014)
    first = "cut" if mark == "edge" else "paper"
    still = p.locator(".scene-still .shelf-art")
    for i, beat in enumerate([first, "check", "note", first, "check", "show"]):
        if i:
            click("newer")
        expect(p.locator("#cinema")).to_contain_text(f"{i+1} / 6")
        if not webgl:
            expect(still).to_have_attribute("data-beat", beat)
        else:
            expect(p.locator("#isle canvas")).to_be_visible()
            expect(still).to_have_count(0)
        if i == 2:
            click("filmMark")
            expect(p.locator('[data-a="filmMark"]')).to_contain_text("已标记")
            if not webgl:
                p.set_viewport_size({"width": 568, "height": 320})
        click("benchZoom")
        expect(game.modal.locator("svg.shelf-art")).to_have_attribute("data-beat", beat)
        expect(game.modal.locator("figcaption")).to_contain_text("带帆的木舟")
        if i == 3:
            expect(game.modal).to_contain_text("翻开从家里带来的纸")
        if i == 2 and not webgl:
            expect(game.modal.locator(".shelf-art")).to_be_in_viewport(ratio=0.99)
        click("resumeFilm")
        if i == 3 and not webgl:
            p.set_viewport_size({"width": 320, "height": 568})
    click("returnHere")
    check(not game.records()[0]["log"], "Looking at the shelf created an action")
    click("cross")
    click("sail", 2)
    click("places")
    click("go", "工坊")
    site = game.modal.locator(".print")
    expect(site.locator(".shelf-item")).to_be_visible(timeout=20000)
    expect(site).to_contain_text("带帆的木舟·第2辑")
    if mark == "edge":
        expect(site).to_contain_text("一道短线")
    else:
        expect(site).not_to_contain_text("短线")
    for private in ["小屿", "草稿", "旧作", "从家里"]:
        expect(site).not_to_contain_text(private)
    click("close")
    click("diary")
    click("foldBox")
    click("foldBrowse", "own")
    game.modal.locator(".fold-option").filter(has_text="带帆的木舟").click()
    click("foldConfirm")
    sheet = game.modal.locator('.fold-sheet[data-face="display"]')
    expect(sheet.locator(".shelf-item")).to_be_visible()
    picture = sheet.locator(".shelf-item").get_attribute("aria-label")
    click("close")
    click("gameMenu")
    click("leave")
    saved = game.records()[0]
    actions = [e["action"]["type"] for e in saved["log"]]
    check(actions in (["travel", "travel"], ["travel", "stepAway", "travel"])
          and saved["markers"][1] == 11495, f"Travel and viewing got mixed {actions}")
    p.clock.set_fixed_time(EPOCH + 180 * 86400)
    click("resume")
    click("cinema")
    click("peekMarked", 1)
    expect(p.locator("#cinema")).to_contain_text("第 71 天")
    click("benchZoom")
    expect(game.modal.locator(".shelf-art")).to_have_attribute("data-beat", "note")
    expect(game.modal).to_contain_text("搬到桌上")
    click("resumeFilm")
    click("returnHere")
    click("diary")
    click("foldBox")
    click("foldRead")
    expect(sheet.locator(".shelf-item")).to_have_attribute("aria-label", picture)
    expect(sheet).not_to_contain_text("小屿")
    check(saved["log"] == game.records()[0]["log"], "Replaying the mark changed my past")


def meal_draft(game):
    p, click = game.page, game.click
    click("new")
    game.field("name").fill("舒禾")
    game.field("startMinute").fill("18:45")
    click("forward")
    habit = p.locator(".bread-note")
    expect(habit).to_contain_text("晚饭的餐包还剩一角，怎么吃？")
    expect(habit.locator("small")).to_have_count(0)
    expect(habit.locator('[aria-pressed="true"]')).to_have_count(0)
    click("breadHabit", "warm")
    expect(habit.locator('[aria-pressed="true"]')).to_contain_text("蘸着汤")
    click("breadHabit", "warm")
    expect(habit.locator('[aria-pressed="true"]')).to_have_count(0)
    click("breadHabit", "save")
    expect(habit.locator('[aria-pressed="true"]')).to_be_focused()
    click("exitDraft")
    raw = json.loads(game.raw(DRAFT))
    check(raw["data"]["bread"] == "save", "The optional food preference did not survive")
    del raw["data"]["bread"]
    old = "self.checkpoint.v3.draft"
    before = json.dumps(raw, ensure_ascii=False)
    p.evaluate("k=>localStorage.removeItem(k)", DRAFT)
    game.set_raw(old, before)
    p.reload()
    click("library")
    click("copyOldDraft", "v3.draft")
    click("confirm")
    click("chapter", 1)
    expect(habit.locator('[aria-pressed="true"]')).to_have_count(0)
    click("breadHabit", "warm")
    click("exitDraft")
    check(game.raw(old) == before, "An early draft was overwritten")
    check(json.loads(game.raw(DRAFT))["data"]["bread"] == "warm", "Current draft lost its change")


def two_meals(game):
    p, click = game.page, game.click
    blank_fixture(game, 41, name="麦苗", island="夏果岛", date="2024-02-28", startMinute=1020,
                  interests=["烹饪"], answers={"supper": 0}, bread="save")
    click("cross")
    click("sail", 1)
    click("places")
    click("go", "面包店")
    p.clock.set_fixed_time(EPOCH + 51 * 60)
    click("breadTable")
    art = game.modal.locator(".bread-art")
    expect(art).to_have_attribute("data-stage", "serve")
    expect(game.modal).to_contain_text("蔬菜清汤")
    log = lambda: game.records()[0]["log"]
    before = log()
    click("breadPick", "warm")
    expect(game.modal.locator('[data-a="breadDo"]')).to_contain_text("蘸着汤")
    click("breadPick", "save")
    click("close")
    check(log() == before, "Looking at dinner or changing my mind made me eat")
    click("here")
    click("breadTable")
    expect(game.modal.locator('[data-a="breadDo"]')).to_be_disabled()
    click("breadPick", "save")
    game.modal.locator('[data-a="breadDo"]').press("Enter")
    expect(art).to_have_attribute("data-stage", "save")
    check(log()[-1]["action"]["choice"] == "save" and len(log()) == len(before) + 1,
          "Unexpected number of real meals")
    click("myBreadFilm")
    film = p.locator("#cinema")
    expect(film).to_contain_text("1 / 1")
    expect(film.locator('[data-a="newer"]')).to_be_disabled()
    expect(film.locator('[data-a="filmMark"]')).to_have_count(0)
    click("returnHere")
    return_later(game, 8 + 51/60)
    expect(p.locator("#game-day")).to_contain_text("01:51")
    click("breadTable")
    expect(game.modal).to_contain_text("四点")
    expect(game.modal.locator('[data-a="breadDo"]')).to_have_count(0)
    return_later(game, 15)
    click("bag")
    click("breadTable")
    expect(art).to_have_attribute("data-stage", "packed")
    p.add_style_tag(content=":root{font-size:20px!important}")
    click("breadPick", "other")
    expect(game.modal.locator('[data-a="breadDo"]')).to_contain_text("丢掉面包")
    expect(game.modal.locator('[data-a="breadDo"]')).to_be_in_viewport(ratio=0.95)
    expect(game.modal.locator(".meal-options + small, #meal-intent")).to_have_count(0)
    click("breadDo")
    expect(art).to_have_attribute("data-stage", "other")
    expect(game.modal).to_contain_text("热粥")
    click("myBreadFilm")
    expect(film).to_contain_text("1 / 2")
    expect(film).to_contain_text("17:51")
    expect(film).to_contain_text("蔬菜清汤")
    click("newer")
    expect(film).to_contain_text("08:00")
    expect(film).to_contain_text("厨余盒")
    click("backToBread")
    expect(game.modal.locator('[data-a="myBreadFilm"]')).to_be_focused()
    click("close")
    check(len(log()) == len(before) + 2, "Reheating or looking around wrote an extra breakfast")
    click("cinema")
    click("filmFind")
    click("filmIndex", 0)
    click("breadFilms")
    expect(game.modal).not_to_contain_text("2 幕")
    click("breadFilm")
    expect(film).to_contain_text("17:51")
    expect(film).to_contain_text("烤土豆浓汤")
    click("newer")
    expect(film).to_contain_text("住处")
    expect(film).to_contain_text("烤得")
    click("filmMark")
    click("returnHere")
    click("diary")
    expect(game.modal).not_to_contain_text("烤土豆浓汤")
    expect(game.modal).not_to_contain_text("烤得")
    click("close")
    click("bag")
    expect(game.modal.locator('[data-a="breadTable"]')).to_have_count(0)
    return_later(game, 75)
    click("cinema")
    click("peekMarked", 0)
    expect(film).to_contain_text("烤得")
    expect(film).to_contain_text("第 2 天")
    check(len(log()) == len(before) + 2, "Watching someone else wrote an intervention")


def missed_breakfast(game):
    p, click = game.page, game.click
    blank_fixture(game, 12, startMinute=1439)
    click("places")
    click("go", "住处")
    click("breadTable")
    click("breadPick", "save")
    click("breadDo")
    return_later(game, 12)
    click("bag")
    click("breadTable")
    click("breadPick", "milk")
    ready = game.modal.locator('[data-a="breadDo"]')
    expect(ready).to_be_enabled()
    ready.focus()
    before = game.records()[0]["log"]
    p.clock.set_fixed_time(EPOCH + 721 * 60)
    p.keyboard.press("Enter")
    expect(game.modal).to_contain_text("错过早饭")
    expect(ready).to_be_disabled()
    check(before == game.records()[0]["log"], "A noon tick consumed or threw out breakfast")
    return_later(game, 114)
    click("bag")
    click("breadTable")
    click("breadPick", "late")
    click("breadDo")
    expect(game.modal).to_contain_text("厨余桶")
    click("breadTable")
    click("breadPick", "warm")
    click("breadDo")
    expect(game.modal.locator(".bread-art")).to_have_attribute("data-stage", "warm")
    after = game.records()[0]["log"][len(before):]
    check([e["action"]["choice"] for e in after] == ["late", "warm"], "Another action was inserted")
    click("close")
    click("diary")
    click("breadDiary")
    expect(game.modal.locator('[data-a="myBreadFilm"]')).to_have_count(2)
    game.modal.locator('[data-a="myBreadFilm"]').last.click()
    expect(p.locator("#cinema")).to_contain_text("23:59")
    click("newer")
    expect(p.locator("#cinema")).to_contain_text("收拾纸包")
    expect(p.locator("#cinema")).not_to_contain_text("吃早饭")


def sill_window(game):
    p, click = game.page, game.click
    blank_fixture(game)
    click("places")
    click("go", "菜园")
    click("collect")
    click("make")
    click("go", "住处")
    click("window")
    click("tryPot")
    click("tryPot", "3:-1")
    expect(game.modal).to_contain_text("放到晚窗")
    click("tryPot", "3:1")
    click("placePot")
    click("markPot")
    expect(game.modal.locator('[data-a="markPot"]')).to_be_disabled()
    expect(game.modal).to_contain_text("入夜")
    return_later(game, 8)
    click("here")
    click("window")
    expect(game.modal).to_contain_text("高过了")
    click("turnPot")
    click("markPot")
    click("comparePot")
    expect(game.modal.locator(".sill-art")).to_have_count(2)
    expect(game.modal).to_contain_text("刻痕 2 / 8")
    p.select_option("#sill-past", "1")
    expect(game.modal).to_contain_text("刻痕 1 / 8")
    check(p.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Window wider than the screen")
    return_later(game, 72)
    before = game.records()[0]["log"]
    check([e["action"]["type"] for e in before][-4:] == ["placePot", "markPot", "turnPot", "markPot"],
          "Previewing or comparing wrote extra actions")
    click("cinema")
    click("filmFind")
    click("filmIndex", 0)
    click("filmPlant")
    expect(p.locator("#cinema")).to_contain_text("另包了几颗种子")
    expect(p.locator('[data-a="filmWindow"]')).to_have_count(0)
    click("newer")
    click("filmWindow")
    expect(game.modal).to_contain_text("第 1 天")
    expect(game.modal.locator(".sill-art")).to_have_count(1)
    expect(game.modal.locator('[data-a="turnPot"], [data-a="markPot"]')).to_have_count(0)
    click("resumeFilm")
    click("newer")
    expect(p.locator("#cinema")).to_contain_text("转了半圈")
    click("newer")
    expect(p.locator("#cinema")).to_contain_text("留着这道弯")
    click("filmList")
    click("filmFind")
    click("filmIndex", 1)
    expect(game.modal).to_contain_text("菜园里的种子")
    click("filmPlant")
    expect(p.locator("#cinema")).to_contain_text("还是留在菜园种")
    expect(p.locator('[data-a="filmWindow"]')).to_have_count(0)
    click("returnHere")
    check(game.records()[0]["log"] == before, "Watching a decision changed the plant")
    click("here")
    click("window")
    click("takePot")
    click("window")
    click("tryPot")
    click("tryPot", "3:-1")
    click("placePot")
    expect(game.modal).to_contain_text("晚窗上的小苗")
    expect(game.modal).to_contain_text("刻痕 2 / 8")


def first_fair(game):
    p, click = game.page, game.click
    blank_fixture(game, 2545174404, interests=[])
    click("places")
    click("go", "海边")
    click("collect")
    return_later(game, 8)
    click("here")
    expect(game.modal.locator('[data-a="collect"]')).to_have_count(0)
    click("fair", 0)
    save = game.modal.locator('[data-a="fairSave"]')
    expect(save).to_be_disabled()
    click("fairKind", 1)
    click("fairMode", 1)
    expect(save).to_be_disabled()
    click("fairLeft", "local:0")
    share = p.locator("#fair-share")
    expect(share).not_to_be_checked()
    share.check()
    click("fairMode", 0)
    expect(share).not_to_be_checked()
    click("fairMode", 1)
    share.check()
    click("fairSave")
    expect(game.modal).to_contain_text("这页已夹进手记")
    click("fairRemove")
    click("fairConfirmRemove")
    expect(game.modal.locator('[data-a="fairRemove"]')).to_have_count(0)
    click("fairAlbum")
    click("fairPast", 0)
    expect(game.modal).to_contain_text("黑羽毛")
    expect(game.modal.locator(".fair-art")).to_have_count(1)
    # The free walk in WebGL records stepping off the pier. The map places
    # the player at the selected site directly. Both require a real arrival.
    actions = [a["action"]["type"] for a in game.records()[0]["log"]]
    route = ["travel", "collect", "fairPage", "removeFairPrint"]
    check(actions in (route, ["stepAway", *route]), f"Unexpected actions at the fair {actions}")
    return_later(game, 8 + 75 / 60)
    click("here")
    expect(game.modal.locator('[data-a="fair"]')).to_have_count(0)
    click("close")
    click("diary")
    click("fairAlbum")
    click("fairPast", 0)
    expect(game.modal).to_contain_text("翻到背面")
    expect(game.modal).to_contain_text("弯漂木")


def another_fair(game):
    p, click = game.page, game.click
    blank_fixture(game, 6, interests=[])
    return_later(game, 8.5)
    click("here")
    click("openDays")
    click("go", "工坊")
    click("fair")
    click("fairKind", 1)
    click("fairLeft", "table:1")
    click("fairSave")
    expect(game.modal).to_contain_text("夹进手记")
    click("close")
    before = game.records()[0]["log"]
    check(before[-1]["action"]["source"] == "table" and not before[-1]["action"]["share"],
          "Public reference was not preserved privately")
    click("cinema")
    click("filmFind")
    click("filmIndex", 0)
    click("fairFilm")
    click("fairZoom")
    expect(game.modal.locator(".fair-art")).to_have_count(1)
    expect(game.modal.locator('[data-a="fairSave"], [data-a="fairRemove"]')).to_have_count(0)
    click("resumeFilm")
    click("returnHere")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")
    check(game.records()[0]["log"] == before, "Watching a page changed the timeline")
    return_later(game, 32.75)
    click("cross")
    click("openDays")
    appointment = game.modal.locator(".appointment").first
    if appointment.locator('[data-a="sail"]').count():
        appointment.locator('[data-a="sail"]').click()
        click("cross")
        click("openDays")
    appointment.locator('[data-a="go"]').click()
    click("fair")
    click("fairKind", 1)
    click("fairMode", 1)
    click("fairLeft", "mine:0")
    click("fairSave")
    expect(game.modal).to_contain_text("夹进手记")
    click("fairAlbum")
    expect(game.modal.locator('[data-a="fairPast"]')).to_have_count(2)
    p.locator("#fair-filter").select_option("电台")
    expect(game.modal.locator('[data-a="fairPast"]')).to_have_count(1)
    click("fairPast")
    expect(game.modal).to_contain_text("上一次 · 工坊")
    expect(game.modal).to_contain_text("宽藤条")
    expect(game.modal).to_contain_text("风声纸带")
    check(game.records()[0]["log"][-1]["action"]["source"] == "mine",
          "Reuse relied on the anonymous mark instead of my own work")


def rest_after_work(game):
    """Keep the sample's fictional history and habits, use a fixed arrival for both paths."""
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    data["seed"] = 0
    data["draft"].update(date="2023-01-03", startMinute=500, count=3)
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False))
    p.reload()
    click("resume")
    click("places")
    click("go", "工坊")
    click("collect")
    click("bag")
    click("item")
    click("make")
    click("breakPick")
    expect(game.modal).to_contain_text("长桌边")
    expect(game.modal.locator(".seat-options h3 + button")).to_have_count(2)
    expect(game.modal.locator(".seat-options small")).to_have_count(0)
    expect(game.modal.locator("time")).to_be_visible()
    click("close")
    click("cross")
    click("sail", 1)
    click("here")
    click("seek")
    click("close")
    click("diary")
    click("breakDiary")
    click("breakPick")
    expect(game.modal).to_contain_text("先乘船回")
    click("sail", 0)
    click("places")
    click("go", "住处")
    expect(game.modal.locator('[data-a="breakPreview"]')).to_be_visible(timeout=30000)
    before = game.records()[0]["log"]
    click("breakPreview")
    expect(game.modal).to_contain_text("只写进自己的手记")
    check(game.records()[0]["log"] == before, "Preview committed a seat")
    click("sitDown")
    expect(game.modal).to_contain_text("窗边安静")
    click("myBreakFilm")
    expect(p.locator("#cinema")).to_contain_text("回看那天的我")
    expect(p.locator("#cinema [data-a='filmMark']")).to_have_count(0)
    click("backToBreak")
    log = game.records()[0]["log"]
    check(len(log) == len(before) + 1 and log[-1]["action"]["type"] == "sitDown",
          "A private note should not include a letter or a watch entry")


def ask_after_work(game):
    p, click = game.page, game.click
    rest_after_work(game)
    click("breakRecipients")
    click("breakDraft", 0)
    wording = game.modal.locator(".letter-proof p").inner_text()
    expect(game.modal).to_contain_text("愿意写两句给我吗")
    expect(game.modal).to_contain_text("对方可以不答")
    click("breakSend", 0)
    expect(game.modal).to_contain_text(wording)
    expect(game.modal.locator("time")).to_contain_text("等到")
    expect(game.modal).not_to_contain_text("对方可以不答")
    before = game.records()[0]["log"]
    check(before[-1]["action"]["type"] == "askBreak", "Missing optional question")
    return_later(game, 12)
    click("contacts")
    click("person", 0)
    click("breakThread")
    expect(game.modal).to_contain_text("这回我们选得不一样")
    expect(game.modal).to_contain_text("我坐到长桌边")
    expect(game.modal).not_to_contain_text("面包店")
    click("close")
    click("cinema")
    click("filmIndex", 0)
    click("breakFilm")
    expect(p.locator("#cinema")).to_contain_text("面包店")
    expect(p.locator("#cinema")).to_contain_text("想遇到人")
    click("filmMark")
    click("returnHere")
    click("gameMenu")
    saved = json.loads(game.backup("backup"))
    check(saved["log"] == before and saved["markers"][0] is not None,
          "A bookmarked rest must not add to the player's knowledge")
    return_later(game, 96)
    click("diary")
    click("breakDiary")
    click("breakPast")
    click("breakThread")
    expect(game.modal).to_contain_text(wording)
    expect(game.modal).to_contain_text("挑了个靠门的座位")


def reply_after_work(game):
    p, click = game.page, game.click
    rest_after_work(game)
    click("close")
    click("contacts")
    click("person", 0)
    click("letter", 0)
    p.fill("#letter", "我做了枚书签，给你捎个好。")
    click("send")
    return_later(game, 38)
    click("contacts")
    click("person", 0)
    click("breakThread")
    expect(game.modal).to_contain_text("愿意写两句给我吗")
    expect(game.modal.locator('[data-a="breakDraft"]')).to_have_count(0)
    before = game.records()[0]["log"]
    click("breakClose")
    expect(game.modal).to_contain_text("不会替你回信")
    click("breakThread")
    click("breakDecline")
    expect(game.modal).to_contain_text("那一刻留给自己")
    click("breakThread")
    check(game.records()[0]["log"] == before, "Previewing a decline sent a message")
    click("close")
    click("places")
    click("go", "工坊")
    click("collect")
    click("bag")
    click("item")
    click("make")
    click("places")
    click("go", "面包店")
    click("breakPreview")
    click("sitDown")
    click("breakRecipients")
    expect(game.modal).to_contain_text("答复对方的问句")
    click("breakDraft", 0)
    wording = game.modal.locator(".letter-proof p").inner_text()
    expect(game.modal).to_contain_text("这回刚好一样")
    click("breakSend", 0)
    expect(game.modal).to_contain_text(wording)
    check(game.records()[0]["log"][-1]["action"]["type"] == "answerBreak", "Answer not recorded")
    return_later(game, 96)
    click("diary")
    click("breakDiary")
    click("breakThreads")
    click("breakThread", 0)
    expect(game.modal).to_contain_text(wording)
    click("breakDiary")
    click("breakPast")
    click("myBreakFilm")
    expect(p.locator("#cinema")).to_contain_text("面包店")
    click("older")
    expect(p.locator("#cinema")).to_contain_text("窗边")
    click("backToBreak")
    expect(game.modal).to_contain_text("窗边的片刻")


def pier_tickets(game, customize):
    """Separate corrections, aliases and the initial opportunity attached to one island."""
    p, click, field = game.page, game.click, game.field
    draft = lambda: json.loads(game.raw(DRAFT))["data"]
    cards = p.locator(".trip-ticket")
    def pick(number):
        return game.modal.locator(f'[data-pick="{number}"]')
    def has_choice(enabled):
        expect(p.locator('[data-a="auto"]')).to_have_attribute("aria-pressed", str(not enabled).lower())
        expect(p.locator('[data-a="custom"]')).to_have_attribute("aria-pressed", str(enabled).lower())
        check(draft()["custom"] == enabled, "Rechecking changed who decides which opportunities are available")
    click("new")
    field("name").fill("楠木")
    field("date").fill("2023-06-01")
    field("startMinute").fill("08:20")
    click("chapter", 5)
    click("count", 2)
    before = draft()
    has_choice(False)
    expect(p.locator(".trip-names input").first).not_to_be_visible()
    field("island").fill(" 南栖 ")
    click("forward")
    has_choice(False)
    expect(p.locator("#trip-issue")).to_contain_text("我的起点岛和第 1 位自己的落脚处")
    expect(field("island")).to_be_focused()
    expect(p.locator("#notice")).not_to_have_class("show")
    expect(p.locator("[aria-invalid=true]")).to_have_count(2)
    field("island").fill("桐屿")
    expect(p.locator("#notice")).not_to_have_class("show")
    expect(p.locator("[aria-invalid=true]")).to_have_count(0)
    field("branches.1.name").fill("  ")
    click("forward")
    has_choice(False)
    expect(field("branches.1.name")).to_be_focused()
    expect(p.locator("#trip-issue")).to_contain_text("请补上第 2 位自己的称呼")
    field("branches.1.name").fill("小<&>溪")
    field("branches.1.island").fill("海松屿")
    click("custom")
    has_choice(True)
    expect(cards).to_have_count(2)
    expect(cards.nth(1)).to_contain_text("小<&>溪")
    expect(cards.nth(1)).to_contain_text("海松屿")
    saved = game.raw(DRAFT)
    click("tryTicket", 0)
    expect(game.modal.locator("[data-pick]")).to_have_count(8)
    expect(game.modal.locator("[data-carry]")).to_be_disabled()
    pick(2).click()
    expect(pick(2)).to_have_attribute("aria-pressed", "true")
    p.keyboard.press("Escape")
    expect(game.modal).to_have_count(0)
    check(game.raw(DRAFT) == saved, "A preview changed the saved draft")
    expect(cards.nth(0)).to_contain_text("修的小船")
    for i in [0, 1]:
        click("tryTicket", i)
        if i:
            expect(pick(2)).to_contain_text("和南栖一样")
        pick(2).press("Space")
        game.modal.locator("[data-carry]").press("Enter")
        expect(cards.nth(i)).to_be_focused()
        expect(cards.nth(i)).to_contain_text("旧烤炉")
        if not i:
            expect(cards.nth(1)).to_contain_text("菜园")
    expect(cards.first).to_contain_text("和海松屿一样")
    field("branches.1.island").fill("岛<&>")
    expect(cards.first).to_contain_text("和岛<&>一样")
    click("count", 8)
    expect(cards).to_have_count(8)
    expect(cards.nth(2)).to_contain_text("另有 2 座岛也有")
    check(draft()["branches"][2:] == before["branches"][2:], "Edited inactive opportunities")
    # In WebKit, changing the ticket label on blur used to swallow the
    # first tap on its text. Reproduce from an actual focused input.
    field("branches.7.name").fill("ABCDEFGHIJKLMNO7")
    field("branches.7.island").fill("KM1234567897")
    cards.last.locator("small").click()
    expect(game.modal).to_contain_text("KM1234567897")
    click("close")
    expect(cards.last).to_be_focused()
    click("count", 2)
    click("auto")
    has_choice(False)
    expect(cards).to_have_count(0)
    expect(p.locator(".trip-names summary")).to_contain_text("已改动")
    saved = game.raw(DRAFT)
    click("exitDraft")
    click("draft")
    click("chapter", 5)
    has_choice(False)
    check(draft() == json.loads(saved)["data"], "Reopening changed edits or pending tickets")
    expect(cards).to_have_count(0)
    expect(p.locator(".trip-names summary")).to_contain_text("已改动")
    if customize:
        click("custom")
        has_choice(True)
        expect(cards).to_contain_text(["旧烤炉", "旧烤炉"])
    click("forward")
    expect(p.locator("#departure-paper .ink-board")).to_be_visible()
    click("forward")
    if customize:
        expect(game.modal.locator(".launch-list li")).to_contain_text(["旧烤炉", "旧烤炉"])
        expect(game.modal).to_contain_text("小<&>溪")
    else:
        expect(game.modal.locator(".launch-list")).to_have_count(0)
        expect(game.modal).not_to_contain_text("旧烤炉")
        expect(game.modal).not_to_contain_text("阿澜")
        game.modal.locator(".trip-edits summary").click()
        expect(game.modal).to_contain_text("小<&>溪")
        expect(game.modal).to_contain_text("岛<&>")
        expect(game.modal).not_to_contain_text("南栖")
    expect(game.modal).not_to_contain_text("KM1234567897")
    click("confirm")
    check(game.raw(DRAFT) is None, "Unexpected extra departure draft")
    r = game.records()[0]
    check(r["draft"]["custom"] == customize and not r["log"], "Sealed the wrong voyage")
    check(r["draft"]["branches"][1]["name"] == "小<&>溪", "Lost a separate name edit")
    click("contacts")
    expect(game.modal).to_contain_text("没有通信地址")
    expect(game.modal).not_to_contain_text("小<&>溪")


def passing_faces(game):
    p, click = game.page, game.click
    p.emulate_media(reduced_motion="reduce")
    blank_fixture(game, 7, name="远灯", startMinute=500, interests=[],
                  answers=dict(walk=0, thought=0, poster=1, unwind=4))
    click("cross")
    click("sail", 1)
    click("here")
    click("person", 0)
    expect(game.modal).to_contain_text("可能互换署名卡")
    click("hello")
    touch = game.modal.locator('[data-gesture="nod"]')
    expect(touch).to_contain_text("海蓝外套")
    expect(touch).to_contain_text("点了点头")
    expect(game.modal).not_to_contain_text("阿澜")
    expect(game.modal.locator('[data-a="person"]')).to_have_count(0)
    check(touch.locator(".bow-head").count() == 2, "Both hair and face have to move together")
    check(touch.locator(".bow-head").first.evaluate("el=>getComputedStyle(el).animationName") == "none",
          "Nods respect reduced motion")
    click("close")
    click("here")
    expect(game.modal.locator(".near-self")).to_contain_text("见过的身影")
    click("person", 0)
    expect(game.modal).to_contain_text("点过头，还没交谈")
    expect(game.modal.locator('[data-a="letter"]')).to_have_count(0)
    click("close")
    click("contacts")
    expect(game.modal).to_contain_text("目前还没有通信地址")
    click("close")
    click("diary")
    expect(game.modal).to_contain_text("海蓝外套")
    expect(game.modal).not_to_contain_text("阿澜")
    return_later(game, 26)
    click("here")
    expect(game.modal.locator(".near-self").first).to_contain_text("见过的身影")
    click("person", 0)
    click("hello")
    expect(game.modal.locator('[data-gesture="smile"]')).to_contain_text("又碰见了阿澜")
    expect(game.modal).to_contain_text("我们交换了署名卡")
    click("person", 0)
    expect(game.modal).to_contain_text("第 1 天 · 08:20 第一次见面")
    log = game.records()[0]["log"]
    check([a["action"]["type"] for a in log] == ["travel", "greet", "greet"] and log[-1]["min"] == 1560,
          "Only the two greetings were performed")


def two_coats(game):
    p, click = game.page, game.click
    blank_fixture(game, 202, name="木桥", startMinute=500, interests=["绘画"], custom=True)
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    for branch in data["draft"]["branches"]:
        branch["opportunity"] = "灯塔留有一盒底片"
    game.set_raw(SLOT + data["id"], json.dumps(data, ensure_ascii=False))
    p.reload()
    click("resume")
    click("places")
    click("go", "海边")
    click("collect")
    click("bag")
    game.modal.locator('[data-a="item"]').filter(has_text="白贝壳").click()
    click("make")
    return_later(game, 394 / 60)
    click("here")
    strangers = game.modal.locator(".near-self")
    expect(strangers).to_have_count(2)
    expect(strangers).to_contain_text(["海蓝外套", "莓红外套"])
    for i in range(2):
        expect(strangers.nth(i)).to_contain_text("沿海滩捡拾漂流物")
        check(strangers.nth(i).evaluate("el=>el.scrollWidth<=el.clientWidth+1"), "Coat name beyond edge")
    for name in ["阿澜", "小屿"]:
        expect(game.modal).not_to_contain_text(name)
    click("person", 1)
    expect(game.modal).not_to_contain_text("小屿")
    click("hello")
    expect(game.modal).to_contain_text("头一回见到小屿")
    expect(game.modal).not_to_contain_text("阿澜")
    click("close")
    click("here")
    expect(strangers).to_contain_text(["陌生的自己", "小屿"])
    strangers.nth(1).focus()
    p.clock.set_fixed_time(EPOCH + 452 * 60)
    expect(strangers).to_have_count(1, timeout=6500)
    expect(strangers.first).to_contain_text("小屿")
    expect(strangers.first).to_be_focused()
    p.clock.set_fixed_time(EPOCH + 460 * 60)
    expect(strangers).to_have_count(0, timeout=6500)
    expect(game.modal.locator('[data-a="close"]').first).to_be_focused()
    return_later(game, 7 * 24)
    click("contacts")
    expect(game.modal).to_contain_text("小屿")
    expect(game.modal).not_to_contain_text("阿澜")
    click("person", 1)
    expect(game.modal).to_contain_text("第 4 天 · 07:28")
    expect(game.modal).to_contain_text("第 5 天 · 12:31")
    # Walking off the pier in 3D records one step before reaching the
    # beach. On the paper map, travel is one move. Neither adds a later action.
    moves = [(a["min"], a["action"]) for a in game.records()[0]["log"]]
    if moves and moves[0][1]["type"] == "stepAway":
        check(moves.pop(0)[0] == 0, "Walked off the pier at a later time")
    check(moves == [(0, dict(type="travel", place="海边")), (0, dict(type="collect")),
                    (0, dict(type="make", item=2)), (394, dict(type="greet", target=1))],
          f"Unexpected movement, correspondence or agreement {moves}")


def pier_letters(game, mode):
    p, click = game.page, game.click
    blank_fixture(game, 1 if mode == "cross" else 2, startMinute=600, interests=[],
                  overrides=dict(social=85, empathy=65, autonomy=15))
    click("cross")
    click("sail", 1)
    click("here")
    click("seek")
    expect(game.modal).to_contain_text("尚未见面")
    click("person", 0)
    expect(game.modal.locator('[data-a="hello"]')).to_contain_text("打个招呼")
    if mode == "cross":
        click("hello")
        expect(game.modal).to_contain_text("原来你也是")
        expect(game.modal).not_to_contain_text("终于")
    click("close")
    click("cross")
    click("sail", 0)
    def post(minute, line):
        return_later(game, minute / 60)
        click("contacts")
        click("person", 0)
        click("letter", 0)
        p.fill("#letter", line)
        click("send")
    original = "刚刚路过你的码头。<b>云影</b>"
    newest = "刚才捡到一段绳子。收到不用回信。"
    if mode == "cross":
        post(415, newest)
        return_later(game, 416 / 60)
    else:
        post(4, original)
        post(9, newest)
        return_later(game, 14 / 60)
    prior = game.records()[0]["log"]
    click("contacts")
    click("person", 0)
    row = game.modal.locator(".entry").first
    pair = game.modal.locator(".letter-pair")
    row.scroll_into_view_if_needed()
    if mode == "cross":
        expect(row.locator("b").first).to_have_text("主动来信")
        expect(row).to_contain_text("两行的明信片")
        expect(pair).to_have_count(0)
    else:
        expect(row.locator("b").first).to_have_text("回信")
        expect(pair).to_have_count(1)
        pair.locator("summary").focus()
        p.keyboard.press("Enter")
        expect(pair.locator("p")).to_be_visible()
        expect(pair).to_contain_text(original)
        expect(pair).not_to_contain_text(newest)
        expect(pair.locator("b")).to_have_count(0)
        expect(pair).to_contain_text("10:04")
        check(pair.evaluate('node=>node.scrollWidth<=node.clientWidth+1'), "Original runs off the page")
        pair.scroll_into_view_if_needed()
    expect(game.modal).not_to_contain_text("已读")
    check(game.records()[0]["log"] == prior, "Unfolding a letter changed the world")


def address_limits(game):
    p, click = game.page, game.click
    blank_fixture(game, 0, startMinute=510)
    click("cross")
    click("sail", 1)
    click("here")
    click("seek")
    click("close")
    click("contacts")
    click("person", 0)
    click("letter", 0)
    p.fill("#letter", "她说：“不要再邀约。”我只是想说一声谢谢。")
    expect(p.locator("#mail-effect")).to_contain_text("收信安排不变")
    p.fill("#letter", "今天想和你说句话，收到不用回信。")
    expect(p.locator("#mail-effect")).to_contain_text("这一封不用回")
    expect(p.locator("#mail-effect")).not_to_contain_text("停收")
    p.fill("#letter", "她说，收到不用回信。")
    expect(p.locator("#mail-effect")).to_contain_text("收信安排不变")
    p.fill("#letter", "我来问候。请不要再邀约。")
    expect(p.locator("#mail-effect")).to_contain_text("邀约停收，等我恢复")
    click("send")
    click("contacts")
    click("person", 0)
    click("address")
    rules = game.modal.locator(".post-rule")
    expect(rules.first).to_contain_text("正常接收")
    expect(rules.last).to_contain_text("等我恢复")
    prior = game.records()[0]["log"]
    click("addressPlan", "0:mail:week")
    click("address")
    check(game.records()[0]["log"] == prior, "Opening a preview changed the address")
    click("addressPlan", "0:mail:week")
    click("addressSet", "0:mail:week")
    expect(rules.first).to_contain_text("第 8 天")
    expect(rules.last).to_contain_text("等我恢复")
    check(rules.first.evaluate("s => s.scrollWidth <= s.clientWidth + 1"), "Address actions overflow")
    return_later(game, 192)
    click("contacts")
    click("person", 0)
    click("address")
    expect(rules.first).to_contain_text("正常接收")
    expect(rules.last).to_contain_text("等我恢复")
    click("addressPlan", "0:visit:open")
    click("addressSet", "0:visit:open")
    expect(rules.last).to_contain_text("正常接收")
    current = game.records()[0]["log"]
    check([e["action"]["channel"] for e in current[len(prior):]] == ["mail", "visit"],
          "Channel-specific preferences were lost or generated other actions")


def stale_appointment(game):
    # Hold the same pending card on screen across several days in a suspended tab.
    p, click = game.page, game.click
    click("sample")
    click("confirm")
    click("gameMenu")
    click("leave")
    record = game.records()[0]
    record["draft"].update(date="2023-01-03", overrides={"social": 85, "empathy": 65, "autonomy": 15})
    record["seed"] = 0
    before = [{"min": 0, "action": a} for a in (
        {"type": "travel", "island": "南栖"}, {"type": "greet", "target": 0},
        {"type": "travel", "island": "白鹭屿"})]
    record["log"] = before
    first, next_invite = 1510, 14550
    key = SLOT + record["id"]
    for a in ("accept", "decline"):
        p.goto(SITE)
        p.clock.set_fixed_time(EPOCH + 60 * first)
        game.set_raw(key, json.dumps(record, ensure_ascii=False))
        p.goto(NEXT)
        click("resume")
        click("contacts")
        expect(game.modal.locator(".appointment").first).to_contain_text("面包店")
        p.clock.set_fixed_time(EPOCH + 60 * next_invite)
        click(a)
        expect(game.modal).to_contain_text("约定有了变化")
        expect(game.modal.locator("[data-a='accept'], [data-a='decline']")).to_have_count(0)
        check(game.records()[0]["log"] == before, "Answered a different invitation from a stale card")
        click("contacts")
        expect(game.modal.locator(".appointment").first).to_contain_text("图书馆")
        click(a)
        check(game.records()[0]["log"][-1]["action"]["type"] == a, "Fresh card failed")
    # Re-open the original profile to test a trip that has expired.
    p.goto(SITE)
    p.clock.set_fixed_time(EPOCH + 60 * first)
    game.set_raw(key, json.dumps(record, ensure_ascii=False))
    p.goto(NEXT)
    click("resume")
    click("contacts")
    click("accept")
    click("contacts")
    agreed = game.records()[0]["log"]
    p.clock.set_fixed_time(EPOCH + 60 * next_invite)
    click("toDate")
    expect(game.modal).to_contain_text("没有动身")
    check(game.records()[0]["log"] == agreed, "A stale destination caused travel")


def overlapping_visits(game):
    p, click = game.page, game.click
    blank_fixture(game, 7, startMinute=390, count=3, interests=[])
    click("gameMenu")
    click("leave")
    old = game.records()[0]
    old.update(rules="isles-distance-10", min=170, last=(EPOCH + 170 * 60) * 1000)
    key = SLOT + old["id"]
    for target, island in enumerate(("南栖", "望潮岛")):
        for a in [dict(type="travel", island=island), dict(type="seek"),
                  dict(type="invite", island="白鹭屿", place="灯塔", at=180, target=target)]:
            old["log"].append(dict(min=0, action=a))
    p.goto(SITE)
    raw = json.dumps(old, ensure_ascii=False)
    game.set_raw(key, raw)
    p.clock.set_fixed_time(EPOCH + 170 * 60)
    p.goto(NEXT)
    click("historical", old["id"])
    click("confirm")
    expect(p.locator("#game-day")).to_contain_text("09:20")
    click("contacts")
    expect(game.modal.locator(".overlap-note")).to_have_count(2)
    click("toDate")
    expect(game.modal).to_contain_text("灯塔", timeout=20000)
    click("close")
    click("contacts")
    p.clock.set_fixed_time(EPOCH + 180 * 60)
    joins = game.modal.locator('[data-a="joinVisit"]')
    expect(joins).to_have_count(2, timeout=10000)
    joins.filter(has_text="小屿").click()
    expect(game.modal.locator(".current-paper")).to_contain_text("见到了小屿")
    click("contacts")
    expect(joins).to_have_count(0)
    expect(game.modal.locator(".overlap-note")).to_contain_text("道别")
    click("seeVisit")
    click("goodbye")
    click("contacts")
    expect(joins).to_have_count(1)
    click("joinVisit")
    expect(game.modal.locator(".current-paper")).to_contain_text("见到了阿澜")
    click("goodbye")
    return_later(game, 5)
    click("diary")
    click("meetings")
    expect(game.modal.locator("[data-memory]")).to_have_count(2)
    expect(game.modal.locator(".meet-art")).to_have_count(1)
    new = next(r for r in game.records() if r["id"] != old["id"])
    visits = [e["action"]["target"] for e in new["log"] if e["action"]["type"] == "joinVisit"]
    check(visits == [1, 0], "An inherited overlap picked the first name automatically")
    check(game.raw(key) == raw, "Continuing an overlapping schedule modified the old record")


def withdraw_invite(game):
    p, click = game.page, game.click
    blank_fixture(game, 7, startMinute=390, count=3, interests=[])
    click("cross")
    click("sail", 1)
    click("here")
    click("seek")
    click("close")
    click("contacts")
    click("person", 0)
    click("invite")
    p.select_option("#a-place", label="灯塔")
    p.select_option("#a-time", "180")
    click("offer")
    click("contacts")
    click("cancelPlan")
    click("cancelDate")
    expect(game.modal.locator(".entry").first).to_contain_text("已收回")
    expect(game.modal.locator(".entry").first).to_contain_text("09:30")
    click("contacts")
    expect(game.modal.locator('[data-a="person"]').first).to_contain_text("已收回")
    expect(game.modal.locator("[data-slip]")).to_have_count(0)
    log = game.records()[0]["log"]
    check(log[-1]["action"]["type"] == "callOff", "No withdrawal was recorded")
    return_later(game, 14)
    click("contacts")
    expect(game.modal.locator('[data-a="person"]').first).to_contain_text("已收回")
    click("person", 0)
    expect(game.modal.locator(".entry").first).to_contain_text("已收回")
    check(game.records()[0]["log"] == log, "A withdrawn invitation was delivered on resume")


def shown_gesture(page, pose):
    if page.locator(".game.use-map").count():
        expect(page.locator(f'#isle .meet-art[data-pose="{pose}"]')).to_be_visible()


def arrange_visit(game):
    p, click = game.page, game.click
    blank_fixture(game, 7, startMinute=390, count=3, interests=[])
    click("cross")
    click("sail", 1)
    click("here")
    click("seek")
    click("close")
    click("contacts")
    click("person", 0)
    click("invite")
    p.select_option("#a-island", label="白鹭屿")
    p.select_option("#a-place", label="灯塔")
    p.select_option("#a-time", "custom")
    p.select_option("#a-day", "0")
    p.fill("#a-clock", "09:30")
    expect(p.locator("#a-check")).to_contain_text("09:30")
    click("offer")
    click("contacts")
    expect(game.modal).to_contain_text("已寄出，等答复")
    click("cancelPlan")
    expect(game.modal).to_contain_text("确认收回")
    before = game.records()[0]["log"]
    check(before[-1]["action"]["at"] == 180, "Saved a different time")
    p.clock.set_fixed_time(EPOCH + 150 * 60)
    click("cancelDate")
    expect(game.modal).to_contain_text("约定有了变化")
    check(game.records()[0]["log"] == before, "A withdrawal cancelled a later agreement")
    click("contacts")
    click("toDate")
    expect(game.modal).to_contain_text("灯塔", timeout=20000)
    click("close")
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 174 * 60)
    click("resume")
    expect(p.locator("#first-steps")).to_contain_text("查看约定")
    click("contacts")
    expect(game.modal).to_contain_text("我已经在这里")
    expect(game.modal.locator('[data-a="toDate"]')).to_have_count(0)
    click("close")
    settled = game.records()[0]["log"]
    p.clock.set_fixed_time(EPOCH + 180 * 60)
    expect(p.locator("#first-steps")).to_contain_text("见到了阿澜", timeout=10000)
    p.locator('#first-steps [data-a="person"]').click()
    expect(game.modal.locator('[data-a="hello"]')).to_have_count(0)
    expect(game.modal).to_contain_text("点了点头")
    expect(game.modal.locator('.current-paper .meet-art[data-pose="nod"]')).to_have_count(1)
    check(game.records()[0]["log"] == settled, "Meeting without input produced a player action")
    click("goodbye")
    click("diary")
    click("meetings")
    expect(game.modal.locator('.meet-art[data-pose="nod"]')).to_be_visible()
    click("myMeetingFilm")
    expect(p.locator("#cinema")).to_contain_text("如约相见")
    shown_gesture(p, "nod")
    click("newer")
    expect(p.locator("#cinema")).to_contain_text("挥手道别")
    shown_gesture(p, "bye")
    click("backToMeet")
    expect(game.modal.locator('[data-a="myMeetingFilm"]')).to_be_focused()
    log = game.records()[0]["log"]
    check(log[:-1] == settled and log[-1]["action"]["type"] == "goodbye", "Replaying a meeting changed it")


def come_to_library(game):
    p, click = game.page, game.click
    start = introduction_fixture(game, 38, 4743)
    click("contacts")
    expect(game.modal.locator(".date-subject")).to_contain_text("潮水退去之后")
    game.modal.locator('[data-a="accept"][data-v^="pending:1:"]').click()
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 6390 * 60)
    click("resume")
    click("contacts")
    click("toDate")
    expect(game.modal).to_contain_text("和小屿见面", timeout=20000)
    click("seeVisit")
    expect(game.modal.locator(".current-paper")).to_contain_text("点了点头")
    return start


def talking_in_person(game):
    p, click = game.page, game.click
    start = come_to_library(game)
    before = game.records()[0]["log"]
    # A 3D walk crosses the pier boundary before the library. The paper
    # map travels directly. Neither route may create a speech or a reply.
    walked = ["stepAway"] if p.locator("#isle canvas").count() else []
    check([e["action"]["type"] for e in before[start:]] == ["accept", "travel", *walked, "travel"],
          "Meeting committed a choice on arrival")
    click("talkSheet")
    expect(game.modal.locator('[data-a="talkPreview"]')).to_have_count(3)
    expect(game.modal).not_to_contain_text("删掉")
    game.modal.locator('[data-a="talkPreview"][data-v*=":imagine:"]').press("Enter")
    expect(game.modal).to_contain_text("脚印")
    click("person")
    click("talkSheet")
    game.modal.locator('[data-a="talkPreview"][data-v*=":differ:"]').click()
    expect(game.modal).to_contain_text("水退后")
    click("talkSheet")
    click("talkPreview")
    expect(game.modal).to_contain_text("哪一步你印象最深")
    check(game.records()[0]["log"] == before, "Preparing a sentence spoke it out loud")
    p.set_viewport_size({"width": 568, "height": 320})
    game.modal.locator('[data-a="speak"]').press("Enter")
    expect(game.modal).to_contain_text("删掉三行多余的解释")
    p.set_viewport_size({"width": 320, "height": 568})
    expect(game.modal.locator('.meet-art[data-pose="tell"]')).to_be_visible()
    answer = game.records()[0]["log"][-1]["action"]
    check(answer["type"] == "speak" and answer["target"] == 1 and answer["paper"] == 150 and
          answer["voice"] == "ask" and answer["clip"] == answer["page"] == 0, "Wrong words")
    click("person")
    expect(game.modal.locator(".current-paper")).to_contain_text("删掉三行多余的解释")
    expect(game.modal.locator('[data-a="talkSheet"]')).to_have_count(0)
    click("goodbye")
    p.reload()
    click("resume")
    click("diary")
    click("meetings")
    click("myMeetingFilm")
    expect(p.locator("#cinema")).to_contain_text("1 / 4")
    shown_gesture(p, "nod")
    for pose, words in [("ask", "哪一步你印象最深"), ("tell", "三行多余的解释"), ("bye", "挥手道别")]:
        click("newer")
        expect(p.locator("#cinema")).to_contain_text(words)
        shown_gesture(p, pose)
    click("backToMeet")
    expect(game.modal.locator('[data-a="myMeetingFilm"]')).to_be_focused()
    check([e["action"]["type"] for e in game.records()[0]["log"][len(before):]] == ["speak", "goodbye"],
          "Loading or replaying the talk changed the conversation")


def meeting_again(game, expired=False):
    p, click = game.page, game.click
    reunion = 136020  # The library visit belongs to the previous edition.
    start = introduction_fixture(game, 38, reunion)
    click("cross")
    click("sail", 2)
    click("here")
    click("pages")
    game.modal.locator('[data-a="readPage"]').filter(has_text="《潮水退去之后》").click()
    click("clipPlan")
    click("copyLine")
    click("close")
    click("places")
    click("go", "电台")
    click("person", 1)
    expect(game.modal.locator('[data-a="talkSheet"]')).to_have_count(0)
    click("hello", 1)
    click("talkSheet")
    expect(game.modal).to_contain_text("从前的约纸")
    expect(game.modal.locator('[data-a="talkPreview"]')).to_have_count(5)
    game.modal.locator('[data-a="talkPreview"][data-v*=":contrast:"]').click()
    expect(game.modal).to_contain_text("水退后")
    click("talkSheet")
    click("talkPreview")
    expect(game.modal).to_contain_text("同一扇门前")
    expect(game.modal).not_to_contain_text("删去过渡")
    before = game.records()[0]["log"]
    actions = [e["action"] for e in before[start:]]
    walked = ["stepAway"] if p.locator("#isle canvas").count() else []
    check([a["type"] for a in actions] == ["travel", "readPage", "copyLine", *walked, "travel", "greet"],
          "Handled the old unsigned invitation as a signature")
    if expired:
        game.modal.locator('[data-a="speak"]').focus()
        p.clock.set_fixed_time(EPOCH + (reunion + 5) * 60)
        expect(game.modal).to_contain_text("我还没有开口", timeout=10000)
        expect(game.modal.locator('[data-a="speak"]')).to_have_count(0)
        expect(game.modal.locator(".talk-fold")).to_be_focused()
        p.keyboard.press("Enter")
        check(game.records()[0]["log"] == before, "Pressed a stale draft")
        return
    click("speak")
    expect(game.modal).to_contain_text("删去过渡")
    click("myMeetingFilm")
    expect(p.locator("#cinema")).to_contain_text("1 / 2")
    expect(p.locator("#cinema")).to_contain_text("同一扇门前")
    shown_gesture(p, "quote")
    click("newer")
    shown_gesture(p, "tell")
    click("backToMeet")
    expect(game.modal).to_contain_text("又遇见了")
    game.modal.locator(".meeting-letters summary").click()
    expect(game.modal.locator(".meeting-letters")).to_contain_text("第 4 天")
    actual = game.records()[0]["log"]
    answer = actual[-1]["action"]
    check(actual[:-1] == before and answer["type"] == "speak" and answer["paper"] == 150 and
          answer["voice"] == "quote" and answer["page"] == actions[2]["page"] == 1310 and answer["clip"] > 0,
          "Quote, page, or target changed after viewing the meeting")


def give_bookmark(game, seed):
    click = game.click
    blank_fixture(game, seed, startMinute=600, interests=[], overrides={"social": 85, "empathy": 65, "autonomy": 15})
    click("cross")
    click("sail", 1)
    click("here")
    click("person", 0)
    click("hello")
    click("close")
    click("bag")
    click("item", 1)
    click("give", "0:1")
    click("cross")
    click("sail", 0)


def baker_visit(game):
    click, paper = game.click, game.modal
    give_bookmark(game, 19)
    return_later(game, 48)
    click("contacts")
    expect(paper.locator(".date-slip").first).to_contain_text("海盐小卷")
    click("accept")
    click("contacts")
    click("toDate")
    expect(paper).to_contain_text("面包店", timeout=20000)
    if not paper.locator('[data-a="collect"]').count():
        click("close")
        click("here")
    click("collect")
    return_later(game, 4365 / 60)
    click("contacts")
    click("seeVisit")
    expect(paper.locator(".return-gift")).to_contain_text("海盐小卷")
    expect(paper.locator(".return-gift")).to_contain_text("不再主动递这件")
    expect(paper.locator('[data-a="declineReturn"]')).to_have_attribute("data-v", "0:155:5")


def flour_after_no(game, give=True):
    click, paper = game.click, game.modal
    click("declineReturn")
    expect(paper.locator('.meet-art[data-pose="decline"]')).to_be_visible()
    expect(paper).to_contain_text("请阿澜留着《海盐小卷》")
    if give:
        click("bag")
        expect(paper.locator('[data-a="item"][data-v="5"]')).to_have_count(0)
        click("item", 4)
        expect(paper).to_contain_text("一小罐面粉")
        click("give", "0:4")
        click("contacts")
        click("seeVisit")
    click("goodbye")


def second_bakery_visit(game):
    click, paper = game.click, game.modal
    baker_visit(game)
    flour_after_no(game)
    return_later(game, 7110 / 60)
    click("contacts")
    expect(paper.locator(".date-slip").first).to_contain_text("冷了也松软的餐包")
    click("accept")
    click("here")
    click("collect")
    return_later(game, 7810 / 60)
    click("contacts")
    click("seeVisit")
    expect(paper.locator(".current-paper")).to_contain_text("冷了也松软的餐包")
    expect(paper.locator(".current-paper")).not_to_contain_text("海盐小卷")
    expect(paper.locator(".return-gift")).to_have_count(0)
    expect(paper).to_contain_text("你带来的一小罐面粉，我用在《冷了也松软的餐包》上了")
    expect(paper).not_to_contain_text("外皮太硬")
    click("goodbye")
    click("diary")
    click("meetings")
    expect(paper.locator("[data-memory]")).to_have_count(2)
    expect(paper.locator('[data-memory="155"]')).to_contain_text("请对方留着《海盐小卷》")
    answered = [e for e in game.records()[0]["log"] if e["action"]["type"] == "declineReturn"]
    check(len(answered) == 1 and answered[0]["action"]["item"] == 5, "Old answer changed")


def walk_and_close(game, place):
    if game.modal.count():
        game.click("close")
    game.click("places")
    game.click("go", place)
    expect(game.modal.locator("#paperTitle")).to_contain_text(place, timeout=20000)
    game.click("close")


def clipped_letter(game):
    """An old ingredient and a different question. The player alone chooses what to put together."""
    p, click, paper = game.page, game.click, game.modal
    baker_visit(game)
    flour_after_no(game)
    walk_and_close(game, "码头")
    click("cross")
    click("sail", 0)
    walk_and_close(game, "住处")
    return_later(game, 4644 / 60)
    original = game.records()[0]["log"]
    click("contacts")
    click("person", 0)
    flour = paper.locator(".entry").filter(has_text="你带来的一小罐面粉").locator(".fold-pin")
    flour.click()
    expect(paper).to_contain_text("第 4 天 · 15:24")
    expect(paper).not_to_contain_text("南栖")
    click("foldCancel")
    expect(flour).to_be_focused()
    check("folds" not in game.records()[0], "Review clipped the letter")
    flour.click()
    click("foldConfirm")
    click("foldBlank")
    expect(paper).to_contain_text("还空着")
    expect(paper.locator(".fold-plain p, .fold-plain small")).to_have_count(0)
    expect(paper.locator('[data-a="foldPick"]')).to_have_text("挑一幕亲历")
    data = game.records()[0]
    check(data["log"] == original and data["folds"] == {
        "leaves": [{"id": 174, "min": 4644, "count": len(original)}], "pairs": []
    }, "Private paper stored a copy of the letter or intervened in the story")
    return_later(game, 90 * 24)
    click("diary")
    click("foldBox")
    click("foldRead")
    expect(paper).to_contain_text("冷了也松软的餐包")
    expect(paper).not_to_contain_text("食谱墙")
    walk_and_close(game, "码头")
    click("cross")
    click("sail", 1)
    walk_and_close(game, "面包店")
    click("here")
    expect(paper).to_contain_text("夜航食谱墙")
    click("collect")
    click("bag")
    paper.locator('[data-a="item"]').filter(has_text="面粉").click()
    click("make")
    click("here")
    click("breakPreview")
    click("sitDown")
    expect(paper).to_contain_text("长桌靠门")
    walk_and_close(game, "码头")
    click("cross")
    click("sail", 0)
    walk_and_close(game, "住处")
    return_later(game, 91 * 24)
    log = game.records()[0]["log"]
    click("diary")
    click("foldBox")
    click("foldRead")
    click("foldPick")
    paper.locator(".fold-option").filter(has_text="发现夜航食谱墙").click()
    expect(paper).to_contain_text("第 91 天 · 10:00 · 南栖 · 面包店")
    click("foldConfirm")
    expect(paper.locator('[data-face="display"] .fold-art')).to_be_visible()
    click("foldFlip")
    expect(paper.locator('[data-face="letter"]')).to_contain_text("你带来的一小罐面粉")
    paper.locator("summary").click()
    click("foldPick")
    paper.locator(".fold-option").filter(has_text="长桌靠门").click()
    expect(paper).to_contain_text("原来这页会单独留下")
    expect(paper).to_contain_text("食谱墙")
    click("foldConfirm")
    expect(paper.locator('[data-face="table"]')).to_contain_text("第 91 天")
    paper.locator("summary").click()
    click("foldPick")
    paper.locator(".fold-option").filter(has_text="挑了个靠门的座位").click()
    expect(paper).to_contain_text("第 15 天")
    click("foldConfirm")
    expect(paper.locator('[data-face="letter"]')).to_contain_text("挑了个靠门的座位")
    click("foldFlip")
    expect(paper).to_contain_text("船锚饼干")
    click("foldBox")
    expect(paper.locator(".fold-option")).to_have_count(3)
    data = game.records()[0]
    check(data["log"] == log and len(data["folds"]["leaves"]) == 4, "Changing a pair sent a reply")
    check(len(data["folds"]["pairs"]) == 1, "A replacement lost or duplicated an old page")
    return_later(game, 180 * 24)
    click("diary")
    click("foldBox")
    paper.locator(".fold-option").filter(has_text="挑了个靠门的座位").click()
    click("foldFlip")
    expect(paper.locator('[data-face="table"]')).to_contain_text("第 91 天 · 10:00 · 南栖 · 面包店")
    paper.locator("summary").click()
    click("foldPart")
    click("foldBox")
    expect(paper.locator(".fold-option")).to_have_count(4)
    paper.locator(".fold-option").filter(has_text="挑了个靠门的座位").click()
    paper.locator("summary").click()
    click("foldRemove")
    click("foldRead")
    check(len(game.records()[0]["folds"]["leaves"]) == 4, "Cancel removed a page")
    paper.locator("summary").click()
    click("foldRemove")
    click("foldConfirm")
    expect(paper.locator(".fold-option")).to_have_count(3)
    expect(paper).to_contain_text("长桌靠门")
    expect(paper).to_contain_text("食谱墙")
    expect(paper).to_contain_text("小罐面粉")
    check(game.records()[0]["log"] == log, "Paper edit acted in the world")


def first_person_only(game):
    """No meeting or inbox required. A forged private page cannot be imported over a good save."""
    p, click, paper = game.page, game.click, game.modal
    blank_fixture(game, 19, startMinute=600)
    walk_and_close(game, "工坊")
    click("here")
    click("collect")
    click("bag")
    paper.locator('[data-a="item"]').filter(has_text="松木").click()
    click("make")
    walk_and_close(game, "住处")
    click("here")
    click("breakPreview")
    click("sitDown")
    click("close")
    log = game.records()[0]["log"]
    click("diary")
    click("foldBox")
    click("foldBrowse", "own")
    paper.locator(".fold-option").filter(has_text="窗边安静").click()
    click("foldConfirm")
    click("foldBlank")
    click("foldPick")
    expect(paper).to_contain_text("还没有可选的来信")
    click("foldRead")
    click("foldBox")
    click("foldBrowse", "own")
    paper.locator(".fold-option").filter(has_text="松木").click()
    expect(paper.locator(".fold-material")).to_contain_text("工坊找到")
    click("foldConfirm")
    click("close")
    click("gameMenu")
    click("leave")
    original = game.records()[0]
    key = SLOT + original["id"]
    raw = game.raw(key)
    bad = json.loads(raw)
    bad["folds"]["leaves"][0]["id"] = 1

    def upload(text):
        p.locator("#import").set_input_files({
            "name": "private-pages.json", "mimeType": "application/json", "buffer": text.encode("utf-8")
        })
        click("confirm")

    upload(json.dumps(bad, ensure_ascii=False))
    expect(p.locator("#notice")).to_contain_text("不在最近")
    check(len(game.records()) == 1 and game.raw(key) == raw, "Invalid page overwrote a save")
    upload(raw)
    expect(p.locator("#game-day")).to_be_visible()
    click("diary")
    click("foldBox")
    expect(paper).to_contain_text("窗边安静")
    expect(paper).to_contain_text("鲸尾书签")
    check(len(game.records()) == 2 and game.raw(key) == raw, "Original changed on re-import")
    check(all(r["log"] == log and r["folds"] == original["folds"] for r in game.records()), "Import changed diary")


def exchange_gift(game):
    p, click = game.page, game.click
    give_bookmark(game, 1)
    click("gameMenu")
    click("leave")
    p.clock.set_fixed_time(EPOCH + 4620 * 60)
    click("resume")
    click("contacts")
    expect(game.modal.locator(".date-slip").first).to_contain_text("给明天的便条")
    click("accept")
    click("contacts")
    click("toDate")
    expect(game.modal).to_contain_text("图书馆", timeout=20000)
    click("close")
    click("gameMenu")
    click("leave")
    data = game.records()[0]
    key = SLOT + data["id"]
    snapshot = game.raw(key)
    # Parallel continuations start from the same synthetic save. No page
    # is open on it when the next branch is loaded.
    for action in ("takeReturn", "declineReturn", "timeout"):
        p.goto(SITE)
        p.clock.set_fixed_time(EPOCH + 6410 * 60)
        game.set_raw(key, snapshot)
        p.goto(NEXT)
        click("resume")
        click("contacts")
        click("seeVisit")
        expect(game.modal.locator(".return-gift")).to_contain_text("给明天的便条")
        expect(game.modal.locator('.meet-art[data-pose="offer"]')).to_have_count(1)
        expect(game.modal.locator(".date-subject")).to_contain_text("给明天的便条")
        check(game.records()[0]["log"] == data["log"], "Automatic gift receipt on resume")
        if action == "timeout":
            game.modal.locator('[data-a="takeReturn"]').focus()
            p.clock.set_fixed_time(EPOCH + 6435 * 60)
            expect(game.modal.locator(".current-paper")).to_contain_text("结束了", timeout=10000)
            expect(game.modal.locator('[data-a="takeReturn"]')).to_have_count(0)
            expect(game.modal.locator(".current-paper")).to_be_focused()
            expect(game.modal.locator(".who")).not_to_contain_text("见面中")
            p.clock.set_fixed_time(EPOCH + 6795 * 60)
            expect(game.modal.locator('[data-a="bag"]')).to_have_count(0, timeout=10000)
            expect(game.modal.locator(".who")).not_to_contain_text("住处")
            check(game.records()[0]["log"] == data["log"], "Gift accepted while away")
            continue
        click(action)
        pose = "take" if action == "takeReturn" else "decline"
        expect(game.modal.locator(f'.meet-art[data-pose="{pose}"]')).to_have_count(1)
        answer = game.records()[0]["log"][-1]["action"]
        check(answer["type"] == action and answer["target"] == 0 and answer["item"] == 5, "Wrong object changed hands")
        click("goodbye")
        click("bag")
        expect(game.modal.locator('[data-a="item"][data-v="5"]')).to_have_count(1 if action == "takeReturn" else 0)
        if action == "takeReturn":
            click("item", 5)
            tag = game.modal.locator(".item-tag")
            expect(tag).to_contain_text("从阿澜手里接过")
            expect(tag).to_contain_text("南栖 · 图书馆")
            expect(tag).to_contain_text("第 5 天 · 20:50")
            expect(tag).not_to_contain_text("17:00")
        click("close")
        click("diary")
        click("meetings")
        expect(game.modal.locator(f'.meet-art[data-pose="{pose}"]')).to_be_visible()
        click("myMeetingFilm")
        expect(p.locator("#cinema")).to_contain_text("1 / 4")
        shown_gesture(p, "nod")
        frames = ("递出一份回礼", "收下回礼" if action == "takeReturn" else "谢过心意", "挥手道别")
        for title, gesture in zip(frames, ("offer", pose, "bye")):
            click("newer")
            expect(p.locator("#cinema h2")).to_have_text(title)
            shown_gesture(p, gesture)
        click("returnHere")
        expect(p.locator("#game-day")).to_contain_text("南栖")
        check(len(game.records()[0]["log"]) == len(data["log"]) + 2, "A film inserted an action")


def run():
    with sync_playwright() as pw:
        executable = os.getenv("CHROMIUM") or shutil.which("chromium")
        for webgl in (False, True):
            args = ["--enable-unsafe-swiftshader"] if webgl else ["--disable-webgl"]
            browser = pw.chromium.launch(executable_path=executable, args=args)
            try:
                if not webgl:
                    with isolated(browser, 1366, 768) as game:
                        seat_case(game)
                        print("✓ PC mouse, Esc, keyboard, different reactions to one habit, only an explicit exception saved")
                    with isolated(browser, 1280, 720) as game:
                        landing_keyboard(game)
                        print("✓ holding Enter cannot spend a new material, one viewer and a bookmark")
                    with isolated(browser, 1366, 768) as game:
                        supper_guide(game)
                        print("✓ my choice at supper and our habits at departure stay separate")
                    with isolated(browser, 1440, 900) as game:
                        landing_routes(game)
                        print("✓ first-person route, skip, independent film, map hit tests, making after a detour and reload")
                    for manual in (False, True):
                        with isolated(browser, 320, 568) as game:
                            pier_tickets(game, manual)
                            print("✓ keep name edits separate from the choice of opportunities", manual)
                    with isolated(browser, 320, 568) as game:
                        passing_faces(game)
                        print("✓ one anonymous nod, a real introduction the following morning")
                    with isolated(browser, 320, 568) as game:
                        two_coats(game)
                        print("✓ two coats, one address, both people leave, one week without accepting")
                    for mode in ("cross", "reply"):
                        with isolated(browser, 320, 568) as game:
                            pier_letters(game, mode)
                            print("✓ a letter crossing mine, or the exact original from five minutes earlier", mode)
                    with isolated(browser, 320, 568) as game:
                        last_bench(game)
                        print("✓ the only surviving frame of day 48 stays accessible from its bookmark on day 366")
                    with isolated(browser, 320, 568) as game:
                        new_exhibit(game)
                        print("✓ late library opening cannot spend today's gathering on a different craft")
                    with isolated(browser, 1366, 768) as game:
                        midpoints(game)
                        print("✓ two neutral replies still quoted after calibration, return to the original choice")
                    with isolated(browser, 320, 568) as game:
                        bench_origin(game)
                        print("✓ trying, cancelling and clearing a mark, keeping an older supper habit and original")
                    for mark in ("edge", "paper"):
                        with isolated(browser, 320, 568) as game:
                            another_boat(game, mark)
                            print("✓ one visit and two sailboats, old shelf, new exhibit and day 181 bookmark", mark)
                    with isolated(browser, 320, 568) as game:
                        talking_in_person(game)
                        print("✓ first work visit, unspoken drafts, spoken choice, goodbye, original words on reload")
                    with isolated(browser, 320, 568) as game:
                        meeting_again(game)
                        print("✓ a real second meeting ninety days later, quote from the original and diary")
                    with isolated(browser, 360, 740) as game:
                        meeting_again(game, expired=True)
                        print("✓ unsent words at the exact end of an impromptu conversation")
                    with isolated(browser, 320, 568) as game:
                        four_knots(game)
                        print("✓ four matching knots, independent source labels and a filtered bag after ninety days")
                    with isolated(browser, 320, 568) as game:
                        home_chest(game)
                        print("✓ cancel a batch, keep the original at home, swap matching knots and recover both labels")
                    with isolated(browser, 320, 600) as game:
                        clipping_returns(game)
                        print("✓ first letter after 183 days, travel to original page, preview, change and put back a line")
                    with isolated(browser, 320, 600) as game:
                        overlapping_visits(game)
                        print("✓ two signatures on an old calendar, personal choice and two separate meetings")
                    with isolated(browser, 360, 720) as game:
                        withdraw_invite(game)
                        print("✓ unsigned withdrawal and original receipt after reopening")
                    with isolated(browser, 320, 600) as game:
                        arrange_visit(game)
                        print("✓ custom time, stale withdrawal, early arrival, meeting, farewell and diary")
                    with isolated(browser, 375, 735) as game:
                        exchange_gift(game)
                        print("✓ same invitation, real gift taken, declined or left unanswered, four actual gestures")
                    with isolated(browser, 320, 568) as game:
                        second_bakery_visit(game)
                        print("✓ refusal remembered, flour used in a new work, a real letter and a second meeting")
                    with isolated(browser, 320, 568) as game:
                        clipped_letter(game)
                        print("✓ flour, a seat by the door, choosing another letter and returning after ninety days")
                    with isolated(browser, 568, 320) as game:
                        first_person_only(game)
                        print("✓ no contacts, an afternoon of my own, invalid and valid paper imports")
                    with isolated(browser, 320, 568) as game:
                        paper_boat(game)
                        print("✓ peg and charm overlap, trial, turn, actual sketch, undo and commit after eight hours")
                    with isolated(browser, 375, 760) as game:
                        new_ink(game)
                        print("✓ ninety days, a real print that bridges and stops the boat, no private address")
                    with isolated(browser, 568, 320) as game:
                        last_pencil_space(game)
                        print("✓ one line left, full sketch and full original, still able to sail")
                    with isolated(browser, 390, 740) as game:
                        pencil_in_full_book(game)
                        print("✓ when the action book is full a sketch can still be changed but not committed")
                    with isolated(browser, 320, 680) as game:
                        address_limits(game)
                        print("✓ letter preview, address controls, private mail and invitations resume separately")
                    with isolated(browser, 390, 844) as game:
                        stale_appointment(game)
                        print("✓ background tab, old invitation, no accidental agreement, refusal or travel")
                    with isolated(browser, 320, 680) as game:
                        ask_after_work(game)
                        print("✓ private rest, voluntary letter, independent decision, bookmark and receipt")
                    with isolated(browser, 390, 844) as game:
                        reply_after_work(game)
                        print("✓ incoming question, decline preview, second seat, own reply and personal reruns")
                    with isolated(browser, 390, 844) as game:
                        drawing(game)
                        print("✓ sealed line, editable sketch, two issues, film, in-person copy, overlay and reload")
                    with isolated(browser, 390, 844) as game:
                        historical(game)
                        print("✓ versioned rules, read-only origin, independent copies of older drafts and saves")
                    with isolated(browser, 365, 735) as game:
                        film_library(game)
                        print("✓ thirty-day diary, story replays, bookmark, observation boundaries")
                    with isolated(browser, 320, 568) as game:
                        failed_first_write(game)
                        print("✓ real storage quota on import, persistent warning, backup, retry and original intact")
                    with isolated(browser, 568, 320) as game:
                        last_place(game)
                        print("✓ real last journey, full actions refuse, private backup and passive viewing")
                    with isolated(browser, 568, 320) as game:
                        last_chest(game)
                        print("✓ last action warning, inspect stored originals and export at the ledger limit")
                    with isolated(browser, 320, 568) as game:
                        meal_draft(game)
                        print("✓ optional food habit, changing mind and continuing a copy of a v3 draft")
                    with isolated(browser, 320, 568) as game:
                        two_meals(game)
                        print("✓ same bakery, two bowls, overnight parcel, change of mind and a private breakfast")
                    with isolated(browser, 568, 320) as game:
                        missed_breakfast(game)
                        print("✓ noon with a stale button, deliberate cleanup and a fresh dinner")
                    with isolated(browser, 320, 568) as game:
                        first_glimpse(game)
                        print("✓ one first decision, a light going out, then another life after eight hours")
                    with isolated(browser, 320, 568) as game:
                        cuts_between_pauses(game)
                        print("✓ stops before two gaps in a ninety-day reel and a separately bookmarked moment")
                    with isolated(browser, 390, 844) as game:
                        remember_and_read(game)
                        print("✓ ninety-day film mark, on-site notebook and voluntary radio directions")
                    with isolated(browser, 320, 680) as game:
                        sill_window(game)
                        print("✓ first cutting, two measurements, growth, turning and two independent choices")
                    with isolated(browser, 320, 680) as game:
                        first_fair(game)
                        print("✓ collecting early, joining the same venue later, withdrawing and reading a page")
                    with isolated(browser, 390, 844) as game:
                        another_fair(game)
                        print("✓ real visitor, anonymous reference, own work, filtered album and observation without contact")
                    with isolated(browser, 1280, 720) as game:
                        first_portrait(game)
                        print("✓ portrait and tasting shared once, intentional edits, cancelling and sealing, read-only origin")
                    with isolated(browser, 1440, 900) as game:
                        custom(game)
                        print("✓ desktop profile, sample, eight lives, observation, backup, import, clock")
                    with isolated(browser) as game:
                        recovery(game)
                        print("✓ damaged draft and save recovery")
                    with isolated(browser) as game:
                        cross_version(game)
                        print("✓ Alpha 2 and Checkpoint share a browser origin without sharing saves")
                with isolated(browser, 390 if webgl else 320, 740 if webgl else 568) as game:
                    first_project(game)
                    print("✓ from a star chart to a different use of photo paper, follow a first project and read an address",
                          "WebGL" if webgl else "map fallback")
                with isolated(browser, 320, 568) as game:
                    two_friends(game)
                    print("✓ two offers, a returned piece, a new work accepted and reopening the same scene after ninety days",
                          "WebGL" if webgl else "map fallback")
                with isolated(browser) as game:
                    play(game, webgl)
                    print("✓ travel, craft, contacts, restore,", "WebGL" if webgl else "map fallback")
                if webgl:
                    with isolated(browser, 390, 740) as game:
                        another_boat(game, webgl=True)
                        print("✓ workbench in WebGL, same day 71 paper, in-person drawing and returned film bookmark")
                    with isolated(browser, 390, 844) as game:
                        camera_reading(game)
                        print("✓ parked camera, live eight-hour clock, motion preference and WebGL loss during a walk")
            finally:
                browser.close()


if __name__ == "__main__":
    run()
