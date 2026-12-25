"""E2E v3.8: check-in, strength, body photos, daily essentials. Usage: python3 e2e/v38_features.py <base_url> [preview_dir]"""
import json, sys, os, datetime
from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
PREVIEW = sys.argv[2] if len(sys.argv) > 2 else None
today = datetime.date.today()
def dk(days_ago): return (today - datetime.timedelta(days=days_ago)).isoformat()

weights = [(13, 85.2), (11, 85.0), (9, 85.1), (7, 84.9), (5, 85.0), (3, 84.9), (2, 85.1), (1, 84.9), (0, 85.0)]
foods = []
for d in range(0, 7):
    if d == 6: continue
    for j, k in enumerate([620, 780, 690]):
        foods.append({"id": f"f{d}_{j}", "date": dk(d), "name": "Meal", "grams": 300, "kcal": k, "protein": 40, "carbs": 60, "fat": 20, "loggedAt": ""})

def sets(w, reps, n=3):
    return [{"id": f"st{w}_{reps}_{i}_{n}", "weightKg": w, "reps": reps, "completed": True} for i in range(n)]
def sess(i, d, exs):
    return {"id": f"ws{i}", "date": dk(d), "completed": True, "updatedAt": "", "exercises": exs}
def exn(i, name, ss, tt="weighted"):
    return {"id": f"ex{i}", "name": name, "trackingType": tt, "sets": ss}
workouts = []
k = 0
for d, w in [(80, 70), (66, 72.5), (52, 75), (38, 75), (24, 77.5), (17, 80), (10, 80), (3, 82.5)]:
    k += 1
    workouts.append(sess(k, d, [exn(k, "Bench Press", sets(w, 5) + sets(w - 5, 8)),
                                exn(100 + k, "Pull Up", sets(0, 8), "bodyweight")]))
for d, w in [(60, 110), (40, 115), (20, 117.5), (6, 120)]:
    k += 1
    workouts.append(sess(k, d, [exn(k, "Back Squat", sets(w, 4, 4))]))

SEED = {
    "version": 1,
    "settings": {"targets": {"kcal": 2200, "protein": 170, "carbs": 220, "fat": 65}, "geminiApiKey": "", "nutritionGoal": "cut"},
    "foods": [], "foodLogs": foods, "workouts": workouts,
    "weightLogs": [{"id": f"wt_{i}", "date": dk(d), "weightKg": w} for i, (d, w) in enumerate(weights)],
    "goalWeightKg": 80,
    "measurementLogs": [
        {"id": "m1", "date": dk(28), "waistCm": 93.5, "chestCm": 104, "armsCm": 37.5, "thighsCm": 59},
        {"id": "m2", "date": dk(2), "waistCm": 91.6, "chestCm": 104.2, "armsCm": 38, "thighsCm": 58.4},
    ],
}

errs, bad, results = [], [], {}

def no_overflow(pg, label):
    sw, iw = pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    assert sw <= iw, f"{label}: scrollWidth {sw} > innerWidth {iw}"

def check_inputs_16px(pg, label):
    sizes = pg.evaluate("""() => Array.from(document.querySelectorAll('input, textarea, select'))
      .filter(el => el.offsetParent !== null || el.type === 'file')
      .filter(el => el.type !== 'file')
      .map(el => parseFloat(getComputedStyle(el).fontSize))""")
    for sz in sizes:
        assert sz >= 16.0, f"{label}: input font-size {sz} < 16px"
    return len(sizes)

def nav_to(pg, name):
    pg.locator("nav[aria-label='Primary navigation']").get_by_role("button", name=name).click()
    pg.wait_for_timeout(250)

