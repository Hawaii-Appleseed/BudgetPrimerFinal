"""Parse the Governor's FB 2027-29 Executive Biennium Budget department volumes.

Reads the P61-A "Operating and Capital Appropriations" page of every program
and writes docs/js/exec_biennium_fy2829.json: FY2027 (enacted, from the
tracker's own Act 175 data, because the volumes regroup some FY2027 programs)
next to the FY2028 and FY2029 requests, by program, section and fund.

The PDFs carry an OCR text layer, so nothing is trusted unchecked: each
program's fund lines must add up to that program's printed section totals, and
the department and statewide sums must match the printed statewide summaries
(EXPECTED_* below, from volume 06). Any mismatch exits non-zero.

  python3 scripts/parse_executive_biennium.py <folder with 08.pdf … 28.pdf and urls.txt>
"""
from __future__ import annotations

import json
import pathlib
import re
import sys
from concurrent.futures import ProcessPoolExecutor

SOURCE = "https://budget.hawaii.gov/budget/executive-biennium-budget-fiscal-budget-2027-2029/"
OUT = pathlib.Path(__file__).resolve().parents[1] / "docs/js/exec_biennium_fy2829.json"
YEARS = ["2026", "2027", "2028", "2029"]

VOLUMES = {
    "08": "AGS", "09": "AGR", "10": "ATG", "11": "BUF", "12": "BED", "13": "CCA",
    "14": "PSD", "15": "DEF", "16": "EDN", "17": "GOV", "18": "HHL", "19": "HTH",
    "20": "HRD", "21": "HMS", "22": "LBR", "23": "LNR", "24": "LAW", "25": "LTG",
    "26": "TAX", "27": "TRN", "28": "UOH",
}
NAMES = {
    "AGS": "Department of Accounting and General Services",
    "AGR": "Department of Agriculture and Biosecurity",
    "ATG": "Department of the Attorney General",
    "BUF": "Department of Budget and Finance",
    "BED": "Department of Business, Economic Development, and Tourism",
    "CCA": "Department of Commerce and Consumer Affairs",
    "PSD": "Department of Corrections and Rehabilitation",
    "DEF": "Department of Defense", "EDN": "Department of Education",
    "GOV": "Office of the Governor", "HHL": "Department of Hawaiian Home Lands",
    "HTH": "Department of Health", "HRD": "Department of Human Resources Development",
    "HMS": "Department of Human Services",
    "LBR": "Department of Labor and Industrial Relations",
    "LNR": "Department of Land and Natural Resources", "LAW": "Department of Law Enforcement",
    "LTG": "Office of the Lieutenant Governor", "TAX": "Department of Taxation",
    "TRN": "Department of Transportation", "UOH": "University of Hawaiʻi",
}
# Volume 06 printed totals (FY2028, FY2029). EDN includes charter schools and
# public libraries; HTH includes HHSC.
EXPECTED_OP = {
    "AGS": (263483274, 261533707), "AGR": (87396298, 84373476), "ATG": (152509300, 151050190),
    "BED": (360573700, 362087143), "BUF": (5159082488, 5467090641), "CCA": (118763242, 116792615),
    "PSD": (346012902, 354675692), "DEF": (122651443, 123843567),
    "EDN": (3005450742 + 197340854 + 57823038, 3029151372 + 199328700 + 58659578),
    "GOV": (5315798, 5457119), "HHL": (93825818, 94263848),
    "HTH": (1408252616 + 935887544, 1409119333 + 969640130), "HRD": (39423194, 38398624),
    "HMS": (5122520714, 5153015177), "LBR": (471893762, 473905223), "LNR": (355091127, 346891302),
    "LAW": (112956080, 113493040), "LTG": (2658721, 2716500), "TAX": (45712342, 46717059),
    "TRN": (1780679381, 1835735761), "UOH": (1433036460, 1461550255),
}
EXPECTED_CAP = {
    "AGS": (62504000, 10004000), "AGR": (36800000, 17600000), "BED": (135690000, 5002000),
    "PSD": (77000000, 10000000), "DEF": (136640000, 20533000), "EDN": (604000000, 305000000),
    "HHL": (61200000, 51200000), "HTH": (17622000 + 64598000, 45780000), "HMS": (25000000, 13000000),
    "LNR": (62350000, 36700000), "TRN": (2006978000, 1027555000), "UOH": (138750000, 0),
}
STATE_OP = (21678340838, 22159490052)
STATE_GF_OP = (11411153527, 11836911837)
STATE_CAP = (3429132000, 1542374000)

