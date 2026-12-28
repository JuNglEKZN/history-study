"""Browser smoke test. Requires Playwright for Python and Chromium.
Run the built site (npm run preview) and set BASE_URL if needed.
The Telegram SDK is stubbed only for the embedded-mode test.
"""
import json
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:4173/history-study/")
PROFILE = {"goalName": "Телефон", "goalAmount": 80000, "externalSavings": 23000, "earnedQuestionIds": ["vikings"]}

def no_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), f"Horizontal overflow: {page.url}"

def sections(page, course_title):
    expect(page.get_by_role("heading", name="Главное", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="Запомни", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="Ключевые даты параграфа", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="Что могут спросить на контрольной или следующем уроке")).to_be_visible()
    expect(page.get_by_role("heading", name="Проверь себя", exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="Контрольные вопросы", exact=True)).to_be_visible()
    expect(page.locator(".textbook-citation")).to_contain_text(course_title)
    expect(page.locator(".preparation-card").first.locator(".preparation-answer")).not_to_be_visible()
    page.locator(".preparation-card summary").first.click()
    expect(page.locator(".preparation-card").first.locator(".preparation-answer")).to_be_visible()
    page.locator(".preparation-card summary").first.click()
    expect(page.locator(".preparation-card").first.locator(".preparation-answer")).not_to_be_visible()
    no_overflow(page)
    assert page.locator(".idea p").first.evaluate("el => parseFloat(getComputedStyle(el).fontSize) >= 17")

