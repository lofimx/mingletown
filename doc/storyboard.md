# Storyboard

Every quest in the language-learning world, in the order a player might meet them, and everything great they can win. Read it to see the whole story; edit it to change the story.

- **Change anything.** Rewrite a sentence, rename a quest, swap a reward, add a step. The game doesn't change by itself: somebody then builds what changed.
- **`bin/rails pali:storyboard`** lists where this file and the game disagree, and the tests fail until they agree again.
- **The prose is yours.** Only the headings, who a quest starts with, and each step's name, people and *facts in italics* are compared (and, for things to win, everything but the last column) with the game.
- **New ideas** go under "Ideas", without a name in backquotes: those aren't compared until they're built.

What the facts mean: *Easy*: any real try in the language will do. *Hidden*: no mark over their head. *May be skipped*: the quest goes on without it. *Card*: something to read. *Do*: done in the world, not by talking. *Takes*, *Gives*: things. *Costs*, *Pays*: gold coins.

## Insomnia

### The lost bunny · Le lapin perdu (`ga_lapin`)

Lapin-Perdu, le parc. Starts with Pompon, Biscotte. A first quest for somebody with no French at all.

1. `ask`, with Pompon, Biscotte: Their little sister Noisette hid, and nobody can find her. Will you look? *Easy.*
2. `find`, with Noisette: She's behind the giant flowers, giggling. « Chut ! » She follows you home. *Easy. Hidden.*
3. `tell`, with Pompon, Biscotte: Everyone is together again, and you get the golden key to the gate, which opens the way to the square. *Easy. Gives: gate key.*

### Reading: the animals · Les animaux (`ga_lire_animaux`)

Lapin-Perdu, le parc. Starts with Biscotte. Biscotte holds up cards; you choose the picture.

1. `card_1`, with Biscotte: which picture is it? (chat) *Card: « le chat »*
2. `card_2`, with Biscotte: which picture is it? (canard) *Card: « un canard »*
3. `card_3`, with Biscotte: which picture is it? (souris) *Card: « la souris »*
4. `card_4`, with Biscotte: which picture is it? (cochon) *Card: « le cochon » Pays: 4.*

### The sleeping baker · Le boulanger endormi (`ga_boulanger`)

Lapin-Perdu, la place. Starts with Monsieur Levain. He's fast asleep, and snoring in croissants.

1. `wake`, with Monsieur Levain: Say hello, shout, or tell him to wake up.
2. `buy`, with Monsieur Levain: He's awake, and delighted. Ask for a baguette. It's free: this is a dream. *Gives: baguette.*

### Which cheese? · Quel fromage ? (`ga_fromage`)

Lapin-Perdu, la place. Starts with Madame Tomme. She has every cheese there is, and an opinion on each.

1. `choose`, with Madame Tomme: Small or big? Mild or strong? One word is enough. *Gives: cheese.*

### Mint tea · Le thé à la menthe (`ga_the`)

Lapin-Perdu, la place. Starts with Églantine. The unicorn would love to make tea, but has no mint.

1. `ask`, with Églantine: She asks for something green that smells good. It grows in the corner of the square. *Easy.*
2. `bring`, with Églantine: Tea is served, very hot. *Easy. Takes: mint. Gives: mint tea.*

### A magic word · Un mot magique (`ga_lumiere`)

Lapin-Perdu, la place. Starts with Églantine. The first magic word. Whoever can say it, has it.

1. `learn`, with Églantine: Her horn glows as she says « Lumière ! ». Say it back. It frightens the shadows in the forest. *Gives: light.*

### The picnic · Le pique-nique (`ga_pique_nique`)

Lapin-Perdu, la place. Starts with Mirabelle. The tablecloth is ready, and there's nothing on it.

1. `ask`, with Mirabelle: She needs three things, from three neighbours. *Easy.*
2. `bring`, with Mirabelle: Miam! She packs you a basket of your own. Nobody may leave the village without one: it opens the gate to the road. *Easy. Takes: baguette, cheese, mint tea. Gives: picnic basket.*

