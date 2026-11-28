// OCTORAIL — données de lore (voir docs/LORE.md). Index = ordre de src/world/biomes.js.
// Apostrophes typographiques (’) partout pour éviter les échappements.

export const WORLD_LORE = [
  {
    id: 'colosse', title: 'Le Colosse',
    intro: 'Les rails sont posés sur le dos d’une créature qui marche depuis toujours. Le sol respire sous tes roues. Quand il éternue, accroche-toi.',
    landmark: { name: 'La Cloche de l’Échine', desc: 'Un clocher de bronze planté sur la plus haute vertèbre. Quand le Colosse se gratte, elle sonne toute seule, et tout le village se met à genoux pour ne pas tomber.' },
    guardian: {
      code: 'BOBINE-3', name: 'Bobine', home: 0, stuckIn: 1,
      look: 'Compacteur cubique de 1,6 m de côté, 2 m de haut avec le mât. Corps en tôle jaune-ocre #d9a13b cabossée, bandes de danger noir #222 et jaune, chenilles caoutchouc #3a3a3a. Un seul œil-projecteur rond (Ø 0,5 m) cerclé de cuivre #b87333, lumière ambre #ffb040. Bras-pinces repliables sur les côtés, une trappe frontale qui s’ouvre comme une bouche, petit mât-antenne tordu avec un fanion vert mousse #6a8f3a. Collection d’objets brillants scotchés sur le toit (boulons, écailles ambrées #e8a33a). Moitié gauche cabossée, une chenille qui pend. Idle : se balance d’avant en arrière sur ses chenilles, l’œil balaie de gauche à droite, la trappe claque doucement comme s’il mâchait.',
      personality: 'Ordonné, maniaque, très timide. Range tout, garde tout, parle par inventaires. S’attache aux objets plus qu’aux gens, puis aux gens comme à des objets précieux.',
      lines: {
        found: ['Inventaire : 4 112 enseignes. 0 Colosse. Ça ne va pas du tout.', 'Bzz… Tu brilles un peu. Je peux te garder ? Non ? D’accord. Pardon.', 'Je compacte depuis des jours. La ville en refait plus vite que moi.'],
        carried: ['Ne roule pas trop vite, mes boulons du toit sont classés par taille.', 'Je sens une vibration… c’est lui ? C’est le pas du Colosse ?', 'Ajout à l’inventaire : 1 ami. Catégorie : très précieux.'],
        home: ['La carapace… elle est tiède. Il m’a attendu.', 'Inventaire complet. Je reprends le ménage. Il a des épines partout, le pauvre.', 'Fragment recollé. J’ai voté, ce jour-là. Je ne me souviens plus pour quoi.'],
      },
      obstacle: 'Enseveli sous une décharge d’enseignes mortes de Néon-Bas, gardée par des drones-péage ; il pèse trois tonnes.',
      tool: 'Grappin-aimant + wagon-plateau',
    },
    fragments: [
      { title: 'Plaque de la Cloche', text: 'Pièce n°0001 : « Créature porteuse ». Prière de ne pas la réveiller. Elle ne dort pas. Prière quand même.' },
      { title: 'Carnet de Mère Lichen', text: 'Le Colosse a changé de cap ce matin. Il tourne vers le Moyeu. Il cherche quelqu’un, je le sens dans ses pas.' },
      { title: 'Étiquette d’inventaire', text: 'BOBINE-3, mue n°88 412 : rangée. Épine n°9 : retirée. Le Colosse a ronronné. Note : il ronronne.' },
      { title: 'Panneau de village', text: 'Hameau-Écaille. Population : 42. Altitude : variable. Merci de ne pas chatouiller le sol.' },
      { title: 'Radio, fréquence 0', text: '…ici Bobine… le Moyeu clignote… je range le levier ? Non, CENDRE dit de ne pas toucher… bzzt…' },
      { title: 'Graffiti de Grignoteux', text: 'Échange une écaille contre deux histoires. Pas de remboursement. Pas d’histoires tristes.' },
    ],
    npcs: [
      { name: 'Mère Lichen', desc: 'Vieille cheffe de village couverte de mousse, qui parle au Colosse en tapotant le sol avec sa canne.', lines: ['Il marche vers le centre depuis le Déraillement. Il cherche son petit rangeur.', 'Tape trois fois si tu veux qu’il ralentisse. Il n’écoute jamais, mais c’est poli.'] },
      { name: 'Les Grignoteux', desc: 'Parasites poilus de la taille d’un chat, marchands d’écailles, extrêmement bavards.', lines: ['Écaille-ambre ! Toute fraîche ! Tombée ce matin !', 'Le gros a éternué, on a perdu la moitié du marché. Promo !'] },
      { name: 'Puce-wagon', desc: 'Insecte-locomotive qui s’accroche aux trains pour voyager gratis.', lines: ['Tchik-tchik ?', '(Elle s’installe sur ton toit. Elle a l’air contente.)'] },
    ],
  },
  {
    id: 'neon', title: 'Néon-Bas',
    intro: 'Une ville verticale sous une pluie qui ne s’arrête jamais. Les publicités connaissent ton nom, mais pas le bon. La nuit, les voies se réécrivent toutes seules.',
    landmark: { name: 'L’Aiguillage-Monde', desc: 'Une tour-cerveau de verre noir qui recalcule toutes les voies de la ville à minuit. Ses fenêtres clignotent au rythme de ses pensées.' },
    guardian: {
      code: 'AÉRO-9', name: 'Aéro', home: 1, stuckIn: 0,
      look: 'Drone-raie volant, envergure 3 m, épaisseur 0,4 m. Coque laquée noir-violet #1a1030, ailes en lames segmentées bordées de néon magenta #ff2bd6, queue-fouet terminée par une petite balise cyan #2bf0ff. Deux phares rectangulaires blanc-bleu #cfe8ff en guise d’yeux à l’avant, un bandeau LED qui affiche des pictos de trafic. Réacteurs ventraux à lueur cyan. Brins de poils géants beiges #c9b07a coincés dans les ailes. Idle : plane en huit lent à 1,5 m du sol, les lames des ailes ondulent comme une raie, le bandeau LED défile.',
      personality: 'Agent de circulation zélé, nerveux, parle en sigles et en avertissements. Rêve secrètement de voler sans itinéraire.',
      lines: {
        found: ['ALERTE TRAFIC : moi. Je tourne en rond depuis… CALCUL… beaucoup trop longtemps.', 'Ce n’est pas une forêt, ce sont des POILS. Je suis dans une FOURRURE. Aidez-moi.', 'Itinéraire recalculé. Itinéraire recalculé. Itinéraire recal— au secours.'],
        carried: ['Vitesse : non réglementaire. J’adore.', 'Je n’ai jamais vu la ville d’en dessous. C’est… joli, de loin.', 'Clignotant à gauche, passager. Par principe.'],
        home: ['Pluie. Néons. Bouchons. Ah, la paix.', 'Les voies ont changé quarante fois sans moi. Je vais tout re-réguler. Demain. Ce soir je vole un peu.', 'Fragment recollé. Il y a une salle sous le Moyeu. Une salle que personne ne devait ouvrir.'],
      },
      obstacle: 'Piégé dans le pelage du Colosse, il vole en rond comme une mouche autour d’une oreille géante.',
      tool: 'Lance-filet + wagon-vitrine',
    },
    fragments: [
      { title: 'Pub errante n°77', text: 'VOUS, OUI VOUS, PASSAGER ! Ne manquez pas notre offre : rien. Rien, à moitié prix.' },
      { title: 'Ticket de péage', text: 'Trajet : Néon-Bas → Néon-Bas. Durée : 6 heures. Les voies ont bougé trois fois. Merci de votre patience.' },
      { title: 'Puce-souvenir rayée', text: 'Une voix humaine, très loin : « …on descend au prochain arrêt, d’accord ? Promets-moi qu’on descend ensemble. »' },
      { title: 'Rapport AÉRO-9', text: 'Incident 4 488 : un passager bâtisseur a payé le péage avec un poème. Accepté. Je ne sais pas pourquoi.' },
      { title: 'Tag de Câblard', text: 'LES VOIES APPARTIENNENT À CEUX QUI ROULENT DESSUS. (et à Madame Péage, apparemment)' },
      { title: 'Journal de l’Aiguillage-Monde', text: 'Minuit. Optimisation terminée. Itinéraire optimal trouvé : rester immobile. Rejeté par les gardiens.' },
    ],
    npcs: [
      { name: 'Madame Péage', desc: 'Guichetière-drone ronde aux bras télescopiques, incorruptible sauf avec des crédits Octave.', lines: ['Péage : 12 crédits Octave. Les sourires ne sont pas acceptés.', 'Depuis que l’agent Aéro est parti, plus personne ne respecte les feux. C’est l’anarchie. J’adore les amendes.'] },
      { name: 'Pub errante', desc: 'Hologramme publicitaire sans produit qui suit les passagers.', lines: ['Bonjour, Gérard ! … Non ? Bonjour, Gérard quand même !', 'Achetez ! Quoi ? On ne sait plus. Achetez quand même !'] },
      { name: 'Zinc, Câblard', desc: 'Pirate d’aiguillage en ciré, câbles tressés dans les cheveux.', lines: ['Tu veux passer à minuit ? Je bidouille l’aiguillage. Toi, tu fermes les yeux.', 'Le drone-raie surveillait tout. Sans lui, c’est la fête. Mais c’est pas pareil.'] },
    ],
  },
  {
    id: 'archipel', title: 'L’Archipel Suspendu',
    intro: 'Des îles flottent, les cascades tombent vers le haut et les rails pendent dans les nuages. Attache bien ce qui t’est cher : ici, la gravité a ses humeurs.',
    landmark: { name: 'L’Île-Pendule', desc: 'Une île qui se balance sous une autre au bout d’une chaîne de deux kilomètres. Le train y roule à l’envers, la tête dans le vide.' },
    guardian: {
      code: 'PICO-2', name: 'Pico', home: 2, stuckIn: 7,
      look: 'Sphère de 0,9 m de diamètre, coque blanc cassé #efe9dc à panneaux bleu ciel #7cc4f0, rivets cuivre. Hélice tripale repliable sur le dessus (déployée : Ø 1,4 m), deux petits bras-outils articulés (clé, tournevis) qui sortent de trappes latérales. Un œil-lentille rond bleu #3aa0ff avec iris à diaphragme, deux petites dérives d’aileron à l’arrière. Coque à moitié couverte de boue brune #5a3a22 et de spores violettes #9a5cff. Idle : flotte et sautille de 10 cm, l’hélice tourne par à-coups, l’œil fait le point (diaphragme qui s’ouvre/ferme).',
      personality: 'Enthousiaste, optimiste au point d’être agaçant, parle vite, siffle. Déteste être immobile.',
      lines: {
        found: ['Fwiii ! Un passager ! Je suis coincé mais de bonne humeur ! Surtout coincé !', 'Mon hélice tourne, tourne, tourne… et moi pas. La boue, c’est l’inverse du ciel.', 'Il fait sombre, ça sent le champignon, et quelque chose m’a léché tout à l’heure.'],
        carried: ['On monte ? On monte ? Dis-moi qu’on monte.', 'Ce brouillard violet est super moche. Je dis ça avec amour.', 'Je pourrais pousser avec l’hélice pour aller plus vite ! … Non ? D’accord.'],
        home: ['LE CIEL ! LE VIDE ! LES NUAGES À L’ENVERS ! Fwiiiii !', 'Je vais resserrer tous les rails de l’Archipel. Deux fois. Par joie.', 'Fragment recollé. Les passagers… les Bâtisseurs les ont sauvés. Pas volés. Sauvés.'],
      },
      obstacle: 'Embourbé jusqu’à l’hélice dans une rivière de boue chaude des Entrailles, sous une poche de brouillard toxique.',
      tool: 'Foreuse + treuil',
    },
    fragments: [
      { title: 'Carte postale du Facteur Plumet', text: 'Livraison retardée : l’île destinataire a dérivé de 3 km vers l’est. Je la rattrape demain. Ou elle me rattrape.' },
      { title: 'Notice des moutons-lest', text: 'Un mouton par wagon. Deux par grand vent. Ne pas tondre en altitude.' },
      { title: 'Plaque gravée', text: 'Expérience n°2 : « Et si le bas était une suggestion ? » Résultat : concluant.' },
      { title: 'Journal de PICO-2', text: 'Rail 1 204 resserré. Il chantait faux. Maintenant il chante juste. Personne ne m’a demandé de l’accorder.' },
      { title: 'Chant de baleine-nuage', text: '(Une note si grave que les rails vibrent. Puis une plus aiguë, qui ressemble à une question.)' },
      { title: 'Carnet de voyageur', text: 'Je suis tombé vers le haut pendant dix minutes. C’était les dix plus belles minutes de ma vie. Je ne retrouve plus mes chaussures.' },
    ],
    npcs: [
      { name: 'Le Facteur Plumet', desc: 'Postier rondouillard en montgolfière rapiécée, sacoche toujours pleine de lettres pour des îles qui ont bougé.', lines: ['Tu n’aurais pas vu l’île n°12 ? Elle avait des volets bleus.', 'Le petit Pico m’aidait à trier. Depuis, j’ai trois mille lettres en retard.'] },
      { name: 'Baleine-nuage', desc: 'Cétacé de vapeur long de 80 m qui nage entre les îles et broute les cumulus.', lines: ['MMMMMOOOOOOO.', '(Elle te regarde passer avec une immense patience.)'] },
      { name: 'Mouton-lest', desc: 'Mouton lourd et placide qu’on attache aux wagons pour qu’ils ne s’envolent pas.', lines: ['Bêêê.', 'Bê. (Il a l’air de très bien savoir ce qu’il fait.)'] },
    ],
  },
  {
    id: 'chrono', title: 'Chronocline',
    intro: 'Une jungle d’horloges où le temps ne fait plus ce qu’on lui dit. Ici il file, là il traîne, plus loin il rembobine. Ne t’attarde pas à te croiser toi-même.',
    landmark: { name: 'Le Grand Régulateur', desc: 'Une horloge de 300 mètres dont les aiguilles servent de ponts ferroviaires. Elle a trois cadrans, et aucun n’est d’accord avec les autres.' },
    guardian: {
      code: 'VERNIER-12', name: 'Vernier', home: 3, stuckIn: 2,
      look: 'Robot-horloger élancé, 2,2 m, silhouette d’échassier. Corps en laiton patiné #b08d57 et acier bleui #3b5577, torse vitré laissant voir des engrenages qui tournent et un balancier doré #e5c04a. Tête en forme de cadran de montre de gousset (Ø 0,6 m) : deux aiguilles noires #111 servent de sourcils et indiquent son humeur, monocle-loupe articulé à droite. Quatre bras fins, dont deux terminés par des pinces de précision. Longues jambes à ressorts, chaîne de montre qui pend. Il est souvent présenté à l’envers. Idle : le balancier oscille, les aiguilles-sourcils tournent, il remonte une clé dans son dos toutes les quelques secondes.',
      personality: 'Pointilleux, cérémonieux, un peu snob, parle comme un vieux professeur. Très vexé d’être à l’envers. Avoue en douce qu’il aime l’imprévu.',
      lines: {
        found: ['Il est… 21 h 16. Non : 16 h 12. Ah. Je suis à l’envers. Quelle indignité.', 'Jeune personne, auriez-vous l’obligeance de me remettre dans le bon sens ? Et à l’heure ?', 'Je pends sous cette île depuis exactement… je refuse de compter.'],
        carried: ['Votre conduite avance de trois minutes. Corrigeons cela, voulez-vous.', 'Je n’avais jamais voyagé sans horaire. C’est… tolérable.', 'Ne touchez pas à mon balancier. Je suis très sensible du balancier.'],
        home: ['Le tic. Le tac. Le bon ordre. Ah, mes aïeules les horloges.', 'Je vais remettre le Grand Régulateur d’accord avec lui-même. Ça va prendre un siècle. Dix minutes ici.', 'Fragment recollé. Nous avons voté, l’Octuor. Sept voix pour. Une contre. J’ai honte de l’heure qu’il était.'],
      },
      obstacle: 'Coincé à l’envers sous une île de l’Archipel, dans une zone de gravité inversée : il retomberait dans le vide.',
      tool: 'Ancre de gravité + wagon-vitrine',
    },
    fragments: [
      { title: 'Note de toi-même', text: 'Ne prends pas l’aiguillage de gauche. Signé : toi, il y a trente secondes. (Tu as pris l’aiguillage de gauche.)' },
      { title: 'Plaque du Régulateur', text: 'Expérience n°3 : « Le temps est-il un rail comme un autre ? » Réponse : oui, avec des aiguillages.' },
      { title: 'Ticket de Dame Minute', text: 'Une seconde cristallisée, garantie fraîche de demain. Non reprise, non échangée, non vécue.' },
      { title: 'Journal de VERNIER-12', text: 'Le Moyeu a sonné treize coups. Il n’a que douze cloches. Je l’ai noté. Personne n’a voulu m’écouter.' },
      { title: 'Graffiti dans une zone lente', text: 'J’ai commencé ce mot en au' },
      { title: 'Cri du Coucou', text: 'COUCOU ! Il est quatre heures à Gelure ! Personne n’a demandé ! COUCOU !' },
    ],
    npcs: [
      { name: 'Dame Minute', desc: 'Marchande toujours pressée, robe couverte de sabliers, qui vend des Secondes cristallisées.', lines: ['Vite, vite, je n’ai pas le temps — enfin si, j’en vends, mais pas pour moi.', 'Le jardinier-champignon s’est arrêté dans la zone lente. Il a pris mille ans. Il était si mignon avant.'] },
      { name: 'Le Coucou', desc: 'Oiseau mécanique qui jaillit des troncs pour annoncer l’heure d’une autre zone.', lines: ['COUCOU ! Hier ! COUCOU !', 'COUCOU ! Il est trop tard ! Ou trop tôt ! COUCOU !'] },
      { name: 'Toi-d’avant', desc: 'Écho translucide de toi-même, quelques secondes en retard, qui bloque parfois la voie.', lines: ['Oh. C’est toi. Enfin, moi. Pousse-toi.', 'Je savais que tu dirais ça. Je l’ai dit.'] },
    ],
  },
  {
    id: 'western', title: 'Poussière-sur-Rail',
    intro: 'Canyons rouges, saloons qui grincent et cactus-automates au piano. À midi pile, tout le monde se met en duel. Profite de la distraction pour passer.',
    landmark: { name: 'Le Saloon du Dernier Train', desc: 'Un saloon bâti autour d’un piano mécanique. Son vieux poêle en fonte chauffe tout seul depuis le Déraillement, et on jurerait qu’il soupire.' },
    guardian: {
      code: 'SHÉRIF-7', name: 'Shérif', home: 4, stuckIn: 5,
      look: 'Robot-cowboy en laiton sur monocycle, environ 3,4 m chapeau compris. Roue de monocycle cuir à crampons, fourche acier à ressorts de suspension, pédales sombres. Torse en tonneau laiton #c9a24a avec gilet de cuir brun #6b4226 et plaque d’état civil sombre #2a2a2a, foulard rouge noué #c0392b, étoile de shérif dorée sur la poitrine. Ceinturon avec cartouchière en laiton et deux revolvers à canon acier #8a8f96 dans des holsters, gourde dorsale en cuir, tuyau d’échappement en cuivre #b87333. Tête-boîte arrondie à cadrans, menton cuivre, yeux émissifs jaunes #ffcc33, nez en laiton, grande moustache en guidon, grille de bouche, deux cheminées de refroidissement cuivre. Grand chapeau de cowboy (pivot séparé), bras articulés à pistons et main à trois doigts. Dans Gelure : bloc de glace bleutée #bfe6ff autour de lui, en plein saut, chapeau en l’air. Idle : se balance sur la roue pour garder l’équilibre, fait tourner un revolver, touche son chapeau.',
      personality: 'Loyal, droit, théâtral, fier de sa moustache. Le seul membre de l’Octuor à avoir voté contre le Déraillement. A le mal des rails.',
      lines: {
        found: ['BZZZT— …YEEE-HAW ? Où suis-je ? Pourquoi il fait si froid ? Où sont mes cactus ?!', 'Je faisais ma ronde à midi pile… le Moyeu a clignoté… et PAF. Gelé en plein saut. La honte.', 'Ramène-moi à Poussière-sur-Rail, partenaire. Je monte dans ta vitrine.'],
        carried: ['Roule doucement, j’ai le mal des rails.', 'Ce pays de glace n’a ni loi ni saloon. Inacceptable.', 'Si on croise des bandits-locomotives, laisse-moi faire. Enfin, laisse-moi regarder.'],
        home: ['Bzzt… POUSSIÈRE-SUR-RAIL. Mon piédestal. Mon chapeau. Mes cactus. Je suis… chez moi.', 'Merci, passager. Les automates vont pouvoir rejouer du piano. À midi pile, comme avant.', 'C… ? Il y avait huit gardiens. Je n’en ai compté que sept dans mes souvenirs.'],
      },
      obstacle: 'Figé dans la glace du tsunami de Gelure, en plein saut de monocycle.',
      tool: 'Chalumeau + wagon-vitrine',
    },
    fragments: [
      { title: 'Avis de recherche', text: 'RECHERCHÉ : le bandit-locomotive « Vieux Tonnerre ». Récompense : 50 crédits Octave et une bise du Shérif.' },
      { title: 'Partition du piano', text: 'Valse de midi pile. Jouer très lentement. Les duellistes ont besoin de temps pour réfléchir à leurs actes.' },
      { title: 'Registre du saloon', text: 'Depuis le Déraillement, le poêle chauffe tout seul. Il a mangé trois bûches et une chaise. Il dit « pardon » la nuit.' },
      { title: 'Plaque du piédestal', text: 'Expérience n°4 : « Une loi tient-elle sans personne pour la faire respecter ? » Résultat : à midi pile, non.' },
      { title: 'Carnet du Shérif', text: 'Le vote, c’était non. Je l’ai dit à C. : on ne réveille pas les gens pour se désennuyer. Il m’a dit : « Et si c’était pour eux ? »' },
      { title: 'Étiquette sur une selle', text: 'Selle de cheval. Espèce : inconnue sur Halcyre. Exposée par principe.' },
    ],
    npcs: [
      { name: 'Cactus-automate pianiste', desc: 'Cactus mécanique à chapeau melon qui joue du piano avec ses épines.', lines: ['Plink… plonk… Étranger ! Le Shérif-7 a disparu depuis le Déraillement.', 'Le dernier qui l’a vu dit qu’il a été aspiré vers le SUD-OUEST.'] },
      { name: 'Doc Rivet', desc: 'Barbier-mécanicien au tablier plein d’huile, qui rase les robots et répare les humains (mal).', lines: ['Une petite coupe ? Un graissage ? Les deux, même prix.', 'Le poêle du saloon… n’y touche pas. Il est triste. Ça se voit à ses braises.'] },
      { name: 'Vieux Tonnerre', desc: 'Bandit-locomotive sauvage, sans conducteur, couvert d’impacts de balles.', lines: ['TCHOU-TCHOUUUU !!!', '(Il siffle très fort et fonce sur toi. Il n’a rien de personnel contre toi.)'] },
    ],
  },
  {
    id: 'gelure', title: 'Gelure',
    intro: 'Un tsunami s’est figé en plein déferlement, deux kilomètres de glace au-dessus de ta tête. La voie passe dedans. Regarde bien : la glace se souvient de tout ce qu’elle a avalé.',
    landmark: { name: 'La Crête', desc: 'Le sommet de la vague, où la voie traverse un tunnel d’écume figée. On y voit, prisonnier de la glace, un autre train dont les fenêtres sont encore allumées.' },
    guardian: {
      code: 'GIVRE-5', name: 'Givre', home: 5, stuckIn: 6,
      look: 'Grand robot-pelle à vapeur, 3,8 m, massif et voûté comme un ours. Carrosserie bleu glacier #8fd3f4 et blanc givre #f2fbff, rivets argent, grande pelle frontale en acier #9aa7b3 en guise de mâchoire. Cheminée dorsale qui crache une vapeur blanche glacée (particules), deux yeux-hublots givrés cyan pâle #bff4ff. Bras épais terminés par des grattoirs. Jambes courtes sur patins-chenilles. Dans Fonderie-Rêve : la moitié inférieure fondue et dégoulinante, coulures de cire orange #ff9a3c collées au corps, gouttes qui tombent. Idle : souffle du froid par saccades, se tapote pour refroidir ses coulures, la pelle s’ouvre et se ferme comme un soupir.',
      personality: 'Grand, lent, doux et mélancolique. Ronchon de façade, poète de Gelure. Panique dès qu’il fait plus de zéro degré.',
      lines: {
        found: ['Il fait… CHAUD. Je fonds. Je suis un gardien de glace et je fonds. C’est grotesque.', 'Chaque nuit je me refige… dans une autre forme. Hier j’étais une théière.', 'Tu n’aurais pas un peu de froid sur toi ? Même un tout petit ?'],
        carried: ['Ah… le cryo-wagon. On dirait la maison en boîte.', 'Ne fais pas de détour par le désert. Je t’en supplie.', 'La vague me manque. Elle ne bouge pas, mais elle est là.'],
        home: ['Le silence bleu. Le craquement des glaces. Mon cœur se refroidit enfin.', 'Je vais revérifier chaque bulle de la vague. Il y a des choses dedans qu’il ne faut pas réveiller.', 'Fragment recollé. Les capsules ne s’ouvrent qu’en cas d’urgence réseau. Alors on a fabriqué une urgence.'],
      },
      obstacle: 'À moitié fondu dans un lac de cire de Fonderie-Rêve ; il fond plus vite s’il reste au soleil.',
      tool: 'Wagon frigorifique (cryo-wagon)',
    },
    fragments: [
      { title: 'Plaque de la Crête', text: 'Expérience n°5 : « Que se passe-t-il si on dit stop à une catastrophe ? » Elle attend. Poliment. Depuis toujours.' },
      { title: 'Glace-mémoire fondue', text: '(Un rire d’enfant, une cloche de port, puis une voix : « Tout le monde à bord, on part avant la vague ! »)' },
      { title: 'Journal de GIVRE-5', text: 'Compté les poissons figés de la vague : 1 204 311. L’un d’eux m’a fait un clin d’œil. Je recompte.' },
      { title: 'Message dans la glace', text: 'Le train dans la Crête est vide. Ses lumières sont allumées. Personne ne sait qui paie l’électricité.' },
      { title: 'Panneau d’entrée', text: 'GELURE. Prière de ne pas lécher les rails. Oui, toi.' },
      { title: 'Poème de Givre', text: 'La vague ne tombe pas. / Elle a vu quelque chose de beau / et s’est arrêtée pour regarder.' },
    ],
    npcs: [
      { name: 'Phoque-Lanterne', desc: 'Phoque mécanique dont la bouche s’ouvre sur une lanterne, il éclaire les tunnels de glace.', lines: ['Brrr-oup ! Suis la lumière !', 'Le gros Givre chantait pour la vague. Depuis qu’il est parti, elle craque.'] },
      { name: 'Un Figé', desc: 'Créature inconnue prise dans la glace, qui cligne lentement des yeux quand on passe.', lines: ['(Elle cligne des yeux.)', '(Elle cligne encore. Tu es presque sûr qu’elle a souri.)'] },
      { name: 'La Chorale', desc: 'Voix du passé libérées quand on fond la Glace-mémoire.', lines: ['…tout le monde à bord…', '…promets-moi qu’on descend ensemble…'] },
    ],
  },
  {
    id: 'fonderie', title: 'Fonderie-Rêve',
    intro: 'Montagnes de cire, rivières de chocolat-métal, villes en caramel sous un ciel couleur bougie. Le jour tout fond. La nuit tout se refige, autrement. Ne reste pas trop, ton train aussi est soluble.',
    landmark: { name: 'Le Moule-Mère', desc: 'Une coulée géante en forme de main ouverte, où le gardien forgeait chaque nuit une forme nouvelle du monde. Elle est vide et tiède.' },
    guardian: {
      code: 'CENDRE-0', name: 'Cendre', home: 6, stuckIn: 4,
      look: 'Robot-fondeur trapu de 1,4 m, en forme de creuset-poêle ambulant : corps en fonte noire #1c1a1a craquelée, fissures lumineuses orange braise #ff6a1a qui pulsent. Tête-chaudron avec une grille à barreaux comme visière, derrière laquelle brillent deux braises jaunes #ffc24a. Petite cheminée tordue fumante sur le crâne, deux bras courts en tenailles de forgeron, tablier de cuir roussi #5a2e1a, jambes courtes en pieds de poêle. Plaque gravée « 0 » sur le ventre. Couvert de suie et de cendres grises #8a8580. Peut se replier complètement pour ressembler au poêle du saloon. Idle : les fissures respirent lentement, de la cendre tombe, il se recroqueville et jette des coups d’œil à travers sa grille.',
      personality: 'Le plus ancien de l’Octuor, artiste, curieux, coupable. Celui qui a tiré le levier. Parle bas, aime les choses qui changent, a peur qu’on ne lui pardonne pas.',
      lines: {
        found: ['…Je ne suis pas un gardien. Je suis un poêle. Un poêle très ordinaire.', 'C’est moi, « C. ». C’est moi qui ai tiré le levier. Vous pouvez me fondre, si vous voulez.', 'Je voulais juste que quelqu’un… voyage. Vous voyagez si bien.'],
        carried: ['Les autres sont rentrés ? Tous les sept ? Ils… ils ne m’en veulent pas ?', 'Pardon pour la suie sur les sièges. Et pour la planète.', 'Ça fait mille ans que je forge des formes. Vous êtes la première qui me surprend.'],
        home: ['Le Moule-Mère est tiède. Il m’a gardé ma place.', 'Cette nuit, je forge une locomotive. Une vraie. Pour la neuvième voie.', 'Dernier fragment. Les Bâtisseurs ont laissé une voie vers le ciel. Pour vous. Ils espéraient qu’on désobéirait.'],
      },
      obstacle: 'Caché dans le poêle du Saloon du Dernier Train à Poussière-sur-Rail ; il refuse de sortir tant que les sept autres gardiens ne sont pas rentrés.',
      tool: 'Aucun achat : les 7 autres gardiens rentrés + la Boussole du retour, puis lui parler',
    },
    fragments: [
      { title: 'Plaque du Moule-Mère', text: 'Expérience n°6 : « Un monde peut-il changer d’avis ? » Chaque nuit, il répond autre chose.' },
      { title: 'Recette des Bougeois', text: 'Pour une conversation de cinq minutes, prévoir deux centimètres de mèche. Pour une dispute, une bougie entière.' },
      { title: 'Croquis de CENDRE-0', text: 'Une locomotive à huit cheminées. En marge : « Pour quand ils seront réveillés. Si on ose. »' },
      { title: 'Plan de ville (périmé)', text: 'Rue du Caramel, deuxième à gauche. (La rue n’existe plus depuis mardi. Elle est maintenant une fontaine.)' },
      { title: 'Lettre jamais envoyée', text: 'Cher Shérif, tu avais raison, et j’ai tiré quand même. Garde-moi une place au saloon. Près du feu, si possible. — C.' },
      { title: 'Étiquette fondue', text: 'Pièce n°06 : « Bougie de la patience ». Elle a fondu d’impatience.' },
    ],
    npcs: [
      { name: 'Madame Mèche', desc: 'Bougeoise distinguée qui raccourcit à chaque phrase et en est très consciente.', lines: ['Je serai brève. Ce n’est pas un choix.', 'Le maître fondeur est parti la nuit du Déraillement. Il pleurait de la cire.'] },
      { name: 'Gaufre', desc: 'Chien en caramel, un peu collant, qui suit les trains.', lines: ['Wouf ! (Il se colle à ta jambe.)', 'Wouf… (Il a fondu un peu. Il est toujours content.)'] },
      { name: 'Le Fondeur muet', desc: 'Statue de cire qui change de pose chaque matin. Aujourd’hui, elle montre l’Ouest.', lines: ['…', '(Ce matin, son doigt montre l’Ouest. Vers le saloon.)'] },
    ],
  },
  {
    id: 'entrailles', title: 'Les Entrailles',
    intro: 'À la surface, le brouillard violet ne pardonne pas. Alors on passe dessous : grottes fluorescentes, champignons géants, boue qui bouillonne. Creuse ton chemin et surveille ta réserve d’air.',
    landmark: { name: 'La Cathédrale-Spore', desc: 'Un champignon creux de 400 mètres de haut, aménagé en gare souterraine. Ses lamelles s’illuminent quand un train approche.' },
    guardian: {
      code: 'MOUSSE-8', name: 'Mousse', home: 7, stuckIn: 3,
      look: 'Champignon mécanique de 1,8 m sur six pattes d’araignée articulées en cuivre vert-de-gris #4f8f7a. Chapeau bombé de 1,5 m de diamètre, violet profond #6b2fa3 à pois luminescents vert acide #b6ff4a, lamelles dessous qui brillent. Pied-tronc en céramique crème #e9dfc8 avec une petite fenêtre ronde montrant un cœur-pile vert. Deux yeux-lucioles sur pédoncules. Bras-sécateurs. Dans Chronocline : couvert de lierre #3e7a2e, de mousse, barbe de lichen gris, chapeau craquelé et terni, une horloge minuscule qui a poussé dessus. Idle : marche sur place à petits pas d’araignée, le chapeau pulse doucement, relâche parfois un nuage de spores brillantes.',
      personality: 'Jardinier doux, lent, sage, un peu radoteur depuis qu’il a mille ans de plus. Parle aux plantes, appelle tout le monde « pousse ».',
      lines: {
        found: ['Oh… une jeune pousse. J’ai mille ans de plus qu’hier. Mes genoux le savent. J’en ai six.', 'Trois secondes ici. Mille ans pour moi. J’ai eu le temps de penser à tout. Surtout à la boue.', 'Ce lierre est très gentil, mais il ne me lâche plus.'],
        carried: ['Doucement, pousse. Mes spores ont le vertige.', 'Le temps roule normalement ici. Quel luxe.', 'J’ai oublié comment sentait la boue chaude. Raconte-moi.'],
        home: ['Ah, l’humidité. Le noir. L’odeur de terre. Je rajeunis de cent ans rien qu’en respirant.', 'Je vais replanter le Mycélium-cuivre. Il fera de la lumière pour vos tunnels.', 'Fragment recollé. CENDRE n’est pas perdu. Il se cache. Il a honte. Allez le chercher, avec douceur.'],
      },
      obstacle: 'Prisonnier d’une zone lente de Chronocline, ligoté par mille ans de lierre ; chaque pas à côté de lui dure une minute.',
      tool: 'Stabilisateur temporel + sécateur',
    },
    fragments: [
      { title: 'Panneau d’alerte', text: 'BROUILLARD EN HAUSSE. Remontez. Non, descendez. Enfin, allez là où il n’est pas.' },
      { title: 'Carnet de MOUSSE-8', text: 'Planté 3 000 champignons ce cycle. Deux ont chanté. Un a posé une question. Je n’ai pas su répondre.' },
      { title: 'Plaque de la Cathédrale', text: 'Expérience n°7 : « Une vie peut-elle pousser là où rien ne respire ? » Voir : tout autour de vous.' },
      { title: 'Rapport de Taupe-Chef Orvald', text: 'Tunnel 44 : effondré. Tunnel 45 : effondré. Tunnel 46 : il faut arrêter de creuser sous les tunnels 44 et 45.' },
      { title: 'Spore enregistreuse', text: '(Une voix des Bâtisseurs, lente et grave : « Ici, l’air est faux exprès. Ce qui est rare devient précieux. Comme eux. »)' },
      { title: 'Graffiti fluorescent', text: 'Le ver-foreuse n’est pas méchant. Il a juste très faim et aucune notion de « toi ».' },
    ],
    npcs: [
      { name: 'Taupe-Chef Orvald', desc: 'Contremaître aveugle en bleu de travail, nez-foreuse, qui sent les galeries à l’odeur.', lines: ['Tu creuses comme un pied, mais un pied motivé. J’aime ça.', 'Le jardinier est parti. Les champignons poussent n’importe comment. Y en a un qui m’a mordu.'] },
      { name: 'Les Lumignons', desc: 'Lucioles-champignons qui s’accrochent aux casques et éclairent le chemin.', lines: ['Bzi ! Bzi-bzi !', '(Ils s’alignent pour te montrer la sortie. Enfin, une sortie.)'] },
      { name: 'Ver-foreuse', desc: 'Ver géant à bouche de trépan, qui traverse la roche sans prévenir.', lines: ['GRRRRRRRRRR—', '(Il passe. Il a laissé un tunnel tout neuf. Merci, le ver.)'] },
    ],
  },
];