def hero_layout(page):
    page.evaluate("document.fonts.ready")
    expect(page.locator(".hero-card h2")).to_be_visible()
    expect(page.get_by_role("progressbar", name="Учебная награда за курс")).to_be_visible()
    assert "₽" in page.locator(".course-progress").inner_text()
    expect(page.locator(".course-points-possible")).to_have_text("5 000 ₽")
    assert page.locator(".course-progress-values").evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    assert page.evaluate('document.fonts.check("400 16px Golos", "История")')
    assert page.locator(".hero-card .hero-question").evaluate(
        "el => el.getBoundingClientRect().bottom < el.nextElementSibling.getBoundingClientRect().top"
    ), "Question overlaps CTA"
    assert page.locator(".map-banner img").evaluate("el => el.complete && el.naturalWidth > 0")
    assert page.locator(".hero-text").evaluate("el => el.scrollWidth <= el.clientWidth + 1")
    no_overflow(page)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--no-sandbox"])
    for width, telegram in [(320, False), (375, False), (390, True), (430, False), (768, False)]:
        context = browser.new_context(viewport={"width": width, "height": 844}, is_mobile=width < 500, has_touch=width < 500)
        context.add_init_script("if (!localStorage.getItem('history-study-profile')) localStorage.setItem('history-study-profile', " + json.dumps(json.dumps(PROFILE, ensure_ascii=False)) + ");")
        if telegram:
            context.route("https://telegram.org/js/telegram-web-app.js*", lambda route: route.fulfill(content_type="application/javascript",body="window.tgCalls=[];window.Telegram={WebApp:{ready(){tgCalls.push('ready')},expand(){tgCalls.push('expand')},setHeaderColor(){},setBackgroundColor(){}}};"))
        else:
            context.route("https://telegram.org/js/telegram-web-app.js*", lambda route: route.abort())
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" and "ERR_FAILED" not in message.text else None)
        page.goto(BASE, wait_until="networkidle")
        expect(page.get_by_role("heading", name="Сегодня")).to_be_visible()
        assert page.evaluate("localStorage.getItem('history-study-profile')") == json.dumps(PROFILE, ensure_ascii=False, separators=(",", ":")) or json.loads(page.evaluate("localStorage.getItem('history-study-profile')")) == PROFILE
        if telegram: assert page.evaluate("tgCalls") == ["ready", "expand"]
        no_overflow(page)
        initial_points = page.locator(".goal-pill").inner_text()
        hero_layout(page)
        for course, count, chapters in [("Всеобщая история", 21, 6), ("История России", 26, 4)]:
            page.get_by_role("button", name=course, exact=True).click()
            page.get_by_role("button", name="Темы", exact=False).click()
            expect(page.locator(".chapter-card")).to_have_count(chapters)
            expect(page.locator(".topic-row")).to_have_count(count)
            expect(page.locator(".topic-points")).to_have_count(count)
            assert page.locator(".topic-row:disabled").count() == 0
            expect(page.locator(".topic-row.is-current")).to_have_count(1)
            page.locator(".chapter-overview summary").first.click()
            expect(page.locator(".chapter-overview").first.locator("p")).to_be_visible()
            page.locator(".chapter-overview summary").first.click()
            no_overflow(page)
            # All 47 topics at narrow mobile width and Telegram mobile width.
            # At larger widths verify first and last, including navigation.
            indexes = range(count) if width < 500 else [0, count - 1]
            for i in indexes:
                page.locator(".topic-row").nth(i).click()
                sections(page, course)
                page.get_by_role("button", name="Назад").click()
                # Every lesson title must fit the reusable atlas panel too.
                if width < 500:
                    page.get_by_role("button", name="Сегодня", exact=True).click()
                    hero_layout(page)
                    page.get_by_role("button", name="Темы", exact=True).click()
            # Next/previous across chapter boundaries, and source links on time scale.
            page.locator(".topic-row").nth(3 if course == "Всеобщая история" else 7).click()
            old_title = page.locator(".detail-content h1").inner_text()
            page.locator(".paragraph-navigation button").last.click()
            assert old_title != page.locator(".detail-content h1").inner_text()
            sections(page, course)
            page.locator(".paragraph-navigation button").first.click()
            expect(page.locator(".detail-content h1")).to_have_text(old_title)
            page.get_by_role("button", name="Назад").click()
            page.get_by_role("button", name="Шкала времени").click()
            assert page.locator(".event-card").count() == (82 if course == "Всеобщая история" else 87)
            assert "с. 0" not in page.locator(".timeline-screen").inner_text()
            no_overflow(page)
            page.locator(".event-actions button").first.click()
            sections(page, course)
            page.get_by_role("button", name="Назад").click()
            page.get_by_role("button", name="Сегодня", exact=False).click()
            expect(page.locator(".goal-pill")).to_have_text(initial_points)
        # Earn a new point once in Russia and preserve the original earned ID.
        page.get_by_role("button", name="Темы", exact=False).click()
        page.locator(".topic-row").first.click()
        card = page.locator(".question-card").first
        for answer in ["Западная", "Восточная", "Южная"]:
            card.get_by_role("button", name=answer, exact=True).click()
        card.get_by_role("button", name="Проверить").click()
        expect(card.locator(".feedback.correct")).to_be_visible()
        page.get_by_role("button", name="Назад").click()
        earned = json.loads(page.evaluate("localStorage.getItem('history-study-profile')"))
        assert set(earned["earnedQuestionIds"]) == {"vikings", "ru-migration-q1"}
        assert earned["externalSavings"] == PROFILE["externalSavings"]
        page.locator(".topic-row").first.click()
        expect(page.locator(".question-card").first.locator(".feedback.correct")).to_contain_text("Уже выполнено")
        page.get_by_role("button", name="Назад").click()
        page.reload(wait_until="networkidle")
        expect(page.get_by_role("button", name="История России", exact=True)).to_have_attribute("aria-pressed", "true")
        assert json.loads(page.evaluate("localStorage.getItem('history-study-profile')")) == earned
        page.locator(".goal-pill").click()
        expect(page.get_by_text("Заработано учёбой", exact=True)).to_be_visible()
        page.locator("input").nth(2).fill("24500")
        page.get_by_role("button", name="Сохранить").click()
        assert json.loads(page.evaluate("localStorage.getItem('history-study-profile')"))["externalSavings"] == 24500
        # The existing standalone control work is still available in world history.
        page.get_by_role("button", name="Всеобщая история", exact=True).click()
        page.get_by_role("button", name="Проверочная работа №1", exact=False).click()
        expect(page.get_by_role("tab", name="Вариант 2")).to_be_visible()
        page.get_by_role("tab", name="Вариант 2").click()
        expect(page.get_by_role("tab", name="Вариант 2")).to_have_attribute("aria-selected", "true")
        no_overflow(page)
        assert not errors, errors
        print(f"PASS {width}px, Telegram={'stub' if telegram else 'browser'}, {count} Russia topics", flush=True)
        context.close()
    browser.close()
