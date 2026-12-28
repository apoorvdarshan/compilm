"""Writes one prompt file per sheet. python3 build.py"""
from pathlib import Path
here = Path(__file__).parent
STYLE = (here / "../../../STYLE.txt").resolve().read_text().strip()
HEAD = """A production asset sheet for a hand-drawn anime film: exactly four separate folded cloth packets in a 2 x 2 grid, isolated cut-outs on a fully transparent background. {gap}

What they are: each packet is one person's clothes, folded flat and exact by an unseen, very careful hand into a neat square stack, like a shirt on a shop shelf, then tied once round with something of that person's and tagged. We never see a body. Whose clothes they are must be obvious in one second.

Camera and light, identical for all four: seen from the front at shelf height, only slightly from above, so we see the thick stack of dead-straight horizontal folded edges in front and a narrow strip of the top. Square on, no rotation, level flat base. Every packet is about as wide as it is tall, 82 % of its cell, all the same scale. Low golden sun comes from the upper left: warm amber light on the left edge and top, cool violet hatched shadow on the right side and under each fold. A confident unbroken black ink contour runs all the way round each packet. The packets float free: no shelf, no floor, no ground shadow, no glow, no grid lines, no frame.

The tag: every packet has one small cream card luggage tag with clipped corners and a brass eyelet, hanging on a short string on the right half of the front, completely blank. No letters, numbers, logos or symbols anywhere on anything.

The references show the cloth drawing, the ink line, the tag, the colour and the light to match exactly: the navy packet (the drawing style to match), packets on shelves, the mustard check packet. Do not copy their backgrounds.

{items}

Drawing: this is a frame of 2D cel animation drawn with a dip pen, NOT an app icon, sticker, game item or 3D render. Thin scratchy black pen lines of uneven weight on every fold, seam and button; flat colour in exactly two tones with hard-edged violet shadow shapes; shadows built from visible parallel pen hatching, exactly like the navy packet reference. No soft airbrushed gradients, no puffy rounded pillow edges, no fuzzy fabric texture. The folds are pressed as sharp as origami: flat planes, straight knife edges, corners almost square, slightly too perfect to be human work. Below the tie the front shows six to nine thin tightly stacked folded edges.

Rules: crisp flat folds, straight edges, exact right angles, nothing sagging or melting; rich saturated clean colour, bright, never grey or muddy; dense fine hatching; the cloth pattern follows each fold. {eye}
"""
GAP = "Wide empty transparent gaps between them; nothing touches the picture edge or a neighbour, including string ends and tags."
EYE = """Every packet has exactly one opening between two folds in the upper middle of the front, a clean almond slit about half the packet wide. Inside the slit we see a sliver of that person's pale face and ONE single living human eye, wide open, calm, looking straight at us: beautifully and precisely drawn, detailed iris with fine radial lines, one small white highlight, lashes, a lid crease, cool violet shadow under the cloth edge. One eye only per packet, never two. The string and the tag must not cross the eye. Quiet and polite, no blood, no wound: the eye simply lives between folded cloth."""
NOEYE = "No eyes, no faces, no skin, no hands: only cloth and small belongings."
POS = ["TOP LEFT", "TOP RIGHT", "BOTTOM LEFT", "BOTTOM RIGHT"]
S = {
"e1": (EYE, [
 "the missing man, 35: thick mustard-yellow wool coat with a wide dark-brown window check, exactly like the reference packet; tied round with his bottle-green silk necktie; folded slightly wrong, one layer a finger out of line. In the slit: a gentle tired dark-brown man's eye behind the round lens of thin wire spectacles.",
 "the old lady with the shopping basket, 80: plum-purple cable-knit wool cardigan with wooden buttons, a cream blouse with small maroon flowers folded in the middle, a brown pleated skirt at the bottom; tied with a strand of the same plum wool. In the slit: an old woman's eye, soft wrinkles, heavy lid, pale hazel iris, grey lashes.",
 "the office worker, 45: warm grey-brown herringbone tweed suit, waistcoat with a row of small buttons, white shirt edge; tied with his maroon and cream diagonal-striped necktie, a folded white handkerchief in the breast pocket. In the slit: a worn-out man's eye with bags under it, straight brow, dark iris.",
 "the young woman from the platform, 25: leaf-green summer dress printed with big pale cream flowers, tied with its own thin green fabric belt in a bow. In the slit: a young woman's large clear eye, long lashes, warm brown iris, a curl of dark hair."]),
"e2": (EYE, [
 "the postman, 30: deep blue serge uniform with two gold buttons and thin red piping, tied round with the wide red leather strap of his mail bag with a brass buckle. In the slit: a young man's alert dark-blue-black eye with a thick straight brow.",
 "the rice farmer, 60: faded straw-coloured work shirt and brown trousers, a white cotton hand towel with a thin blue stripe folded in, tied with plaited golden rice-straw rope. In the slit: a sun-browned man's eye with deep laughing crow's feet, amber iris.",
 "the cook, 50: spotless white cotton double-breasted cook's jacket with cloth knot buttons and a white apron, cool lilac shadows, one small soy-brown splash, tied with the long white apron strings. In the slit: a narrow serious man's eye, near-black iris, thin arched brow.",
 "the bride, 27: heavy white silk wedding kimono woven with white and pale gold cranes, scarlet lining showing as thin lines at every folded edge, tied with a scarlet and gold braided cord with small tassels. In the slit: a bride's eye with a fine stroke of red at the outer corner, white powdered skin, deep brown iris."]),
"e3": (EYE, [
 "the fisherman, 65: bright yellow oilskin coat over a thick navy ribbed jumper, tied with knotted teal fishing net cord with one round orange cork float. In the slit: a weathered man's eye, white bushy brow, pale sea-grey iris.",
 "the night-club singer, 38: emerald green velvet evening gown with a band of black lace and one long black satin glove folded on top, tied round with a string of pearls. In the slit: a glamorous woman's eye, sharp black winged eyeliner, violet eyeshadow, golden-brown iris.",
 "the station master, 58: black wool uniform with two rows of gold braid on the folded cuff and a line of brass buttons, white cotton gloves folded on top, tied with a red braided whistle cord, a small brass whistle hanging from it. In the slit: a stern older man's eye, grey brow, steel-blue iris.",
 "the bathhouse lady, 45: turquoise and white cotton summer kimono with bold morning-glory flowers, a small pink towel folded in the middle, tied with an orange sash with a flat knot. In the slit: a friendly woman's eye, a small beauty mark under it, chestnut iris."]),
"s1": (NOEYE, [
 "the nurse: starched white and pale-blue striped cotton uniform, stiff white collar, a small upside-down silver fob watch with a blank face pinned to the front, tied with a white gauze bandage closed with a safety pin.",
 "the carpenter: deep indigo cotton work coat with a wide plain white band, tied with a tan leather tool belt, a flat red carpenter's pencil and a folding wooden rule without marks tucked in.",
 "the painter: cream linen smock covered with dabs of cobalt, vermilion, yellow and green paint, tied with a paint-stained rag strip, two thin brushes tucked under it.",
 "the dressmaker: rose-pink wool crepe dress with a neat white collar, tied round with a yellow measuring tape that has only small tick marks and no numbers, a red tomato pincushion with pins on top, a small pair of scissors tucked in."]),
"s2": (NOEYE, [
 "the inn hostess: violet silk kimono with a fine white hemp-leaf pattern, a stiff gold brocade sash folded across the middle, tied with a flat jade-green braided cord.",
 "the sumo wrestler: an enormous thick stack, wider than the others, indigo and white cotton robe with a huge bold wave pattern, tied with a very wide heavy purple silk belt with hanging stiff strings.",
 "the ballet dancer: many thin layers of pale pink tulle and a satin bodice, tied with pink satin shoe ribbons, one flat satin pointe shoe folded on top.",
 "the band leader: black tuxedo with shining midnight-blue satin lapels, a white pleated dress shirt in the middle, a red carnation in the buttonhole, tied with an undone black bow tie, a thin conductor's baton tucked in."]),
"s3": (NOEYE, [
 "the mountaineer: scarlet and black buffalo-check flannel shirt, grey wool knee socks folded in, tied with a blue and white climbing rope and a steel carabiner.",
 "the pearl diver: thin white cotton diving clothes and white head cloth, an old round brass-rimmed diving mask with blue glass on top, tied with wet-dark hemp rope with one shell.",
 "the baseball player: cream flannel uniform with thin navy pinstripes, a navy cap folded flat on top, tied with a brown leather glove lace, a worn white ball with red stitching held in the knot.",
 "the beekeeper: pale honey-coloured canvas suit with a folded black mesh veil, thick ochre leather gloves on top, tied with green garden twine and a sprig of lavender."]),
"s4": (NOEYE, [
 "the professor: chestnut-brown wide corduroy jacket with an oval leather elbow patch facing us, an orange and teal argyle knitted vest in the middle, tied with a burgundy wool scarf with a fringe, a fountain pen clipped to the pocket.",
 "the motorcyclist: black leather jacket with a diagonal silver zip and red quilted lining, round goggles with amber lenses on top, tied with a studded leather belt.",
 "the widow: matt black silk mourning kimono, a line of white under-collar, black lace veil, tied with a thin black cord and a loop of clear crystal prayer beads, one white chrysanthemum.",
 "the holiday-maker: loud orange and turquoise shirt with palm leaves and hibiscus flowers, white linen trousers, sunglasses folded on top, tied with a brown leather camera strap."]),
"s5": (NOEYE, [
 "the farmer's wife: indigo cotton with a small white woven splash pattern, a white cooking smock with elastic cuffs, a red and white dotted headscarf, tied with red cotton sleeve cord.",
 "the sailor: navy and white striped jersey between two halves of a thick navy pea coat with black buttons, tied with tarred rope in a perfect reef knot.",
 "the doctor: long white coat folded over a sky-blue shirt and a burgundy tie, tied round with the black rubber tube of a stethoscope, its silver disc hanging in front.",
 "the mechanic: orange-brown boiler suit with oil stains and big pocket with a steel spanner, a red shop rag, tied with a black rubber fan belt."]),
"s6": (NOEYE, [
 "the pilot: brown leather flying jacket with a thick cream sheepskin collar, leather helmet with goggles folded flat on top, tied with a long white silk scarf.",
 "the fortune teller: deep purple velvet shawl with embroidered gold stars and moons and a gold fringe, tied with a string of small brass coins without marks and red glass beads.",
 "the circus performer: harlequin costume in diamonds of red, yellow and turquoise, a white pleated ruff on top, three black pompoms down the front, tied with a gold ribbon.",
 "the hotel porter: crimson jacket with rows of small gold buttons and gold cord, round flat crimson pillbox cap on top, white gloves, tied with a gold luggage strap."]),
"s7": (NOEYE, [
 "the grandfather: moss-green knitted cardigan with leather buttons over a checked brown shirt, a flat tweed cap on top, a wooden pipe tucked in, tied with striped trouser braces with brass clips.",
 "the swimmer: red and white wide-striped old-fashioned bathing costume, a thick mint-green towel, a yellow rubber bathing cap with a flower on top, tied with a blue swimming-lane cord.",
 "the kendo fencer: thick quilted indigo jacket with a white diamond stitch and pleated black trousers, tied with bright red flat armour cords in a formal knot.",
 "the sleeper, taken in the middle of the night: pale-blue and white striped flannel pyjamas with round white buttons, a small feather pillow folded in half on top, a dark blue silk eye mask, tied with a grey dressing-gown cord with a tassel."]),
}
for k, (eye, it) in S.items():
    items = "\n".join(f"{p}: {t}" for p, t in zip(POS, it))
    (here / f"{k}.txt").write_text(HEAD.format(gap=GAP, items=items, eye=eye) + "\n" + STYLE + "\n")