### Reading: a snack · Le goûter (`ga_lire_gouter`)

Lapin-Perdu, la place. Starts with Monsieur Levain. The baker reads in his sleep, too.

1. `card_1`, with Monsieur Levain: which picture is it? (pomme) *Card: « la pomme »*
2. `card_2`, with Monsieur Levain: which picture is it? (pain) *Card: « du pain »*
3. `card_3`, with Monsieur Levain: which picture is it? (gâteau) *Card: « un gâteau »*
4. `card_4`, with Monsieur Levain: which picture is it? (verre) *Card: « un verre de lait » Pays: 4.*

### The lost dragon · Le petit dragon perdu (`ga_dragon`)

La route des Songes. Starts with Braisillon. A small green dragon followed a butterfly out of the forest, and can't find his mummy.

1. `meet`, with Braisillon: He's sitting by the road, hiccuping. He comes with you. *Easy.*
2. `mother`, with Fournaise: She's enormous and red, behind the shadows (« Lumière ! » clears them). She sees her little one, and teaches you « Feu ! », which burns brambles. *Easy. Gives: fire. Pays: 5.*

### Ice cream magic · La glace magique (`ga_glace`)

Toulapin. Starts with Vanille. In French, ice cream and ice are the same word.

1. `order`, with Vanille: Choose a flavour, and hear her secret: « Glace ! » is a magic word. It freezes water, so you can walk on it. *Gives: ice.*

### The grumpiest bunny · Le lapin grognon (`ga_carotte`)

Toulapin. Starts with Grognon. The grumpiest bunny in Toulapin once had an ENORMOUS carrot.

1. `ask`, with Grognon: He dropped it in the forest, and brambles grew round it. *Easy.*
2. `bring`, with Grognon: « Feu ! » clears the brambles. He nearly smiles, and gives you his old bow. *Easy. Takes: enormous carrot. Gives: bow.*

### Ready, steady… · Un, deux, trois… partez ! (`ga_course`)

Toulapin. Starts with Turbo. The fastest bunny can't start: nobody is counting.

1. `count`, with Turbo: Un, deux, trois… partez ! He runs one lap, round you. *Pays: 3.*

### Reading: all aboard · En voiture ! (`ga_lire_voitures`)

Toulapin. Starts with Turbo. Everything with wheels, and a few things without.

1. `card_1`, with Turbo: which picture is it? (voiture) *Card: « une voiture rouge »*
2. `card_2`, with Turbo: which picture is it? (train) *Card: « un petit train »*
3. `card_3`, with Turbo: which picture is it? (camion) *Card: « un gros camion »*
4. `card_4`, with Turbo: which picture is it? (avion) *Card: « un avion dans le ciel » Pays: 5.*

### Good morning, boulder · Bonjour, gros rocher ! (`ga_reveil`)

Les Quatre-Vents. Starts with Rocaille. A boulder wakes up after a hundred years.

1. `news`, with Rocaille: What's new? The weather, a cat, a sandwich: he's amazed by all of it. *Pays: 2.*

### Three magic herbs · Trois herbes magiques (`ga_herbes`)

Les Quatre-Vents. Starts with Zéphyr. The pegasus's herd has a cold. Atchoum!

1. `ask`, with Zéphyr: He needs three herbs, one blue, one red, one silver. All grow round the crossroads. *Easy.*
2. `bring`, with Zéphyr: One last sneeze, and a feather from his own wing. In the mountain, it lets the wind carry you up. *Easy. Takes: blue herb, red herb, silver herb. Gives: pegasus feather. Pays: 5.*

### Reading: the sky · Le ciel (`ga_lire_ciel`)

Les Quatre-Vents. Starts with Zéphyr. From somebody who's been up there.