ACT175 = OUT.with_name("departments_act175_fy2027.json")
ACT175_TOTALS = (20315201838, 4533833000)  # operating, capital
# Programs the request folds into another; FY2027 moves with them so the
# comparison is like for like.
MOVED = {"AGS881": "BED190", **{f"BED{n}": "BED113" for n in range(114, 119)}}
PROGRAM_NOTES = {
    # FY27 is the budget act only. These come from reading every 2025 and 2026
    # act for a FY2026-27 appropriation that matches a program here.
    "BUF761": "FY2027 leaves out about $52 million for health premiums in separate pay raise laws.",
    "LNR101": "FY2027 includes $87 million in general funds for Green Fee projects. The request puts Green Fee money in individual programs.",
    "EDN450": "The operating increase is a $30 million spending limit for school impact fees. FY2027 leaves out $176 million that Act 123 of 2026 provides for King Kamehameha III Elementary.",
    "LBR903": "FY2027 leaves out $20 million for grants to nonprofits, which Act 175 of 2026 lists separately. The request has no new money for these grants.",
    "HMS401": "FY2027 leaves out $16.5 million from Act 21 of 2026, which the Department of Human Services said would expand its Premium Assistance Program. The request adds $12 million a year for that program, $4.5 million less.",
    "HMS501": "FY2027 leaves out $1.8 million that Act 297 of 2025 provides for Safe Spaces for Youth.",
    "BED170": "FY2027 leaves out $4.8 million that Act 99 of 2026 provides for operations.",
    "BED143": "FY2027 leaves out $2.6 million that Act 99 of 2026 provides for operations.",
    "BED150": "FY2027 leaves out $1 million that Act 99 of 2026 provides for operations.",
    "DEF118": "FY2027 leaves out $100 million that Act 99 of 2026 provides from the major disaster fund.",
    "AGS901": "FY2027 leaves out $3 million that Act 135 of 2026 provides for the state construction manager’s office.",
    "HMS777": "FY2027 leaves out $30.2 million that Act 309 of 2025 separately provides for kauhale and ʻOhana Zones.",
    "BUF101": "Mostly the Mass Transit Special Fund. FY2027 leaves out $600 million that Act 99 of 2026 separately allows from that fund.",
    "BED190": "Listed under Accounting and General Services (AGS881) in FY2027.",
    "BED113": "FY2027 combines the six Hawaiʻi Tourism Authority programs (BED113–118) that the request merges into one.",
}

FUNDS = [  # (letters-only label prefix, code, category) — longest first
    ("OTHERFEDERALFUND", "P", "Other Federal Funds"),
    ("INTERDEP", "U", "Interdepartmental Transfers"),
    ("PRIVATECONTRIB", "R", "Private Contributions"),
    ("GOBONDSREIMB", "C", "General Obligation Bond Fund"),
    ("GOREIMB", "C", "General Obligation Bond Fund"),
    ("GENERALOBL", "C", "General Obligation Bond Fund"),
    ("GOBOND", "C", "General Obligation Bond Fund"),
    ("REVENUEBOND", "E", "Revenue Bond Funds"),
    ("REVOLVINGFUND", "W", "Revolving Funds"),
    ("GENERALFUND", "A", "General Funds"),
    ("SPECIALFUND", "B", "Special Funds"),
    ("FEDERALFUND", "N", "Federal Funds"),
    ("COUNTYFUND", "S", "County Funds"),
    ("TRUSTFUND", "T", "Trust Funds"),
    ("OTHERFUND", "X", "Other Funds"),
]
AMOUNT = re.compile(r"^-?\(?\d{1,3}(?:[,.]\d{3})+\)?$|^\d{1,3}$")


def rows_of(page):
    words = sorted(page.get_text("words"), key=lambda w: ((w[1] + w[3]) / 2, w[0]))
    rows, cur, y = [], [], None
    for w in words:
        mid = (w[1] + w[3]) / 2
        if y is None or abs(mid - y) <= 3.5:
            cur.append(w)
            y = mid if y is None else y
        else:
            rows.append(sorted(cur))
            cur, y = [w], mid
    if cur:
        rows.append(sorted(cur))
    return rows


