# Space Racer

CS405 Project 2 · Yaşar Tolga Demirayak · 30812 · [GitHub repository](https://github.com/tolgademirayak-sb/CS405-Project2)

Fly to Ironfoot with at least one life left. Each asteroid you shoot earns one point. Hitting an asteroid costs one of your three lives. After a hit, the ship blinks for two seconds while protected.

The white cross stays in the centre of the screen. The ship fires straight ahead. Rocks near the wings can still hit you. Steer around them or line up another shot. The trip takes about 97 seconds at the default speed.

## Run

Extract the ZIP and open a terminal in the folder with `index.html`. Run `python -m http.server 8405` (on Windows, `py -m http.server 8405` also works). Open [localhost:8405](http://localhost:8405/) in Chrome or Edge and press Enter. The Week 9 Three.js r187 files are included.

## Controls

| Keys | Action |
| --- | --- |
| W / S, A / D | Steer up / down and left / right |
| Up / Down arrows | Increase / decrease speed |
| Space | Fire |
| C | Switch between chase and side views |
| P / R | Pause or resume / restart |
| G | Enter God mode or return to the ship |
| Mouse drag, WASD, Q / E, Shift | In God mode, look around, move, descend / ascend, or move faster |

## Where to find each technique

The JavaScript files in this table are in `src/`.

| Technique | File and function | Where to see it |
| --- | --- | --- |
| T1 · UV mapping | world.js — loadMaps, makeShip, makeBelt | Panel lines on the wings and rock textures on the asteroids. Colour maps use sRGB. The height map uses linear data. |
| T2 · Spherical mapping | world.js — planetMaterial | The craters follow Ironfoot as it rotates. The shader wraps the longitude gradient at the seam. |
| T3 · Sky sphere | world.js — makeWorld, main.js — frame | Look around in God mode to see the stars around the ship. |
| T4 · Bump map | world.js — makeBelt | Light catches the crater rims as a rock turns. |
| T5 · Mipmaps | world.js — loadMaps | Distant rocks and the planet use smaller texture levels. |
| T6 · Emissive map | world.js — makeShip | Each engine glows brightest at the centre. |
| S1 · Ship hierarchy | world.js — makeShip, main.js — updateShip | The engines bank with the wings. The exhaust pulses. |
| S2 · Bézier cameras | camera.js — intro, Follower.move, startTransition | Watch the launch, then press C while steering to change view. |
| S3 · Lighting | world.js — makeWorld, makePlanet | The star lights one side of Ironfoot and leaves the other in shadow. |
| S4 · God mode | main.js — inspect, frame, camera.js — free, startTransition | Press G, pass a frozen asteroid, then press G again to fly back. |
| Instancing | world.js — makeBelt | One mesh draws 175 rocks with different sizes, colours and rotations. |
| Procedural geometry and textures | world.js — asteroidGeometry, tools/make_textures.py (texture generation script) | Uneven rock shapes, craters and rust-coloured terrain on Ironfoot. |
| Particles | main.js — burst | On a hit, fast sparks and slower rock fragments spread out, shrink and disappear. |

## Credits

- Three.js r187 comes from the Week 9 race example. Its MIT licence is in `vendor/LICENSE-three.txt`. The renderer setup, lighting and corner HUD build on that example. The interface uses the system fonts available on the computer. The planet shader adapts Lab 7's `sphUV` formula.
- `ironfoot.jpg`, `sky.png`, `plating.png`, `basalt.jpg`, `basalt-height.png` and `engine.png` were generated for this game. These images and the ship, rocks, rings and fragments are provided for use, modification and demonstration with the project.
- **AI use.** I used ChatGPT/Codex to work through how the game works, including why the camera follows the ship during a view change and how a laser hit is detected between frames. Its contributions included optimizing code, texture generation, debugging, gameplay tests and helping me with documentation.
