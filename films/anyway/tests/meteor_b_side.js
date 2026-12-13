// meteor_b debug: the trail seen from the side (t picks the moment), sky + post, the stand-in ape.
export const modules = ['sky', 'post', 'meteor_b'];
export const placeholders = ['ape'];
export function camera(t, S) {
  if (t < 3.0) return { pos: [-417, 240, 142], look: [-83, 240, -78], fov: 55 };
  return { pos: [-120, 60, 180], look: [-40, 80, 20], fov: 60 };
}