EDIT = """Redraw the first reference picture exactly as it is, line for line: the same four folded cloth packets in the same 2 x 2 grid at exactly the same position, size and shape, on the same fully transparent background, the same folds, strings, tags, buttons, hair, brows, wrinkles, glasses and colours. This is the next drawing of an animation, traced over the first one on a light table, so nothing may shift by even a hair. Tags stay blank.

Only one thing changes, in all four packets: {state}

The skin, the brow, the eye corners, the hair strands and the cloth edges round the slit stay exactly where they are. Two-tone cel colour, fine black ink lines, hatched violet shadow, as in the first picture. The second reference only shows the ink style. No letters, no extra eyes, no hands.
"""
STATE = {
 "half": "the eye is now HALF CLOSED, caught in the middle of a slow blink. The upper eyelid has come straight down to the middle of the pupil: the upper half of iris and pupil is hidden behind smooth eyelid skin, the lower half of the iris still shows and still looks straight at us. The upper lashes ride on the lowered lid edge. The lower lid has not moved.",
 "shut": "the eye is now completely SHUT, calm, as if asleep. The upper eyelid is fully lowered and meets the lower lid in one clean, gently downward-curving dark ink line with the lashes resting along it. Smooth eyelid skin with one fine crease covers where the eye was, in the person's own skin colour and make-up. No iris, no pupil, no white of the eye visible at all.",
}
for st, t in STATE.items():
    (here / f"edit_{st}.txt").write_text(EDIT.format(state=t) + "\n" + STYLE + "\n")
