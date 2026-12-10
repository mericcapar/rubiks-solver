import cv2

from src.cube_moves import apply_move
from src.visualizer import draw_step

WINDOW_NAME = "Solution Steps"


def run_step_viewer(start_faces, solution):
    """Show the solution one move at a time.

    start_faces: the scanned cube, like {"U": [...], "R": [...], ...}
    solution:    a string like "R U R' U'" (or a list of moves)

    Keys: N = next move, P = previous move, Q (or ESC) = quit.
    """
    if isinstance(solution, str):
        moves = solution.split()
    else:
        moves = list(solution)

    # states[i] is the cube BEFORE move i.
    # The last entry, states[len(moves)], is the cube after all moves (solved).
    states = [start_faces]
    for move in moves:
        states.append(apply_move(states[-1], move))

    total = len(moves)
    step = 0  # which state we are looking at (0 = before the first move)

    cv2.namedWindow(WINDOW_NAME)

    while True:
        if step < total:
            image = draw_step(states[step], step + 1, total, moves[step])
        else:
            image = draw_step(states[step], total, total, None)

        cv2.imshow(WINDOW_NAME, image)
        key = cv2.waitKey(50) & 0xFF

        if key in (ord("n"), ord("N")) and step < total:
            step += 1
        elif key in (ord("p"), ord("P")) and step > 0:
            step -= 1
        elif key in (ord("q"), ord("Q"), 27):  # 27 = ESC
            break

        # Also stop if the user closes the window with the X button.
        if cv2.getWindowProperty(WINDOW_NAME, cv2.WND_PROP_VISIBLE) < 1:
            break

    cv2.destroyWindow(WINDOW_NAME)
