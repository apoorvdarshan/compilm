// times sky_c's cloud passes at the film's full size: node render.mjs --test=sky_c_bench --t=0.5 --scale=0.2 --out=out/sky_c_bench
export { modules, placeholders, camera } from './sky_c.js';
import { bench } from './sky_c.js';
export async function setup(film) { await bench(film); }
