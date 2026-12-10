import cv2
import numpy as np

def get_average_color(frame, x, y, size=10):
    region = frame[y - size : y + size, x - size : x + size]
    return region.mean(axis=(0, 1))


def classify_color(bgr):
    pixel = np.uint8([[bgr]])
    hsv = cv2.cvtColor(pixel, cv2.COLOR_BGR2HSV)[0][0]
    h, s, v = int(hsv[0]), int(hsv[1]), int(hsv[2])

    if s < 60 and v > 120:
        return "white"
    if h < 8 or h > 165:
        return "red"
    if h < 22:
        return "orange"
    if h < 38:
        return "yellow"
    if h < 85:
        return "green"
    if h < 135:
        return "blue"
    return "red"


def detect_face(frame, points):
    colors = []
    for (x, y) in points:
        bgr = get_average_color(frame, x, y)
        colors.append(classify_color(bgr))
    return colors


def get_face_bgr(frame, points):
    """Return the raw average BGR color of the 9 stickers (no classification)."""
    face_bgr = []
    for (x, y) in points:
        b, g, r = get_average_color(frame, x, y)
        face_bgr.append([float(b), float(g), float(r)])
    return face_bgr


def bgr_to_lab(bgr):
    """Convert one BGR color to LAB. In LAB, distance matches how humans see color."""
    pixel = np.float32([[bgr]]) / 255.0
    return cv2.cvtColor(pixel, cv2.COLOR_BGR2LAB)[0][0]


def classify_by_centers(raw_faces, center_names):
    """Give every sticker the color name of the center it looks most like.

    raw_faces:    {"U": [9 BGR colors], "R": [...], ...}
    center_names: {"U": "white", "R": "red", ...}  (color name of each center)

    The 6 centers were seen under the same light as the other stickers,
    so comparing against them works better than fixed HSV ranges.
    """
    # The LAB color of each center sticker (index 4 is the middle of the face).
    center_labs = {}
    for face, stickers in raw_faces.items():
        center_labs[center_names[face]] = bgr_to_lab(stickers[4])

    final_faces = {}
    for face, stickers in raw_faces.items():
        names = []
        for bgr in stickers:
            lab = bgr_to_lab(bgr)

            # Find the center with the smallest distance to this sticker.
            best_name = None
            best_distance = None
            for name, center_lab in center_labs.items():
                distance = np.linalg.norm(lab - center_lab)
                if best_distance is None or distance < best_distance:
                    best_name = name
                    best_distance = distance

            names.append(best_name)
        final_faces[face] = names

    return final_faces