#!/usr/bin/env python3
"""Generate every sound in the film with ElevenLabs: sound effects (text to SFX) and the score (Eleven Music).

Usage:  ELEVEN_KEY_FILE=/path/to/key python3 audio/make_audio.py [--sfx] [--music=v1] [--force=name]
The key is read once from a file (or a /dev/fd pipe); it is never passed on the command line or stored in the repo.
Results are cached in audio/cache/, so re-running costs nothing.
"""
import json
import os
import sys
import time
import urllib.request
import urllib.error

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, 'cache')
os.makedirs(CACHE, exist_ok=True)
API = 'https://api.elevenlabs.io'
_KEY = None

# name: (prompt, duration seconds, prompt influence, loop, variants)
ROOM = 'inside a vast dark iron foundry, cavernous reverb'
SFX = {
    'foundry_ambience': (f'{ROOM}: deep low hum of furnaces, distant metal clanks, distant steam hiss, slow and ominous, no music', 22.0, 0.4, True, 1),
    'molten_pour': ('molten metal pouring from a tilted crucible into a channel, thick bubbling liquid fire, crackling, sizzling, roaring heat', 11.0, 0.5, False, 1),
    'clank_small': (f'{ROOM}: a steel armour plate snaps into place, sharp heavy mechanical clank, close up', 1.0, 0.6, False, 3),
    'clank_med': (f'{ROOM}: a heavy armour piece slams and locks into place, deep metallic clank with a hydraulic click', 1.4, 0.6, False, 3),
    'clank_heavy': (f'{ROOM}: a huge steel chest plate clamps shut, deep heavy metal impact, hydraulic lock, resonant ring', 2.4, 0.6, False, 2),
    'clank_helm': (f'{ROOM}: a heavy steel helmet locks onto a suit of armour, deep clunk, three locking bolts turn, hydraulic hiss', 2.8, 0.6, False, 1),
    'sparks_burst': ('welding sparks burst, sharp electric crackle and spatter of hot sparks, close up', 1.2, 0.6, False, 3),
    'sparks_small': ('small burst of crackling hot sparks', 0.8, 0.6, False, 2),
    'sparks_rain': ('a shower of hot sparks raining down onto steel, crackling and pinging', 3.0, 0.5, False, 1),
    'servo_short': ('short industrial servo motor whir, a robotic arm moving a load', 1.0, 0.5, False, 3),
    'winch': ('heavy chain winch lowering a load, steel chain rattling, motor whine', 2.0, 0.5, False, 2),
    'steam_hiss': ('powerful burst of steam released from a hydraulic seal', 1.8, 0.5, False, 1),
    'vent_hum': ('low steady electrical hum of a power core warming up', 10.0, 0.4, True, 1),
    'visor_flicker': ('electric flicker and stutter of a lamp struggling to turn on, buzzing clicks', 1.0, 0.6, False, 1),
    'power_up': ('deep powerful power-up surge, rising bass hum into a resonant electronic thrum, a giant machine awakening', 3.5, 0.5, False, 1),
    'servo_heavy': ('heavy armoured giant slowly raising its head, deep servo motors grinding and whining, hydraulic', 2.4, 0.5, False, 1),
    'title_hit': ('massive cinematic impact boom, deep sub bass tail, metallic reverb, then silence', 4.0, 0.5, False, 1),
    'title_slit': ('soft electric hum swelling as a thin bar of light turns on', 1.6, 0.5, False, 1),
    # Act II, the drop
    'klaxon': ('a deep military klaxon alarm blaring twice inside a metal hangar, echoing', 2.5, 0.6, False, 1),
    'cabin_rumble': ('violent rumbling and shaking inside a small steel capsule during atmospheric re-entry, rattling metal, deep roar', 4.6, 0.5, False, 1),
    'harness_lock': ('heavy mechanical harness clamps locking onto armour, two hydraulic clunks', 1.2, 0.6, False, 1),
    'alarm_beeps': ('urgent electronic warning beeps inside a cramped cockpit, repeating', 4.0, 0.6, False, 1),
    'electric_zap': ('electrical short circuit zap and crackle from a panel', 0.8, 0.6, False, 1),
    'reentry_roar': ('deep thunderous roar of a capsule falling through the atmosphere, wind and fire, rumbling, no music', 8.0, 0.5, False, 1),
    'cloud_whoosh': ('fast heavy whoosh passing through clouds, wind', 1.5, 0.5, False, 2),
    'meteor_scream': ('a falling meteor screaming through the sky, a rising whistle and roar approaching fast', 2.6, 0.6, False, 1),
    'impact_boom': ('colossal ground impact explosion, earth-shaking boom, debris, long deep rumble', 5.0, 0.6, False, 1),
    'debris_rain': ('rocks and dirt raining down onto the ground after an explosion', 3.5, 0.5, False, 1),
    'dead_wind': ('desolate wind blowing over a dead ash plain at night, distant low rumble, no music', 20.0, 0.4, True, 1),
    'fire_crackle': ('distant fires crackling and burning in the wind, no music', 15.0, 0.4, True, 1),
    'metal_ticks': ('hot metal ticking and creaking as it cools', 1.5, 0.5, False, 1),
    'hatch_bolts': ('four explosive bolts firing in rapid succession, sharp metallic bangs', 1.2, 0.6, False, 1),
    'hatch_fly': ('a heavy metal door blown off its frame, whoosh', 0.8, 0.5, False, 1),
    'hatch_land': ('a heavy steel door slams down onto ash covered ground, deep thud and scrape', 1.5, 0.6, False, 1),
    'footstep': ('a giant in heavy armour takes one step onto ash and gravel, deep metallic thud with a crunch', 1.0, 0.6, False, 3),
    'servo_step': ('short hydraulic servo whine of an armoured leg moving', 0.7, 0.5, False, 2),
    'horde_distant': ('a vast army on the far horizon at night, distant war horns and the low roar of thousands, ominous, no music', 6.0, 0.5, False, 1),
    # Act III, the stand; Act IV, the vigil
    'meteor_far': ('a distant meteor streaking across the sky, faraway rushing roar', 1.6, 0.5, False, 2),
    'impact_far': ('a distant heavy impact explosion, deep far-off boom and rumble', 2.5, 0.5, False, 2),
    'blade_deploy': ('a long steel blade slides out of an armoured gauntlet with a hard metallic ring, then ignites with an energy hum', 1.6, 0.6, False, 1),
    'blade_hum': ('a low steady energy hum of a glowing heated blade, no music', 10.0, 0.4, True, 1),
    'machine_step': ('a gigantic mechanical spider leg slams into the ground, deep metal impact and hydraulic hiss, heavy', 1.4, 0.6, False, 3),
    'machine_roar': ('a gigantic war machine shrieks, a distorted metallic screech with deep mechanical groan, terrifying', 3.0, 0.6, False, 2),
    'machine_rear': ('a colossal machine rears up, hydraulic screech and grinding metal, deep groan', 2.0, 0.6, False, 1),
    'war_horn': ('a single deep ancient war horn blast echoing across a battlefield', 3.0, 0.6, False, 1),
    'armour_run': ('several soldiers in heavy armour charging, heavy running footsteps, metal clanking, rhythmic', 4.5, 0.5, False, 1),
    'blade_raise': ('a heavy blade raised high, metallic whoosh and an energy hum swelling', 0.9, 0.6, False, 1),
    'blade_swing': ('a massive heavy blade swung down hard, deep whoosh', 0.8, 0.6, False, 1),
    'clash_impact': ('a gigantic blade cuts through metal, colossal crash, sparks and an energy explosion', 2.5, 0.6, False, 1),
    'whiteout': ('a high pitched ringing tone like tinnitus after an explosion, fading slowly, muffled', 3.0, 0.5, False, 1),
    'dawn_wind': ('soft cold wind at dawn over a silent battlefield, faint crackle of dying fires, no music', 12.0, 0.4, True, 1),
    'metal_creak': ('a huge wrecked metal machine creaking and settling, groaning metal', 2.5, 0.5, False, 1),
    'power_up_soft': ('a soft low hum rising as a machine comes back to life, gentle', 2.0, 0.5, False, 1),
    # Act V, the standard
    'armour_rise': ('a giant in heavy armour slowly rises from one knee, servos straining, plates shifting and clanking', 2.4, 0.5, False, 1),
    'blade_retract': ('a long steel blade slides back into an armoured gauntlet, metallic scrape and a final click', 1.2, 0.6, False, 1),
    'banner_lift': ('a heavy banner pole dragged up out of ash, cloth unfurling and snapping in the wind', 2.0, 0.5, False, 1),
    'banner_plant': ('a steel pole driven hard into the ground, deep heavy thud with a metallic ring', 1.2, 0.6, False, 1),
    'banner_flap': ('a heavy cloth banner flapping and snapping in a steady wind, no music', 8.0, 0.4, True, 1),
    # the prologue, in orbit
    'space_drone': ('deep ominous space ambience, a vast low drone and faint distant metallic resonance, no music', 14.0, 0.4, False, 1),
    'ship_engines': ('the enormous engines of a colossal starship, deep low throbbing rumble, felt more than heard', 9.0, 0.5, False, 1),
    'ship_pass': ('a gigantic starship passing overhead, a huge slow rushing roar with deep rumble and metal groans', 5.0, 0.5, False, 1),
    'hangar_roar': ('the roar of a furnace heard through an opening hangar, growing louder, fire and metal', 3.8, 0.5, False, 1),
    'cut_boom': ('a deep cinematic boom with a metallic ring, short', 1.5, 0.6, False, 1),
    # the battle
    'machine_collapse': ('a colossal war machine collapses and crashes into the ground, huge metal crash, groaning, debris, rumble', 3.5, 0.6, False, 1),
    'laser_bolt': ('a powerful energy bolt fired from a machine, a sharp crackling zap and rising whine', 1.0, 0.6, False, 1),
    'bolt_impact': ('an energy bolt strikes armour, a violent metallic explosion of sparks', 1.4, 0.6, False, 1),
    'body_fall': ('a soldier in heavy armour falls hard onto ashy ground, metal clatter and thud', 1.3, 0.6, False, 1),
    'stomp_close': ('a gigantic metal foot slams into the ground right next to us, enormous impact, dirt and gravel spraying', 1.6, 0.6, False, 2),
    'battle_din': ('a chaotic battle in the distance, metal clashing, energy blasts, giant machines groaning, no music, no voices', 14.0, 0.4, False, 1),
    'march_far': ('a squad of soldiers in heavy armour marching in step in the distance, rhythmic heavy footfalls, wind, no music', 6.0, 0.5, False, 1),
    # the launch
    'bay_door_open': ('a massive armoured hatch unlocks and swings open right above us, heavy hydraulic hiss and a deep metal clunk', 1.8, 0.6, False, 2),
    'bay_doors': ('a long row of huge armoured hatches opening one after another along a starship hull, a rolling series of heavy metal clunks and hydraulics', 3.5, 0.5, False, 1),
    'clamp_release': ('heavy magnetic docking clamps release a metal capsule, a loud metallic snap and a pneumatic burst', 1.0, 0.6, False, 2),
    'pod_drop': ('a heavy metal capsule drops away fast, a deep falling whoosh', 1.6, 0.6, False, 2),
    'booster_ignite': ('a rocket booster ignites with a violent roaring blast that tears away into the distance', 2.5, 0.6, False, 2),
    'pods_rain': ('dozens of rocket boosters roaring in the distance, a rolling thunder of engines and fiery whooshes falling away', 4.0, 0.5, False, 1),
    # the muster
    'hall_ambience': ('a vast dark metal hall inside a warship, deep distant machinery hum and faint air handling, very low, no music', 10.5, 0.4, False, 1),
    'host_breath': ('hundreds of soldiers in heavy armour standing perfectly still in a huge hall, faint servo hums, slow mechanical breathing, eerie and quiet', 4.0, 0.5, False, 1),
    'visors_wave': ('a rolling cascade of hundreds of electronic power-up hums spreading outward through a vast hall, rising', 3.5, 0.5, False, 1),
    'host_rise': ('hundreds of armoured soldiers lift their heads at once, a vast rolling rustle of metal plates and servos', 2.8, 0.5, False, 1),
    'host_stamp': ('hundreds of soldiers in heavy armour stamp once in perfect unison, one colossal metallic boom echoing in a vast hall', 2.5, 0.6, False, 1),
    # the coda
    'dusk_wind': ('a cold wind rising over a burnt plain as night falls, distant fires crackling, a low rumble far away, no music', 10.5, 0.4, False, 1),
    # the entry
    'plasma_build': ('a capsule hits the upper atmosphere, a rising roar of plasma and fire building around it, violent buffeting, crackling', 3.5, 0.5, False, 1),
    # the march
    'march_host': ('hundreds of soldiers in heavy armour marching in step down a vast metal hangar deck, thunderous synchronized metal footfalls, echo', 7.5, 0.5, False, 1),
    'banner_fall': ('a heavy standard pole topples and crashes onto ash and stone, the cloth slapping down, a dull metallic clang', 2.0, 0.6, False, 1),
    'lance_fire': ('a colossal orbital energy cannon fires from a warship in space, a deep concussive crack and a tearing electric roar, no music', 2.2, 0.6, False, 2),
    'press_strike': ('a massive forge press slams down on red-hot steel: a heavy metallic clang, a hiss of steam and a spray of crackling sparks, no music', 2.2, 0.6, False, 1),
    'battle_cry': ('a line of armoured warriors roar a war cry together, deep voices muffled inside metal helmets, no words, no music', 2.6, 0.5, False, 1),
    'helm_breath': ('a single slow heavy breath inside a sealed metal helmet, close and muffled, a faint servo whine, no music', 2.5, 0.5, False, 1),
    'fleet_drone': ('a vast fleet of warships in space, a deep layered rumble of many distant engines, majestic and ominous, no music', 4.5, 0.4, False, 1),
}

