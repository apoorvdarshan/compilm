#!/usr/bin/env python3
"""Mix the score and every sound effect onto the picture, using the cue sheet the Blender build writes.

    python3 audio/mix.py v1  ->  out/v1/vigil_mix.wav   (cues from out/v1/cues.json, score from audio/cache/score_v1.mp3)
"""
import json
import os
import subprocess
import sys
import zlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'audio'))
import make_audio as A  # noqa: E402

CACHE = A.CACHE
GAIN_DB = {
    'foundry_ambience': -13.0, 'molten_pour': -9.0, 'clank_small': -6.0, 'clank_med': -4.0, 'clank_heavy': -2.0, 'clank_helm': -1.0,
    'sparks_burst': -10.0, 'sparks_small': -13.0, 'sparks_rain': -9.0, 'servo_short': -15.0, 'winch': -12.0, 'steam_hiss': -7.0,
    'vent_hum': -16.0, 'visor_flicker': -5.0, 'power_up': -2.0, 'servo_heavy': -5.0, 'title_hit': -1.0, 'title_slit': -10.0,
    'klaxon': -4.0, 'cabin_rumble': -5.0, 'harness_lock': -4.0, 'alarm_beeps': -14.0, 'electric_zap': -8.0, 'reentry_roar': -4.0,
    'cloud_whoosh': -6.0, 'meteor_scream': -3.0, 'impact_boom': 0.0, 'debris_rain': -8.0, 'dead_wind': -6.0, 'fire_crackle': -17.0,
    'metal_ticks': -9.0, 'hatch_bolts': -2.0, 'hatch_fly': -6.0, 'hatch_land': -3.0, 'footstep': -3.0, 'servo_step': -12.0,
    'horde_distant': -6.0, 'meteor_far': -10.0, 'impact_far': -8.0, 'footstep_far': -12.0, 'blade_far': -11.0, 'blade_deploy': -3.0,
    'blade_hum': -18.0, 'machine_step': -2.0, 'machine_roar': -3.0, 'machine_rear': -2.0, 'war_horn': -4.0, 'armour_run': -6.0,
    'blade_raise': -5.0, 'blade_swing': -3.0, 'clash_impact': 0.0, 'whiteout': -8.0, 'dawn_wind': 8.0, 'metal_creak': -9.0,
    'power_up_soft': -6.0, 'armour_rise': -5.0, 'blade_retract': -6.0, 'banner_lift': -5.0, 'banner_plant': -3.0, 'banner_flap': -12.0,
    'space_drone': -8.0, 'ship_engines': -6.0, 'ship_pass': -3.0, 'hangar_roar': -5.0, 'cut_boom': -3.0,
    'machine_collapse': -1.0, 'laser_bolt': -4.0, 'bolt_impact': -3.0, 'body_fall': -4.0, 'stomp_close': -2.0, 'battle_din': -11.0,
    'march_far': -13.0,
    'bay_door_open': -3.0, 'bay_doors': -7.0, 'clamp_release': -4.0, 'clamp_far': -12.0, 'pod_drop': -5.0, 'booster_ignite': -2.0,
    'booster_far': -11.0, 'pods_rain': -6.0,
    'hall_ambience': -12.0, 'host_breath': -12.0, 'visors_wave': -5.0, 'host_rise': -7.0, 'host_stamp': -1.0,
    'dusk_wind': -11.0, 'plasma_build': -4.0, 'march_host': -5.0, 'banner_fall': -3.0, 'fleet_drone': -7.0, 'helm_breath': 26.0, 'lance_fire': -2.0, 'press_strike': -1.0, 'battle_cry': -2.0,
}
ALIAS = {'footstep_far': 'footstep', 'blade_far': 'blade_deploy', 'clamp_far': 'clamp_release', 'booster_far': 'booster_ignite'}
LOOPS = {'foundry_ambience', 'vent_hum', 'dead_wind', 'fire_crackle'}


def src_for(name, t):
    """Pick a variant deterministically from the cue's time, so repeated sounds don't repeat exactly."""
    prompt, dur, infl, loop, variants = A.SFX[name]
    if variants == 1:
        return name
    return f'{name}_{zlib.crc32(f"{name}{t}".encode()) % variants + 1}'


def score_gains(version, score):
    """Per music section, a gain that takes the score 70% of the way to the section's target loudness (capped at 8 dB):
    the take's own dynamics, steered towards the picture's (near silence before the visor lights, the battle at full force)."""
    plan = A.MUSIC_PLANS.get(version)
    if not plan or not os.path.exists(score):
        return []
    import score_takes as ST
    secs = ST.rms_seconds(score)
    out, t = [], 0.0
    for name, dur, _ in plan:
        vals = secs[int(t):int(t + dur)]
        g = 0.7 * max(-8.0, min(8.0, ST.TARGET.get(name, -24) - sum(vals) / len(vals))) if vals else 0.0
        out.append((t, t + dur, g))
        t += dur
    return out


