import cProfile, pstats, runpy, sys
sys.argv=['score.py']; p=cProfile.Profile(); p.enable()
try: runpy.run_path('score.py', run_name='__main__')
finally: p.disable(); pstats.Stats(p).sort_stats('tottime').print_stats(12)
