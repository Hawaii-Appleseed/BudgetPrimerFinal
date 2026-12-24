"""The published FY2028-29 request must equal the state's printed totals."""
import json
import pathlib

DATA = json.loads((pathlib.Path(__file__).parents[1] / "docs/js/exec_biennium_fy2829.json").read_text())


def total(section, fund=None):
    return tuple(sum(r[i] for r in DATA["rows"] if r[1] == section and fund in (None, r[2])) for i in (3, 4, 5))


def test_statewide_totals():
    assert total("O") == (20315201838, 21678340838, 22159490052)
    assert total("C") == (4533833000, 3429132000, 1542374000)
    assert total("O", "A") == (10635054704, 11411153527, 11836911837)


def test_every_row_has_a_named_program_and_department():
    for row in DATA["rows"]:
        program = DATA["programs"][row[0]]
        assert program["name"] and program["dept"] in DATA["departments"] and row[2] in DATA["funds"]


def _details():
    import sys
    sys.path.insert(0, str(pathlib.Path(__file__).parents[1] / "scripts"))
    import build_executive_details
    return build_executive_details


def test_explanations_add_up_to_the_state_totals():
    """Projects match every capital line; requests match each department and fund."""
    programs, problems = _details().build()
    assert problems == []
    assert set(programs) == set(DATA["programs"])


def test_published_explanations_are_current():
    d = _details()
    programs, _ = d.build()
    assert json.loads(d.OUT.read_text()) == {"departments": dict(d.table("departments.tsv")), "programs": programs}
    assert set(dict(d.table("departments.tsv"))) == set(DATA["departments"])
