# blanket (agent 25) for s06
`const b = await K.asset('blanket')` at the world origin, paddy coordinates, no transform needed. Before the pull it is hidden just under the water (z < 0).
- Fits a moon at `b.moonPose` = location [0, 9, 1.7], rotation_euler [-0.87, 0, 0] (rolled onto its back, face 50 deg up towards the camera). Have the
  moon in that pose by CUES.roll_end. Other poses: `K.asset('blanket', {moon: [x,y,z], elev: 50})`. Stand-in stays usable as root only.
- `b.pull(frame, v)`: 0 = plain pond, 1 = tucked under the chin, up to 1.15 = tugged over the mouth. Each call keys that frame.
- If you never call pull, it plays a ready-made gag: small failed tug at 15.0 s, yank at CUES.blanket 15.4, over the mouth 15.8, settles 16.1.
- Good camera: about (0.6, -5.5, 4.6) looking at (0, 7.6, 1.9), lens 35-40. Sheet covers x -4.6..4.6, y 3.2..8. Baked for frames 301-420.
