p = open('score.py').read()


def sub(a, b):
    global p
    assert p.count(a) == 1, (p.count(a), a[:90])
    p = p.replace(a, b)


sub('''ap.add_argument("--name", default="pick_score_c")
''', '''ap.add_argument("--name", default="pick_score_c")
ap.add_argument("--paper", type=float, default=.35, help="how much the folded people's paper buzzes")
''')
sub('''        v = pan(close(v, rng.uniform(8, 14)), p)''', '''        v = pan(close(v, 0 if o == "man" else rng.uniform(8, 14)), p)''')
sub('''    play(close(y, 4), (tear + 4)''', '''    play(close(y, 0), (tear + 4)''')
sub('''seat(paper(close(y, 5), .5), a, -.3''', '''seat(paper(close(y, 0), 1.4 * arg.paper), a, -.3''')
sub('''seat(paper(close(y, r.uniform(7, 15)), .35), a, p''', '''seat(paper(close(y, r.uniform(-2, 2) if who == "men" else r.uniform(7, 14)), arg.paper), a, p''')
open('score.py', 'w').write(p)