1. `card_1`, with Zéphyr: which picture is it? (soleil) *Card: « Le soleil est jaune. »*
2. `card_2`, with Zéphyr: which picture is it? (nuage) *Card: « Il y a un gros nuage. »*
3. `card_3`, with Zéphyr: which picture is it? (lune) *Card: « La lune dort. »*
4. `card_4`, with Zéphyr: which picture is it? (parapluie) *Card: « Prends ton parapluie, il pleut ! » Pays: 6.*

### The sheriff's star · L'étoile du shérif (`ga_etoile`)

Oreillac-la-Licorne. Starts with Shérif Galopin. The first crime in the history of Oreillac. It isn't one.

1. `ask`, with Shérif Galopin: His star is gone! Stolen, surely. *Easy.*
2. `star`, with Madame Aurore: The mayor, his wife, has it. She's been polishing it, for their anniversary. Chut! *Easy. Gives: sheriff's star.*
3. `bring`, with Shérif Galopin: He's very moved. You're his deputy now, with a light sword. *Easy. Takes: sheriff's star. Gives: sword.*

### No party without a drum · Pas de fête sans tambour (`ga_fete`)

Chanterelle-sous-Bois. Starts with Girolle, Cep. The mushroom people have a party tonight, and no music.

1. `ask`, with Girolle, Cep: The red drum is in the forest, across the stream. *Easy.*
2. `bring`, with Girolle, Cep: « Glace ! » makes a bridge. The party begins, and never stops. They give you a ruby, and mention that trolls love rubies. *Easy. Takes: drum. Gives: ruby. Pays: 5.*

### Reading: the forest · La forêt (`ga_lire_foret`)

Chanterelle-sous-Bois. Starts with Girolle. Small things that live under trees.

1. `card_1`, with Girolle: which picture is it? (arbre) *Card: « un arbre vert »*
2. `card_2`, with Girolle: which picture is it? (feuille) *Card: « une feuille tombe »*
3. `card_3`, with Girolle: which picture is it? (nid) *Card: « trois œufs dans un nid »*
4. `card_4`, with Girolle: which picture is it? (escargot) *Card: « un escargot sur la salade » Pays: 5.*

### Halt! Who goes there? · Halte ! Qui va là ? (`ga_troll`)

Le pont de Péage. Starts with Péage. Halt! Nobody crosses without paying. He's really rather lonely.

1. `pay`, with Péage: One ruby (the mushroom people have one), and you may cross for ever. He gives you his lucky pebble. *Easy. Takes: ruby. Gives: troll's pebble.*

### Papers, please · Un passeport, s'il vous plaît ! (`ga_passeport`)

Les portes de Capharnaüm. Starts with Garde-à-Vous, Garde-Manger. Can be done again and again. Two guards, one gate, and a very big stamp.

1. `buy`, with Garde-à-Vous, Garde-Manger: Any name will do. TAMPON! You're allowed into the city. *Costs: 20. Gives: passport.*

### Hop, a crêpe! · Hop, une crêpe ! (`ga_crepe`)

Capharnaüm, le bazar. Starts with Suzette. Can be done again and again. Sugar, lemon or chocolate?

1. `eat`, with Suzette: Hop! Your hearts are full again. *Costs: 1. Feeds you.*

### Dinner is served · À table ! (`ga_festin`)

Capharnaüm, le bazar. Starts with Monsieur Gratin. Can be done again and again. Soup, then gratin or gratin, then tart.

1. `eat`, with Monsieur Gratin: Order at least one thing, and be served all of it, grandly. *Costs: 5. Feeds you.*

### Jump, turn, stop! · Saute, tourne, stop ! (`ga_gigue`)

Capharnaüm, le bazar. Starts with Gigue. She can't stop dancing, and has run out of steps.

1. `call`, with Gigue: Call them out: saute ! tourne ! tape des mains ! *Pays: 2.*

### An errand (`ga_renard`)

Capharnaüm, le bazar. Starts with Maître Renard. Can be done again and again. A very polite fox collects passports. Other people's. He isn't marked, and has no title: he's a trick.

1. `charm`, with Maître Renard: He asks beautifully. Say no and he admires you. Say yes, and you'll be buying another. *Takes: passport.*