MUSIC_NEG = ['vocals', 'singing', 'choir', 'lyrics', 'spoken word', 'EDM', 'pop', 'cheerful', 'whimsical', 'cute', 'happy']
MUSIC_BASE = ['cinematic orchestral score for a dark science fiction war film', 'grim', 'epic', 'instrumental', 'great production quality']
MUSIC_PLANS = {
    'v1': [  # (section, seconds, styles)
        ('Embers', 4.5, MUSIC_BASE + ['dark ambient drone', 'low cello', 'metallic resonance', 'ominous', 'very quiet']),
        ('The hall', 5.0, ['slow swelling low brass', 'distant war drums', 'deep', 'vast', 'quiet but growing']),
        ('Forging', 12.5, ['rhythmic industrial percussion like anvil strikes', 'driving low string ostinato', 'building tension', 'heavy']),
        ('The crown', 4.4, ['huge swell', 'full low brass', 'dark synth pads', 'rising tension', 'loud']),
        ('Silence', 3.6, ['near silence', 'one held very low note', 'slow heartbeat pulse', 'very quiet']),
        ('Awakening', 3.5, ['massive orchestral hit', 'enormous brass chord', 'taiko drums', 'triumphant and grim', 'loud']),
        ('Title', 4.5, ['low drone', 'fading out to silence', 'very quiet']),
    ],
}
MUSIC_PLANS['v2'] = MUSIC_PLANS['v1'][:6] + [   # every section must be at least 3 s (MUSIC_PLANS['v3'] follows)
    ('Strapped in', 5.0, ['begins in near silence', 'tense low pulse', 'heartbeat drums', 'dark synth bass', 'building']),
    ('Descent', 5.0, ['roaring full orchestra', 'pounding war drums', 'epic', 'loud', 'relentless']),
    ('Impact', 5.1, ['strings rising to a scream', 'one huge hit', 'then sudden silence', 'low drone']),
    ('Ashes', 4.6, ['desolate', 'very quiet', 'eerie high strings', 'solo cello', 'mournful']),
    ('The step', 5.8, ['slow heavy drum beats', 'low brass rising', 'grim', 'determined', 'growing']),
    ('The horizon', 5.0, ['massive grim brass theme', 'full orchestra', 'epic', 'loud', 'war']),
    ('Title', 4.5, ['low drone', 'fading out to silence', 'very quiet']),
]
MUSIC_PLANS['v3'] = MUSIC_PLANS['v2'][:-1] + [   # (MUSIC_PLANS['v4'] follows)
    ('Brothers', 4.0, ['rising french horns', 'hope inside grimness', 'swelling strings']),
    ('The line', 6.0, ['steady marching war drums', 'low strings ostinato', 'building resolve', 'grim']),
    ('Blades', 6.5, ['metallic shimmer', 'rising heroic brass', 'tension', 'growing']),
    ('The machines', 4.5, ['dissonant dark brass', 'huge low drums', 'menace', 'loud']),
    ('Charge', 7.0, ['full orchestra charge', 'fast pounding war drums', 'loudest', 'epic', 'ends on one enormous hit then silence']),
    ('Dawn', 7.0, ['very quiet', 'solo cello', 'mournful', 'a little hope', 'sparse']),
    ('Vigil', 4.0, ['one soft sustained note', 'gentle swell', 'very quiet']),
    ('Title', 4.5, ['low drone', 'fading out to silence', 'very quiet']),
]
MUSIC_PLANS['v4'] = MUSIC_PLANS['v3'][:-1] + [   # (MUSIC_PLANS['v5'] follows)
    ('Rise', 4.5, ['quiet strings rising', 'a single distant horn', 'hope', 'slow']),
    ('The standard', 5.1, ['the main theme returns', 'warm low brass', 'building', 'noble and grim']),
    ('The line endures', 5.4, ['full orchestra', 'triumphant but grim', 'big', 'war drums', 'brass']),
    ('Title', 4.5, ['final low chord', 'fading out to silence', 'very quiet']),
]
MUSIC_PLANS['v6'] = None   # set below
MUSIC_PLANS['v5'] = [
    ('The void', 5.0, MUSIC_BASE + ['vast dark space ambience', 'deep sub drone', 'distant shimmer', 'very quiet', 'slow']),
    ('The fleet', 5.0, ['huge slow low brass swell', 'majestic', 'grim', 'growing']),
    ('The forge-ship', 4.0, ['rising tension', 'metallic percussion', 'anvil hits', 'building to a cut']),
] + MUSIC_PLANS['v4']
_main6 = []
for name, d, st in MUSIC_PLANS['v4']:
    if name == 'Charge':
        _main6 += [('Charge', 4.5, ['full orchestra charge', 'fast pounding war drums', 'loud', 'epic']),
                   ('Battle', 7.0, ['chaotic relentless battle music', 'huge war drums', 'dissonant brass', 'loudest']),
                   ('Last stand', 9.5, ['heroic brass over the chaos', 'building', 'enormous', 'ends on one colossal hit then silence'])]
    else:
        _main6.append((name, d, st))