def parse_volume(arg):
    path, dept = arg
    import fitz
    doc = fitz.open(path)
    out, pid, section, mof, edges, unknown = {}, None, None, False, None, []
    for pno, page in enumerate(doc, 1):
        rows = rows_of(page)
        text = [" ".join(w[4] for w in r) for r in rows]
        head = " ".join(text[:8]).upper()
        if "PERFORMANCE MEASURES" in head or "APPROPRIATIONS" not in head or "PROGRAM ID" not in head \
                or "PROGRAM EXPENDITURES" not in head:
            continue
        m = re.search(r"PROGRAM ID: *([A-Z]{3} ?[0-9OIl]{3})\b", " ".join(text[:8]))
        if not m:
            pid = None
            continue
        new = m.group(1).replace(" ", "")
        new = new[:3] + new[3:].replace("O", "0").replace("I", "1").replace("l", "1")
        title = next((re.sub(r"^.*PROGRAM TITLE: *", "", t) for t in text[:8] if "PROGRAM TITLE" in t), "")
        if new != pid:
            pid, section, mof = new, None, False
            out[pid] = {"id": pid, "name": title.strip(), "dept": dept, "pdf_page": pno,
                        "funds": {}, "printed": {}}
        rec = out[pid]
        for r, t in zip(rows, text):
            years = [w for w in r if re.match(r"^20\d\d-\d\d$", w[4])]
            if len(years) >= 4:
                edges = [w[2] for w in years[:4]]
                break
        if not edges:
            unknown.append((pid, pno, "no header"))
            continue
        gap = edges[1] - edges[0]
        for r, t in zip(rows, text):
            label = re.sub(r"[^A-Z]", "", " ".join(
                w[4] for w in r if w[2] < edges[0] - gap * 0.75).upper())
            vals = [0, 0, 0, 0]
            hit = False
            for w in r:
                if w[2] < edges[0] - gap * 0.6 or w[0] > edges[3] + gap * 0.45:
                    continue
                tok = w[4].strip("$|")
                if not AMOUNT.match(tok) or "*" in tok:
                    continue
                i = min(range(4), key=lambda k: abs(edges[k] - w[2]))
                if abs(edges[i] - w[2]) > gap * 0.5:
                    continue
                n = int(re.sub(r"\D", "", tok))
                vals[i] = -n if tok[0] in "-(" else n
                hit = True
            if label.startswith("CURRENTLEASEPAY"):
                section, mof = "Lease", False
            elif label.startswith("OPERATINGCOST"):
                section, mof = "Operating", False
            elif label.startswith("CAPITALINVEST"):
                section, mof = "Capital", False
            elif label.startswith("BYMEANSOFFIN"):
                mof = True
            elif label.startswith(("TOTALCURRENTLEASE", "TOTALOPERATING", "TOTALCAPITAL")):
                # Programs with a single cost line skip the "OPERATING COST" heading.
                section = {"TOTALC": "Capital" if "CAPITAL" in label else "Lease"}.get(label[:6], "Operating")
                rec["printed"][section], mof = vals, False
            elif label.startswith("TOTALPROGRAMCOST"):
                rec["printed"]["Program"] = vals
            elif label.startswith("TOTAL"):
                mof = False
            elif re.fullmatch(r"[-– ]*\d+[-– ]*", t):
                continue  # printed page number
            elif mof and hit and section:
                for prefix, code, cat in FUNDS:
                    if label.startswith(prefix):
                        key = (section, code)
                        old = rec["funds"].get(key, [0] * 4)
                        rec["funds"][key] = [a + b for a, b in zip(old, vals)]
                        break
                else:
                    unknown.append((pid, pno, t[:110]))
    return dept, out, unknown


def volume_urls(folder):
    """dept -> PDF link, from urls.txt (one link per line) kept beside the PDFs."""
    urls = (pathlib.Path(folder) / "urls.txt").read_text().split()
    return {VOLUMES[u.rsplit("/", 1)[1][:2]]: u for u in urls}