### Reading: funny stories · Les drôles d'histoires (`ga_lire_histoires`)

Capharnaüm, le bazar. Starts with Madame Aubergine. Whole sentences, each sillier than the last.

1. `card_1`, with Madame Aubergine: which picture is it? (chaussette) *Card: « Le lion a perdu sa chaussette. »*
2. `card_2`, with Madame Aubergine: which picture is it? (éléphant) *Card: « Un éléphant joue du piano. »*
3. `card_3`, with Madame Aubergine: which picture is it? (grenouille) *Card: « La grenouille mange une glace dans l'avion. »*
4. `card_4`, with Madame Aubergine: which picture is it? (ours) *Card: « L'ours cherche ses lunettes, mais elles sont sur son nez. » Pays: 8.*

### The nose goes on · Un nez rouge (`ga_cirque`)

Capharnaüm, le cirque. Starts with Monsieur Loyal, Patatras. No nose, no show.

1. `nose`, with Monsieur Loyal, Patatras: The clown's nose fell off in the alleys, behind some crates. With it on (pouët !), the show begins, and collapses at once. *Easy. Takes: red nose. Pays: 3.*

### Almost noon · Presque midi (`ga_quasi`)

Capharnaüm, la cathédrale. Starts with Quasi. The cathedral's clock has stopped.

1. `time`, with Quasi: Tell him the time, any time. He rings it, and it's almost right. *Pays: 2.*

### No fire without coal · Du charbon pour le feu (`ga_forgeron`)

Capharnaüm, les ruelles. Starts with Enclume. His fire is out.

1. `coal`, with Enclume: Bring coal from the mountain, near the wolf. He makes you a lantern, without which the caves are too dark, and won't be thanked. *Easy. Takes: lump of coal. Gives: lantern.*

### A sword worth the money · Une grande épée (`ga_epee`)

Capharnaüm, les ruelles. Starts with Enclume. Can be done again and again. He has exactly one good sword.

1. `buy`, with Enclume: Fifteen coins, handle first. Don't scratch it. *Costs: 15. Gives: knight's sword.*

### The old woman's shopping · Les courses de la vieille dame (`ga_bric`)

Capharnaüm, les ruelles. Starts with Madame Bric. An old woman with a shop full of second-hand magic, who knew you were coming.

1. `ask`, with Madame Bric: She needs a cobweb and a black feather, for her soup, or perhaps her hat. *Easy.*
2. `bring`, with Madame Bric: The cobweb is in the graveyard, the feather at the top of the mountain. In exchange: the sentence that makes peace with a dragon. *Easy. Takes: cobweb, black feather. Gives: peace.*

### Read it like you mean it · Lis à voix haute (`ga_lecture`)

Capharnaüm, les ruelles. Starts with Vermicelle. A little stage outside the bookshop.

1. `read`: Read aloud, with feeling. It needn't be perfect. The book you get is full of riddles, and opens the way up the thousand steps. *Do: read. Gives: book of riddles.*

### Monsieur Seguin's goat · La chèvre de monsieur Seguin (`ga_chevre`)

Capharnaüm, les ruelles. Starts with Madame Chouette. A short story, and a little sad.

1. `read`: Read about Blanquette, who wanted to see the mountain. *Do: story.*
2. `draw`: What is it about, for you? Draw it, or write it. It hangs on the owl's board for everyone to see, and Blanquette's bell opens the great dragon's lair. *Do: draw. Gives: goat's bell.*

### The leaning goat · La chèvre penchée (`ga_dahu`)

La montagne. Starts with Pentu. A goat with two short legs and two long ones, stuck at a fork.

1. `turn`, with Pentu: Left or right? He tries it, wobbles, and pronounces it excellent. *Pays: 2.*

### The sphinx's three riddles · Les trois énigmes (`ga_sphinx`)

Les mille marches. Starts with Énigme. She has waited a long time for somebody to ask. Wrong answers cost nothing, and after two she lets you choose.

