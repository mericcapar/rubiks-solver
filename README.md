# Rubik's Cube Solver

Scan a real Rubik's Cube with a camera, check the colors, and follow the moves to solve it.

This repo has two apps:

- **Mobile app** (`mobile/`): an iPhone and Android app made with Expo (React Native + TypeScript).
- **Desktop app** (root folder): the first version, in Python with OpenCV, PyQt5 and `kociemba`.

---

## Mobile app

### What it does

1. **Scan**: point the camera at each face of the cube. The app takes the picture by itself when
   the face is steady, in any order, and works out how each face was turned.
2. **Review**: see all 6 faces on a cube map. Tap a face to fix any sticker color. Before solving,
   the app checks that the cube is possible (each color 9 times, no twisted corner,
   flipped edge or swapped pieces).
3. **Solve, step by step in 3D**: a 3D cube shows the layer to turn, a curved arrow shows the
   direction, and "x2" means turn it twice. The layer slowly starts turning to show the way.
   For back, left or bottom layers the cube view turns so that layer faces you.
   "All steps" shows every move as a small 3D cube; tap one to jump to it.

It works offline: the solver runs on the phone.

### Screenshots

<!-- Put your screenshots in docs/screenshots/ and replace the text below with images, e.g.
     <img src="docs/screenshots/scan.png" width="220"> -->

| Scan | Review | Step by step | All steps |
| :---: | :---: | :---: | :---: |
| _screenshot coming soon_ | _screenshot coming soon_ | _screenshot coming soon_ | _screenshot coming soon_ |

### Run it on your phone with Expo Go

You need [Node.js](https://nodejs.org) (LTS) on your computer and the free **Expo Go** app on your phone.

```bash
cd mobile
npm install
npx expo start
```

Then scan the QR code: with the Camera app on iPhone, or inside Expo Go on Android.
Your phone and computer must be on the same Wi-Fi. If it can't connect, try `npx expo start --tunnel`.

Run the tests with `npm test`.

### How it is built

- [Expo](https://expo.dev) and Expo Router (TypeScript), tested in Expo Go
- `expo-camera` and `jpeg-js` to read the sticker colors
- [cubejs](https://github.com/ldez/cubejs) (MIT) for the Kociemba two-phase solver. Its lookup
  tables are built once on a computer (`mobile/scripts/build-solver-tables.js`) and shipped in
  `mobile/assets/solver-tables.bin`, because building them on a phone takes up to a minute.
- `react-native-svg` for the 3D cube, drawn with a small projection of its own (no 3D engine)

---

## Desktop app (Python)

Scans the cube with your webcam and shows the solution.

```bash
pip install opencv-python numpy PyQt5 kociemba
python app.py    # the window app (PyQt5)
python main.py   # the first version, in an OpenCV window
```

---

## How this was built
I designed this app and built it with Claude Code as my coding assistant. I planned the features and user flow, designed the screens, made the technical decisions with Claude's help, and tested every phase on my own iPhone. Claude Code wrote most of the code based on my plans and feedback.