MUSIC_PLANS['v6'] = MUSIC_PLANS['v5'][:3] + _main6
MUSIC_PLANS['v7'] = MUSIC_PLANS['v6']   # same cut, same score
_v8 = []
for _row in MUSIC_PLANS['v7']:
    _v8.append(_row)
    if _row[0] == 'Strapped in':
        _v8 += [('Release', 7.5, ['taut low strings', 'pounding war drums building', 'rising brass', 'tension mounting']),
                ('The rain', 3.5, ['huge epic brass theme', 'full orchestra', 'thundering drums', 'majestic and grim'])]
MUSIC_PLANS['v8'] = _v8
_v9 = []
for _row in MUSIC_PLANS['v8']:
    if _row[0] == 'Strapped in':
        _v9 += [('The ranks', 3.5, ['near silence', 'one low held note', 'a distant slow heartbeat drum']),
                ('The host', 6.5, ['the main theme on massive low brass', 'swelling strings', 'deep war drums', 'building to one enormous chord'])]
    _v9.append(_row)


def _merge(plan, first, second, styles):
    """Eleven Music takes at most 30 sections: fold `second` into `first` (their lengths add up)."""
    out = []
    for name, d, st in plan:
        if name == second and out and out[-1][0] == first:
            out[-1] = (first, round(out[-1][1] + d, 3), styles)
        else:
            out.append((name, d, st))
    return out