1. `candle`, with Énigme: Tall when young, short when old: a candle.
2. `echo`, with Énigme: It speaks without a mouth: an echo.
3. `shadow`, with Énigme: It follows you all day and vanishes at night: your shadow. The key opens the phoenix's temple. *Gives: key of the sky.*

### A story for the phoenix · Une histoire pour le phénix (`ga_phenix`)

Le temple du phénix. Starts with Cendrillon. She forgets everything each time she begins again.

1. `story`, with Cendrillon: Tell her two things you saw on the way. She keeps them for a hundred years. *Gives: phoenix feather. Pays: 10.*

### Peace, great dragon · La paix avec la dragonne (`ga_graoully`)

L'antre du Graoully. Starts with Graoully. The great dragon under the mountain. Nobody ever thought of simply asking.

1. `peace`: Tire her out, and on her last heart say Madame Bric's sentence. She gives you the lost crown. *Do: befriend. Gives: crown of Gallia.*

### The witch's castle · Le château de la sorcière (`ga_visite`)

La salle des bottes. Starts with Château. Between the cathedral and the mountain stands a castle with three spires, a moat, and a witch's hat over the door. You needn't go in: the road goes on. Pull the lever and the drawbridge comes down. In an old mirror by the boots, the castle itself says hello. Its witch flew away long ago, and it would love somebody to see all of it: three rooms below, three above, and a garden with one giant tree.

1. `explore`: Every room, in any order, by door, stairs, zipline or slide. *Do: explore. Pays: 5.*

### The secret passage · Le passage secret (`ga_passage`)

La salle des bottes. Starts with Château. One of its walls sounds hollow, and the castle is bursting to tell you why.

1. `find`: The book of potions is right at the top of the library, where the ladder goes. *Do: take. Gives: book of secret potions.*
2. `mix`: Three dry things go in the mortar, and sparkly powder comes out. *Do: mix. Takes: dried lavender, lantern flower, dried flower. Gives: sparkly powder.*
3. `spread`: Throw it on the hollow wall. Behind it, a fireman's pole goes down into the dark. *Do: spread. Takes: sparkly powder. Pays: 5.*

### A crocodile's heart · Le cœur d'un crocodile (`ga_luc`)

Le château de la sorcière. Starts with Luc. A big friendly crocodile floats in the moat, with a red heart over his head. He has lost his ruby, red like his heart. It's on the tallest pillar of the secret cave.

1. `ruby`, with Luc: He holds it to his heart, and gives you one of his scales to remember him by. *Easy. Takes: witch's ruby. Gives: crocodile's scale. Pays: 10.*

### The castle is yours! · Le château est à toi ! (`ga_chatelain`)

La salle des bottes. Starts with Château. When you've seen all of it, found its secret and been kind to Luc, the castle speaks up: it belongs to you now. You can keep things in its chest and its cupboard, and your friends can visit.

1. `own`: The castle gives you its key. *Do: own. Gives: key of the castle. Pays: 20.*

### The Fairies · Les Fées (`ga_livre_fees`)

La bibliothèque du château. A kind girl gives an old lady some water, and flowers fall from her mouth when she speaks. Her sister isn't kind, and gets snakes.

1. `read`: Read it aloud, a page at a time. The book is yours to keep, and it has taught you a magic word. *Do: book. Gives: The Fairies, clear water.*

### The Oak and the Reed · Le Chêne et le Roseau (`ga_livre_chene`)

La bibliothèque du château. The big oak is proud. The little reed only bends. Then the wind comes.

1. `read`: Read it aloud, a page at a time. The book is yours to keep, and it has taught you a magic word. *Do: book. Gives: The Oak and the Reed, great wind.*

### The Acorn and the Pumpkin · Le Gland et la Citrouille (`ga_livre_gland`)

La bibliothèque du château. Garo thinks pumpkins ought to grow on oaks, until he takes a nap under one.

