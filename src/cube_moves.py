# Apply Rubik's Cube moves (U, R', F2, ...) to a faces dict.
#
# The faces dict looks like {"U": [9 colors], "R": [...], "F": [...], ...}.
# Each list is read left-to-right, top-to-bottom, like this:
#
#     0 1 2
#     3 4 5
#     6 7 8
#
# This is the standard kociemba facelet orientation.

# When a face turns clockwise, 12 stickers on the neighbouring faces move too.
# They move in groups of 4. In each group below, the sticker at the 1st
# position moves to the 2nd position, the 2nd to the 3rd, the 3rd to the 4th,
# and the 4th back to the 1st. A position is (face letter, sticker index).
SIDE_CYCLES = {
    "U": [
        [("F", 0), ("L", 0), ("B", 0), ("R", 0)],
        [("F", 1), ("L", 1), ("B", 1), ("R", 1)],
        [("F", 2), ("L", 2), ("B", 2), ("R", 2)],
    ],
    "D": [
        [("F", 6), ("R", 6), ("B", 6), ("L", 6)],
        [("F", 7), ("R", 7), ("B", 7), ("L", 7)],
        [("F", 8), ("R", 8), ("B", 8), ("L", 8)],
    ],
    "F": [
        [("U", 6), ("R", 0), ("D", 2), ("L", 8)],
        [("U", 7), ("R", 3), ("D", 1), ("L", 5)],
        [("U", 8), ("R", 6), ("D", 0), ("L", 2)],
    ],
    "B": [
        [("U", 2), ("L", 0), ("D", 6), ("R", 8)],
        [("U", 1), ("L", 3), ("D", 7), ("R", 5)],
        [("U", 0), ("L", 6), ("D", 8), ("R", 2)],
    ],
    "R": [
        [("F", 2), ("U", 2), ("B", 6), ("D", 2)],
        [("F", 5), ("U", 5), ("B", 3), ("D", 5)],
        [("F", 8), ("U", 8), ("B", 0), ("D", 8)],
    ],
    "L": [
        [("U", 0), ("F", 0), ("D", 0), ("B", 8)],
        [("U", 3), ("F", 3), ("D", 3), ("B", 5)],
        [("U", 6), ("F", 6), ("D", 6), ("B", 2)],
    ],
}

# How many clockwise quarter turns each move suffix means.
# "R" = 1 turn, "R2" = 2 turns, "R'" = 3 turns (3 clockwise = 1 counter-clockwise).
TURNS_FOR_SUFFIX = {"": 1, "2": 2, "'": 3, "2'": 2}


def rotate_face_clockwise(stickers):
    """Return the 9 stickers of one face after turning that face clockwise."""
    return [
        stickers[6], stickers[3], stickers[0],
        stickers[7], stickers[4], stickers[1],
        stickers[8], stickers[5], stickers[2],
    ]


def copy_faces(faces):
    """Return a copy of the faces dict, so the original is never changed."""
    new_faces = {}
    for face, stickers in faces.items():
        new_faces[face] = list(stickers)
    return new_faces


def turn_clockwise(faces, face):
    """Turn one face a quarter turn clockwise and return the new faces dict."""
    new_faces = copy_faces(faces)

    # 1) The stickers on the turned face itself rotate.
    new_faces[face] = rotate_face_clockwise(faces[face])

    # 2) The stickers on the neighbouring faces move around in groups of 4.
    for cycle in SIDE_CYCLES[face]:
        for i in range(4):
            from_face, from_index = cycle[i]
            to_face, to_index = cycle[(i + 1) % 4]
            new_faces[to_face][to_index] = faces[from_face][from_index]

    return new_faces


def apply_move(faces, move):
    """Apply one move like "R", "U'" or "F2" and return a NEW faces dict."""
    face = move[0]
    suffix = move[1:]

    if face not in SIDE_CYCLES or suffix not in TURNS_FOR_SUFFIX:
        raise ValueError(f"Unknown move: {move}")

    new_faces = copy_faces(faces)
    for _ in range(TURNS_FOR_SUFFIX[suffix]):
        new_faces = turn_clockwise(new_faces, face)
    return new_faces


def apply_moves(faces, moves):
    """Apply many moves. moves can be a string like "R U R' U'" or a list."""
    if isinstance(moves, str):
        moves = moves.split()

    for move in moves:
        faces = apply_move(faces, move)
    return faces


def is_solved(faces):
    """Return True if every face has only one color."""
    for stickers in faces.values():
        if len(set(stickers)) != 1:
            return False
    return True