_v9 = _merge(_v9, 'Brothers', 'The line', ['rising french horns', 'hope inside grimness', 'steady marching war drums', 'low strings ostinato',
                                            'building resolve'])
_v9 = _merge(_v9, 'Dawn', 'Vigil', ['very quiet', 'solo cello', 'mournful', 'fading to one soft sustained note'])
MUSIC_PLANS['v9'] = _v9
_v10 = []
for _row in _v9:
    if _row[0] == 'Title':
        _v10 += [('Nightfall', 3.5, ['the warmth drains away', 'low strings darkening', 'a cold wind of sound', 'ominous']),
                 ('The watch', 6.5, ['the enemy theme on huge dark brass', 'war drums building', 'the main theme answers, defiant',
                                     'one enormous final hit'])]
    _v10.append(_row)
_v10 = _merge(_v10, 'Impact', 'Ashes', ['strings rising to a scream', 'one huge hit', 'then desolate silence', 'eerie high strings'])
_v10 = _merge(_v10, 'The standard', 'The line endures', ['the main theme returns', 'warm low brass building to full orchestra',
                                                          'triumphant but grim'])
MUSIC_PLANS['v10'] = _v10
MUSIC_PLANS['v12'] = None   # set below
MUSIC_PLANS['v11'] = [(n, 9.5, ['huge epic brass theme', 'full orchestra', 'thundering drums building into a roar', 'majestic and grim'])
                      if n == 'The rain' else (n, d, st) for n, d, st in _v10]