1. `read`: Read it aloud, a page at a time. The book is yours to keep, and it has taught you a magic word. *Do: book. Gives: The Acorn and the Pumpkin, grow.*

### Sleeping Beauty · La Belle au bois dormant (`ga_livre_belle`)

La bibliothèque du château. A princess sleeps for a hundred years, and so does the cat.

1. `read`: Read it aloud, a page at a time. The book is yours to keep, and it has taught you a magic word. *Do: book. Gives: Sleeping Beauty, good night.*

### Ali Baba and the forty thieves · Ali Baba et les quarante voleurs (`ga_livre_alibaba`)

La bibliothèque du château. A cave full of gold, a magic word, and clever Morgiane.

1. `read`: Read it aloud, a page at a time. The book is yours to keep, and it has taught you a magic word. *Do: book. Gives: Ali Baba, open sesame.*

## India

### Kāḷī the goat (`goat`)

Village. Starts with Nandā, Bhaddā. Nandā's black goat has slipped her rope.

1. `ask`, with Māgha, Tissa, Somā, Rohiṇī: Ask round the village: somebody may have seen her. *May be skipped.*
2. `find`: She's grazing under the big tree by Māgha's field. Lead her home. *Do: take. Gives: Kāḷī the goat.*
3. `bring`, with Nandā, Bhaddā: Nandā is overjoyed. *Takes: Kāḷī the goat.*
4. `thanks`, with Bhaddā, Nandā: The potter thanks you with one of her clay bowls. Keep it: somebody will need it, twenty-five centuries from now. *Gives: clay bowl.*

### The cook's bowl (`bowl`)

Dhamma Sineru. Starts with Sunītā Rāī. The cook's bowls keep breaking.

1. `ask`, with Sunītā Rāī: She needs one good bowl. *May be skipped.*
2. `bring`, with Sunītā Rāī: The potter's, from the goat's quest. It looks very, very old, and she'll always wonder. *Takes: clay bowl.*

## Québec

### Registering at the centre (`qc_arrival`)

Dhamma Suttama. Starts with Josée Lavoie. The first thing a newcomer does.

1. `introduce`, with Josée Lavoie: Say hello, or your name. She writes it in the register.
2. `key`, with Josée Lavoie: Number twelve. Douze. *Gives: room key.*
3. `room`, with Mathieu Gagnon: He's by the woodpile, and shows you which residence is yours.

### Mathieu's lost tuque (`qc_tuque`)

Dhamma Suttama. Starts with Mathieu Gagnon. It's January, and Mathieu's ears are freezing.

1. `ask`, with Jean-Robert Pierre, Josée Lavoie: Somebody saw him sitting in the garden this morning. *May be skipped.*
2. `find`: It's on a chair among the pines. *Do: take. Gives: tuque.*
3. `bring`, with Mathieu Gagnon: « Ma tuque ! » He puts it on at once. *Takes: tuque.*
4. `thanks`, with Mathieu Gagnon: A little leaf made of maple sugar. *Gives: maple candy.*

### Milk from the dépanneur (`qc_depanneur`)

Dhamma Suttama. Starts with Jean-Robert Pierre. No milk, no souper.

1. `errand`, with Jean-Robert Pierre: He asks you to go to the village.
2. `buy`, with Linh Tremblay: Ask for milk. Two dollars, paid in words. *Gives: milk.*
3. `bring`, with Jean-Robert Pierre: Just in time for five o'clock. *Takes: milk.*

### The way to the centre (`qc_directions`)

Montebello. Starts with Karine Dubé. Somebody else is lost for once. For those who can make a sentence.

1. `directions`, with Karine Dubé: She's looking for the centre. Tell her the way.
2. `tell`, with Josée Lavoie: She was expected. Tell the office she's coming.

### Reading: the menu (`qc_lire_menu`)

Montebello. Starts with Réjean Bélanger. At the snack bar.