shots = {}

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path="/usr/bin/google-chrome")
    for vw, vh in [(375, 667), (390, 844)]:
        tag = f"{vw}x{vh}"
        ctx = b.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
        pg.on("requestfailed", lambda r: bad.append(("failed", r.url)))
        pg.goto(BASE, wait_until="networkidle")
        pg.evaluate("(d) => localStorage.setItem('kcal_lift_data_v1', JSON.stringify(d))", SEED)
        pg.reload(wait_until="networkidle")

        nav = pg.locator("nav[aria-label='Primary navigation'] button")
        labels = [nav.nth(i).inner_text().strip() for i in range(nav.count())]
        assert labels == ["Food", "Gym", "Month", "Progress", "Settings"], labels

        # ---- Food: essentials strip
        strip = pg.locator("[data-testid=essentials-strip]")
        assert strip.count() == 1
        sb = strip.bounding_box()
        assert sb["height"] <= 64, f"strip too tall {sb['height']}"
        results[tag + " strip_h"] = round(sb["height"])
        assert "0.0/2.5L" in pg.locator("[data-testid=water-value]").inner_text()
        for _ in range(5):
            pg.locator("[data-testid=water-add]").click()
        assert "1.25/2.5L" in pg.locator("[data-testid=water-value]").inner_text(), pg.locator("[data-testid=water-value]").inner_text()
        pg.locator("[data-testid=creatine-toggle]").click()
        assert pg.locator("[data-testid=creatine-toggle]").get_attribute("aria-pressed") == "true"
        pg.locator("[data-testid=steps-button]").click()
        pg.locator("[data-testid=steps-input]").fill("8 500")
        check_inputs_16px(pg, tag + " steps")
        pg.locator("[data-testid=steps-save]").click()
        assert pg.locator("[data-testid=steps-value]").inner_text().strip() == "8,500"
        pg.locator("[data-testid=water-label]").click()
        pg.locator("[data-testid=water-target-input]").fill("3000")
        pg.locator("[data-testid=water-target-save]").click()
        assert "1.25/3.0L" in pg.locator("[data-testid=water-value]").inner_text()
        pg.reload(wait_until="networkidle")
        assert "1.25/3.0L" in pg.locator("[data-testid=water-value]").inner_text(), "water not persisted"
        assert pg.locator("[data-testid=creatine-toggle]").get_attribute("aria-pressed") == "true", "creatine not persisted"
        assert pg.locator("[data-testid=steps-value]").inner_text().strip() == "8,500", "steps not persisted"
        stored = pg.evaluate("() => JSON.parse(localStorage.getItem('kcal_lift_data_v1')).dailyEssentials")
        assert list(stored.values())[0] == {"waterMl": 1250, "creatine": True, "steps": 8500}, stored
        no_overflow(pg, tag + " food")
        check_inputs_16px(pg, tag + " food")
        if PREVIEW and vw == 390: pg.screenshot(path=os.path.join(PREVIEW, "v38-food.png"))

        # ---- Settings toggle
        nav_to(pg, "Settings")
        t = pg.locator("[data-testid=toggle-essentials]")
        t.scroll_into_view_if_needed()
        assert t.get_attribute("aria-checked") == "true"
        t.click()
        nav_to(pg, "Food")
        assert pg.locator("[data-testid=essentials-strip]").count() == 0, "strip not hidden"
        nav_to(pg, "Settings")
        pg.locator("[data-testid=toggle-essentials]").click()
        nav_to(pg, "Food")
        assert pg.locator("[data-testid=essentials-strip]").count() == 1, "strip not shown again"

        # ---- Progress: 3 segments + check-in
        nav_to(pg, "Progress")
        segs = pg.locator("[role=tablist][aria-label='Progress view'] [role=tab]")
        assert [segs.nth(i).inner_text().strip() for i in range(segs.count())] == ["Weight", "Strength", "Body"]
        card = pg.locator("[data-testid=checkin-card]")
        assert card.count() == 1
        summ = pg.locator("[data-testid=weight-summary]").bounding_box()
        assert card.bounding_box()["y"] >= summ["y"] + summ["height"] - 1, "check-in not under summary"
        kcal_txt = pg.locator("[data-testid=checkin-kcal]").inner_text()
        assert "2,090" in kcal_txt and "6/7" in kcal_txt, kcal_txt
        trend_txt = pg.locator("[data-testid=checkin-trend]").inner_text()
        verdict = pg.locator("[data-testid=checkin-verdict]").inner_text()
        results[tag + " checkin"] = [kcal_txt.replace("\n", " "), trend_txt, verdict]
        apply_btn = pg.locator("[data-testid=checkin-apply]")
        assert apply_btn.count() == 1, "expected Apply for flat cut trend: " + verdict
        assert "150 kcal" in apply_btn.inner_text()
        no_overflow(pg, tag + " weight")
        check_inputs_16px(pg, tag + " weight")
        if PREVIEW and vw == 390: pg.screenshot(path=os.path.join(PREVIEW, "v38-weight.png"))
        apply_btn.click()
        assert pg.locator("[data-testid=checkin-applied]").count() == 1
        assert pg.locator("[data-testid=checkin-apply]").count() == 0
        tg = pg.evaluate("() => JSON.parse(localStorage.getItem('kcal_lift_data_v1')).settings.targets.kcal")
        assert tg == 2050, tg
        results[tag + " applied_target"] = tg

        # ---- Strength
        pg.locator("[data-testid=progress-seg-strength]").click()
        sel = pg.locator("[data-testid=strength-select]")
        assert sel.input_value() and sel.locator("option").all_inner_texts()[0] == "Bench Press", sel.locator("option").all_inner_texts()
        assert "Pull Up" not in sel.locator("option").all_inner_texts()
        hv = pg.locator("[data-testid=pr-heaviest]").inner_text()
        assert "82.5" in hv and "5" in hv, hv
        assert pg.locator("[data-testid=strength-weight-dot]").count() == 8
        for r in ["30D", "ALL", "90D"]:
            pg.locator(f"[data-testid=strength-range-{r}]").click()
        pg.locator("[data-testid=strength-range-ALL]").click()
        ch = pg.locator("[data-testid=strength-chart]")
        cb = ch.bounding_box()
        ch.click(position={"x": cb["width"] * 0.7, "y": cb["height"] * 0.5}, force=True)
        ro = pg.locator("[data-testid=strength-readout]").inner_text()
        assert "1RM" in ro and "vol" in ro, ro
        results[tag + " strength"] = [hv, pg.locator("[data-testid=pr-1rm]").inner_text(), pg.locator("[data-testid=pr-volume]").inner_text(), ro]
        sel.select_option(label="Back Squat")
        assert "120" in pg.locator("[data-testid=pr-heaviest]").inner_text()
        sel.select_option(label="Bench Press")
        no_overflow(pg, tag + " strength")
        check_inputs_16px(pg, tag + " strength")
        if PREVIEW and vw == 390: pg.screenshot(path=os.path.join(PREVIEW, "v38-strength.png"))

        # ---- Body: measurements + photos
        pg.locator("[data-testid=progress-seg-body]").click()
        assert pg.locator("[data-testid=measurement-snapshot]").count() == 1
        assert pg.locator("[data-testid=photos-section]").count() == 1
        assert "Not included in JSON backups" in pg.locator("[data-testid=photos-section]").inner_text()
        inp = pg.locator("[data-testid=photo-input]")
        pg.locator("[data-testid=photo-date]").fill(dk(28))
        inp.set_input_files("/workspace/photo_a.jpg")
        pg.wait_for_selector("[data-testid=photo-saved]")
        pg.locator("[data-testid=photo-date]").fill(dk(1))
        pg.locator("[data-testid=photo-angle-side]").click()
        inp.set_input_files("/workspace/photo_b.jpg")
        pg.wait_for_function("() => document.querySelectorAll('[data-testid=photo-thumb]').length === 2")
        idb = pg.evaluate("""() => new Promise((res) => { const r = indexedDB.open('dayzero_photos_v1'); r.onsuccess = () => { const db = r.result; const g = db.transaction('photos').objectStore('photos').getAll(); g.onsuccess = () => res(g.result.map(p => [p.date, p.angle, p.blob.type, p.blob.size])); }; })""")
        assert len(idb) == 2 and all(x[2] == "image/jpeg" for x in idb), idb
        results[tag + " idb"] = idb
        ls_size = pg.evaluate("() => localStorage.getItem('kcal_lift_data_v1').length")
        assert ls_size < 20000, ls_size
        pg.reload(wait_until="networkidle")
        nav_to(pg, "Progress")
        pg.locator("[data-testid=progress-seg-body]").click()
        pg.wait_for_function("() => document.querySelectorAll('[data-testid=photo-thumb]').length === 2")
        thumbs = pg.locator("[data-testid=photo-thumb]")
        assert thumbs.nth(0).get_attribute("data-date") == dk(1), "newest first"
        no_overflow(pg, tag + " body")
        check_inputs_16px(pg, tag + " body")
        if PREVIEW and vw == 390: pg.screenshot(path=os.path.join(PREVIEW, "v38-body.png"), full_page=True)
        pg.locator("[data-testid=compare-toggle]").click()
        pg.wait_for_selector("[data-testid=compare-view]")
        pg.wait_for_selector("[data-testid=compare-left-img]")
        pg.wait_for_selector("[data-testid=compare-right-img]")
        assert pg.locator("[data-testid=compare-left-img]").get_attribute("src").startswith("blob:")
        ctxt = pg.locator("[data-testid=compare-view]").inner_text()
        assert "kg" in ctxt, ctxt
        no_overflow(pg, tag + " compare")
        check_inputs_16px(pg, tag + " compare")
        if PREVIEW and vw == 390: pg.screenshot(path=os.path.join(PREVIEW, "v38-compare.png"), full_page=True)
        pg.locator("[data-testid=compare-toggle]").click()
        pg.locator("[data-testid=photo-delete]").first.click()
        pg.locator("[data-testid=photo-delete-confirm]").click()
        pg.wait_for_function("() => document.querySelectorAll('[data-testid=photo-thumb]').length === 1")
        pg.reload(wait_until="networkidle")
        nav_to(pg, "Progress")
        pg.locator("[data-testid=progress-seg-body]").click()
        pg.wait_for_timeout(400)
        assert pg.locator("[data-testid=photo-thumb]").count() == 1, "delete not persisted"

        # Rest timer absent
        for tab in ["Food", "Gym", "Month", "Progress", "Settings"]:
            nav_to(pg, tab)
            assert "rest timer" not in pg.inner_text("body").lower(), f"rest timer on {tab}"
            no_overflow(pg, tag + " " + tab)
        ctx.close()
    b.close()

print(json.dumps({"results": results, "errors": errs, "bad_requests": bad}, indent=1, default=str))
assert not errs, errs
assert not bad, bad
print("OK")
