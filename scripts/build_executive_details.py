#!/usr/bin/env python3
"""Explanations for the FY2028-29 request tab: what each program does, what each
new request pays for, and the capital projects.

Reads four hand-checked tables in scripts/exec_fy2829/ and writes
docs/js/exec_biennium_details_fy2829.json. Labels are plain-language versions
of each volume's "Description of Request" and project list; amounts are the
state's. Tags: G = Green Fee, M = moved between programs, not new money.

Nothing is written unless
  * capital projects add up to every program's capital line, and
  * requests add up, by department and fund, to the state's own "request minus
    base budget" (each volume's Operating Budget page), except in EXCEPTIONS.
Where a program page disagrees with those totals, the table uses the figure
the totals support: HMS777 kauhale FY2028 (page says $35.25M), TRN595 wildfire
(page says $15M), ATG100 civil rights attorney FY2029 (page says $57,500),
ATG105 FY2028 (page says $510,870).
"""
import collections
import csv
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from compare_drafts import DRAFTS_DIR, UNFUNDED_TEMP, FastBudgetParser  # noqa: E402
from parse_executive_biennium import MOVED  # noqa: E402

SRC = HERE / "exec_fy2829"
JS = HERE.parent / "docs/js"
OUT = JS / "exec_biennium_details_fy2829.json"

# Amounts the volumes do not itemize, or print inconsistently: state minus ours.
EXCEPTIONS = {
    ("HMS", "A"): (-45751000, -45751000),  # base still holds one-time FY27 Medicaid money (HMS401)
    ("HMS", "N"): (270, 270),
    ("HTH", "W"): (-30, 0),
    ("TRN", "B"): (32082371, 23632432),  # airport requests listed without amounts
}
GREEN_FEE = (63918000, 66380000)  # Budget in Brief, p. 10: $63.9M and $66.4M


def table(name):
    with open(SRC / name, newline="") as f:
        return list(csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE))[1:]


def amounts(text):
    out = {}
    for part in filter(None, text.split("; ")):
        fund, pair = part.split(" ")
        out[fund] = [int(n) for n in pair.split("/")]
    return out


def add(total, key, pair):
    total[key][0] += pair[0]
    total[key][1] += pair[1]


def fy27_positions():
    """{program: [permanent, temporary]} in Act 175 (HB1800 CD1)."""
    out = collections.defaultdict(lambda: [0, 0])
    for a in FastBudgetParser(fy1=2026, fy2=2027).parse(str(DRAFTS_DIR / "HB1800_CD1.txt")):
        if a.fiscal_year == 2027 and a.positions:
            pid = MOVED.get(a.program_id, a.program_id)  # where the request lists it
            out[pid][0] += a.positions - a.positions_temp
            out[pid][1] += a.positions_temp
    for (pid, _), n in UNFUNDED_TEMP.items():
        out[pid][1] += n
    return {k: [round(n, 2) for n in v] for k, v in out.items()}


def build():
    fy27 = fy27_positions()
    data = json.loads((JS / "exec_biennium_fy2829.json").read_text())
    base = {tuple(k.split(" ")): v for k, v in json.loads((SRC / "base.json").read_text()).items()}
    problems, programs = [], {}
    for pid, name, does, page, *pos in table("programs.tsv"):
        entry = {"name": name, "does": does}
        if page:
            entry["page"] = int(page)
        pos = fy27.get(pid, [0, 0]) + [float(n) for n in pos]
        if any(pos):
            entry["pos"] = pos  # permanent and temporary for FY27, FY28, FY29
        programs[pid] = entry
    if set(programs) != set(data["programs"]):
        problems.append(f"programs differ: {set(programs) ^ set(data['programs'])}")

    asked, moved, projects, green = (collections.defaultdict(lambda: [0, 0]) for _ in range(4))
    for pid, label, tag, amt in table("requests.tsv"):
        a = amounts(amt)
        asks = programs[pid].setdefault("asks", [])
        same = next((x for x in asks if x[:2] == [label, tag] and x[2] and a and not set(x[2]) & set(a)), None)
        if same:  # the state lists one request once per fund
            same[2].update(a)
        else:
            asks.append([label, tag, dict(a)])
        for fund, pair in a.items():
            key = (data["programs"][pid]["dept"], fund)
            add(asked, key, pair)
            if tag == "M":
                add(moved, key, pair)
            if tag == "G":
                add(green, "all", pair)
    for pid, number, label, tag, page, amt in table("projects.tsv"):
        a = amounts(amt)
        programs[pid].setdefault("projects", []).append([label, tag, int(page), a])
        for fund, pair in a.items():
            add(projects, (pid, fund), pair)
            if tag == "G":
                add(green, "all", pair)

    capital, request = (collections.defaultdict(lambda: [0, 0]) for _ in range(2))
    for pid, section, fund, _, fy28, fy29 in data["rows"]:
        if section == "C":
            if fy28 or fy29:
                capital[pid, fund] = [fy28, fy29]
        elif pid[:3] != "SUB":
            add(request, (data["programs"][pid]["dept"], fund), (fy28, fy29))
    if dict(capital) != dict(projects):
        problems.append(f"capital differs: {[k for k in {**capital, **projects} if capital.get(k) != projects.get(k)]}")
    for key in sorted(set(request) | set(asked)):
        b = base.get(key, [0, 0])
        left = tuple(request[key][i] - b[i] - asked[key][i] for i in (0, 1))
        if left != EXCEPTIONS.get(key, (0, 0)):
            problems.append(f"{key}: state adds differ from our requests by {left}")
    problems += [f"{k}: moves between programs do not cancel, {v}" for k, v in moved.items() if any(v) and k != ("HTH", "A")]
    if tuple(green["all"]) != GREEN_FEE:
        problems.append(f"Green Fee {green['all']} != {GREEN_FEE}")
    return programs, problems


if __name__ == "__main__":
    programs, problems = build()
    if problems:
        sys.exit("\n".join(problems))
    out = {"departments": dict(table("departments.tsv")), "programs": programs}
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("wrote", OUT, OUT.stat().st_size // 1024, "KB")
