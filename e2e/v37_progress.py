"""E2E v3.7: Progress tracker. Usage: python3 e2e/v37_progress.py <base_url> [preview_dir]"""
import json, sys, os, datetime
from playwright.sync_api import sync_playwright

BASE = sys.argv[1]
PREVIEW = sys.argv[2] if len(sys.argv) > 2 else None
today = datetime.date.today()
def dk(days_ago): return (today - datetime.timedelta(days=days_ago)).isoformat()

weights = [86.4, 86.1, 86.3, 85.9, 85.6, 85.8, 85.4, 85.5, 85.1, 85.3, 84.9, 85.0, 84.7, 84.8, 84.5, 84.6, 84.3, 84.4, 84.1, 84.3, 84.0]
days = [34, 33, 31, 29, 27, 26, 24, 22, 20, 19, 17, 15, 13, 12, 10, 8, 6, 5, 3, 2, 1]
SEED = {
    "version": 1,
    "settings": {"targets": {"kcal": 2200, "protein": 160, "carbs": 220, "fat": 70}, "geminiApiKey": "", "nutritionGoal": "cut"},
    "foods": [], "foodLogs": [], "workouts": [],
    "weightLogs": [{"id": f"wt_{i}", "date": dk(d), "weightKg": w} for i, (d, w) in enumerate(zip(days, weights))],
    "goalWeightKg": 82,
    "measurementLogs": [
        {"id": "m1", "date": dk(28), "waistCm": 93.5, "chestCm": 104, "armsCm": 37.5, "thighsCm": 59},
        {"id": "m2", "date": dk(14), "waistCm": 92.4, "chestCm": 104.5, "armsCm": 37.8, "thighsCm": 58.6},
        {"id": "m3", "date": dk(2), "waistCm": 91.6, "chestCm": 104.2, "armsCm": 38, "thighsCm": 58.4},
    ],
}

errs, bad, results = [], [], {}

def no_overflow(pg, label):
    sw, iw = pg.evaluate("[document.documentElement.scrollWidth, window.innerWidth]")
    assert sw <= iw, f"{label}: scrollWidth {sw} > innerWidth {iw}"

def check_inputs_16px(pg, label):
    sizes = pg.evaluate("""() => Array.from(document.querySelectorAll('input, textarea, select'))
      .filter(el => el.offsetParent !== null)
      .map(el => parseFloat(getComputedStyle(el).fontSize))""")
    assert sizes, f"{label}: no inputs found"
    for sz in sizes:
        assert sz >= 16.0, f"{label}: input font-size {sz} < 16px"
    return len(sizes)

