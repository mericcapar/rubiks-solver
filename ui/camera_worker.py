import cv2
from PyQt5.QtCore import QThread, pyqtSignal
from PyQt5.QtGui import QImage

from src.grid import get_grid_points, draw_grid, draw_colors
from src.color_detector import detect_face, get_face_bgr


def bgr_to_qimage(image):
    """Convert an OpenCV image (BGR numpy array) into a QImage that Qt can show."""
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    height, width, channels = rgb.shape
    bytes_per_line = channels * width
    qimage = QImage(rgb.data, width, height, bytes_per_line, QImage.Format_RGB888)
    # .copy() gives the QImage its own memory, so it stays valid
    # after the numpy array is gone (important when sending it to another thread).
    return qimage.copy()


class CameraWorker(QThread):
    """Reads the webcam in its own thread, so the window never freezes."""

    # Sent for every frame: (camera image, 9 color names, 9 raw BGR values)
    frame_ready = pyqtSignal(QImage, list, list)
    # Sent once if the webcam cannot be opened
    camera_error = pyqtSignal(str)

    def __init__(self, camera_index=0):
        super().__init__()
        self.camera_index = camera_index
        self.running = True

    def run(self):
        """This runs in the new thread after start() is called."""
        cap = cv2.VideoCapture(self.camera_index)
        if not cap.isOpened():
            self.camera_error.emit("Could not open the webcam.")
            return

        while self.running:
            ret, frame = cap.read()
            if not ret:
                self.msleep(30)  # wait a bit and try again
                continue

            # Read the colors BEFORE drawing anything on the frame.
            points = get_grid_points(frame)
            colors = detect_face(frame, points)
            face_bgr = get_face_bgr(frame, points)

            frame = draw_grid(frame, points)
            frame = draw_colors(frame, points, colors)

            self.frame_ready.emit(bgr_to_qimage(frame), colors, face_bgr)

        cap.release()

    def stop(self):
        """Ask the loop to end, then wait until the thread has really finished."""
        self.running = False
        self.wait()
