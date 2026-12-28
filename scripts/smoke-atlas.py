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
    questions = json.loads(subprocess.check_output(["node", "--experimental-strip-types", "--input-type=module", "-e",
        "import {allParagraphs} from './courses.ts'; import {controlWork1} from './controlWork1.ts'; console.log(JSON.stringify([...allParagraphs.flatMap(p=>p.questions),...controlWork1.variants.flatMap(v=>v.questions)]));"], cwd=target))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    context = browser.new_context(viewport={"width":390, "height":900}, is_mobile=True, has_touch=True)
    context.route("https://telegram.org/js/telegram-web-app.js*", lambda route: route.abort())
    context.add_init_script("if (!localStorage.getItem('history-study-profile')) localStorage.setItem('history-study-profile', "+json.dumps(json.dumps(PROFILE, ensure_ascii=False))+");")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(BASE, wait_until="networkidle")
    page.get_by_role("button", name="Темы", exact=True).click()
    page.locator(".topic-row").first.click()
    cards = page.locator(".question-card")
    expect(cards).to_have_count(6)
    first = cards.nth(0)
    first.get_by_role("button", name="Походы крестоносцев", exact=True).click()
    first.get_by_role("button", name="Проверить").click()
    expect(first.locator(".feedback.wrong")).to_be_visible()
    first.get_by_role("button", name="Движение гуннов на запад", exact=True).click()
    first.get_by_role("button", name="Попробовать ещё раз").click()
    expect(first.locator(".feedback.correct")).to_be_visible()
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
    last.get_by_role("button", name="Я сверил(а) ответ · +10").click()
    expect(last.locator(".feedback.correct")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    page.get_by_role("button", name="Назад").click()
    expect(page.locator(".topic-row").first.locator(".topic-completed")).to_contain_text("Пройдено")
    expect(page.locator(".goal-pill")).to_contain_text("45 очков")
    page.get_by_role("button", name="Сегодня", exact=True).click()
    expect(page.get_by_text("Все задания выполнены")).to_be_visible()
    page.reload(wait_until="networkidle")
    expect(page.locator(".goal-pill")).to_contain_text("45 очков")
    page.get_by_role("button", name="Проверочная работа №1", exact=False).click()
    numeric = page.locator(".question-card").filter(has_text="Сколько лет прошло между хиджрой")
    numeric.locator("input").fill("177")
    numeric.get_by_role("button", name="Проверить").click()
    expect(numeric.locator(".feedback.wrong")).to_be_visible()
    numeric.locator("input").fill("178")
    numeric.get_by_role("button", name="Попробовать ещё раз").click()
    expect(numeric.locator(".feedback.correct")).to_be_visible()
    page.get_by_role("button", name="Назад").click()
    expect(page.locator(".goal-pill")).to_contain_text("50 очков")
    page.locator(".goal-pill").click()
    expect(page.locator(".study-savings strong")).to_have_text("0 ₽")
    # Seed only legitimate existing IDs to test reward thresholds, without
    # editing any real profile or bypassing the application calculation.
    points = 0
    earned = []
    for q in questions:
        earned.append(q["id"])
        points += q["points"]
        if points >= 500: break
    page.evaluate("(p) => localStorage.setItem('history-study-profile',JSON.stringify(p))", {**PROFILE, "earnedQuestionIds":earned})
    page.reload(wait_until="networkidle")
    expect(page.locator(".goal-pill")).to_contain_text(f"{points} очков")
    page.locator(".goal-pill").click()
    expect(page.locator(".study-savings strong")).to_have_text("500 ₽")
    assert page.locator(".goal-summary strong").inner_text().replace("\u00a0"," ") == "11 500 ₽"
    page.locator("input").nth(2).fill("24500")
    page.get_by_role("button",name="Сохранить").click()
    saved = json.loads(page.evaluate("localStorage.getItem('history-study-profile')"))
    assert saved["earnedQuestionIds"] == earned and saved["externalSavings"] == 24500
    assert not errors, errors
    print("PASS single, multiple, order, number, self-check; wrong/correct; 45/50 points; reload; completed state; 500-point threshold and savings.")
    browser.close()
