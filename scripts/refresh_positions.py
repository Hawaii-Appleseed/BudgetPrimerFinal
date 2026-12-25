#!/usr/bin/env python3
"""Refresh the position counts in the tracker's published JSON files.

The files carry hand-merged fields (worksheet reasons, governor's messages), so
they can't just be regenerated. This rewrites position fields only, from the
bill text, and stops if any dollar amount differs from what the bill says.

    python scripts/refresh_positions.py          # rewrite
    python scripts/refresh_positions.py --check  # report, change nothing
"""
import json
import logging
import sys

from compare_drafts import DRAFTS_DIR, JSON_DIR, PROJECT_ROOT, UNFUNDED_TEMP, compare_drafts
from budgetprimer.parsers.fast_parser import FastBudgetParser

COMPARISONS = [
    ("draft_comparison_fy26.json", "CD1", 2026), ("draft_comparison_fy27.json", "CD1", 2027),
    ("draft_comparison_fy26_sd1.json", "SD1", 2026), ("draft_comparison_fy27_sd1.json", "SD1", 2027),
    ("draft_comparison.json", "SD1", 2027),
]
# Governor's supplemental request, 22_HMS.pdf p. 37. The PDF parser misses this
# page's position rows: 121 permanent and 50 temporary in both years.
GOVERNOR = {"HMS229": (171.0, 50.0)}


def key(r):
    return tuple(r.get(k) for k in ("program_id", "department_code", "fund_type", "section", "category"))


def dump(data, like):
    """Serialize the way the file already is, so diffs show only what changed."""
    ascii_only = like.isascii()
    if "\n" not in like.strip():
        return json.dumps(data, ensure_ascii=ascii_only, separators=(",", ":"))
    return json.dumps(data, ensure_ascii=ascii_only, indent=2) + ("\n" if like.endswith("\n") else "")


def refreshed():
    """Yield (path, old text, new text) for each published file."""
    logging.disable(logging.WARNING)
    bill = lambda label: DRAFTS_DIR / f"HB1800_{label}.txt"
    for name, label, fy in COMPARISONS:
        path = JSON_DIR / name
        old = path.read_text()
        data = json.loads(old)
        new = {key(r): r for r in compare_drafts(bill("HD1"), bill(label), "HD1", label, fy)["comparisons"]}
        amounts = [f"amount_{d}" for d in ("hd1", label.lower())]
        for r in data["comparisons"]:
            match = new.get(key(r))
            if match is None or any((r[a] or 0) != (match[a] or 0) for a in amounts):
                raise SystemExit(f"{name}: {key(r)} no longer matches the bill's dollars")
            r.update({k: match[k] for k in r if k.startswith("positions_") and k in match})
        yield path, old, dump(data, old)

    act250 = PROJECT_ROOT / "data/raw/HB 300 CD 1.txt"
    for name, act, fy in (
        ("departments_act175_fy2026.json", bill("CD1"), 2026), ("departments_act175_fy2027.json", bill("CD1"), 2027),
        ("departments.json", act250, 2026), ("programs.json", act250, 2026),  # the program search page
    ):
        path = JSON_DIR / name
        old = path.read_text()
        data = json.loads(old)
        by_dept = "programs" in data[0]
        rows = [p for d in data for p in d["programs"]] if by_dept else data
        count = {(pid, "T"): n for (pid, _), n in UNFUNDED_TEMP.items()}
        for a in FastBudgetParser(fy1=2026, fy2=2027).parse(str(act)):
            if a.fiscal_year == fy and a.positions:
                k = (a.program_id, a.fund_type.value)
                count[k] = count.get(k, 0) + a.positions
        for pid, _ in UNFUNDED_TEMP:
            if not any(p["program_id"] == pid and p["fund_type"] == "T" for p in rows):
                home = next(d for d in data if d["code"] == pid[:3])["programs"] if by_dept else data
                at = max(i for i, p in enumerate(home) if p["program_id"] == pid and p["section"] == "Operating")
                home.insert(at + 1, {**home[at], "fund_type": "T", "fund_category": "Trust Funds", "amount": 0.0, "positions": 0})
        for p in [p for d in data for p in d["programs"]] if by_dept else data:
            n = count.pop((p["program_id"], p["fund_type"]), 0) if p["section"] == "Operating" else 0
            if n != (p.get("positions") or 0):
                p["positions"] = round(n, 2)
        if count:
            raise SystemExit(f"{name}: positions with no matching row: {count}")
        for dept in data if by_dept else ():
            dept["positions"] = round(sum(p.get("positions") or 0 for p in dept["programs"]), 2)
        yield path, old, dump(data, old)

    path = JSON_DIR / "governor_request.json"
    old = path.read_text()
    data = json.loads(old)
    for r in data:
        if r["program_id"] in GOVERNOR:
            total, temp = GOVERNOR[r["program_id"]]
            r.update(positions_fy2026=total, positions_fy2027=total, positions_temp_fy2026=temp, positions_temp_fy2027=temp)
    yield path, old, dump(data, old)


if __name__ == "__main__":
    for path, old, new in list(refreshed()):
        stale = old != new
        print(f"{path.name}: {'stale' if stale else 'current'}")
        if stale and "--check" not in sys.argv:
            path.write_text(new)
