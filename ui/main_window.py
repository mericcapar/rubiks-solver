from PyQt5.QtCore import Qt
from PyQt5.QtGui import QPixmap, QKeySequence, QFont
from PyQt5.QtWidgets import (
    QMainWindow, QWidget, QStackedWidget, QLabel, QPushButton,
    QHBoxLayout, QVBoxLayout, QShortcut,
)

from src.scanner import SCAN_STEPS
from src.color_detector import classify_by_centers
from src.solver import solve_cube
from src.cube_moves import apply_move
from src.visualizer import draw_net, describe_move
from ui.camera_worker import CameraWorker, bgr_to_qimage

# Color name for stickers we have not scanned yet.
# It is not in DISPLAY_COLORS, so draw_net paints it gray.
UNSCANNED = "unscanned"

ERROR_STYLE = "color: #d32f2f; font-weight: bold;"
OK_STYLE = "color: #2e7d32;"


def net_pixmap(faces, width):
    """Draw the cube net with draw_net and turn it into a QPixmap of the given width."""
    pixmap = QPixmap.fromImage(bgr_to_qimage(draw_net(faces)))
    return pixmap.scaledToWidth(width, Qt.SmoothTransformation)


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Rubik's Cube Solver")

        # --- Scan state ---
        self.step_index = 0      # which face to scan now (0 to 5, 6 = done)
        self.hsv_faces = {}      # {"U": [9 color names], ...}
        self.raw_faces = {}      # {"U": [9 BGR values], ...}
        self.latest_colors = None  # colors from the newest camera frame
        self.latest_bgr = None     # raw BGR from the newest camera frame

        # --- Solution state ---
        self.moves = []    # ["R", "U'", ...]
        self.states = []   # states[i] = cube BEFORE move i, last one = solved
        self.solution_step = 0

        # Two screens on top of each other; only one is visible at a time.
        self.stack = QStackedWidget()
        self.stack.addWidget(self.build_scan_screen())
        self.stack.addWidget(self.build_solution_screen())
        self.setCentralWidget(self.stack)

        # N / P keys for the solution screen.
        QShortcut(QKeySequence("N"), self, self.next_step)
        QShortcut(QKeySequence("P"), self, self.previous_step)

        self.update_scan_screen()

        # Start the webcam thread.
        self.camera = CameraWorker()
        self.camera.frame_ready.connect(self.on_frame)
        self.camera.camera_error.connect(self.on_camera_error)
        self.camera.start()

    # ------------------------------------------------------------------
    # Building the screens
    # ------------------------------------------------------------------

    def build_scan_screen(self):
        """Screen 1: camera on the left, instruction + net + buttons on the right."""
        self.camera_label = QLabel("Starting camera...")
        self.camera_label.setFixedSize(640, 480)
        self.camera_label.setAlignment(Qt.AlignCenter)
        self.camera_label.setStyleSheet("background-color: black; color: white;")

        self.instruction_label = QLabel()
        self.instruction_label.setWordWrap(True)
        self.instruction_label.setFont(QFont("Arial", 13, QFont.Bold))

        self.scan_net_label = QLabel()
        self.scan_net_label.setAlignment(Qt.AlignCenter)

        self.scan_message_label = QLabel()
        self.scan_message_label.setWordWrap(True)

        self.capture_button = QPushButton("Capture")
        self.restart_button = QPushButton("Restart")
        self.solve_button = QPushButton("Solve")
        self.capture_button.clicked.connect(self.capture_face)
        self.restart_button.clicked.connect(self.restart_scan)
        self.solve_button.clicked.connect(self.solve)

        buttons = QHBoxLayout()
        buttons.addWidget(self.capture_button)
        buttons.addWidget(self.restart_button)
        buttons.addWidget(self.solve_button)

        right = QVBoxLayout()
        right.addWidget(self.instruction_label)
        right.addWidget(self.scan_net_label)
        right.addWidget(self.scan_message_label)
        right.addStretch()
        right.addLayout(buttons)

        layout = QHBoxLayout()
        layout.addWidget(self.camera_label)
        layout.addLayout(right)

        screen = QWidget()
        screen.setLayout(layout)
        return screen

    def build_solution_screen(self):
        """Screen 2: step text on top, cube net in the middle, buttons below."""
        self.step_label = QLabel()
        self.step_label.setAlignment(Qt.AlignCenter)
        self.step_label.setFont(QFont("Arial", 18, QFont.Bold))

        self.solution_label = QLabel()
        self.solution_label.setAlignment(Qt.AlignCenter)
        self.solution_label.setWordWrap(True)

        self.solution_net_label = QLabel()
        self.solution_net_label.setAlignment(Qt.AlignCenter)

        self.previous_button = QPushButton("Previous (P)")
        self.next_button = QPushButton("Next (N)")
        self.scan_again_button = QPushButton("Scan again")
        self.previous_button.clicked.connect(self.previous_step)
        self.next_button.clicked.connect(self.next_step)
        self.scan_again_button.clicked.connect(self.scan_again)

        buttons = QHBoxLayout()
        buttons.addWidget(self.previous_button)
        buttons.addWidget(self.next_button)
        buttons.addWidget(self.scan_again_button)

        layout = QVBoxLayout()
        layout.addWidget(self.step_label)
        layout.addWidget(self.solution_label)
        layout.addWidget(self.solution_net_label, 1)
        layout.addLayout(buttons)

        screen = QWidget()
        screen.setLayout(layout)
        return screen

    # ------------------------------------------------------------------
    # Camera
    # ------------------------------------------------------------------

    def on_frame(self, image, colors, face_bgr):
        """Called for every camera frame (sent by CameraWorker)."""
        self.latest_colors = colors
        self.latest_bgr = face_bgr
        self.camera_label.setPixmap(QPixmap.fromImage(image))

    def on_camera_error(self, message):
        self.camera_label.setText(message)
        self.show_scan_message(message, error=True)

    def closeEvent(self, event):
        """Stop the camera thread cleanly before the window closes."""
        self.camera.stop()
        event.accept()

    # ------------------------------------------------------------------
    # Screen 1: scanning
    # ------------------------------------------------------------------

    def show_scan_message(self, text, error=False):
        self.scan_message_label.setText(text)
        if error:
            self.scan_message_label.setStyleSheet(ERROR_STYLE)
        else:
            self.scan_message_label.setStyleSheet(OK_STYLE)

    def scanned_net_faces(self):
        """Faces for the net: scanned faces in color, the others gray."""
        faces = {}
        for expected_color, face, instruction in SCAN_STEPS:
            if face in self.hsv_faces:
                faces[face] = self.hsv_faces[face]
            else:
                faces[face] = [UNSCANNED] * 9
        return faces

    def update_scan_screen(self):
        """Refresh the instruction, the net and which buttons are enabled."""
        total = len(SCAN_STEPS)
        if self.step_index < total:
            expected_color, face, instruction = SCAN_STEPS[self.step_index]
            self.instruction_label.setText(f"[{self.step_index + 1}/{total}] {face}: {instruction}")
        else:
            self.instruction_label.setText("All 6 faces scanned! Press Solve.")

        self.scan_net_label.setPixmap(net_pixmap(self.scanned_net_faces(), 420))
        self.capture_button.setEnabled(self.step_index < total)
        self.solve_button.setEnabled(self.step_index == total)

    def capture_face(self):
        """Save the current face if its center has the expected color."""
        if self.step_index >= len(SCAN_STEPS):
            return
        if self.latest_colors is None:
            self.show_scan_message("No camera image yet.", error=True)
            return

        expected_color, face, instruction = SCAN_STEPS[self.step_index]
        center_color = self.latest_colors[4]

        if center_color != expected_color:
            self.show_scan_message(
                f"Center looks {center_color}, expected {expected_color}. Try again.",
                error=True)
            return

        self.hsv_faces[face] = self.latest_colors
        self.raw_faces[face] = self.latest_bgr
        self.step_index += 1
        self.show_scan_message(f"Saved {face} face.")
        self.update_scan_screen()

    def restart_scan(self):
        self.step_index = 0
        self.hsv_faces = {}
        self.raw_faces = {}
        self.show_scan_message("Scan restarted.")
        self.update_scan_screen()

    def solve(self):
        """Classify all stickers using the centers, solve, and open screen 2."""
        center_names = {}
        for expected_color, face, instruction in SCAN_STEPS:
            center_names[face] = expected_color

        final_faces = classify_by_centers(self.raw_faces, center_names)

        # Show the final colors in the net, so mistakes are easy to spot.
        self.scan_net_label.setPixmap(net_pixmap(final_faces, 420))

        solution, error = solve_cube(final_faces)
        if error:
            self.show_scan_message(error, error=True)
            return

        # Work out the cube state before every move (same idea as step_viewer).
        self.moves = solution.split()
        self.states = [final_faces]
        for move in self.moves:
            self.states.append(apply_move(self.states[-1], move))
        self.solution_step = 0

        if self.moves:
            self.solution_label.setText(f"Solution ({len(self.moves)} moves): {solution}")
        else:
            self.solution_label.setText("The cube was already solved.")

        self.update_solution_screen()
        self.stack.setCurrentIndex(1)

    # ------------------------------------------------------------------
    # Screen 2: solution
    # ------------------------------------------------------------------

    def update_solution_screen(self):
        total = len(self.moves)
        step = self.solution_step

        if step < total:
            self.step_label.setText(f"Step {step + 1}/{total}: {describe_move(self.moves[step])}")
        else:
            self.step_label.setText("Solved!")

        self.solution_net_label.setPixmap(net_pixmap(self.states[step], 640))
        self.previous_button.setEnabled(step > 0)
        self.next_button.setEnabled(step < total)

    def next_step(self):
        # Only react on the solution screen (the N key works on both screens).
        if self.stack.currentIndex() == 1 and self.solution_step < len(self.moves):
            self.solution_step += 1
            self.update_solution_screen()

    def previous_step(self):
        if self.stack.currentIndex() == 1 and self.solution_step > 0:
            self.solution_step -= 1
            self.update_solution_screen()

    def scan_again(self):
        """Go back to screen 1 and reset everything."""
        self.moves = []
        self.states = []
        self.solution_step = 0
        self.restart_scan()
        self.show_scan_message("")
        self.stack.setCurrentIndex(0)
