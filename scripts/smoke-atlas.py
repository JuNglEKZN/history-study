"""Quiz and savings regression test against the built app, using an isolated browser profile."""
import json
import os
import subprocess
import tempfile
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:4173/history-study/")
PROFILE = {"goalName": "Телефон", "goalAmount": 80000, "externalSavings": 11000, "earnedQuestionIds": []}
with tempfile.TemporaryDirectory() as tmp:
    target = Path(tmp)
    (target / "package.json").write_text('{"type":"module"}')
    for f in (Path(__file__).resolve().parents[1] / "src/data").glob("*.ts"):
        (target / f.name).write_text(re.sub(r"""(from ['"]\./[^'"]+)(['"])""", r"\1.ts\2", f.read_text()))
    catalog = json.loads(subprocess.check_output(["node", "--experimental-strip-types", "--input-type=module", "-e",
        "import {courses} from './courses.ts'; import {controlWork1} from './controlWork1.ts'; console.log(JSON.stringify({world:courses.world.paragraphs, russia:courses.russia.paragraphs, control:controlWork1.variants.flatMap(v=>v.questions)}));"], cwd=target))
    by_course = {key: [q for p in catalog[key] for q in p["questions"]] for key in ["world", "russia"]}
    by_course["world"] += catalog["control"]
    questions = by_course["world"] + by_course["russia"]
    # Independent integer calculation: cumulative rounding across each course.
    rewards = {}
    for group in by_course.values():
        weight = sum(q["points"] for q in group)
        cumulative = allocated = 0
        for q in group:
            cumulative += q["points"]
            rounded = (2 * 5000 * cumulative + weight) // (2 * weight)
            rewards[q["id"]] = rounded - allocated
            allocated = rounded
        assert allocated == 5000
    assert sum(rewards.values()) == 10000

def total_reward(ids):
    return sum(rewards.get(qid, 0) for qid in set(ids))

world_first_ids = [q["id"] for q in catalog["world"][0]["questions"]]
world_first = total_reward(world_first_ids)
control_numeric = next(q for q in catalog["control"] if q["id"] == "cw1-v1-years")["id"]
earned_after_control = world_first + rewards[control_numeric]

def money(value):
    return f"{value:,}".replace(",", " ") + " ₽"