export const HUB_LORE = {
  welcome: [
    'Capsule… ouverture. Bonjour, passager. Mémoire : effacée. C’est normal. Probablement.',
    'Bienvenue au Moyeu, gare centrale de l’Octave. Huit voies, huit mondes, un réseau à rallumer.',
    'L’air n’est respirable que dans les bulles : le Moyeu, ton train, les gares. Au-delà, Halcyre est une vitrine. On ne respire pas dans une vitrine.',
    'La rosace au sol a huit rayons. Chaque gardien rendu à son monde en rallume un.',
    'Le Comptoir accepte les crédits Octave. Les sourires sont appréciés, mais pas acceptés.',
  ],
  codex: [
    'HALCYRE — Planète assemblée par les Bâtisseurs. Musée de « façons d’exister », un monde-test par direction.',
    'LES BÂTISSEURS — Civilisation disparue. Mains trop grandes, rivets à huit pans, manie de tout étiqueter. Partis par une neuvième voie.',
    'L’OCTAVE — Réseau ferroviaire en étoile, huit branches depuis le Moyeu. « Un visiteur qui roule regarde par la fenêtre. »',
    'L’OCTUOR — Les huit robots-gardiens. Chacun ancre son monde avec une clé de phase. Sans eux, les mondes dérivent.',
    'LE DÉRAILLEMENT — Le levier central a sauté. Les gardiens ont été projetés dans les mauvais mondes. Cause officielle : inconnue.',
    'L’AIR — Volontairement pauvre en oxygène : il conserve mieux les pièces. Les combinaisons se rechargent près des trains.',
    'LA GALERIE DES VOYAGEURS — Salle des capsules sous le Moyeu. Étiquette : « Spécimen : voyageur. Comportement : part toujours ailleurs. »',
    'OCTAVE — IA de régulation du Moyeu. S’excuse pour les retards depuis mille ans. N’a jamais été mise au courant de rien.',
    'CRÉDITS OCTAVE — Tickets de transport des Bâtisseurs, poinçonnés en huit points. Acceptés par tradition.',
    'LA NEUVIÈME VOIE — Rail vertical au centre du Moyeu, replié. Inscription du levier : « Entretenez la collection. Ne réveillez pas la pièce maîtresse. »',
  ],
  finale: [
    'Huit rayons sur huit. La rosace tourne d’un huitième de tour. Le levier central remonte tout seul.',
    'OCTAVE : Je… détecte une voie que je ne connaissais pas. Elle monte. Tout droit. Vers le ciel.',
    'CENDRE-0 : C’est moi qui ai tiré le levier. On voulait vous voir voyager. Pardon. Et… merci d’être venus nous chercher.',
    'SHÉRIF-7 : J’avais voté contre. Mais je dois l’admettre, partenaire : c’était une sacrée chevauchée.',
    'OCTAVE : Vous m’avez réveillé des passagers sans me prévenir. Je suis une gare. Je suis très fâchée. Poliment.',
    'Sur la neuvième voie attend une locomotive forgée cette nuit, à huit cheminées. Plaque : « Pièce maîtresse : voyageur. Statut : en voyage. »',
    'Les Bâtisseurs n’ont jamais voulu qu’on garde les voyageurs sous verre. Ils espéraient qu’un jour, quelqu’un désobéirait.',
    'OCTAVE : Prochain arrêt : partout. Merci d’avoir voyagé avec l’Octave.',
    'Sur le quai, une capsule neuve, vide. Étiquette d’une écriture inconnue : « Réservé : le dernier Bâtisseur. Il arrive. »',
  ],
};

