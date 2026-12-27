"""Small, hand-authored constellation figures using Hipparcos catalog IDs.

These are simplified familiar asterisms, not IAU constellation boundaries
or a copy of another planetarium's line-art dataset.
"""

PATTERNS = (
    {
        "id": "orion", "name": "Orion", "description": "The Hunter and its three-star belt",
        "paths": (
            (27989, 25336, 25930, 26311, 26727, 27989),
            (25930, 24436, 27366, 26727),
        ),
    },
    {
        "id": "cassiopeia", "name": "Cassiopeia", "description": "The familiar W-shaped figure",
        "paths": ((746, 3179, 4427, 6686, 8886),),
    },
    {
        "id": "ursa_major", "name": "Ursa Major", "description": "Big Dipper asterism",
        "paths": ((54061, 53910, 58001, 59774, 54061), (59774, 62956, 65378, 67301)),
    },
    {
        "id": "ursa_minor", "name": "Ursa Minor", "description": "Little Dipper asterism",
        "paths": ((11767, 85822, 82080, 77055, 72607, 75097, 79822, 77055),),
    },
    {
        "id": "cygnus", "name": "Cygnus", "description": "Northern Cross asterism",
        "paths": ((102098, 100453, 95947), (97165, 100453, 102488)),
    },
    {
        "id": "lyra", "name": "Lyra", "description": "Vega and the lyre's parallelogram",
        "paths": ((91262, 91971, 92791, 93194, 92420, 91971),),
    },
    {
        "id": "taurus", "name": "Taurus", "description": "The V-shaped face and horns",
        "paths": ((25428, 20889, 20455, 20205, 20894, 21421, 26451),),
    },
    {
        "id": "gemini", "name": "Gemini", "description": "Two simplified twin figures",
        "paths": ((36850, 32246, 30343, 29655), (37826, 35550, 34088, 31681), (36850, 37826)),
    },
)

ANCHOR_IDS = tuple(sorted({hip for pattern in PATTERNS for path in pattern["paths"] for hip in path}))

# Designations for the subset not in Skyfield's bundled common-name table.
ANCHOR_NAMES = {
    4427: "Gamma Cassiopeiae", 6686: "Ruchbah", 8886: "Segin",
    85822: "Yildun", 82080: "Epsilon Ursae Minoris",
    77055: "Zeta Ursae Minoris", 75097: "Pherkad", 79822: "Eta Ursae Minoris",
    97165: "Delta Cygni", 91971: "Zeta Lyrae", 92791: "Delta-2 Lyrae",
    92420: "Sheliak", 93194: "Sulafat", 26451: "Zeta Tauri", 20889: "Ain",
    20205: "Gamma Tauri", 20455: "Delta-1 Tauri", 20894: "Theta-2 Tauri",
    32246: "Mebsuta", 30343: "Tejat", 29655: "Propus",
    35550: "Wasat", 34088: "Mekbuda",
}


def pattern_edges(pattern: dict) -> list[tuple[int, int]]:
    """Connect consecutive stars without introducing edges between paths."""
    return [(a, b) for path in pattern["paths"] for a, b in zip(path, path[1:])]