with sync_playwright() as p:
    b = p.chromium.launch(headless=True, executable_path="/usr/bin/google-chrome")
    for vw, vh in [(375, 667), (390, 844)]:
        tag = f"{vw}x{vh}"
        ctx = b.new_context(viewport={"width": vw, "height": vh}, device_scale_factor=2, has_touch=True, is_mobile=True)
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.on("response", lambda r: bad.append((r.status, r.url)) if r.status >= 400 else None)
        pg.goto(BASE, wait_until="networkidle")
        pg.evaluate("(d) => localStorage.setItem('kcal_lift_data_v1', JSON.stringify(d))", SEED)
        pg.reload(wait_until="networkidle")

        # 5 tabs fit
        nav = pg.locator("nav[aria-label='Primary navigation'] button")
        assert nav.count() == 5, nav.count()
        labels = [nav.nth(i).inner_text().strip() for i in range(5)]
        assert labels == ["Food", "Gym", "Month", "Progress", "Settings"], labels
        boxes = [nav.nth(i).bounding_box() for i in range(5)]
        for bx in boxes:
            assert bx["x"] >= 0 and bx["x"] + bx["width"] <= vw + 0.5, bx
        no_overflow(pg, tag + " food")

        pg.get_by_role("button", name="Progress").click()
        pg.wait_for_selector("[data-testid=progress-tab]")
        assert pg.locator("[data-testid=latest-weight]").inner_text().strip() == "84.0"
        assert pg.locator("[data-testid=daily-dot]").count() > 5
        assert pg.locator("[data-testid=avg-line]").count() == 1
        assert pg.locator("[data-testid=goal-line]").count() == 1
        no_overflow(pg, tag + " progress")
        n_inputs = check_inputs_16px(pg, tag + " progress")

        # tap chart to read a day
        chart = pg.locator("[data-testid=weight-chart]")
        cb = chart.bounding_box()
        chart.click(position={"x": cb["width"] * 0.6, "y": cb["height"] * 0.5}, force=True)
        readout = pg.locator("[data-testid=chart-readout]").inner_text()
        assert "kg" in readout, readout

        # range switching
        counts = {}
        for r in ["14D", "30D", "90D", "ALL"]:
            pg.locator(f"[data-testid=range-{r}]").click()
            counts[r] = pg.locator("[data-testid=daily-dot]").count()
            no_overflow(pg, tag + " range " + r)
        assert counts["14D"] < counts["30D"] < counts["90D"] or counts["30D"] <= counts["90D"], counts
        assert counts["ALL"] == 21, counts
        pg.locator("[data-testid=range-30D]").click()

        # log with Norwegian comma
        pg.locator("[data-testid=weight-input]").fill("84,2")
        pg.locator("[data-testid=log-weight]").click()
        assert pg.locator("[data-testid=latest-weight]").inner_text().strip() == "84.2"
        stored = pg.evaluate("() => JSON.parse(localStorage.getItem('kcal_lift_data_v1'))")
        todays = [w for w in stored["weightLogs"] if w["date"] == today.isoformat()]
        assert len(todays) == 1 and todays[0]["weightKg"] == 84.2, todays
        # same date again updates, no duplicate
        pg.locator("[data-testid=weight-input]").fill("84.1")
        pg.locator("[data-testid=log-weight]").click()
        stored = pg.evaluate("() => JSON.parse(localStorage.getItem('kcal_lift_data_v1'))")
        todays = [w for w in stored["weightLogs"] if w["date"] == today.isoformat()]
        assert len(todays) == 1 and todays[0]["weightKg"] == 84.1, todays
        assert pg.locator("[data-testid=weight-row]").count() == 22

        # edit an older row
        rows = pg.locator("[data-testid=weight-row]")
        rows.nth(3).locator("[data-testid=row-edit]").click()
        pg.locator("[data-testid=edit-weight]").fill("84,9")
        check_inputs_16px(pg, tag + " edit")
        no_overflow(pg, tag + " edit")
        pg.locator("[data-testid=edit-save]").click()
        assert "84.9" in rows.nth(3).inner_text(), rows.nth(3).inner_text()

        # delete a row (confirm)
        before = rows.count()
        rows.nth(5).locator("[data-testid=row-delete]").click()
        rows.nth(5).locator("[data-testid=delete-confirm]").click()
        assert rows.count() == before - 1

        # goal editor
        pg.locator("[data-testid=goal-pill]").click()
        pg.locator("[aria-label='Goal weight kg']").fill("81,5")
        check_inputs_16px(pg, tag + " goal")
        pg.locator("[data-testid=goal-save]").click()
        assert "81.5" in pg.locator("[data-testid=goal-pill]").inner_text()

        # reload persists
        pg.reload(wait_until="networkidle")
        pg.get_by_role("button", name="Progress").click()
        assert pg.locator("[data-testid=latest-weight]").inner_text().strip() == "84.1"
        assert "81.5" in pg.locator("[data-testid=goal-pill]").inner_text()
        pg.locator("[data-testid=range-30D]").click()

        # screenshot of weight view (chart visible)
        pg.locator("[data-testid=weight-chart-card]").scroll_into_view_if_needed()
        pg.evaluate("window.scrollTo(0, 0)")
        if PREVIEW:
            pg.screenshot(path=os.path.join(PREVIEW, f"27-v37-progress-{vw}.png"), full_page=True)

        # measurements
        pg.locator("[data-testid=progress-seg-measurements]").click()
        pg.wait_for_selector("[data-testid=measurement-snapshot]")
        assert "91.6" in pg.locator("[data-testid=snap-waistCm]").inner_text()
        assert "−0.8 cm" in pg.locator("[data-testid=snap-waistCm]").inner_text(), pg.locator("[data-testid=snap-waistCm]").inner_text()
        check_inputs_16px(pg, tag + " measurements")
        no_overflow(pg, tag + " measurements")
        pg.locator("[data-testid=log-measurement]").click()
        assert pg.locator("[data-testid=m-error]").is_visible()
        pg.locator("[data-testid=m-waistCm]").fill("91,2")
        pg.locator("[data-testid=log-measurement]").click()
        assert "91.2" in pg.locator("[data-testid=snap-waistCm]").inner_text()
        assert pg.locator("[data-testid=measurement-row]").count() == 4
        pg.locator("[data-testid=measurement-row]").nth(1).locator("[data-testid=m-row-edit]").click()
        check_inputs_16px(pg, tag + " m edit")
        no_overflow(pg, tag + " m edit")
        pg.locator("[data-testid=measurement-edit] button", has_text="Cancel").click()
        pg.locator("[data-testid=measurement-row]").nth(3).locator("[data-testid=m-row-delete]").click()
        pg.locator("[data-testid=measurement-row]").nth(3).locator("[data-testid=m-delete-confirm]").click()
        assert pg.locator("[data-testid=measurement-row]").count() == 3
        if PREVIEW:
            pg.screenshot(path=os.path.join(PREVIEW, f"27-v37-measurements-{vw}.png"), full_page=True)

        # existing data preserved
        stored = pg.evaluate("() => JSON.parse(localStorage.getItem('kcal_lift_data_v1'))")
        assert stored["settings"]["targets"]["kcal"] == 2200
        results[tag] = {"ranges": counts, "inputs_checked": n_inputs, "weights": len(stored["weightLogs"]), "measurements": len(stored["measurementLogs"])}

        # empty state
        pg.evaluate("() => localStorage.removeItem('kcal_lift_data_v1')")
        pg.reload(wait_until="networkidle")
        pg.get_by_role("button", name="Progress").click()
        assert pg.locator("[data-testid=chart-empty]").is_visible()
        no_overflow(pg, tag + " empty")
        if PREVIEW and vw == 390:
            pg.screenshot(path=os.path.join(PREVIEW, "27-v37-progress-empty-390.png"), full_page=True)
        ctx.close()
    b.close()

print(json.dumps({"results": results, "errors": errs, "bad_responses": bad}, indent=1))
assert not errs, errs
assert not bad, bad
print("OK")