_v12 = []
for _row in MUSIC_PLANS['v11']:
    if _row[0] == 'Strapped in':                              # the klaxon's black and the march, then the cabin
        _v12 += [('The march', 8.0, ['driving war drums in a march rhythm', 'low brass ostinato', 'an alarm-like dissonant horn', 'building']),
                 ('Strapped in', 4.0, _row[2])]
    else:
        _v12.append(_row)
_v12 = _merge(_v12, 'The ranks', 'The host', ['near silence at first, one low held note', 'then the main theme on massive low brass',
                                              'swelling strings', 'deep war drums', 'building to one enormous chord'])
MUSIC_PLANS['v12'] = _v12
MUSIC_PLANS['v13'] = [(n, d + 3.0 if n == 'The rain' else d, st) for n, d, st in _v12]   # the cabin inside the entry
_v14 = []
for _row in MUSIC_PLANS['v13']:
    _v14.append(_row)
    if _row[0] == 'The horizon':
        _v14.append(('The horde', 7.0, ['dissonant dark brass', 'huge low drums in a mechanical rhythm', 'menace', 'grinding']))
_v14 = _merge(_v14, 'The step', 'The horizon', ['slow heavy drum beats', 'low brass rising', 'grim', 'building to a massive grim brass theme'])
MUSIC_PLANS['v14'] = _v14
MUSIC_PLANS['v16'] = None   # set below
MUSIC_PLANS['v15'] = [(n, d + 5.0, ['very quiet', 'solo cello', 'a mournful lament', 'fading to one soft sustained note']) if n == 'Dawn' else (n, d, st)
                      for n, d, st in _v14]
