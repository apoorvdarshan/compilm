"""Locked master plate: plate_2 moved up 100 px, bottom strip continued along the light bands."""
import cv2, numpy as np
UP = 100
p = cv2.imread("plate_2.png").astype(np.float32); h, w = p.shape[:2]
m = np.zeros_like(p); m[:h-UP] = p[UP:]
# strip below: same wood, taken one step back along the light band direction
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
src = cv2.remap(m, np.abs(xx-78), yy-118, cv2.INTER_LINEAR)
a = np.clip((yy-(h-UP-34))/30, 0, 1)[..., None]
m = m*(1-a) + src*a
cv2.imwrite("M.png", np.clip(m, 0, 255).astype(np.uint8))
# hand cel in the 'hooked, flap closed' place, for the longer sleeve drawing
g = cv2.imread("handlift_1.png"); c = np.zeros_like(g); c[:] = (0, 255, 0)
dx, dy = -51, 347
c[dy:, :w+dx] = g[:h-dy, -dx:]
cv2.imwrite("hand_shifted.png", c)
cv2.imwrite("m_check.jpg", np.hstack([cv2.resize(cv2.imread("M.png"), (576, 1024)), cv2.resize(c, (576, 1024))]))
