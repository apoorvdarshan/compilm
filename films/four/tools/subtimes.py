# Prints "name start end" for every subtitle and for the end title, from the film's clock and the voice takes.
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'scene', 'story.py')).read()
for name, start in re.findall(r"\('(\w+)', ([\d.]+), '[^']*', (?:'[^']*'|\"[^\"]*\")\),", src):
    w = json.load(open(os.path.join(ROOT, 'voice', name + '.json')))['words'][0]
    a = float(start) + w['start'] - 0.10
    b = max(float(start) + w['end'] + 0.70, a + 1.40)
    print(name, round(a, 2), round(b, 2))
print('title', 58.95, 60.0)