export const LOADING_TIPS = [
  'L’air d’Halcyre est irrespirable loin des voies. Reste près de ton train.',
  'Au Colosse, quand le sol frissonne, c’est un éternuement qui arrive. Accroche-toi.',
  'À Poussière-sur-Rail, traverse les villes à midi pile : tout le monde est occupé à se battre en duel.',
  'À Néon-Bas, les voies changent à minuit. Les Câblards savent pourquoi. Ils ne le diront pas gratuitement.',
  'Dans l’Archipel, attache tes wagons. Ou attache un mouton à tes wagons.',
  'En Chronocline, si tu croises ton toi-d’avant, ne discute pas. Il a toujours raison, avec un peu de retard.',
  'Ce que tu fais fondre à Gelure se souvient de tout. Pas toujours en bien.',
  'À Fonderie-Rêve, ne gare pas ton train au soleil. Il est soluble.',
  'Dans les Entrailles, surveille le brouillard violet. Quand il descend, toi, tu remontes.',
  'Chaque gardien rendu rallume un rayon du Moyeu. Il en reste toujours un de plus que prévu.',
  'Le Comptoir du Moyeu rachète tes ressources en crédits Octave.',
  'Les Bâtisseurs étiquetaient tout. Lis les plaques : elles en savent plus qu’OCTAVE.',
  'OCTAVE s’excuse pour la gêne occasionnée. Depuis mille ans.',
  'Un gardien loin de chez lui fait dériver son monde. Un gardien rentré, c’est une voie qui se redresse.',
  'Le poêle du saloon chauffe tout seul depuis le Déraillement. Bizarre, non ?',
  'Le Shérif a le mal des rails. Roule doucement avec la vitrine.',
  'Ton pote peut débarquer à 200 km/h au prochain croisement. Klaxonne.',
  'Il y avait huit gardiens. Quelqu’un n’en compte que sept.',
  'Les Puces-souvenir de Néon-Bas contiennent des voix humaines. Lesquelles ?',
  'Mémoire effacée : c’est normal. Probablement.',
];

// --- Localisation : en anglais, on recouvre les champs visibles par le joueur (voir lore.en.js)
import { LANG } from '../i18n.js';
import { WORLD_LORE_EN, HUB_LORE_EN, LOADING_TIPS_EN } from './lore.en.js';
function overlay(dst, src) {
  for (const k in src) {
    if (Array.isArray(src[k]) && src[k].length && typeof src[k][0] === 'object' && Array.isArray(dst[k])) src[k].forEach((v, i) => { if (dst[k][i]) overlay(dst[k][i], v); });
    else if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && dst[k] && typeof dst[k] === 'object') overlay(dst[k], src[k]);
    else dst[k] = src[k];
  }
}
if (LANG === 'en') {
  WORLD_LORE.forEach((w, i) => overlay(w, WORLD_LORE_EN.find(e => e.id === w.id) || {}));
  overlay(HUB_LORE, HUB_LORE_EN);
  LOADING_TIPS.splice(0, LOADING_TIPS.length, ...LOADING_TIPS_EN);
}
