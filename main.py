import cv2
from src.grid import get_grid_points, draw_grid, draw_colors
from src.color_detector import detect_face, get_face_bgr, classify_by_centers
from src.scanner import SCAN_STEPS, draw_instruction, draw_message
from src.solver import solve_cube, FACE_ORDER
from src.step_viewer import run_step_viewer

cap = cv2.VideoCapture(0)

step_index = 0   # which face we are scanning now (0 to 5, 6 = done)
hsv_faces = {}   # color names from HSV, e.g. {"U": ["white", "red", ...]}
raw_faces = {}   # raw BGR values,      e.g. {"U": [[b, g, r], ...]}
message = ""     # feedback shown at the bottom of the screen

while True:
    ret, frame = cap.read()
    if not ret:
        break

    # Read the colors BEFORE drawing anything, so the drawings
    # don't change the colors we measure.
    points = get_grid_points(frame)
    colors = detect_face(frame, points)
    face_bgr = get_face_bgr(frame, points)

    frame = draw_grid(frame, points)
    frame = draw_colors(frame, points, colors)
    frame = draw_instruction(frame, step_index)
    frame = draw_message(frame, message)

    cv2.imshow("Rubik's Cube Scanner", frame)

    key = cv2.waitKey(1) & 0xFF

    if key == ord(" ") and step_index < len(SCAN_STEPS):
        expected_color, face, instruction = SCAN_STEPS[step_index]
        center_color = colors[4]

        if center_color != expected_color:
            message = f"Center looks {center_color}, expected {expected_color}. Try again."
        else:
            hsv_faces[face] = colors
            raw_faces[face] = face_bgr
            message = f"Saved {face} face."
            step_index += 1

    elif key in (ord("r"), ord("R")):
        step_index = 0
        hsv_faces = {}
        raw_faces = {}
        message = "Scan restarted."

    elif key in (ord("q"), ord("Q")):
        break

cap.release()
cv2.destroyAllWindows()

if len(raw_faces) < len(SCAN_STEPS):
    print(f"Scan not finished ({len(raw_faces)}/{len(SCAN_STEPS)} faces). Nothing to solve.")
else:
    # Use the 6 centers as color references (more robust to lighting than HSV).
    center_names = {}
    for expected_color, face, instruction in SCAN_STEPS:
        center_names[face] = expected_color

    final_faces = classify_by_centers(raw_faces, center_names)

    print("Final colors:")
    for face in FACE_ORDER:
        changed = 0
        for hsv_color, final_color in zip(hsv_faces[face], final_faces[face]):
            if hsv_color != final_color:
                changed += 1
        print(f"  {face}: {final_faces[face]}  ({changed} changed from HSV)")

    solution, error = solve_cube(final_faces)

    if error:
        print("Error:", error)
    else:
        if solution == "":
            print("The cube is already solved!")
        else:
            print(f"Solution ({len(solution.split())} moves): {solution}")
        run_step_viewer(final_faces, solution)
