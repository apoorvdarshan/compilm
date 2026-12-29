# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1", "soundfile==0.14.0", "pyloudnorm==0.2.0", "pillow==12.0.0"]
# ///
"""Score A played again on the frames of this mix's cue sheet and the takes that are in the film. From films/folded:
  uv run sound/mix_a/rescore.py [--take s09=a]     writes sound/mix_a/score/pick.wav, which mix.py prefers to sound/score_a/pick.wav
Nothing in sound/score_a is changed: its script is read, its CUES are moved, and it writes here."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import mix  # noqa: E402

takes = mix.in_film() | dict(a.split('=') for a in sys.argv[1:] if '=' in a)
e = mix.Sheet(HERE / 'cues.toml', takes).events
people = [e[f'person{i}'] for i in range(1, 7) if e[f'person{i}'] is not None]
if e['last_look'] is not None:
    people.append(e['last_look'])                              # in some takes the sixth person doesn't fold: she looks at us
while len(people) < 6:                                         # the score takes one of its six voices out each time
    gaps = [b - a for a, b in zip(people, people[1:])]
    i = gaps.index(max(gaps))
    people.insert(i + 1, (people[i] + people[i + 1]) / 2)
moved = dict(
    undo=[e['string'], e['string'] + 7, e['flap']],
    unfold=[e['unfold1'] + 4, e['unfold2'] + 5],
    eye=e['eye_open'], gasp=e['air'],
    man=[e['tanomu'] - 2, e['tatande'] - 2, e['eye_roll'] - 1],
    line=[e['sky_line'], e['sky_across']],
    rise=[e['sky_line'] + 10, e['sky_line'] + 22, e['fold_sea'], (e['fold_sea'] + e['fold_hills']) / 2, e['fold_hills']],
    commuters=sorted(people)[:6], wrist=e['grip'], crease=[e['wrist_line'], e['wrist_tip']],
    face=[e['face_line'], (e['face_line'] + e['face_slip']) / 2, e['face_slip'], e['tear']],
    room=[e[f'room{i}'] for i in range(1, 9)] + [e['square']], still=e['square'] + 12,
    eyes=[e['wave'], e['pinch']], shut=e['title_shut'])
box = [898 + i * (e['ding'] - 10 - 898) / 3 for i in range(4)] + [None, 956, 967, 978, 989, 1000]
moved['box'] = box + [e['title_shut'] - 34, e['title_shut'] - 22, e['title_shut'] - 10]
# the score counts in samples from whole frames in a few places
moved = {k: [None if f is None else round(f) for f in v] if isinstance(v, list) else round(v) for k, v in moved.items()}

path = HERE.parent / 'score_a' / 'score.py'
source = path.read_text()
mark = '\nD, E, Fs, A, B = '
assert source.count(mark) == 1, 'score.py has changed: put the CUES update back by hand'
sys.argv = [str(path), str(HERE / 'score')]
print('moved:', moved)
exec(compile(source.replace(mark, f'\nCUES.update({moved!r}){mark}'), str(path), 'exec'), {'__file__': str(path), '__name__': '__main__'})