1. `card_1`, with Réjean Bélanger: which picture is it? (frites) *Card: « une grosse frite »*
2. `card_2`, with Réjean Bélanger: which picture is it? (soupe) *Card: « une soupe bien chaude »*
3. `card_3`, with Réjean Bélanger: which picture is it? (jus) *Card: « Un jus d'orange, s'il vous plaît. » Pays: 3.*

### Reading: dressed for winter (`qc_lire_hiver`)

Montebello. Starts with Florence. What to wear when it's cold.

1. `card_1`, with Florence: which picture is it? (neige) *Card: « Il fait froid. »*
2. `card_2`, with Florence: which picture is it? (manteau) *Card: « Où est mon manteau ? »*
3. `card_3`, with Florence: which picture is it? (écharpe) *Card: « Je porte une écharpe rouge. » Pays: 3.*

## France

### The key of the hall (`fr_cle`)

Dhamma Mahi. Starts with Hélène Morel. The hall must open for the evening sitting, and the key has walked off.

1. `ask`, with Karim Benali, Gérard Chevalier: They may have seen her sit down somewhere. *May be skipped.*
2. `find`: It's on the bench in front of the farmhouse. *Do: take. Gives: old key.*
3. `bring`, with Hélène Morel: She wears it on a string now. *Takes: old key.*

### Bread for lunch (`fr_pain`)

Dhamma Mahi. Starts with Karim Benali. No lunch without bread, and no bread without bonjour.

1. `errand`, with Karim Benali: Two baguettes, please, from the village.
2. `buy`, with Madame Roussel: She waits until you've said bonjour. *Gives: baguettes.*
3. `bring`, with Karim Benali: They're still warm. *Takes: baguettes.*

### Reading: at the bakery (`fr_lire_boulangerie`)

Champignelles. Starts with Madame Roussel. At the counter.

1. `card_1`, with Madame Roussel: which picture is it? (pain) *Card: « Je voudrais du pain. »*
2. `card_2`, with Madame Roussel: which picture is it? (gâteau) *Card: « Un gâteau au chocolat ? »*
3. `card_3`, with Madame Roussel: which picture is it? (beurre) *Card: « Le beurre est dans la cuisine. » Pays: 3.*

### Reading: on the farm (`fr_lire_ferme`)

Champignelles. Starts with Gérard Chevalier. Round the farm.

1. `card_1`, with Gérard Chevalier: which picture is it? (cheval) *Card: « Le cheval court dans le pré. »*
2. `card_2`, with Gérard Chevalier: which picture is it? (mouton) *Card: « J'ai deux moutons blancs. »*
3. `card_3`, with Gérard Chevalier: which picture is it? (seau) *Card: « Il y a un seau d'eau devant la porte. » Pays: 3.*

## Japan

### Nice to meet you (`jp_hajimemashite`)

Dhamma Adicca. Starts with Satō Yumiko. Shoes off, name first.

1. `introduce`, with Satō Yumiko: Hajimemashite. Say who you are, any way you can.
2. `slippers`, with Satō Yumiko: Outdoor shoes on the shelf, indoor ones on your feet. *Gives: slippers.*

### Rice balls from the konbini (`jp_konbini`)

Dhamma Adicca. Starts with Tanaka Hiroshi. He missed lunch.

1. `errand`, with Tanaka Hiroshi: Two rice balls, please.
2. `buy`, with Guen Ti Mai: Ask at the counter, and count them. *Gives: rice balls.*
3. `bring`, with Tanaka Hiroshi: He eats both at once. *Takes: rice balls.*

## Great things to win

Magic words, weapons, and whatever a quest gives you to keep.

