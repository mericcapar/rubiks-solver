import kociemba

# Which face each color belongs to (the color of that face's center).
COLOR_TO_FACE = {
    "white": "U",
    "red": "R",
    "green": "F",
    "yellow": "D",
    "orange": "L",
    "blue": "B",
}

# kociemba wants the faces in exactly this order.
FACE_ORDER = ["U", "R", "F", "D", "L", "B"]


def check_color_counts(faces):
    """Return an error message if any color does not appear exactly 9 times, else None."""
    counts = {}
    for color in COLOR_TO_FACE:
        counts[color] = 0

    for face in FACE_ORDER:
        for color in faces[face]:
            if color not in counts:
                return f"Unknown color: {color}"
            counts[color] += 1

    wrong = []
    for color, count in counts.items():
        if count != 9:
            wrong.append(f"{color}={count}")

    if wrong:
        return "Each color must appear 9 times, but got: " + ", ".join(wrong)
    return None


def build_kociemba_string(faces):
    """Turn the faces dict into the 54-letter string kociemba expects."""
    letters = ""
    for face in FACE_ORDER:
        for color in faces[face]:
            letters += COLOR_TO_FACE[color]
    return letters


def solve_cube(faces):
    """Solve the cube. Returns (solution, error).

    On success: (solution string like "R U R' U'", None)
    On failure: (None, error message)
    """
    error = check_color_counts(faces)
    if error:
        return None, error

    cube_string = build_kociemba_string(faces)

    # kociemba returns extra moves for a cube that is already solved,
    # so we handle that case ourselves.
    if cube_string == "".join(face * 9 for face in FACE_ORDER):
        return "", None

    try:
        solution = kociemba.solve(cube_string)
    except ValueError:
        return None, "Impossible cube, please rescan"

    return solution, None
