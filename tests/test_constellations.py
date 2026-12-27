from astronomy import SkyCalculator
from constellations import ANCHOR_IDS, PATTERNS, pattern_edges


def test_patterns_are_small_valid_graphs():
    assert len(PATTERNS) == 8
    assert len({p["id"] for p in PATTERNS}) == len(PATTERNS)
    for pattern in PATTERNS:
        edges = pattern_edges(pattern)
        assert edges
        assert all(a != b for a, b in edges)
        assert len({frozenset(edge) for edge in edges}) == len(edges)
    orion = next(p for p in PATTERNS if p["id"] == "orion")
    edges = {frozenset(edge) for edge in pattern_edges(orion)}
    assert frozenset((25930, 26311)) in edges  # Mintaka–Alnilam
    assert frozenset((26311, 26727)) in edges  # Alnilam–Alnitak


def test_anchors_exist_in_real_hipparcos_catalog():
    calculator = SkyCalculator()
    try:
        assert set(ANCHOR_IDS) <= set(calculator.catalog.index)
        assert calculator.catalog.loc[list(ANCHOR_IDS), "ra_hours"].notna().all()
    finally:
        calculator.ephemeris.close()