| Name in the game | What | In French | From | Opens the way to | About it |
|---|---|---|---|---|---|
| `room-key` | room key | clé | `qc_arrival` |  | Yours to keep: number twelve. |
| `maple-candy` | maple candy | sucre d'érable | `qc_tuque` |  | A sweet souvenir. |
| `slippers` | slippers | pantoufles | `jp_hajimemashite` |  | Worn indoors, in Japan. |
| `cle-barriere` | gate key | clé | `ga_lapin` | Lapin-Perdu, la place | Little and golden, with a carrot on it. |
| `panier` | picnic basket | panier de pique-nique | `ga_pique_nique` | La route des Songes | Full of good things. |
| `lumiere` | light | lumière | `ga_lumiere` |  | Magic: clears shadows. |
| `feu` | fire | feu | `ga_dragon` |  | Magic: burns brambles. |
| `glace` | ice | glace | `ga_glace` |  | Magic: freezes water. |
| `plume` | pegasus feather | plume | `ga_herbes` | Le temple du phénix | With the key of the sky, the wind carries you up. |
| `baton` | stick | bâton | lying about |  | A first weapon. It just lies there: take it. |
| `arc` | bow | arc | `ga_carotte` |  | A weapon that reaches far. |
| `epee` | sword | épée | `ga_etoile` |  | A light weapon. |
| `caillou` | troll's pebble | caillou | `ga_troll` | Les portes de Capharnaüm | Has a face. The troll lets you cross, for ever. |
| `passeport` | passport | passeport | `ga_passeport` | Capharnaüm, le bazar | Purple, and stamped. The fox would love it. |
| `lanterne` | lantern | lanterne | `ga_forgeron` | Les grottes | Without it the caves are too dark. |
| `grande-paix` | peace | faisons la paix, grand dragon | `ga_bric` |  | Magic: makes peace with a tired dragon. |
| `enigmes` | book of riddles | livre d'énigmes | `ga_lecture` | Les mille marches | Shows you're ready for the thousand steps, and for the sphinx. |
| `clochette` | goat's bell | clochette | `ga_chevre` | L'antre du Graoully | Blanquette's. |
| `cle-ciel` | key of the sky | clé du ciel | `ga_sphinx` | Le temple du phénix | With the pegasus's feather. |
| `plume-feu` | phoenix feather | plume de phénix | `ga_phenix` |  | Still warm. No use yet. |
| `couronne` | crown of Gallia | couronne | `ga_graoully` |  | The greatest prize there is. No use yet. |
| `grande-epee` | knight's sword | grande épée | `ga_epee` |  | The best weapon. |
| `grimoire` | book of secret potions | grimoire | `ga_passage` |  | The witch's own. |
| `ecaille` | crocodile's scale | écaille | `ga_luc` |  | Shiny and green, from Luc. |
| `cle-chateau` | key of the castle | clé du château | `ga_chatelain` |  | The castle is yours, and everything in it. |
| `livre-fees` | The Fairies | Les Fées | `ga_livre_fees` |  | Your own copy. |
| `livre-chene` | The Oak and the Reed | Le Chêne et le Roseau | `ga_livre_chene` |  | Your own copy. |
| `livre-gland` | The Acorn and the Pumpkin | Le Gland et la Citrouille | `ga_livre_gland` |  | Your own copy. |
| `livre-belle` | Sleeping Beauty | La Belle au bois dormant | `ga_livre_belle` |  | Your own copy. |
| `livre-alibaba` | Ali Baba | Ali Baba | `ga_livre_alibaba` |  | Your own copy. |
| `eau-claire` | clear water | eau claire | `ga_livre_fees` |  | Magic: puts out burning monsters. |
| `grand-vent` | great wind | grand vent | `ga_livre_chene` |  | Magic: blows bats about. |
| `pousse` | grow | pousse | `ga_livre_gland` |  | Magic: leaves everywhere. Only pretty, for now. |
| `bonne-nuit` | good night | bonne nuit | `ga_livre_belle` |  | Magic: even monsters need their sleep. |
| `sesame` | open sesame | sésame, ouvre-toi | `ga_livre_alibaba` |  | Magic: doors of light. Only pretty, for now. |

## Ideas

Nothing here yet. Write one like this:

    ### The singing teapot · La théière qui chante
    Toulapin. Starts with Vanille. Her teapot only sings if you sing first.

    1. She asks you to sing one word.
    2. The teapot answers. She gives you the lid.
