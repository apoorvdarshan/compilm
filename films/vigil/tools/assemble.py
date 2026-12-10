#!/usr/bin/env python3
"""Gather a version's frames from the renders that made them (unchanged acts are never rendered twice).

    python3 tools/assemble.py v5   ->  out/v5/all/f00001.png ... (symlinks); reports any missing frames
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# version: [(first output frame, last output frame, source folder, its first source frame), ...]
SOURCES = {
    'v1': [(1, 912, 'v1/frames', 1)],
    'v2': [(1, 804, 'v1/frames', 1), (805, 1644, 'v2/frames', 805)],
    'v3': [(1, 804, 'v1/frames', 1), (805, 1536, 'v2/frames', 805), (1537, 2580, 'v3/frames', 1537)],
    'v4': [(1, 804, 'v1/frames', 1), (805, 1536, 'v2/frames', 805), (1537, 2472, 'v3/frames', 1537), (2473, 2940, 'v4/frames', 2473)],
    'v5': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v1/frames', 1), (1141, 1872, 'v2/frames', 805), (1873, 2808, 'v3/frames', 1537),
           (2809, 3276, 'v4/frames', 2473)],
    # v6: the prologue, then the main film with the battle inserted after the charge (later frames move on by 336)
    'v6': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v1/frames', 1), (1141, 1445, 'v2/frames', 805), (1446, 1503, 'v6/frames', 1110),
           (1504, 1872, 'v2/frames', 1168), (1873, 2484, 'v3/frames', 1537), (2485, 2820, 'v6/frames', 2149), (2821, 3144, 'v3/frames', 2149),
           (3145, 3612, 'v4/frames', 2473)],
    # v7: v6 with the last wide re-rendered (the line arrives out of the dawn)
    'v7': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v1/frames', 1), (1141, 1445, 'v2/frames', 805), (1446, 1503, 'v6/frames', 1110),
           (1504, 1872, 'v2/frames', 1168), (1873, 2484, 'v3/frames', 1537), (2485, 2820, 'v6/frames', 2149), (2821, 3144, 'v3/frames', 2149),
           (3145, 3374, 'v4/frames', 2473), (3375, 3504, 'v7/frames', 3039), (3505, 3612, 'v4/frames', 2833)],
    # v8: v7 with the launch (its own scene, 11 s) cut in between the cabin and the descent; everything after moves on by 264
    'v8': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v1/frames', 1), (1141, 1260, 'v2/frames', 805), (1261, 1524, 'v8/launch', 1),
           (1525, 1709, 'v2/frames', 925), (1710, 1767, 'v6/frames', 1110), (1768, 2136, 'v2/frames', 1168), (2137, 2748, 'v3/frames', 1537),
           (2749, 3084, 'v6/frames', 2149), (3085, 3408, 'v3/frames', 2149), (3409, 3638, 'v4/frames', 2473), (3639, 3768, 'v7/frames', 3039),
           (3769, 3876, 'v4/frames', 2833)],
    # v9: v8 with the muster (its own scene, 10 s) cut in after the forge; everything after it moves on by 240
    'v9': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v1/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1500, 'v2/frames', 805),
           (1501, 1764, 'v8/launch', 1), (1765, 1949, 'v2/frames', 925), (1950, 2007, 'v6/frames', 1110), (2008, 2376, 'v2/frames', 1168),
           (2377, 2988, 'v3/frames', 1537), (2989, 3324, 'v6/frames', 2149), (3325, 3648, 'v3/frames', 2149), (3649, 3878, 'v4/frames', 2473),
           (3879, 4008, 'v7/frames', 3039), (4009, 4116, 'v4/frames', 2833)],
    # v10: the forge re-rendered (new iron), and the coda (nightfall, the vigil) before the title, which moves to the end
    'v10': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1500, 'v2/frames', 805),
            (1501, 1764, 'v8/launch', 1), (1765, 1949, 'v2/frames', 925), (1950, 2007, 'v6/frames', 1110), (2008, 2376, 'v2/frames', 1168),
            (2377, 2988, 'v3/frames', 1537), (2989, 3324, 'v6/frames', 2149), (3325, 3648, 'v3/frames', 2149), (3649, 3878, 'v4/frames', 2473),
            (3879, 4008, 'v7/frames', 3039), (4009, 4248, 'v10/frames', 3169), (4249, 4356, 'v4/frames', 2833)],
    # v11: the entry (its own scene, 6 s) between the launch and the descent; everything after it moves on by 144
    'v11': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1500, 'v2/frames', 805),
            (1501, 1764, 'v8/launch', 1), (1765, 1908, 'v11/entry', 1), (1909, 2093, 'v2/frames', 925), (2094, 2151, 'v6/frames', 1110),
            (2152, 2520, 'v2/frames', 1168), (2521, 3132, 'v3/frames', 1537), (3133, 3468, 'v6/frames', 2149), (3469, 3792, 'v3/frames', 2149),
            (3793, 4022, 'v4/frames', 2473), (4023, 4152, 'v7/frames', 3039), (4153, 4392, 'v10/frames', 3169), (4393, 4500, 'v4/frames', 2833)],
    # v12: the march (its own scene, 7 s) after the klaxon, before the cabin; everything after it moves on by 168
    'v12': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2076, 'v11/entry', 1),
            (2077, 2261, 'v2/frames', 925), (2262, 2319, 'v6/frames', 1110), (2320, 2688, 'v2/frames', 1168), (2689, 3300, 'v3/frames', 1537),
            (3301, 3636, 'v6/frames', 2149), (3637, 3960, 'v3/frames', 2149), (3961, 4190, 'v4/frames', 2473), (4191, 4320, 'v7/frames', 3039),
            (4321, 4560, 'v10/frames', 3169), (4561, 4668, 'v4/frames', 2833)],
    # v13: inside the cabin (its own scene, 3 s) cut into the middle of the entry; the descent re-rendered in fire
    'v13': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2004, 'v11/entry', 1),
            (2005, 2076, 'v13/cabin', 1), (2077, 2148, 'v11/entry', 73), (2149, 2333, 'v13/frames', 925), (2334, 2391, 'v6/frames', 1110),
            (2392, 2760, 'v2/frames', 1168), (2761, 3372, 'v3/frames', 1537), (3373, 3708, 'v6/frames', 2149), (3709, 4032, 'v3/frames', 2149),
            (4033, 4262, 'v4/frames', 2473), (4263, 4392, 'v7/frames', 3039), (4393, 4632, 'v10/frames', 3169), (4633, 4740, 'v4/frames', 2833)],
    # v14: the horde (its own scene, 7 s) after the horizon, before the pods of the line; everything after moves on by 168
    'v14': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2004, 'v11/entry', 1),
            (2005, 2076, 'v13/cabin', 1), (2077, 2148, 'v11/entry', 73), (2149, 2333, 'v13/frames', 925), (2334, 2391, 'v6/frames', 1110),
            (2392, 2760, 'v2/frames', 1168), (2761, 2928, 'v14/horde', 1), (2929, 3540, 'v3/frames', 1537), (3541, 3876, 'v6/frames', 2149),
            (3877, 4200, 'v3/frames', 2149), (4201, 4430, 'v4/frames', 2473), (4431, 4560, 'v7/frames', 3039), (4561, 4800, 'v10/frames', 3169),
            (4801, 4908, 'v4/frames', 2833)],
    # v15: the fallen (main scene, 5 s) before the rise; everything after moves on by 120
    'v15': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2004, 'v11/entry', 1),
            (2005, 2076, 'v13/cabin', 1), (2077, 2148, 'v11/entry', 73), (2149, 2333, 'v13/frames', 925), (2334, 2391, 'v6/frames', 1110),
            (2392, 2760, 'v2/frames', 1168), (2761, 2928, 'v14/horde', 1), (2929, 3540, 'v3/frames', 1537), (3541, 3876, 'v6/frames', 2149),
            (3877, 4200, 'v3/frames', 2149), (4201, 4320, 'v15/frames', 2809), (4321, 4550, 'v4/frames', 2473), (4551, 4680, 'v7/frames', 3039),
            (4681, 4920, 'v10/frames', 3169), (4921, 5028, 'v4/frames', 2833)],
    # v16: the oath (main scene, 4 s) before the machines; everything after moves on by 96
    'v16': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2004, 'v11/entry', 1),
            (2005, 2076, 'v13/cabin', 1), (2077, 2148, 'v11/entry', 73), (2149, 2333, 'v13/frames', 925), (2334, 2391, 'v6/frames', 1110),
            (2392, 2760, 'v2/frames', 1168), (2761, 2928, 'v14/horde', 1), (2929, 3324, 'v3/frames', 1537), (3325, 3420, 'v16/frames', 1933),
            (3421, 3636, 'v3/frames', 1933), (3637, 3972, 'v6/frames', 2149), (3973, 4296, 'v3/frames', 2149), (4297, 4416, 'v15/frames', 2809),
            (4417, 4646, 'v4/frames', 2473), (4647, 4776, 'v7/frames', 3039), (4777, 5016, 'v10/frames', 3169), (5017, 5124, 'v4/frames', 2833)],
    # v17: the last wide re-rendered (the reinforcements come down again), and the last of them before the title (3.5 s)
    'v17': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2004, 'v11/entry', 1),
            (2005, 2076, 'v13/cabin', 1), (2077, 2148, 'v11/entry', 73), (2149, 2333, 'v13/frames', 925), (2334, 2391, 'v6/frames', 1110),
            (2392, 2760, 'v2/frames', 1168), (2761, 2928, 'v14/horde', 1), (2929, 3324, 'v3/frames', 1537), (3325, 3420, 'v16/frames', 1933),
            (3421, 3636, 'v3/frames', 1933), (3637, 3972, 'v6/frames', 2149), (3973, 4296, 'v3/frames', 2149), (4297, 4416, 'v15/frames', 2809),
            (4417, 4646, 'v4/frames', 2473), (4647, 4776, 'v17/frames', 3255), (4777, 5016, 'v10/frames', 3169), (5017, 5100, 'v17/frames', 3625),
            (5101, 5208, 'v4/frames', 2833)],
    # v18: the standard falls (4 s at the end of the battle), and the clash re-rendered with the bearer down
    'v18': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2004, 'v11/entry', 1),
            (2005, 2076, 'v13/cabin', 1), (2077, 2148, 'v11/entry', 73), (2149, 2333, 'v13/frames', 925), (2334, 2391, 'v6/frames', 1110),
            (2392, 2760, 'v2/frames', 1168), (2761, 2928, 'v14/horde', 1), (2929, 3324, 'v3/frames', 1537), (3325, 3420, 'v16/frames', 1933),
            (3421, 3636, 'v3/frames', 1933), (3637, 3972, 'v6/frames', 2149), (3973, 4128, 'v18/frames', 2581), (4129, 4392, 'v3/frames', 2209),
            (4393, 4512, 'v15/frames', 2809), (4513, 4742, 'v4/frames', 2473), (4743, 4872, 'v17/frames', 3255), (4873, 5112, 'v10/frames', 3169),
            (5113, 5196, 'v17/frames', 3625), (5197, 5304, 'v4/frames', 2833)],
    # v19: the machine falls (3.5 s) out of the dark after the clash, before the dawn
    'v19': [(1, 336, 'v5/prologue', 1), (337, 1140, 'v10/frames', 1), (1141, 1380, 'v9/muster', 1), (1381, 1404, 'v2/frames', 805),
            (1405, 1572, 'v12/march', 1), (1573, 1668, 'v2/frames', 829), (1669, 1932, 'v8/launch', 1), (1933, 2004, 'v11/entry', 1),
            (2005, 2076, 'v13/cabin', 1), (2077, 2148, 'v11/entry', 73), (2149, 2333, 'v13/frames', 925), (2334, 2391, 'v6/frames', 1110),
            (2392, 2760, 'v2/frames', 1168), (2761, 2928, 'v14/horde', 1), (2929, 3324, 'v3/frames', 1537), (3325, 3420, 'v16/frames', 1933),
            (3421, 3636, 'v3/frames', 1933), (3637, 3972, 'v6/frames', 2149), (3973, 4128, 'v18/frames', 2581), (4129, 4212, 'v19/frames', 2737),
            (4213, 4476, 'v3/frames', 2209), (4477, 4596, 'v15/frames', 2809), (4597, 4826, 'v4/frames', 2473), (4827, 4956, 'v17/frames', 3255),
            (4957, 5196, 'v10/frames', 3169), (5197, 5280, 'v17/frames', 3625), (5281, 5388, 'v4/frames', 2833)],
    # v20: the fleet in the prologue (the warship's sisters round it, and a wide of them over the burning world, 3.5 s)
    'v20': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v2/frames', 829),
            (1753, 2016, 'v8/launch', 1), (2017, 2088, 'v11/entry', 1), (2089, 2160, 'v13/cabin', 1), (2161, 2232, 'v11/entry', 73),
            (2233, 2417, 'v13/frames', 925), (2418, 2475, 'v6/frames', 1110), (2476, 2844, 'v2/frames', 1168), (2845, 3012, 'v14/horde', 1),
            (3013, 3408, 'v3/frames', 1537), (3409, 3504, 'v16/frames', 1933), (3505, 3720, 'v3/frames', 1933),
            (3721, 4056, 'v6/frames', 2149), (4057, 4212, 'v18/frames', 2581), (4213, 4296, 'v19/frames', 2737),
            (4297, 4560, 'v3/frames', 2209), (4561, 4680, 'v15/frames', 2809), (4681, 4910, 'v4/frames', 2473),
            (4911, 5040, 'v17/frames', 3255), (5041, 5280, 'v10/frames', 3169), (5281, 5364, 'v17/frames', 3625),
            (5365, 5472, 'v4/frames', 2833)],
    # v21: the ranks (3 s): down the line, brother by brother, to him, before the oath
    'v21': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v2/frames', 829),
            (1753, 2016, 'v8/launch', 1), (2017, 2088, 'v11/entry', 1), (2089, 2160, 'v13/cabin', 1), (2161, 2232, 'v11/entry', 73),
            (2233, 2417, 'v13/frames', 925), (2418, 2475, 'v6/frames', 1110), (2476, 2844, 'v2/frames', 1168), (2845, 3012, 'v14/horde', 1),
            (3013, 3408, 'v3/frames', 1537), (3409, 3480, 'v21/frames', 1933), (3481, 3576, 'v16/frames', 1933),
            (3577, 3792, 'v3/frames', 1933), (3793, 4128, 'v6/frames', 2149), (4129, 4284, 'v18/frames', 2581),
            (4285, 4368, 'v19/frames', 2737), (4369, 4632, 'v3/frames', 2209), (4633, 4752, 'v15/frames', 2809),
            (4753, 4982, 'v4/frames', 2473), (4983, 5112, 'v17/frames', 3255), (5113, 5352, 'v10/frames', 3169),
            (5353, 5436, 'v17/frames', 3625), (5437, 5544, 'v4/frames', 2833)],
    # v22: resolve (3 s): he lifts his head to the machine reared over him, and its eyes flare back, before the blow
    'v22': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v2/frames', 829),
            (1753, 2016, 'v8/launch', 1), (2017, 2088, 'v11/entry', 1), (2089, 2160, 'v13/cabin', 1), (2161, 2232, 'v11/entry', 73),
            (2233, 2417, 'v13/frames', 925), (2418, 2475, 'v6/frames', 1110), (2476, 2844, 'v2/frames', 1168), (2845, 3012, 'v14/horde', 1),
            (3013, 3408, 'v3/frames', 1537), (3409, 3480, 'v21/frames', 1933), (3481, 3576, 'v16/frames', 1933),
            (3577, 3792, 'v3/frames', 1933), (3793, 4128, 'v6/frames', 2149), (4129, 4224, 'v18/frames', 2581),
            (4225, 4296, 'v22/frames', 2749), (4297, 4356, 'v18/frames', 2677), (4357, 4440, 'v19/frames', 2737),
            (4441, 4704, 'v3/frames', 2209), (4705, 4824, 'v15/frames', 2809), (4825, 5054, 'v4/frames', 2473),
            (5055, 5184, 'v17/frames', 3255), (5185, 5424, 'v10/frames', 3169), (5425, 5508, 'v17/frames', 3625),
            (5509, 5616, 'v4/frames', 2833)],
    # v23: the seven (4.5 s): the newcomers step up beside him on the rim and their blades come out down the line, before the title
    'v23': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v2/frames', 829),
            (1753, 2016, 'v8/launch', 1), (2017, 2088, 'v11/entry', 1), (2089, 2160, 'v13/cabin', 1), (2161, 2232, 'v11/entry', 73),
            (2233, 2417, 'v13/frames', 925), (2418, 2475, 'v6/frames', 1110), (2476, 2844, 'v2/frames', 1168), (2845, 3012, 'v14/horde', 1),
            (3013, 3408, 'v3/frames', 1537), (3409, 3480, 'v21/frames', 1933), (3481, 3576, 'v16/frames', 1933),
            (3577, 3792, 'v3/frames', 1933), (3793, 4128, 'v6/frames', 2149), (4129, 4224, 'v18/frames', 2581),
            (4225, 4296, 'v22/frames', 2749), (4297, 4356, 'v18/frames', 2677), (4357, 4440, 'v19/frames', 2737),
            (4441, 4704, 'v3/frames', 2209), (4705, 4824, 'v15/frames', 2809), (4825, 5054, 'v4/frames', 2473),
            (5055, 5184, 'v17/frames', 3255), (5185, 5424, 'v10/frames', 3169), (5425, 5508, 'v17/frames', 3625),
            (5509, 5616, 'v23/frames', 4033), (5617, 5724, 'v4/frames', 2833)],
    # v24: the lances (4 s): the fleet strikes the night side ahead of the drop, the pods fall away, between the launch and the entry
    'v24': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v2/frames', 829),
            (1753, 2016, 'v8/launch', 1), (2017, 2112, 'v24/prologue', 421), (2113, 2184, 'v11/entry', 1), (2185, 2256, 'v13/cabin', 1),
            (2257, 2328, 'v11/entry', 73), (2329, 2513, 'v13/frames', 925), (2514, 2571, 'v6/frames', 1110), (2572, 2940, 'v2/frames', 1168),
            (2941, 3108, 'v14/horde', 1), (3109, 3504, 'v3/frames', 1537), (3505, 3576, 'v21/frames', 1933),
            (3577, 3672, 'v16/frames', 1933), (3673, 3888, 'v3/frames', 1933), (3889, 4224, 'v6/frames', 2149),
            (4225, 4320, 'v18/frames', 2581), (4321, 4392, 'v22/frames', 2749), (4393, 4452, 'v18/frames', 2677),
            (4453, 4536, 'v19/frames', 2737), (4537, 4800, 'v3/frames', 2209), (4801, 4920, 'v15/frames', 2809),
            (4921, 5150, 'v4/frames', 2473), (5151, 5280, 'v17/frames', 3255), (5281, 5520, 'v10/frames', 3169),
            (5521, 5604, 'v17/frames', 3625), (5605, 5712, 'v23/frames', 4033), (5713, 5820, 'v4/frames', 2833)],
    # v25: the standard (4 s): the bearer at the head of the host with the banner raised, after the march
    'v25': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v25/march', 169),
            (1753, 1848, 'v2/frames', 829), (1849, 2112, 'v8/launch', 1), (2113, 2208, 'v24/prologue', 421), (2209, 2280, 'v11/entry', 1),
            (2281, 2352, 'v13/cabin', 1), (2353, 2424, 'v11/entry', 73), (2425, 2609, 'v13/frames', 925), (2610, 2667, 'v6/frames', 1110),
            (2668, 3036, 'v2/frames', 1168), (3037, 3204, 'v14/horde', 1), (3205, 3600, 'v3/frames', 1537), (3601, 3672, 'v21/frames', 1933),
            (3673, 3768, 'v16/frames', 1933), (3769, 3984, 'v3/frames', 1933), (3985, 4320, 'v6/frames', 2149),
            (4321, 4416, 'v18/frames', 2581), (4417, 4488, 'v22/frames', 2749), (4489, 4548, 'v18/frames', 2677),
            (4549, 4632, 'v19/frames', 2737), (4633, 4896, 'v3/frames', 2209), (4897, 5016, 'v15/frames', 2809),
            (5017, 5246, 'v4/frames', 2473), (5247, 5376, 'v17/frames', 3255), (5377, 5616, 'v10/frames', 3169),
            (5617, 5700, 'v17/frames', 3625), (5701, 5808, 'v23/frames', 4033), (5809, 5916, 'v4/frames', 2833)],
    # v26: the hatch re-lit (S15 re-rendered: he stands in the doorway, lit by the plain's fire) and the horde's third shot,
    # one of them striding past the lens (4 s)
    'v26': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v25/march', 169),
            (1753, 1848, 'v2/frames', 829), (1849, 2112, 'v8/launch', 1), (2113, 2208, 'v24/prologue', 421), (2209, 2280, 'v11/entry', 1),
            (2281, 2352, 'v13/cabin', 1), (2353, 2424, 'v11/entry', 73), (2425, 2609, 'v13/frames', 925), (2610, 2666, 'v6/frames', 1110),
            (2667, 2777, 'v26/frames', 1167), (2778, 3036, 'v2/frames', 1278), (3037, 3204, 'v14/horde', 1), (3205, 3300, 'v26/horde', 169),
            (3301, 3696, 'v3/frames', 1537), (3697, 3768, 'v21/frames', 1933), (3769, 3864, 'v16/frames', 1933),
            (3865, 4080, 'v3/frames', 1933), (4081, 4416, 'v6/frames', 2149), (4417, 4512, 'v18/frames', 2581),
            (4513, 4584, 'v22/frames', 2749), (4585, 4644, 'v18/frames', 2677), (4645, 4728, 'v19/frames', 2737),
            (4729, 4992, 'v3/frames', 2209), (4993, 5112, 'v15/frames', 2809), (5113, 5342, 'v4/frames', 2473),
            (5343, 5472, 'v17/frames', 3255), (5473, 5712, 'v10/frames', 3169), (5713, 5796, 'v17/frames', 3625),
            (5797, 5904, 'v23/frames', 4033), (5905, 6012, 'v4/frames', 2833)],
    # v27: the step re-lit (S16 re-rendered: the plain's firelight stays on him as he walks out) and the sunset in orbit (4 s),
    # the fleet keeping its watch as the sun goes down behind the world, between the dawn and the nightfall
    'v27': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 1224, 'v10/frames', 1),
            (1225, 1464, 'v9/muster', 1), (1465, 1488, 'v2/frames', 805), (1489, 1656, 'v12/march', 1), (1657, 1752, 'v25/march', 169),
            (1753, 1848, 'v2/frames', 829), (1849, 2112, 'v8/launch', 1), (2113, 2208, 'v24/prologue', 421), (2209, 2280, 'v11/entry', 1),
            (2281, 2352, 'v13/cabin', 1), (2353, 2424, 'v11/entry', 73), (2425, 2609, 'v13/frames', 925), (2610, 2666, 'v6/frames', 1110),
            (2667, 2777, 'v26/frames', 1167), (2778, 2916, 'v27/frames', 1278), (2917, 3036, 'v2/frames', 1417),
            (3037, 3204, 'v14/horde', 1), (3205, 3300, 'v26/horde', 169), (3301, 3696, 'v3/frames', 1537), (3697, 3768, 'v21/frames', 1933),
            (3769, 3864, 'v16/frames', 1933), (3865, 4080, 'v3/frames', 1933), (4081, 4416, 'v6/frames', 2149),
            (4417, 4512, 'v18/frames', 2581), (4513, 4584, 'v22/frames', 2749), (4585, 4644, 'v18/frames', 2677),
            (4645, 4728, 'v19/frames', 2737), (4729, 4992, 'v3/frames', 2209), (4993, 5112, 'v15/frames', 2809),
            (5113, 5342, 'v4/frames', 2473), (5343, 5472, 'v17/frames', 3255), (5473, 5568, 'v27/prologue', 517),
            (5569, 5808, 'v10/frames', 3169), (5809, 5892, 'v17/frames', 3625), (5893, 6000, 'v23/frames', 4033),
            (6001, 6108, 'v4/frames', 2833)],
    # v28: the mark (4 s): the brotherhood's emblem pressed into the red-hot shoulder plate in the forge, before the shoulder shot
    'v28': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 814, 'v10/frames', 1),
            (815, 910, 'v28/mark', 1), (911, 1320, 'v10/frames', 395), (1321, 1560, 'v9/muster', 1), (1561, 1584, 'v2/frames', 805),
            (1585, 1752, 'v12/march', 1), (1753, 1848, 'v25/march', 169), (1849, 1944, 'v2/frames', 829), (1945, 2208, 'v8/launch', 1),
            (2209, 2304, 'v24/prologue', 421), (2305, 2376, 'v11/entry', 1), (2377, 2448, 'v13/cabin', 1), (2449, 2520, 'v11/entry', 73),
            (2521, 2705, 'v13/frames', 925), (2706, 2762, 'v6/frames', 1110), (2763, 2873, 'v26/frames', 1167),
            (2874, 3012, 'v27/frames', 1278), (3013, 3132, 'v2/frames', 1417), (3133, 3300, 'v14/horde', 1), (3301, 3396, 'v26/horde', 169),
            (3397, 3792, 'v3/frames', 1537), (3793, 3864, 'v21/frames', 1933), (3865, 3960, 'v16/frames', 1933),
            (3961, 4176, 'v3/frames', 1933), (4177, 4512, 'v6/frames', 2149), (4513, 4608, 'v18/frames', 2581),
            (4609, 4680, 'v22/frames', 2749), (4681, 4740, 'v18/frames', 2677), (4741, 4824, 'v19/frames', 2737),
            (4825, 5088, 'v3/frames', 2209), (5089, 5208, 'v15/frames', 2809), (5209, 5438, 'v4/frames', 2473),
            (5439, 5568, 'v17/frames', 3255), (5569, 5664, 'v27/prologue', 517), (5665, 5904, 'v10/frames', 3169),
            (5905, 5988, 'v17/frames', 3625), (5989, 6096, 'v23/frames', 4033), (6097, 6204, 'v4/frames', 2833)],
    # v29: the six (3.5 s): at dawn they walk out of the sunrise towards him, after the dawn wide and before the sunset
    'v29': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 814, 'v10/frames', 1),
            (815, 910, 'v28/mark', 1), (911, 1320, 'v10/frames', 395), (1321, 1560, 'v9/muster', 1), (1561, 1584, 'v2/frames', 805),
            (1585, 1752, 'v12/march', 1), (1753, 1848, 'v25/march', 169), (1849, 1944, 'v2/frames', 829), (1945, 2208, 'v8/launch', 1),
            (2209, 2304, 'v24/prologue', 421), (2305, 2376, 'v11/entry', 1), (2377, 2448, 'v13/cabin', 1), (2449, 2520, 'v11/entry', 73),
            (2521, 2705, 'v13/frames', 925), (2706, 2762, 'v6/frames', 1110), (2763, 2873, 'v26/frames', 1167),
            (2874, 3012, 'v27/frames', 1278), (3013, 3132, 'v2/frames', 1417), (3133, 3300, 'v14/horde', 1), (3301, 3396, 'v26/horde', 169),
            (3397, 3792, 'v3/frames', 1537), (3793, 3864, 'v21/frames', 1933), (3865, 3960, 'v16/frames', 1933),
            (3961, 4176, 'v3/frames', 1933), (4177, 4512, 'v6/frames', 2149), (4513, 4608, 'v18/frames', 2581),
            (4609, 4680, 'v22/frames', 2749), (4681, 4740, 'v18/frames', 2677), (4741, 4824, 'v19/frames', 2737),
            (4825, 5088, 'v3/frames', 2209), (5089, 5208, 'v15/frames', 2809), (5209, 5438, 'v4/frames', 2473),
            (5439, 5568, 'v17/frames', 3255), (5569, 5652, 'v29/frames', 3709), (5653, 5748, 'v27/prologue', 517),
            (5749, 5988, 'v10/frames', 3169), (5989, 6072, 'v17/frames', 3625), (6073, 6180, 'v23/frames', 4033),
            (6181, 6288, 'v4/frames', 2833)],
    # v30: the nod (3 s): close on him in the dawn light as he turns his head to the six and bows it, after the six
    'v30': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 814, 'v10/frames', 1),
            (815, 910, 'v28/mark', 1), (911, 1320, 'v10/frames', 395), (1321, 1560, 'v9/muster', 1), (1561, 1584, 'v2/frames', 805),
            (1585, 1752, 'v12/march', 1), (1753, 1848, 'v25/march', 169), (1849, 1944, 'v2/frames', 829), (1945, 2208, 'v8/launch', 1),
            (2209, 2304, 'v24/prologue', 421), (2305, 2376, 'v11/entry', 1), (2377, 2448, 'v13/cabin', 1), (2449, 2520, 'v11/entry', 73),
            (2521, 2705, 'v13/frames', 925), (2706, 2762, 'v6/frames', 1110), (2763, 2873, 'v26/frames', 1167),
            (2874, 3012, 'v27/frames', 1278), (3013, 3132, 'v2/frames', 1417), (3133, 3300, 'v14/horde', 1), (3301, 3396, 'v26/horde', 169),
            (3397, 3792, 'v3/frames', 1537), (3793, 3864, 'v21/frames', 1933), (3865, 3960, 'v16/frames', 1933),
            (3961, 4176, 'v3/frames', 1933), (4177, 4512, 'v6/frames', 2149), (4513, 4608, 'v18/frames', 2581),
            (4609, 4680, 'v22/frames', 2749), (4681, 4740, 'v18/frames', 2677), (4741, 4824, 'v19/frames', 2737),
            (4825, 5088, 'v3/frames', 2209), (5089, 5208, 'v15/frames', 2809), (5209, 5438, 'v4/frames', 2473),
            (5439, 5568, 'v17/frames', 3255), (5569, 5652, 'v29/frames', 3709), (5653, 5724, 'v30/frames', 3793),
            (5725, 5820, 'v27/prologue', 517), (5821, 6060, 'v10/frames', 3169), (6061, 6144, 'v17/frames', 3625),
            (6145, 6252, 'v23/frames', 4033), (6253, 6360, 'v4/frames', 2833)],
    # v31: the long night (4 s): he kneels among the wreckage while the stars wheel over him and the east greys, between the fall and the dawn
    'v31': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 814, 'v10/frames', 1),
            (815, 910, 'v28/mark', 1), (911, 1320, 'v10/frames', 395), (1321, 1560, 'v9/muster', 1), (1561, 1584, 'v2/frames', 805),
            (1585, 1752, 'v12/march', 1), (1753, 1848, 'v25/march', 169), (1849, 1944, 'v2/frames', 829), (1945, 2208, 'v8/launch', 1),
            (2209, 2304, 'v24/prologue', 421), (2305, 2376, 'v11/entry', 1), (2377, 2448, 'v13/cabin', 1), (2449, 2520, 'v11/entry', 73),
            (2521, 2705, 'v13/frames', 925), (2706, 2762, 'v6/frames', 1110), (2763, 2873, 'v26/frames', 1167),
            (2874, 3012, 'v27/frames', 1278), (3013, 3132, 'v2/frames', 1417), (3133, 3300, 'v14/horde', 1), (3301, 3396, 'v26/horde', 169),
            (3397, 3792, 'v3/frames', 1537), (3793, 3864, 'v21/frames', 1933), (3865, 3960, 'v16/frames', 1933),
            (3961, 4176, 'v3/frames', 1933), (4177, 4512, 'v6/frames', 2149), (4513, 4608, 'v18/frames', 2581),
            (4609, 4680, 'v22/frames', 2749), (4681, 4740, 'v18/frames', 2677), (4741, 4824, 'v19/frames', 2737),
            (4825, 4920, 'v31/frames', 2965), (4921, 5184, 'v3/frames', 2209), (5185, 5304, 'v15/frames', 2809),
            (5305, 5534, 'v4/frames', 2473), (5535, 5664, 'v17/frames', 3255), (5665, 5748, 'v29/frames', 3709),
            (5749, 5820, 'v30/frames', 3793), (5821, 5916, 'v27/prologue', 517), (5917, 6156, 'v10/frames', 3169),
            (6157, 6240, 'v17/frames', 3625), (6241, 6348, 'v23/frames', 4033), (6349, 6456, 'v4/frames', 2833)],
    # v32: the cry (2.5 s): he throws his blade out at the machines and the line roars, where the charge begins
    'v32': [(1, 120, 'v5/prologue', 1), (121, 324, 'v20/prologue', 121), (325, 420, 'v5/prologue', 241), (421, 814, 'v10/frames', 1),
            (815, 910, 'v28/mark', 1), (911, 1320, 'v10/frames', 395), (1321, 1560, 'v9/muster', 1), (1561, 1584, 'v2/frames', 805),
            (1585, 1752, 'v12/march', 1), (1753, 1848, 'v25/march', 169), (1849, 1944, 'v2/frames', 829), (1945, 2208, 'v8/launch', 1),
            (2209, 2304, 'v24/prologue', 421), (2305, 2376, 'v11/entry', 1), (2377, 2448, 'v13/cabin', 1), (2449, 2520, 'v11/entry', 73),
            (2521, 2705, 'v13/frames', 925), (2706, 2762, 'v6/frames', 1110), (2763, 2873, 'v26/frames', 1167),
            (2874, 3012, 'v27/frames', 1278), (3013, 3132, 'v2/frames', 1417), (3133, 3300, 'v14/horde', 1), (3301, 3396, 'v26/horde', 169),
            (3397, 3792, 'v3/frames', 1537), (3793, 3864, 'v21/frames', 1933), (3865, 3960, 'v16/frames', 1933),
            (3961, 4068, 'v3/frames', 1933), (4069, 4128, 'v32/frames', 2209), (4129, 4236, 'v3/frames', 2041),
            (4237, 4572, 'v6/frames', 2149), (4573, 4668, 'v18/frames', 2581), (4669, 4740, 'v22/frames', 2749),
            (4741, 4800, 'v18/frames', 2677), (4801, 4884, 'v19/frames', 2737), (4885, 4980, 'v31/frames', 2965),
            (4981, 5244, 'v3/frames', 2209), (5245, 5364, 'v15/frames', 2809), (5365, 5594, 'v4/frames', 2473),
            (5595, 5724, 'v17/frames', 3255), (5725, 5808, 'v29/frames', 3709), (5809, 5880, 'v30/frames', 3793),
            (5881, 5976, 'v27/prologue', 517), (5977, 6216, 'v10/frames', 3169), (6217, 6300, 'v17/frames', 3625),
            (6301, 6408, 'v23/frames', 4033), (6409, 6516, 'v4/frames', 2833)],
}


def main(v):
    out = os.path.join(ROOT, 'out', v, 'all')
    os.makedirs(out, exist_ok=True)
    missing = []
    for a, b, src, s0 in SOURCES[v]:
        for f in range(a, b + 1):
            p = os.path.join(ROOT, 'out', src, f'f{f - a + s0:05d}.png')
            dst = os.path.join(out, f'f{f:05d}.png')
            if os.path.lexists(dst):
                os.remove(dst)
            if os.path.exists(p):
                os.symlink(p, dst)
            else:
                missing.append(f)
    total = SOURCES[v][-1][1]
    print(f'{v}: {total - len(missing)}/{total} frames' + (f', missing {missing[:5]}...' if missing else ''))
    return 0 if not missing else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1]))
