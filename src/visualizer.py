import cv2
import numpy as np

from src.grid import DISPLAY_COLORS

STICKER_SIZE = 50   # size of one sticker in pixels
MARGIN = 20         # empty space around the net
PANEL_HEIGHT = 80   # height of the text panel above the net

BACKGROUND = (40, 40, 40)
UNKNOWN_COLOR = (128, 128, 128)  # used if a color name is not in DISPLAY_COLORS

# Where each face goes in the unfolded net, as (column, row) in face units:
#
#        U
#     L  F  R  B
#        D
FACE_POSITIONS = {
    "U": (1, 0),
    "L": (0, 1),
    "F": (1, 1),
    "R": (2, 1),
    "B": (3, 1),
    "D": (1, 2),
}

FACE_NAMES = {
    "U": "Up",
    "D": "Down",
    "F": "Front",
    "B": "Back",
    "R": "Right",
    "L": "Left",
}


def describe_move(move):
    """Turn "R'" into "R' (Right face counter-clockwise)"."""
    face_name = FACE_NAMES[move[0]]
    if move.endswith("2") or move.endswith("2'"):
        direction = "180 degrees"
    elif move.endswith("'"):
        direction = "counter-clockwise"
    else:
        direction = "clockwise"
    return f"{move} ({face_name} face {direction})"


def draw_face(image, stickers, face, left, top):
    """Draw one 3x3 face with its top-left corner at (left, top)."""
    for index, color_name in enumerate(stickers):
        row = index // 3
        col = index % 3
        x1 = left + col * STICKER_SIZE
        y1 = top + row * STICKER_SIZE
        x2 = x1 + STICKER_SIZE
        y2 = y1 + STICKER_SIZE

        color = DISPLAY_COLORS.get(color_name, UNKNOWN_COLOR)
        cv2.rectangle(image, (x1, y1), (x2, y2), color, -1)  # filled sticker
        cv2.rectangle(image, (x1, y1), (x2, y2), (0, 0, 0), 2)  # black border

    # Write the face letter (U, R, F, ...) on the center sticker.
    # Dark text on light stickers, light text on dark stickers.
    center_color = DISPLAY_COLORS.get(stickers[4], UNKNOWN_COLOR)
    if sum(center_color) > 400:
        text_color = (0, 0, 0)
    else:
        text_color = (255, 255, 255)

    text_x = left + STICKER_SIZE + 16
    text_y = top + STICKER_SIZE + 34
    cv2.putText(image, face, (text_x, text_y), cv2.FONT_HERSHEY_SIMPLEX,
                0.9, text_color, 2, cv2.LINE_AA)


def draw_net(faces):
    """Return an image of the whole cube as an unfolded net."""
    face_size = 3 * STICKER_SIZE
    width = 4 * face_size + 2 * MARGIN
    height = 3 * face_size + 2 * MARGIN

    image = np.zeros((height, width, 3), dtype=np.uint8)
    image[:] = BACKGROUND

    for face, (col, row) in FACE_POSITIONS.items():
        left = MARGIN + col * face_size
        top = MARGIN + row * face_size
        draw_face(image, faces[face], face, left, top)

    return image


def draw_step(faces, step_number, total_steps, move):
    """Return the net with a text panel on top.

    move is the move to do now, like "R'".
    If move is None, the panel says the cube is solved.
    """
    net = draw_net(faces)
    width = net.shape[1]

    panel = np.zeros((PANEL_HEIGHT, width, 3), dtype=np.uint8)
    panel[:] = BACKGROUND

    if move is None:
        title = f"Solved! ({total_steps} moves)"
        title_color = (0, 220, 0)
    else:
        title = f"Step {step_number}/{total_steps}: {describe_move(move)}"
        title_color = (255, 255, 255)

    hint = "N: next  P: previous  Q: quit"

    cv2.putText(panel, title, (MARGIN, 35), cv2.FONT_HERSHEY_SIMPLEX,
                0.7, title_color, 2, cv2.LINE_AA)
    cv2.putText(panel, hint, (MARGIN, 65), cv2.FONT_HERSHEY_SIMPLEX,
                0.55, (180, 180, 180), 1, cv2.LINE_AA)

    # Put the panel on top of the net (stack them vertically).
    return np.vstack([panel, net])