def expect_score(page, course, ids):
    questions = by_course[course]
    earned = total_reward([q["id"] for q in questions if q["id"] in ids])
    possible = total_reward([q["id"] for q in questions])
    bar = page.get_by_role("progressbar", name="Учебная награда за курс")
    expect(bar).to_have_attribute("aria-valuetext", f"{earned} из {possible} ₽")
    expect(bar).to_have_attribute("aria-valuenow", str(int(100*earned/possible + 0.5)))
    assert page.locator(".course-points-earned").inner_text().replace("\u00a0"," ") == money(earned)
    assert page.locator(".course-points-possible").inner_text().replace("\u00a0"," ") == money(possible)
    assert "₽" in page.locator(".course-progress").inner_text()
    assert "80 000" not in page.locator(".course-progress").inner_text().replace("\u00a0"," ")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    return earned, possible
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width":390, "height":900}, is_mobile=True, has_touch=True)
    context.route("https://telegram.org/js/telegram-web-app.js*", lambda route: route.abort())
    context.add_init_script("if (!localStorage.getItem('history-study-profile')) localStorage.setItem('history-study-profile', "+json.dumps(json.dumps(PROFILE, ensure_ascii=False))+");")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE, wait_until="networkidle")
    expect_score(page, "world", [])
    page.get_by_role("button", name="Темы", exact=True).click()
    expect(page.locator(".topic-row").first.locator(".topic-points")).to_have_text(f"0 из {world_first} ₽")
    page.locator(".topic-row").first.click()
    cards = page.locator(".question-card")
    expect(cards).to_have_count(6)
    first = cards.nth(0)
    expect(first.locator(".question-top b")).to_have_text(f"+{rewards[world_first_ids[0]]} ₽")
    first.get_by_role("button", name="Походы крестоносцев", exact=True).click()
    first.get_by_role("button", name="Проверить").click()
    expect(first.locator(".feedback.wrong")).to_be_visible()
    first.get_by_role("button", name="Движение гуннов на запад", exact=True).click()
    first.get_by_role("button", name="Попробовать ещё раз").click()
    expect(first.locator(".feedback.correct")).to_contain_text(f"Верно · +{rewards[world_first_ids[0]]} ₽")
    for answer in ["Земледелие", "Скотоводство", "Ремесло"]:
        cards.nth(1).get_by_role("button", name=answer, exact=True).click()
    cards.nth(1).get_by_role("button", name="Проверить").click()
    expect(cards.nth(1).locator(".feedback.correct")).to_be_visible()
    for i, answer in enumerate(["Свободное исповедание христианства в Римской империи", "Утверждение Символа веры на Константинопольском соборе", "Падение Западной Римской империи"], 1):
        option = cards.nth(2).get_by_role("button", name=answer, exact=True)
        option.click()
        expect(cards.nth(2).get_by_role("button", name=f"{i} {answer}", exact=True).locator(".answer-marker")).to_have_text(str(i))
    cards.nth(2).get_by_role("button", name="Проверить").click()
    expect(cards.nth(2).locator(".feedback.correct")).to_be_visible()
    for i, answer in [(3,"Сохранение книг и обучение"), (4,"Падение Западной Римской империи")]:
        cards.nth(i).get_by_role("button", name=answer, exact=True).click()
        cards.nth(i).get_by_role("button", name="Проверить").click()
        expect(cards.nth(i).locator(".feedback.correct")).to_be_visible()
    last = cards.nth(5)
    expect(last.get_by_role("button", name="Показать чек-лист")).to_be_disabled()
    last.locator("textarea").fill("Монастыри сохраняли знания, переписывали книги и обучали людей после падения империи.")
    last.get_by_role("button", name="Показать чек-лист").click()
    expect(last.locator(".self-check")).to_be_visible()
    last.get_by_role("button", name=f"Я сверил(а) ответ · +{rewards[world_first_ids[-1]]} ₽").click()
    expect(last.locator(".feedback.correct")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    page.get_by_role("button", name="Назад").click()
    expect(page.locator(".topic-row").first.locator(".topic-completed")).to_contain_text("Пройдено")
    expect(page.locator(".topic-row").first.locator(".topic-points")).to_have_text(f"{world_first} из {world_first} ₽")
    expect(page.locator(".goal-pill")).to_contain_text(money(world_first))
    page.get_by_role("button", name="Сегодня", exact=True).click()
    expect(page.get_by_text("Все задания выполнены")).to_be_visible()
    expect_score(page, "world", [q["id"] for q in catalog["world"][0]["questions"]])
    page.reload(wait_until="networkidle")
    expect(page.locator(".goal-pill")).to_contain_text(money(world_first))
    page.get_by_role("button", name="Проверочная работа №1", exact=False).click()
    numeric = page.locator(".question-card").filter(has_text="Сколько лет прошло между хиджрой")
    numeric.locator("input").fill("177")
    numeric.get_by_role("button", name="Проверить").click()
    expect(numeric.locator(".feedback.wrong")).to_be_visible()
    numeric.locator("input").fill("178")
    numeric.get_by_role("button", name="Попробовать ещё раз").click()
    expect(numeric.locator(".feedback.correct")).to_be_visible()
    page.get_by_role("button", name="Назад").click()
    expect(page.locator(".goal-pill")).to_contain_text(money(earned_after_control))
    saved_ids = json.loads(page.evaluate("localStorage.getItem('history-study-profile')"))["earnedQuestionIds"]
    expect_score(page, "world", saved_ids)
    page.get_by_role("button", name="История России", exact=True).click()
    expect_score(page, "russia", saved_ids)
    expect(page.locator(".goal-pill")).to_contain_text(money(earned_after_control))
    page.get_by_role("button", name="Всеобщая история", exact=True).click()
    expect_score(page, "world", saved_ids)
    page.locator(".goal-pill").click()
    expect(page.locator(".study-savings strong")).to_have_text(money(earned_after_control))
    assert page.locator(".goal-summary strong").inner_text().replace("\u00a0"," ") == money(11000 + earned_after_control)
    expect(page.locator(".study-savings small")).to_contain_text("10 000 ₽")
    # Seed only legitimate existing IDs to test old-profile proportional rewards, without
    # editing any real profile or bypassing the application calculation.
    points = 0
    earned = []
    for q in questions:
        earned.append(q["id"])
        points += q["points"]
        if points >= 500: break
    page.evaluate("(p) => localStorage.setItem('history-study-profile',JSON.stringify(p))", {**PROFILE, "earnedQuestionIds":earned})
    page.reload(wait_until="networkidle")
    expect(page.locator(".goal-pill")).to_contain_text(money(total_reward(earned)))
    page.locator(".goal-pill").click()
    expect(page.locator(".study-savings strong")).to_have_text(money(total_reward(earned)))
    assert page.locator(".goal-summary strong").inner_text().replace("\u00a0"," ") == money(11000 + total_reward(earned))
    page.locator("input").nth(2).fill("24500")
    page.get_by_role("button",name="Сохранить").click()
    saved = json.loads(page.evaluate("localStorage.getItem('history-study-profile')"))
    assert saved["earnedQuestionIds"] == earned and saved["externalSavings"] == 24500
    expect_score(page, "world", earned)
    # A previous profile with IDs from both courses and the old control work:
    # read-only score summaries must use the selected course, not the savings goal.
    mixed = [catalog["world"][0]["questions"][0]["id"], catalog["russia"][0]["questions"][0]["id"], catalog["control"][0]["id"]]
    old = {**PROFILE, "goalAmount": 999999, "externalSavings": 123456, "earnedQuestionIds": mixed}
    page.evaluate("(p) => localStorage.setItem('history-study-profile',JSON.stringify(p))", old)
    page.reload(wait_until="networkidle")
    print("World score:", expect_score(page, "world", mixed))
    page.get_by_role("button", name="История России", exact=True).click()
    print("Russia score:", expect_score(page, "russia", mixed))
    page.get_by_role("button", name="Темы", exact=True).click()
    expect(page.locator(".topic-row").first.locator(".topic-points")).to_have_text("40 из 200 ₽")
    page.reload(wait_until="networkidle")
    expect_score(page, "russia", mixed)
    assert json.loads(page.evaluate("localStorage.getItem('history-study-profile')")) == old
    # Completion of both courses: exact year cap, no rounding discrepancy.
    all_ids = [q["id"] for q in questions]
    page.evaluate("(p) => localStorage.setItem('history-study-profile',JSON.stringify(p))", {**old, "earnedQuestionIds": all_ids})
    page.reload(wait_until="networkidle")
    expect_score(page, "russia", all_ids)
    expect(page.locator(".goal-pill")).to_contain_text("10 000 ₽")
    page.get_by_role("button", name="Всеобщая история", exact=True).click()
    expect_score(page, "world", all_ids)
    page.locator(".goal-pill").click()
    expect(page.locator(".study-savings strong")).to_have_text("10 000 ₽")
    assert not errors, errors
    print("PASS all five question types, new whole-ruble rewards, old IDs, exact 5000/5000/10000, no 500 threshold, topic totals and financial settings.")
    browser.close()
