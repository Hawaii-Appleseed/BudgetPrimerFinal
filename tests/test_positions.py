"""The tracker's position counts must match the bill and the state's own totals."""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from budgetprimer.parsers.fast_parser import FastBudgetParser  # noqa: E402
import refresh_positions  # noqa: E402

JS = ROOT / "docs/js"


def test_published_positions_are_current():
    stale = [path.name for path, old, new in refresh_positions.refreshed() if old != new]
    assert stale == []


def test_every_fund_counts_toward_a_program():
    """ATG100 has staff in seven funds; keeping only the largest showed 340, not 541."""
    rows = json.loads((JS / "draft_comparison_fy27.json").read_text())["comparisons"]
    assert {(r["positions_cd1"], r["positions_temp_cd1"]) for r in rows if r["program_id"] == "ATG100"} == {(540.78, 44.5)}


def test_capital_in_another_department_adds_no_positions():
    rows = json.loads((JS / "draft_comparison_fy27.json").read_text())["comparisons"]
    assert all(not r["positions_cd1"] for r in rows if r["program_id"] == "EDN100" and r["department_code"] != "EDN")


def test_tabs_agree_on_the_enacted_total():
    rows = json.loads((JS / "draft_comparison_fy27.json").read_text())["comparisons"]
    bill = {(r["program_id"], r["department_code"]): r["positions_cd1"] or 0 for r in rows}
    departments = json.loads((JS / "departments_act175_fy2027.json").read_text())
    details = json.loads((JS / "exec_biennium_details_fy2829.json").read_text())["programs"]
    assert round(sum(bill.values()), 2) == round(sum(d["positions"] for d in departments), 2) == 51740.73
    assert round(sum(sum(p.get("pos", [0, 0])[:2]) for p in details.values()), 2) == 51740.73


def test_blank_first_year_positions_are_read(tmp_path):
    bill = tmp_path / "bill.txt"
    bill.write_text(
        "SECTION 3. APPROPRIATIONS\nA.  ECONOMIC DEVELOPMENT\n"
        "1.   AGS892 - STATE BUILDING CODE COUNCIL\n"
        "                                                      *          2.00*\n"
        "                                                   3.00          3.50#\n"
        "OPERATING                         AGS                 A       326,882A\n")
    got = [(a.fiscal_year, a.positions, a.positions_temp) for a in FastBudgetParser(fy1=2026, fy2=2027).parse(str(bill))]
    assert got == [(2027, 5.5, 3.5)]
