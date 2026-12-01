import random

import pytest

from app.draw.algorithm import (
    Restriction,
    draw_derangement,
    max_restrictions,
    validate_draw_config,
)


def test_max_restrictions_rounds_down():
    assert max_restrictions(12) == 3
    assert max_restrictions(14) == 3
    assert max_restrictions(15) == 3
    assert max_restrictions(16) == 4
    assert max_restrictions(8) == 2
    assert max_restrictions(3) == 0


def test_derangement_no_self_and_full_cover():
    people = [f"p{i}" for i in range(8)]
    rng = random.Random(42)
    mapping = draw_derangement(people, [], rng=rng)
    assert set(mapping.keys()) == set(people)
    assert set(mapping.values()) == set(people)
    for g, r in mapping.items():
        assert g != r


def test_exclusions_honored():
    people = [f"p{i}" for i in range(8)]
    restrictions = [
        Restriction("r1", (("p0", "p1"), ("p1", "p0"))),
        Restriction("r2", (("p2", "p3"), ("p3", "p2"))),
    ]
    rng = random.Random(7)
    mapping = draw_derangement(people, restrictions, rng=rng)
    assert mapping["p0"] != "p1"
    assert mapping["p1"] != "p0"
    assert mapping["p2"] != "p3"
    assert mapping["p3"] != "p2"


def test_quota_rejects_too_many_restrictions():
    people = [f"p{i}" for i in range(8)]  # max 2
    restrictions = [
        Restriction("r1", (("p0", "p1"), ("p1", "p0"))),
        Restriction("r2", (("p2", "p3"), ("p3", "p2"))),
        Restriction("r3", (("p4", "p5"), ("p5", "p4"))),
    ]
    errors = validate_draw_config(people, restrictions)
    assert any(e.code == "quota_exceeded" for e in errors)


def test_unsatisfiable_rejected():
    # n=8 allows 2 restrições; make graph impossible via extra_edges forbidding all options for a
    people = [f"p{i}" for i in range(8)]
    extra = [("p0", f"p{i}") for i in range(1, 8)]  # p0 cannot draw anyone
    errors = validate_draw_config(people, [], extra)
    assert any(e.code in {"no_options", "unsatisfiable"} for e in errors)
    with pytest.raises(ValueError):
        draw_derangement(people, [], extra_edges=extra, rng=random.Random(1))


def test_too_few_participants():
    errors = validate_draw_config(["a", "b"], [])
    assert errors[0].code == "too_few"