def gain_expr(gains, ramp=0.8):
    """The gains as one ffmpeg expression of t: each section's weight is 1 inside it and crosses over linearly with its
    neighbour's across a boundary, so the weights always sum to 1."""
    terms = []
    for i, (a, b, g) in enumerate(gains):
        a = -10.0 if i == 0 else a
        b = b + 10.0 if i == len(gains) - 1 else b
        terms.append(f"{g:.2f}*min(clip((t-{a:.3f})/{ramp}+0.5,0,1),clip(({b:.3f}-t)/{ramp}+0.5,0,1))")
    return '+'.join(terms) if terms else '0'


def main(version='v1'):
    vdir = os.path.join(ROOT, 'out', version)
    cues = json.load(open(os.path.join(vdir, 'cues.json')))
    duration = float(open(os.path.join(vdir, 'duration.txt')).read()) if os.path.exists(os.path.join(vdir, 'duration.txt')) else 38.0
    score = os.path.join(CACHE, f'score_{version}.mp3')
    events = []
    ducks = [c for c in cues if c['name'] == 'music_duck']      # not sounds: dips in the score
    cues = [c for c in cues if c['name'] != 'music_duck']
    for c in cues:
        if c.get('count'):
            for i in range(c['count']):
                events.append(dict(t=c['t'] + i * c['gap'], name=c['name']))
        else:
            events.append(c)
    inputs = ['-i', score]
    vol = '0.70'
    gains = score_gains(version, score)
    if gains:
        vol += f"*pow(10,({gain_expr(gains)})/20)"
    for d in ducks:   # ramp down over 0.25 s, back up over 0.35 s as it ends
        a, b = d['t'], d['t'] + d['dur']
        vol += f"*(1-{d.get('depth', 0.75):.2f}*min(clip((t-{a:.3f})/0.25,0,1),clip(({b:.3f}-t)/0.35,0,1)))"
    filters = [f"[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume='{vol}':eval=frame[m]"]
    labels = ['[m]']
    for i, e in enumerate(events, start=1):
        src = src_for(ALIAS.get(e['name'], e['name']), e['t'])
        path = os.path.join(CACHE, src + '.mp3')
        if not os.path.exists(path):
            raise SystemExit(f'missing sound: {src}')
        if e['name'] in LOOPS or e['name'] in ('blade_hum', 'dawn_wind', 'banner_flap'):
            inputs += ['-stream_loop', '4', '-i', path]
        else:
            inputs += ['-i', path]
        dur = e.get('dur')
        chain = f'[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo'
        if dur:
            fade = min(2.0, dur * 0.2) if e['name'] in LOOPS or 'ambience' in e['name'] or 'pour' in e['name'] else 0.15
            chain += f',atrim=0:{dur + 0.2:.3f},afade=t=in:d={min(0.8, fade):.3f},afade=t=out:st={max(0.0, dur + 0.2 - fade):.3f}:d={fade:.3f}'
        ms = max(0, int(round(e['t'] * 1000)))
        chain += f',adelay={ms}:all=1,volume={GAIN_DB.get(e["name"], -8.0):.1f}dB[s{i}]'
        filters.append(chain)
        labels.append(f'[s{i}]')
    filters.append(''.join(labels) + f'amix=inputs={len(labels)}:normalize=0:dropout_transition=0,atrim=0:{duration}[out]')
    graph_file = os.path.join(vdir, 'mix_graph.txt')
    with open(graph_file, 'w') as f:
        f.write(';\n'.join(filters))
    raw = os.path.join(vdir, 'mix_raw.wav')
    cmd = ['ffmpeg', '-y', '-loglevel', 'error'] + inputs + ['-/filter_complex', graph_file, '-map', '[out]', '-ar', '48000', '-ac', '2',
                                                              '-c:a', 'pcm_f32le', raw]
    subprocess.run(cmd, check=True)
    # master: one static gain to -16 LUFS integrated (keeps the dynamics), then a true-peak limiter
    meas = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    integ = float([l for l in meas.splitlines() if l.strip().startswith('I:')][-1].split()[1])
    gain = -16.0 - integ
    out = os.path.join(vdir, 'vigil_mix.wav')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', raw, '-af', f'volume={gain:.2f}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled',
                    '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s24le', out], check=True)
    os.remove(raw)
    print('wrote', out, len(events), 'sound events', duration, 's', f'(measured {integ:.1f} LUFS, gain {gain:+.1f} dB)')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'v1')
