import cv2

# The order we scan the faces in.
# Each step is: (expected center color, face letter, instruction for the user).
# "X on top" makes sure every face is read in the standard kociemba orientation.
SCAN_STEPS = [
    ("white", "U", "White center facing camera, BLUE on top"),
    ("red", "R", "Red center facing camera, WHITE on top"),
    ("green", "F", "Green center facing camera, WHITE on top"),
    ("yellow", "D", "Yellow center facing camera, GREEN on top"),
    ("orange", "L", "Orange center facing camera, WHITE on top"),
    ("blue", "B", "Blue center facing camera, WHITE on top"),
]

KEY_HINT = "SPACE: capture  R: restart  Q: quit"


def draw_text(frame, text, position, color=(255, 255, 255), scale=0.6):
    """Draw text with a black outline so it is readable on any background."""
    cv2.putText(frame, text, position, cv2.FONT_HERSHEY_SIMPLEX,
                scale, (0, 0, 0), 4, cv2.LINE_AA)
    cv2.putText(frame, text, position, cv2.FONT_HERSHEY_SIMPLEX,
                scale, color, 2, cv2.LINE_AA)


def draw_instruction(frame, step_index):
    """Show which face to scan now, plus the key hint, at the top of the frame."""
    if step_index < len(SCAN_STEPS):
        color, face, instruction = SCAN_STEPS[step_index]
        text = f"[{step_index + 1}/{len(SCAN_STEPS)}] {face}: {instruction}"
        draw_text(frame, text, (10, 30))
        draw_text(frame, KEY_HINT, (10, 60), color=(200, 200, 200), scale=0.5)
    else:
        draw_text(frame, "All 6 faces scanned! Press Q to solve.", (10, 30),
                  color=(0, 255, 0))
        draw_text(frame, "R: restart  Q: solve", (10, 60),
                  color=(200, 200, 200), scale=0.5)
    return frame


def draw_message(frame, message):
    """Show a short feedback message (like an error) at the bottom of the frame."""
    if message:
        height = frame.shape[0]
        draw_text(frame, message, (10, height - 20), color=(0, 255, 255))
    return frame
