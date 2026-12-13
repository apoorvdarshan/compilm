// close-ups of the viaduct + train in the real world (sky, sea, shore, city, life, post). Pick the view by time.
export const modules = ['sky', 'sea', 'shore', 'city', 'life', 'post'];
export function camera(t, S, film) {
  const near = (a) => Math.abs(t - a) < 0.02;
  if (near(10.5)) return { pos: [1, 47, 178], look: [30, 13, 128], fov: 13 };      // the C3 view, zoomed onto the train
  if (near(11.5)) return { pos: [-30, 20, 150], look: [-6, 14, 128], fov: 36 };    // low three-quarter on the nose + catenary
  if (near(11.0)) return { pos: [-5, 47, 176], look: [-20, 11, 128], fov: 14 };    // the C3 view, zoomed onto the deck + signal
  return null;
}