def main(folder):
    jobs = [(str(pathlib.Path(folder) / f"{v}.pdf"), d) for v, d in VOLUMES.items()]
    with ProcessPoolExecutor(6) as pool:
        results = list(pool.map(parse_volume, jobs))
    problems, records = [], []
    for dept, programs, unknown in results:
        problems += [f"{dept} unread line: {u}" for u in unknown]
        for p in programs.values():
            if "Program" not in p["printed"]:
                problems.append(f"{p['id']} p{p['pdf_page']}: no program total read")
            for section in ("Lease", "Operating", "Capital"):
                got = [sum(v[i] for (s, _), v in p["funds"].items() if s == section) for i in range(4)]
                want = p["printed"].get(section, [0] * 4)
                if got[1:] != want[1:]:  # FY2026 is not published, so not gated
                    problems.append(f"{p['id']} {section} p{p['pdf_page']}: funds {got} != printed {want}")
            got = [sum(v[i] for v in p["funds"].values()) for i in range(4)]
            if got[1:] != p["printed"].get("Program", [0] * 4)[1:]:
                problems.append(f"{p['id']} program total p{p['pdf_page']}: {got} != {p['printed'].get('Program')}")
            merged = {}
            for (section, code), v in p["funds"].items():
                key = ("Capital" if section == "Capital" else "Operating", code)
                merged[key] = [a + b for a, b in zip(merged.get(key, [0] * 4), v)]
            cats = {c: n for _, c, n in FUNDS}
            for (section, code), v in sorted(merged.items()):
                if any(v[1:]):
                    records.append({"program_id": p["id"], "program_name": p["name"],
                                    "department_code": dept, "section": section, "fund_type": code,
                                    "fund_category": cats[code], "fy2027": v[1], "fy2028": v[2], "fy2029": v[3]})

    def total(**f):
        rows = [r for r in records if all(r[k] == v for k, v in f.items())]
        return tuple(sum(r[y] for r in rows) for y in ("fy2028", "fy2029"))
    for d in NAMES:
        for section, exp in (("Operating", EXPECTED_OP), ("Capital", EXPECTED_CAP)):
            got = total(department_code=d, section=section)
            if got != exp.get(d, (0, 0)):
                problems.append(f"{d} {section}: {got} != volume 06 {exp.get(d, (0, 0))}")
    for name, got, want in (("operating", total(section="Operating"), STATE_OP),
                            ("general fund operating", total(section="Operating", fund_type="A"), STATE_GF_OP),
                            ("capital", total(section="Capital"), STATE_CAP)):
        print(f"statewide {name}: {got} {'OK' if got == want else 'MISMATCH ' + str(want)}")
        if got != want:
            problems.append(f"statewide {name}")
    print(len(records), "lines,", len({r['program_id'] for r in records}), "programs")
    for p in problems:
        print("PROBLEM", p)
    if problems:
        sys.exit(1)
    cats = {c: n for _, c, n in FUNDS}
    programs = {}
    for dept, found, _ in results:
        for p in found.values():
            programs[p["id"]] = {"name": p["name"], "dept": dept, "page": p["pdf_page"]}
    amounts = {}
    for r in records:
        amounts[(r["program_id"], r["section"], r["fund_type"])] = [0, r["fy2028"], r["fy2029"]]
    for d in json.loads(ACT175.read_text()):
        for p in d["programs"]:
            pid = MOVED.get(p["program_id"], p["program_id"])
            section = "Capital" if p["section"].startswith("Cap") else "Operating"
            amounts.setdefault((pid, section, p["fund_type"]), [0, 0, 0])[0] += round(p["amount"])
            if pid == p["program_id"]:
                home = "SUB" if pid.startswith("SUB") else programs.get(pid, {}).get("dept", pid[:3])
                programs.setdefault(pid, {"dept": home})["name"] = p["program_name"]
    enacted = tuple(sum(v[0] for k, v in amounts.items() if k[1] == s) for s in ("Operating", "Capital"))
    if enacted != ACT175_TOTALS:
        sys.exit(f"FY2027 {enacted} != Act 175 {ACT175_TOTALS}")
    for pid, note in PROGRAM_NOTES.items():
        programs[pid]["note"] = note
    rows = [[pid, sec[0], f, *v] for (pid, sec, f), v in sorted(amounts.items()) if any(v)]
    used = {r[0] for r in rows}
    OUT.write_text(json.dumps({
        "source": SOURCE, "released": "2026-12-21",
        "departments": {**NAMES, "SUB": "Grants to counties"},
        "volumes": volume_urls(folder), "funds": cats,
        "programs": {k: v for k, v in sorted(programs.items()) if k in used},
        "columns": ["program", "section", "fund", "fy2027", "fy2028", "fy2029"], "rows": rows,
    }, ensure_ascii=False, separators=(",", ":")) + "\n")
    print("wrote", OUT)


if __name__ == "__main__":
    main(sys.argv[1])
