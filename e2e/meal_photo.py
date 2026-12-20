"""E2E: Meal Photo (mocked Gemini) -> edit grams with comma -> remove item -> Log Meal.
Usage: python3 e2e/meal_photo.py <base_url> [screenshot_path]"""
import json, re, sys
from playwright.sync_api import sync_playwright
BASE = sys.argv[1]; SHOT = sys.argv[2] if len(sys.argv) > 2 else None
MEAL = {"mealTitle": "Chicken, rice & broccoli", "items": [
    {"name": "Chicken breast", "grams": 200, "basis": "raw", "kcalPer100g": 120, "proteinPer100g": 22.5, "carbsPer100g": 0, "fatPer100g": 2.6},
    {"name": "White rice", "grams": 80, "basis": "dry", "kcalPer100g": 360, "proteinPer100g": 6.7, "carbsPer100g": 79, "fatPer100g": 0.6},
    {"name": "Broccoli", "grams": 100, "basis": "est", "kcalPer100g": 34, "proteinPer100g": 2.8, "carbsPer100g": 7, "fatPer100g": 0.4},
    {"name": "Olive oil", "grams": 10, "basis": "est", "kcalPer100g": 884, "proteinPer100g": 0, "carbsPer100g": 0, "fatPer100g": 100}]}
errs, bad = [], []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome")
    pg = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, has_touch=True, is_mobile=True).new_page()
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
    pg.route("**/generativelanguage.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="application/json",
             body=json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps(MEAL)}]}}]})))
    pg.goto(BASE, wait_until="networkidle")
    pg.evaluate("localStorage.setItem('kcal_lift_data_v1', JSON.stringify({version:1,settings:{targets:{kcal:2200,protein:150,carbs:220,fat:75},geminiApiKey:'test'},foods:[],foodLogs:[],workouts:[]}))")
    pg.reload(wait_until="networkidle")
    assert not pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    hs = pg.eval_on_selector_all("main button.h-12", "els => els.map(e => [e.innerText, e.getBoundingClientRect().height])")
    print("action buttons:", hs); assert len(hs) == 4 and all(h == 48 for _, h in hs)
    if SHOT: pg.screenshot(path=SHOT.replace("06-meal-photo", "06a-food-actions"))
    pg.tap("text=Meal Photo")
    pg.fill("textarea", "200g raw chicken, 80g dry rice")
    pg.set_input_files("input[type=file]", files=[{"name": "meal.png", "mimeType": "image/png",
        "buffer": open("/tmp/meal.png", "rb").read()}])
    pg.wait_for_selector("text=Confirm Meal", timeout=8000)
    pg.fill('input[aria-label="Chicken breast grams"]', "200,5")
    pg.tap('button[aria-label="Remove Olive oil"]')
    pg.wait_for_timeout(200)
    total = pg.inner_text("form .bg-\\[\\#111414\\]")
    print("meal total:", total.replace("\n", " "))
    assert not pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
    if SHOT: pg.screenshot(path=SHOT)
    pg.tap("button[type=submit]:has-text('Log Meal')")
    pg.wait_for_selector("text=Chicken breast (raw)", timeout=5000)
    body = pg.inner_text("body")
    assert "White rice (dry)" in body and "Broccoli" in body and "Olive oil" not in body and "200.5g" in body
    rem = re.search(r"([\d,]+) kcal left", body)
    print("remaining kcal:", rem.group(1)); assert int(rem.group(1).replace(",", "")) == 2200 - (241 + 288 + 34)
    b.close()
print("errors:", errs, "| http>=400:", bad); assert not errs and not bad
print("E2E_OK")