MUSIC_PLANS['v17'] = None   # set below
MUSIC_PLANS['v18'] = None   # set below
MUSIC_PLANS['v19'] = None   # set below
MUSIC_PLANS['v20'] = None   # set below
MUSIC_PLANS['v21'] = None   # set below
MUSIC_PLANS['v22'] = None   # set below
MUSIC_PLANS['v23'] = None   # set below
MUSIC_PLANS['v24'] = None   # set below
MUSIC_PLANS['v25'] = None   # set below
MUSIC_PLANS['v26'] = None   # set below
MUSIC_PLANS['v27'] = None   # set below
MUSIC_PLANS['v28'] = None   # set below
MUSIC_PLANS['v29'] = None   # set below
MUSIC_PLANS['v30'] = None   # set below
MUSIC_PLANS['v31'] = None   # set below
MUSIC_PLANS['v32'] = None   # set below
MUSIC_PLANS['v16'] = [(n, d + 4.0, ['metallic shimmer', 'rising heroic brass', 'a defiant swell as the blades go up together', 'tension'])
                      if n == 'Blades' else (n, d, st) for n, d, st in MUSIC_PLANS['v15']]
MUSIC_PLANS['v17'] = [(n, d + 3.5, ['the enemy theme on huge dark brass', 'war drums building', 'the main theme answers, defiant',
                                    'one enormous hit, then a vast held chord over the plain']) if n == 'The watch' else (n, d, st)
                      for n, d, st in MUSIC_PLANS['v16']]
