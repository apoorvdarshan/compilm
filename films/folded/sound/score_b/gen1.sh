#!/bin/zsh
# Raw material for score_b. Never overwrites (the queue adds -2, -3).
cd "$(dirname "$0")/../.."
R=sound/score_b/raw
s(){ tools/flow sfx --who score_b --out $R/$1.mp3 --dur $2 --influence $3 --prompt "$4" & }
s glass_rim 12 0.6 "One single sustained musical note from a wet finger circling the rim of a thin crystal wine glass, pure steady singing tone at one constant pitch, slow gentle swell, very close, dry quiet studio, no melody, no other sounds"
s glass_bow 12 0.6 "One single long note of a crystal glass bowl played with a violin bow, constant pitch, trembling glassy overtones, soft bow hair friction, slow swell and long decay, close, dry, no melody, no other sounds"
s glass_low 12 0.6 "One very low sustained note from a huge glass bowl being bowed, constant pitch, dark humming resonance with faint glassy beating, close and dry, no melody"
s crotale_bow 10 0.6 "Single antique cymbal bowed with a double bass bow, one high pure ringing sustained pitch, icy shimmer, slow attack, long ring, dry, no melody"
wait
s breath_bottle 8 0.6 "Slow soft human breath blown across the mouth of a glass bottle, airy hollow wind with barely any pitch, very close, one long breath in and one long breath out, dry, quiet"
s breath_paper 8 0.6 "One slow breath drawn in through a sheet of dry paper, thin papery air rushing in, swelling then stopping abruptly, very close, dry, no voice"
s breath_flute 8 0.6 "Shakuhachi player blowing only air through the bamboo flute, no note, breathy wind tone swelling slowly and fading, very close, dry"
s low_drum 7 0.6 "One single extremely soft hit on a huge bass drum with a large felt mallet in a big empty wooden hall, deep sub boom, long quiet decay, nothing else"
wait
s mandolin_a4 5 0.7 "Solo mandolin holding one single note with fast even tremolo picking, the note A4, constant pitch, warm, close, dry, 1960s recording, no melody"
s violins_a4 5 0.7 "Small violin section in unison holding one single sustained note A4 with slow wide vibrato, constant pitch, warm sentimental 1960s studio recording, dry, no melody"
s radio_static 10 0.6 "Quiet steady static of an old wooden AM radio at low volume between words, soft warm hiss with tiny crackles and faint mains hum, no voices, no music"
s radio_tune 4 0.6 "Old AM radio dial being turned slowly, short soft heterodyne whistle sweeping down into steady quiet hiss, no voices, no music"
wait
