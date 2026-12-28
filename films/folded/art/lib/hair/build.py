"""Draws every layer in this folder. From films/folded:

    uv run --with numpy --with opencv-python-headless --with pillow python art/lib/hair/build.py
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from hair import WINDS, blend, render, save
from sets import BACK, SETS, lock_names, strands

HERE = Path(__file__).parent
# the gust that lifts her hair in s06: from still air to fully lifted, past it, and back; drawing 8 runs into lift/p0
RISE = [0.04, 0.18, 0.45, 0.80, 1.08, 1.14, 1.06, 1.0]


def job(a):
    name, wind, layer, i = a
    names = lock_names(name)
    locks = {"all": names, "back": [n for n in names if n in BACK],
             "front": [n for n in names if n not in BACK]}.get(layer, [layer])
    w = blend("breath", "lift", RISE[i]) if wind == "rise" else WINDS[wind]
    d = HERE / name / wind / layer
    d.mkdir(parents=True, exist_ok=True)
    save(d / f"p{i}.png", render(strands(name, locks), SETS[name]["size"], i / 8, w, phase_id=i))


if __name__ == "__main__":
    jobs = []
    for name in SETS:
        layers = ["all"] if name == "look" else ["back", "front"]
        for wind in ("breath", "breeze", "rise", "lift"):
            jobs += [(name, wind, la, i) for la in layers for i in range(8)]
        jobs += [(name, "breeze", la, i) for la in lock_names(name) for i in range(8)]
    with ProcessPoolExecutor(5) as ex:
        list(ex.map(job, jobs))
    print(len(jobs), "drawings")