MUSIC_PLANS['v18'] = [(n, d + 4.0, ['heroic brass over the chaos', 'then a terrible fall: the music breaks off', 'grief turning to fury',
                                    'building', 'enormous']) if n == 'Last stand' else (n, d, st) for n, d, st in MUSIC_PLANS['v17']]
MUSIC_PLANS['v19'] = [(n, d + 3.5, ['heroic brass over the chaos', 'a terrible fall', 'grief to fury', 'the killing blow',
                                    'one colossal crash, then silence']) if n == 'Last stand' else (n, d, st) for n, d, st in MUSIC_PLANS['v18']]
MUSIC_PLANS['v20'] = [(n, d + 3.5, ['huge slow low brass swell', 'majestic', 'grim', 'growing vast as the whole fleet comes into view'])
                      if n == 'The fleet' else (n, d, st) for n, d, st in MUSIC_PLANS['v19']]
MUSIC_PLANS['v21'] = [(n, d + 3.0, st + ['solemn and noble as each brother is seen in turn']) if n == 'Blades' else (n, d, st)
                      for n, d, st in MUSIC_PLANS['v20']]
MUSIC_PLANS['v22'] = [(n, d + 3.0, st) if n == 'Last stand' else (n, d, st) for n, d, st in MUSIC_PLANS['v21']]
MUSIC_PLANS['v23'] = [(n, d + 4.5, st + ['swelling at the end into one last noble chord as the line of seven stands together'])
                      if n == 'The watch' else (n, d, st) for n, d, st in MUSIC_PLANS['v22']]
MUSIC_PLANS['v24'] = [(n, d + 4.0, st + ["the fleet's guns open fire: colossal booming hits under the strings"]) if n == 'The rain' else (n, d, st)
                      for n, d, st in MUSIC_PLANS['v23']]
MUSIC_PLANS['v25'] = [(n, d + 4.0, st + ['a proud martial brass statement as the standard is carried at the head of the host'])
                      if n == 'The march' else (n, d, st) for n, d, st in MUSIC_PLANS['v24']]
MUSIC_PLANS['v26'] = [(n, d + 4.0, st + ['one of them strides right past: a monstrous low brass blast, then the endless tread'])
                      if n == 'The horde' else (n, d, st) for n, d, st in MUSIC_PLANS['v25']]
MUSIC_PLANS['v27'] = [(n, d + 4.0, ['in orbit the sun goes down behind the world: slow, vast and mournful'] + st)
                      if n == 'Nightfall' else (n, d, st) for n, d, st in MUSIC_PLANS['v26']]
MUSIC_PLANS['v28'] = [(n, d + 4.0, st + ['one huge metallic strike as the mark is pressed into the hot steel'])
                      if n == 'Forging' else (n, d, st) for n, d, st in MUSIC_PLANS['v27']]
MUSIC_PLANS['v29'] = [(n, d + 3.5, st + ['six figures walk out of the sunrise: a fragile hope'])
                      if n == 'The standard' else (n, d, st) for n, d, st in MUSIC_PLANS['v28']]
MUSIC_PLANS['v30'] = [(n, d + 3.0, st + ['he bows his head to them: warm, quiet, resolved'])
                      if n == 'The standard' else (n, d, st) for n, d, st in MUSIC_PLANS['v29']]
MUSIC_PLANS['v31'] = [(n, d + 4.0, ['the long night: one low sustained note, very quiet, stars'] + st)
                      if n == 'Dawn' else (n, d, st) for n, d, st in MUSIC_PLANS['v30']]
MUSIC_PLANS['v32'] = [(n, d + 2.5, ['a war cry: brass and drums erupt'] + st) if n == 'Charge' else (n, d, st)
                      for n, d, st in MUSIC_PLANS['v31']]


def key():
    global _KEY
    if _KEY is None:
        path = os.environ.get('ELEVEN_KEY_FILE')
        if not path:
            sys.exit('set ELEVEN_KEY_FILE')
        with open(path) as f:
            _KEY = f.read().strip()
    return _KEY


def post(path, body, out_file, query=''):
    req = urllib.request.Request(API + path + query, data=json.dumps(body).encode(), method='POST',
                                 headers={'xi-api-key': key(), 'Content-Type': 'application/json', 'Accept': 'audio/mpeg'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=600) as r:
                data = r.read()
                hdr = dict(r.headers)
            with open(out_file, 'wb') as f:
                f.write(data)
            return hdr
        except urllib.error.HTTPError as e:
            msg = e.read().decode(errors='replace')[:400]
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(4 * (attempt + 1))
                continue
            raise SystemExit(f'HTTP {e.code} for {path}: {msg}')


def make_sfx(force=()):
    for name, (prompt, dur, infl, loop, variants) in SFX.items():
        for v in range(variants):
            fn = name if variants == 1 else f'{name}_{v + 1}'
            out = os.path.join(CACHE, f'{fn}.mp3')
            if os.path.exists(out) and name not in force:
                continue
            body = {'text': prompt, 'prompt_influence': infl, 'model_id': 'eleven_text_to_sound_v3',
                    'duration_seconds': max(0.5, min(30.0, dur))}
            if loop:
                body['loop'] = True
            print('sfx', fn, flush=True)
            post('/v1/sound-generation', body, out, '?output_format=mp3_44100_128')


def make_music(version, force=False, seed=None):
    out = os.path.join(CACHE, f'score_{version}.mp3')
    if os.path.exists(out) and not force:
        return
    chunks = [{'text': f'[{name}]', 'duration_ms': int(round(secs * 1000)), 'positive_styles': styles,
               'negative_styles': MUSIC_NEG, 'context_adherence': 'high'} for name, secs, styles in MUSIC_PLANS[version]]
    body = {'composition_plan': {'chunks': chunks}, 'model_id': 'music_v2_5'}
    if seed is not None:
        body['seed'] = seed
    print('music', version, 'composing', sum(c['duration_ms'] for c in chunks) / 1000, 's', flush=True)
    post('/v1/music', body, out, '?output_format=mp3_44100_192')


if __name__ == '__main__':
    args = sys.argv[1:]
    force = [a.split('=', 1)[1] for a in args if a.startswith('--force=')]
    music = [a.split('=', 1)[1] for a in args if a.startswith('--music=')]
    if '--sfx' in args or not music:
        make_sfx(force)
    for v in music:
        make_music(v, 'score' in force)
    print('done')
