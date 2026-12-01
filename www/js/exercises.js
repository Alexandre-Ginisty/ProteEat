// Bibliothèque d'exercices, programmes et autres sports. Les poses pilotent le mannequin 3D de figure.js.
// kind : comp (polyarticulaire), iso (isolation), core (gainage, abdos). place : home, gym ou both.

const bench = (z = -0.15, len = 1.2, x = 0) => ({ t: 'bench', at: [x, z], len });
const seat = { t: 'box', c: [0, 0.42, -0.1], s: [0.32, 0.08, 0.5] };
const seatLegs = { t: 'box', c: [0, 0.19, -0.1], s: [0.08, 0.38, 0.08], col: 'frame' };
// Banc incliné : assise et dossier dans l'axe du buste (pitch en degrés, bassin en at).
const incline = (pitch, at) => {
  const a = pitch * Math.PI / 180, ty = [0, Math.cos(a), Math.sin(a)], tz = [0, -Math.sin(a), Math.cos(a)];
  const c = [0, 1, 2].map(i => at[i] + ty[i] * 0.36 - tz[i] * 0.15);
  return [{ t: 'box', c, s: [0.32, 0.8, 0.08], pitch }, { t: 'box', c: [0, at[1] - 0.12, at[2] + 0.12], s: [0.32, 0.08, 0.45] }, { t: 'box', c: [0, (at[1] - 0.16) / 2, at[2]], s: [0.08, at[1] - 0.16, 0.08], col: 'frame' }];
};
const LYING = { mode: 'fixed', at: [0, 0.6, 0.3] };
const SEATED = { mode: 'fixed', at: [0, 0.56, 0] };
const benchLegs = { hf: 8, ha: 22, kf: 95 };

export const MUSCLES = { pecs: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', biceps: 'Biceps', triceps: 'Triceps', quads: 'Quadriceps', ischios: 'Ischios', fessiers: 'Fessiers', mollets: 'Mollets', abdos: 'Abdos', avantbras: 'Avant-bras' };

export const EXERCISES = [
  /* ---------- Poussée ---------- */
  {
    id: 'dc_halt', name: 'Développé couché haltères', place: 'both', kind: 'comp', muscles: ['pecs', 'triceps', 'epaules'], hl: ['torso', 'uarm', 'shoulder'],
    base: LYING, eq: [bench(), { t: 'db', axis: 'x' }], yaw: 60,
    a: { pitch: -90, arm: { sf: 90, sa: 4 }, leg: benchLegs }, b: { pitch: -90, arm: { sf: 15, sa: 70, ef: 80, eh: 'f' }, leg: benchLegs },
    why: "La base des pectoraux à la maison. Les haltères descendent plus bas qu'une barre : plus d'étirement du pectoral, et chaque bras travaille seul.",
    do: ['Omoplates serrées et basses, petit arc naturel du dos', 'Descends en 2 à 3 s jusqu\'à sentir l\'étirement des pecs', 'Coudes à environ 45 à 60° du buste', 'Pieds bien à plat, poussée dans le sol'],
    avoid: ['Coudes à 90° du buste : épaules en souffrance', 'Rebondir en bas du mouvement', 'Décoller les fesses du banc'],
  },
  {
    id: 'dc_barre', name: 'Développé couché barre', place: 'gym', kind: 'comp', muscles: ['pecs', 'triceps', 'epaules'], hl: ['torso', 'uarm', 'shoulder'],
    base: LYING, eq: [bench(), { t: 'bb' }], yaw: 60,
    a: { pitch: -90, arm: { sf: 90, sa: 14 }, leg: benchLegs }, b: { pitch: -90, arm: { sf: 20, sa: 68, ef: 70, eh: 'f' }, leg: benchLegs },
    why: 'Le mouvement où tu peux charger le plus pour les pectoraux. La barre touche le bas des pecs, trajectoire en léger arc.',
    do: ['Mains un peu plus larges que les épaules', 'Barre posée sur le bas des pecs, sans rebond', 'Omoplates serrées pendant toute la série', 'Un partenaire ou des sécurités si tu vas près de l\'échec'],
    avoid: ['Barre qui descend sur le cou', 'Poignets cassés vers l\'arrière', 'Fesses qui décollent'],
  },
  {
    id: 'dc_incl', name: 'Développé incliné haltères', place: 'gym', kind: 'comp', muscles: ['pecs', 'epaules', 'triceps'], hl: ['torso', 'uarm', 'shoulder'],
    base: { mode: 'fixed', at: [0, 0.55, 0] }, eq: [...incline(-55, [0, 0.55, 0]), { t: 'db', axis: 'x' }], yaw: 65,
    a: { pitch: -55, arm: { sf: 100, sa: 4 }, leg: { hf: 55, kf: 95 } }, b: { pitch: -55, arm: { sf: 30, sa: 70, ef: 85, eh: 'f' }, leg: { hf: 55, kf: 95 } },
    why: 'Banc à 30-45° : insiste sur le haut des pectoraux, la partie qui donne du volume au buste.',
    do: ['Banc entre 30 et 45°, pas plus', 'Haltères qui descendent au niveau du haut des pecs', 'Contrôle la descente'],
    avoid: ['Banc trop incliné : ça devient un exercice d\'épaules', 'Cambrer pour décoller le haut du dos'],
  },
  {
    id: 'pompes', name: 'Pompes sur poignées', place: 'both', kind: 'comp', muscles: ['pecs', 'triceps', 'epaules', 'abdos'], hl: ['torso', 'uarm', 'shoulder'],
    base: { mode: 'floor' }, eq: [{ t: 'handles' }], yaw: 80,
    a: { pitch: 66, arm: { sf: 66, sa: 8 } }, b: { pitch: 84, arm: { sf: 30, sa: 30, ef: 80, eh: 'f' } },
    why: 'Les poignées permettent de descendre plus bas que le sol : plus d\'amplitude pour les pecs. Sans matériel, en fin de séance ou en série lestée.',
    do: ['Corps gainé, une ligne droite des épaules aux talons', 'Descends la poitrine entre les poignées', 'Coudes vers l\'arrière en diagonale'],
    avoid: ['Bassin qui s\'affaisse', 'Tête qui pique vers le sol', 'Demi-répétitions rapides'],
  },
  {
    id: 'dips', name: 'Dips', place: 'both', kind: 'comp', muscles: ['pecs', 'triceps', 'epaules'], hl: ['torso', 'uarm'],
    base: { mode: 'dips' }, eq: [{ t: 'dips' }], yaw: 70,
    a: { lean: 15, arm: { sf: 8, sa: 4 }, leg: { hf: 20, kf: 75 } }, b: { lean: 25, arm: { sf: -55, sa: 12, ef: 85, eh: 'f' }, leg: { hf: 20, kf: 75 } },
    why: 'Travaille le bas des pecs et les triceps avec le poids du corps. Buste penché en avant : plus de pecs ; buste droit : plus de triceps.',
    do: ['Épaules basses, loin des oreilles', 'Descends jusqu\'à ce que le bras soit à peu près parallèle au sol', 'Remonte sans verrouiller brutalement'],
    avoid: ['Descendre trop bas si l\'épaule tire à l\'avant', 'Épaules qui remontent vers les oreilles', 'Balancer les jambes pour s\'aider'],
  },
  {
    id: 'dev_mil', name: 'Développé épaules haltères assis', place: 'both', kind: 'comp', muscles: ['epaules', 'triceps'], hl: ['shoulder', 'uarm'],
    base: SEATED, eq: [seat, seatLegs, { t: 'db', axis: 'x' }], yaw: 30,
    a: { arm: { sa: 88, ef: 95, eh: 'u' }, leg: { hf: 90, kf: 90, ha: 12 } }, b: { arm: { sa: 165, ef: 10, eh: 'u' }, leg: { hf: 90, kf: 90, ha: 12 } },
    why: 'Le gros mouvement des épaules. Assis, le bas du dos est protégé et tu ne triches pas avec les jambes.',
    do: ['Haltères à hauteur d\'oreilles en bas', 'Pousse vers le haut en rapprochant légèrement les haltères', 'Abdos serrés, côtes basses'],
    avoid: ['Cambrer fort le bas du dos', 'Descendre les haltères trop bas derrière la tête', 'Coudes complètement dans l\'alignement des épaules'],
  },
  {
    id: 'elev_lat', name: 'Élévations latérales', place: 'both', kind: 'iso', muscles: ['epaules'], hl: ['shoulder'],
    eq: [{ t: 'db', axis: 'z' }], yaw: 15, tempo: [1, 0.4, 2, 0.4],
    a: { lean: 8, arm: { sa: 10, ef: 15, eh: 'f' } }, b: { lean: 8, arm: { sa: 85, ef: 15, eh: 'f' } },
    why: "Le deltoïde latéral élargit les épaules : c'est lui qui donne la carrure en V. Peu sollicité par les développés, d'où l'isolation.",
    do: ['Monte les coudes, pas les mains', 'Arrête à l\'horizontale', 'Buste légèrement penché, descente lente', 'Charge légère, 12 à 20 répétitions'],
    avoid: ['Haussement des trapèzes', 'Élan avec le buste', 'Charge trop lourde qui raccourcit l\'amplitude'],
  },
  {
    id: 'elev_lat_poulie', name: 'Élévation latérale à la poulie', place: 'gym', kind: 'iso', muscles: ['epaules'], hl: ['shoulder'],
    eq: [{ t: 'cable', to: [-0.45, 0.15, 0], side: 'R' }], yaw: 0, tempo: [1, 0.4, 2, 0.4],
    a: { lean: 6, armR: { sa: -10, ef: 10, eh: 'f' }, armL: { sa: 25 } }, b: { lean: 6, armR: { sa: 85, ef: 10, eh: 'f' }, armL: { sa: 25 } },
    why: 'La poulie garde une tension en bas du mouvement, là où l\'haltère ne pèse presque rien.',
    do: ['Poulie basse, côté opposé au bras qui travaille', 'Monte jusqu\'à l\'horizontale', 'Redescends lentement en croisant devant le corps'],
    avoid: ['Pencher le buste pour aider', 'Hausser l\'épaule'],
  },
  {
    id: 'ext_tri_tete', name: 'Extension triceps au-dessus de la tête', place: 'both', kind: 'iso', muscles: ['triceps'], hl: ['uarm'],
    base: SEATED, eq: [seat, seatLegs, { t: 'db1' }], yaw: 70,
    a: { armL: { sf: 160, sa: -14, ef: 140, eh: 'b' }, armR: { sf: 160, sa: -14, ef: 140, eh: 'b' }, leg: { hf: 90, kf: 90, ha: 12 } },
    b: { armL: { sf: 168, sa: -14, ef: 8, eh: 'b' }, armR: { sf: 168, sa: -14, ef: 8, eh: 'b' }, leg: { hf: 90, kf: 90, ha: 12 } },
    why: 'Bras au-dessus de la tête, la longue portion du triceps est étirée : environ 1,5 fois plus de gain qu\'avec les bras le long du corps (Maeo 2023).',
    do: ['Un haltère tenu à deux mains', 'Coudes qui pointent vers le plafond', 'Descends loin derrière la tête'],
    avoid: ['Coudes qui s\'écartent beaucoup', 'Cambrer le dos', 'Demi-amplitude'],
  },
  {
    id: 'ext_tri_poulie', name: 'Extension triceps à la poulie, au-dessus de la tête', place: 'gym', kind: 'iso', muscles: ['triceps'], hl: ['uarm'],
    eq: [{ t: 'cable', to: [0, 1.75, -0.75] }], yaw: 80,
    a: { lean: 35, armL: { sf: 150, sa: -12, ef: 130, eh: 'b' }, armR: { sf: 150, sa: -12, ef: 130, eh: 'b' }, legL: { hf: 25, kf: 20 }, legR: { hf: -15 } },
    b: { lean: 35, armL: { sf: 150, sa: -12, ef: 5, eh: 'b' }, armR: { sf: 150, sa: -12, ef: 5, eh: 'b' }, legL: { hf: 25, kf: 20 }, legR: { hf: -15 } },
    why: 'Même principe que l\'extension à l\'haltère, avec une tension constante. Le meilleur exercice de triceps en salle (Maeo 2023).',
    do: ['Dos à la poulie, une jambe en avant', 'Coudes fixes, seul l\'avant-bras bouge', 'Étirement complet à chaque répétition'],
    avoid: ['Bouger les coudes d\'avant en arrière', 'Charger trop lourd et perdre l\'étirement'],
  },
  {
    id: 'ecarte_poulie', name: 'Écarté à la poulie', place: 'gym', kind: 'iso', muscles: ['pecs'], hl: ['torso'],
    eq: [{ t: 'cable', to: [-0.95, 1.7, -0.25], to2: [0.95, 1.7, -0.25] }], yaw: 30,
    a: { lean: 15, arm: { sa: 75, sf: 5, ef: 20, eh: 'f' }, legL: { hf: 20, kf: 15 }, legR: { hf: -10 } },
    b: { lean: 15, arm: { sa: 10, sf: 70, ef: 20, eh: 'f' }, legL: { hf: 20, kf: 15 }, legR: { hf: -10 } },
    why: 'Isole les pectoraux après les développés, avec une tension continue et un bon étirement bras ouverts.',
    do: ['Coudes légèrement fléchis et fixes', 'Mains qui se rejoignent devant le bas des pecs', 'Ouvre lentement jusqu\'à l\'étirement'],
    avoid: ['Plier les coudes pour pousser : ça devient un développé', 'Épaules qui partent vers l\'avant'],
  },
  /* ---------- Tirage ---------- */
  {
    id: 'tractions', name: 'Tractions pronation', place: 'both', kind: 'comp', muscles: ['dos', 'biceps', 'avantbras'], hl: ['torso', 'farm', 'uarm'],
    base: { mode: 'hang' }, eq: [{ t: 'pullup' }], yaw: 25,
    a: { arm: { sa: 160 }, leg: { hf: 10, kf: 35 } }, b: { arm: { sa: 45, ef: 140, eh: 'u' }, leg: { hf: 10, kf: 35 } },
    why: 'Le meilleur exercice de dos au poids du corps : grand dorsal pour la largeur. En escalade, c\'est le mouvement qui sert le plus.',
    do: ['Mains un peu plus larges que les épaules', 'Départ bras tendus, épaules engagées', 'Tire les coudes vers les hanches, menton au-dessus de la barre', 'Ajoute du lest quand tu passes 12 répétitions propres'],
    avoid: ['Balancer les jambes (kipping)', 'Demi-répétitions sans tendre les bras', 'Tirer avec le cou'],
  },
  {
    id: 'chinup', name: 'Tractions supination', place: 'both', kind: 'comp', muscles: ['dos', 'biceps'], hl: ['torso', 'uarm', 'farm'],
    base: { mode: 'hang' }, eq: [{ t: 'pullup' }], yaw: 60,
    a: { arm: { sf: 170, sa: 6 }, leg: { hf: 10, kf: 35 } }, b: { arm: { sf: -5, sa: 15, ef: 145, eh: 'u' }, leg: { hf: 10, kf: 35 } },
    why: 'Paumes vers toi : plus de biceps qu\'en pronation, et souvent plus de répétitions. Bonne variante pour un second jour de dos.',
    do: ['Mains à largeur d\'épaules', 'Poitrine vers la barre', 'Descente complète et contrôlée'],
    avoid: ['Rester en haut sans descendre', 'Hausser les épaules en bas'],
  },
  {
    id: 'row_halt', name: 'Rowing haltère un bras', place: 'both', kind: 'comp', muscles: ['dos', 'biceps'], hl: ['torso', 'uarm'],
    eq: [bench(0.25, 1.0, -0.28), { t: 'db', side: 'R', axis: 'z' }], yaw: 100,
    a: { lean: 72, armL: { sf: 78 }, armR: { sf: 76, ef: 5, eh: 'f' }, legL: { hf: 5, kf: 20 }, legR: { hf: -5, kf: 15, ha: 8 } },
    b: { lean: 72, armL: { sf: 78 }, armR: { sf: -12, sa: 8, ef: 95, eh: 'f' }, legL: { hf: 5, kf: 20 }, legR: { hf: -5, kf: 15, ha: 8 } },
    why: 'Épaisseur du dos, sans charger le bas du dos grâce à l\'appui sur le banc. Facile à charger avec tes haltères.',
    do: ['Une main sur le banc, dos plat', 'Tire le coude vers la hanche, pas vers le plafond', 'Étire bien le dos en bas'],
    avoid: ['Tourner le buste pour monter la charge', 'Dos rond'],
  },
  {
    id: 'pullover', name: 'Pull-over haltère', place: 'both', kind: 'iso', muscles: ['dos', 'pecs'], hl: ['torso', 'uarm'],
    base: LYING, eq: [bench(), { t: 'db1' }], yaw: 80,
    a: { pitch: -90, armL: { sf: 92, sa: -10, ef: 15, eh: 'u' }, armR: { sf: 92, sa: -10, ef: 15, eh: 'u' }, leg: benchLegs },
    b: { pitch: -90, armL: { sf: 170, sa: -10, ef: 20, eh: 'u' }, armR: { sf: 170, sa: -10, ef: 20, eh: 'u' }, leg: benchLegs },
    why: 'Travaille le grand dorsal en position étirée, ce que les tractions ne font pas en bas. Utile à la maison sans poulie.',
    do: ['Coudes légèrement fléchis et fixes', 'Descends derrière la tête jusqu\'à l\'étirement', 'Remonte jusqu\'au-dessus de la poitrine'],
    avoid: ['Plier les coudes pendant le mouvement', 'Cambrer fort en bas'],
  },
  {
    id: 'tirage_vert', name: 'Tirage vertical', place: 'gym', kind: 'comp', muscles: ['dos', 'biceps'], hl: ['torso', 'uarm'],
    base: SEATED, eq: [seat, seatLegs, { t: 'cable', to: [0, 2.3, -0.35] }, { t: 'box', c: [0, 0.72, 0.35], s: [0.4, 0.08, 0.1], col: 'pad' }], yaw: 30,
    a: { lean: -8, arm: { sa: 155 }, leg: { hf: 90, kf: 90 } }, b: { lean: -12, arm: { sa: 40, ef: 135, eh: 'u' }, leg: { hf: 90, kf: 90 } },
    why: 'Même mouvement que la traction, avec une charge réglable : idéal pour finir les séries près de l\'échec.',
    do: ['Cuisses bloquées sous les boudins', 'Tire la barre vers le haut de la poitrine', 'Remonte bras tendus en laissant les épaules s\'étirer'],
    avoid: ['Se pencher très en arrière', 'Tirer derrière la nuque'],
  },
  {
    id: 'row_poulie', name: 'Rowing assis à la poulie', place: 'gym', kind: 'comp', muscles: ['dos', 'biceps'], hl: ['torso', 'uarm'],
    base: { mode: 'fixed', at: [0, 0.42, 0] }, eq: [{ t: 'box', c: [0, 0.35, -0.05], s: [0.32, 0.08, 0.5] }, { t: 'cable', to: [0, 0.45, 1.35] }, { t: 'box', c: [0, 0.2, 0.92], s: [0.5, 0.35, 0.06], col: 'frame' }], yaw: 90,
    a: { lean: 12, arm: { sf: 85, sa: 5 }, leg: { hf: 75, kf: 40 } }, b: { lean: -5, arm: { sf: -15, sa: 8, ef: 100, eh: 'f' }, leg: { hf: 75, kf: 40 } },
    why: 'Épaisseur du milieu du dos (rhomboïdes, trapèzes moyens), complète le tirage vertical.',
    do: ['Buste presque fixe', 'Tire vers le nombril, omoplates serrées', 'Laisse les épaules avancer en fin de retour pour l\'étirement'],
    avoid: ['Grand mouvement de balancier du buste', 'Dos rond'],
  },
  {
    id: 'oiseau', name: 'Oiseau haltères', place: 'both', kind: 'iso', muscles: ['epaules', 'dos'], hl: ['shoulder'],
    eq: [{ t: 'db', axis: 'z' }], yaw: 20, tempo: [1, 0.4, 2, 0.4],
    a: { lean: 70, arm: { sf: 70, ef: 15, eh: 'f' }, leg: { kf: 20 } }, b: { lean: 70, arm: { sa: 85, sf: 0, ef: 15, eh: 'f' }, leg: { kf: 20 } },
    why: 'Arrière d\'épaule : donne de l\'épaisseur de profil et équilibre les épaules face au travail de poussée.',
    do: ['Buste penché, dos plat', 'Écarte les bras, coudes légèrement fléchis', 'Charge légère, mouvement lent'],
    avoid: ['Serrer les omoplates au lieu d\'ouvrir les bras', 'Élan du buste'],
  },
  {
    id: 'face_pull', name: 'Face pull', place: 'gym', kind: 'iso', muscles: ['epaules', 'dos'], hl: ['shoulder'],
    eq: [{ t: 'cable', to: [0, 1.65, 1.1] }], yaw: 60,
    a: { arm: { sf: 95, sa: 5, ef: 5 }, legL: { hf: 15, kf: 10 }, legR: { hf: -10 } }, b: { arm: { sa: 85, sf: 10, ef: 100, eh: 'u' }, legL: { hf: 15, kf: 10 }, legR: { hf: -10 } },
    why: 'Arrière d\'épaule et rotateurs externes. Bon pour la santé des épaules, surtout avec l\'escalade et beaucoup de poussée.',
    do: ['Poulie à hauteur de visage, corde', 'Tire vers le front en écartant les mains', 'Finis coudes hauts, mains au niveau des oreilles'],
    avoid: ['Charge trop lourde qui fait reculer le buste', 'Tirer vers le menton'],
  },
  /* ---------- Bras ---------- */
  {
    id: 'curl_incl', name: 'Curl incliné haltères', place: 'both', kind: 'iso', muscles: ['biceps'], hl: ['uarm'],
    base: { mode: 'fixed', at: [0, 0.55, 0] }, eq: [...incline(-40, [0, 0.55, 0]), { t: 'db', axis: 'x' }], yaw: 70,
    a: { pitch: -40, arm: { sf: -38, ef: 5, eh: 'f' }, leg: { hf: 50, kf: 85 } }, b: { pitch: -40, arm: { sf: -30, ef: 130, eh: 'f' }, leg: { hf: 50, kf: 85 } },
    why: 'Bras en arrière du buste : le biceps travaille étiré, la position qui fait le plus grossir. À la maison, banc relevé ou dos contre un support.',
    do: ['Coudes qui restent derrière le buste', 'Descente complète, bras tendus', 'Monte sans avancer les coudes'],
    avoid: ['Ramener les coudes vers l\'avant', 'Balancer'],
  },
  {
    id: 'curl_marteau', name: 'Curl marteau', place: 'both', kind: 'iso', muscles: ['biceps', 'avantbras'], hl: ['uarm', 'farm'],
    eq: [{ t: 'db', axis: 'z' }], yaw: 70,
    a: { arm: { ef: 5, eh: 'f' } }, b: { arm: { sf: 8, ef: 130, eh: 'f' } },
    why: 'Prise neutre : brachial et avant-bras. Donne de l\'épaisseur au bras et renforce la prise, utile en escalade.',
    do: ['Pouces vers le haut', 'Coudes collés au corps', 'Descente lente'],
    avoid: ['Élan du dos', 'Coudes qui avancent'],
  },
  {
    id: 'curl_bayes', name: 'Curl à la poulie, dos à la poulie', place: 'gym', kind: 'iso', muscles: ['biceps'], hl: ['uarm'],
    eq: [{ t: 'cable', to: [0.2, 0.25, -0.75], side: 'R' }], yaw: 80,
    a: { armR: { sf: -30, ef: 5, eh: 'f' }, legR: { hf: -15 }, legL: { hf: 20, kf: 15 } }, b: { armR: { sf: -22, ef: 130, eh: 'f' }, legR: { hf: -15 }, legL: { hf: 20, kf: 15 } },
    why: 'Comme le curl incliné : le bras reste derrière le corps, le biceps travaille étiré, avec une tension constante.',
    do: ['Un pas en avant, bras tiré vers l\'arrière', 'Coude fixe', 'Étirement complet en bas'],
    avoid: ['Laisser le coude partir vers l\'avant'],
  },
  /* ---------- Jambes ---------- */
  {
    id: 'bulgare', name: 'Squat bulgare', place: 'both', kind: 'comp', muscles: ['quads', 'fessiers'], hl: ['thigh'],
    base: { mode: 'stand', foot: 'L' }, eq: [bench(-0.62, 0.8, 0.12), { t: 'db', axis: 'z' }], yaw: 80,
    a: { lean: 12, legL: { hf: 12, kf: 8 }, legR: { hf: -30, kf: 85, af: 40 } }, b: { lean: 22, legL: { hf: 80, kf: 92 }, legR: { hf: -5, kf: 120, af: 40 } },
    why: 'Le meilleur exercice de jambes à la maison : sur une jambe, tes 20-23 kg pèsent comme une grosse charge à deux jambes.',
    do: ['Pied arrière posé sur le banc, lacets en appui', 'Descends droit, le genou arrière vers le sol', 'Buste un peu penché : plus de fessiers'],
    avoid: ['Pied avant trop près du banc', 'Genou avant qui rentre vers l\'intérieur'],
  },
  {
    id: 'goblet', name: 'Goblet squat', place: 'both', kind: 'comp', muscles: ['quads', 'fessiers'], hl: ['thigh'],
    eq: [{ t: 'db1' }], yaw: 70,
    a: { armL: { sf: 25, sa: -12, ef: 140, eh: 'u' }, armR: { sf: 25, sa: -12, ef: 140, eh: 'u' }, leg: { ha: 12 } },
    b: { lean: 30, armL: { sf: 30, sa: -12, ef: 140, eh: 'u' }, armR: { sf: 30, sa: -12, ef: 140, eh: 'u' }, leg: { hf: 100, kf: 115, ha: 18 } },
    why: 'Squat avec l\'haltère contre la poitrine : buste droit, technique facile, bon en fin de séance jambes.',
    do: ['Haltère tenu contre le sternum', 'Descends entre les talons, cuisses sous la parallèle si possible', 'Genoux dans l\'axe des pieds'],
    avoid: ['Talons qui décollent', 'Dos qui s\'arrondit en bas'],
  },
  {
    id: 'squat', name: 'Squat barre', place: 'gym', kind: 'comp', muscles: ['quads', 'fessiers'], hl: ['thigh'],
    eq: [{ t: 'bb' }], yaw: 70,
    a: { arm: { sa: 70, sf: -15, ef: 125, eh: 'u' }, leg: { ha: 10 } }, b: { lean: 38, arm: { sa: 70, sf: -15, ef: 125, eh: 'u' }, leg: { hf: 100, kf: 110, ha: 14 } },
    why: 'Le mouvement de base pour les cuisses et les fessiers, facile à charger progressivement.',
    do: ['Barre sur le haut du dos, gainage avant de descendre', 'Descends au moins à la parallèle', 'Genoux dans l\'axe des pieds'],
    avoid: ['Dos qui s\'arrondit', 'Genoux qui rentrent', 'Talons qui décollent'],
  },
  {
    id: 'presse', name: 'Presse à cuisses', place: 'gym', kind: 'comp', muscles: ['quads', 'fessiers'], hl: ['thigh'],
    base: { mode: 'fixed', at: [0, 0.55, 0] }, eq: [...incline(-55, [0, 0.55, 0]), { t: 'feetPlate', pitch: -35 }], yaw: 80,
    a: { pitch: -55, leg: { hf: 140, kf: 115, ha: 10 } }, b: { pitch: -55, leg: { hf: 100, kf: 10, ha: 10 } },
    why: 'Beaucoup de travail des cuisses avec peu de fatigue pour le dos. Complète le squat.',
    do: ['Pieds à largeur de hanches au milieu du plateau', 'Descends tant que le bas du dos reste collé', 'Ne verrouille pas les genoux en haut'],
    avoid: ['Bassin qui décolle en bas', 'Genoux qui rentrent'],
  },
  {
    id: 'rdl', name: 'Soulevé de terre roumain haltères', place: 'both', kind: 'comp', muscles: ['ischios', 'fessiers', 'dos'], hl: ['thigh', 'torso'],
    eq: [{ t: 'db', axis: 'x' }], yaw: 85,
    a: { lean: 0, leg: { kf: 6 } }, b: { lean: 78, arm: { sf: 78 }, leg: { kf: 20 } },
    why: 'Ischios et fessiers en étirement, sans la fatigue du soulevé de terre classique. Pour l\'esthétique, c\'est la version à garder.',
    do: ['Pousse les fesses vers l\'arrière, genoux à peine fléchis', 'Haltères qui frôlent les cuisses', 'Descends jusqu\'à sentir l\'étirement des ischios, dos plat'],
    avoid: ['Dos rond', 'Plier les genoux : ça devient un squat', 'Descendre plus bas que ce que ton dos plat permet'],
  },
  {
    id: 'rdl_barre', name: 'Soulevé de terre roumain barre', place: 'gym', kind: 'comp', muscles: ['ischios', 'fessiers', 'dos'], hl: ['thigh', 'torso'],
    eq: [{ t: 'bb' }], yaw: 85,
    a: { lean: 0, arm: { sa: 8 }, leg: { kf: 6 } }, b: { lean: 78, arm: { sf: 78, sa: 8 }, leg: { kf: 20 } },
    why: 'Même mouvement qu\'aux haltères, plus facile à charger lourd.',
    do: ['Barre collée aux cuisses', 'Hanches vers l\'arrière', 'Dos plat du début à la fin'],
    avoid: ['Dos rond', 'Barre qui s\'éloigne des jambes'],
  },
  {
    id: 'sdt', name: 'Soulevé de terre classique', place: 'gym', kind: 'comp', noProg: true, muscles: ['dos', 'fessiers', 'ischios'], hl: ['torso', 'thigh'],
    eq: [{ t: 'bb' }], yaw: 85,
    a: { lean: 55, arm: { sf: 55, sa: 8 }, leg: { hf: 45, kf: 60 } }, b: { lean: 0, arm: { sa: 8 }, leg: { kf: 0 } },
    why: 'Mouvement de force (force athlétique). Pour l\'esthétique, il n\'est pas indispensable : le roumain travaille mieux les ischios en étirement avec moins de fatigue. Garde-le si tu aimes le mouvement ou en mode force.',
    do: ['Barre au-dessus du milieu du pied', 'Dos plat, poitrine sortie, gainage fort', 'Pousse le sol avec les jambes'],
    avoid: ['Dos rond', 'Tirer avec les bras', 'Hyper-extension en haut'],
  },
  {
    id: 'hip_thrust', name: 'Hip thrust', place: 'both', kind: 'comp', muscles: ['fessiers', 'ischios'], hl: ['thigh', 'torso'],
    base: { mode: 'chest', at: [0, 0.5, -0.35] }, eq: [{ t: 'box', c: [0, 0.4, -0.45], s: [1.1, 0.08, 0.3] }, { t: 'box', c: [0, 0.18, -0.45], s: [0.08, 0.36, 0.08], col: 'frame' }, { t: 'pelvisDb' }], yaw: 80,
    a: { pitch: -50, arm: { sa: 30 }, leg: { hf: 50, kf: 85 } }, b: { pitch: -88, arm: { sa: 30 }, leg: { hf: 0, kf: 90 } },
    why: 'Les fessiers travaillent le plus là où les hanches sont tendues, à l\'inverse du squat. Tes haltères posés sur les hanches suffisent.',
    do: ['Haut du dos appuyé sur le bord du banc', 'Pousse dans les talons jusqu\'à aligner épaules, hanches, genoux', 'Menton rentré, bassin en rétroversion en haut'],
    avoid: ['Cambrer le bas du dos en haut', 'Pieds trop loin : ce sont les ischios qui prennent'],
  },
  {
    id: 'leg_curl', name: 'Leg curl assis', place: 'gym', kind: 'iso', muscles: ['ischios'], hl: ['thigh'],
    base: SEATED, eq: [{ t: 'box', c: [0, 0.48, 0.05], s: [0.4, 0.08, 0.5] }, { t: 'box', c: [0, 0.64, 0.25], s: [0.4, 0.06, 0.12], col: 'pad' }], yaw: 80,
    a: { lean: -10, leg: { hf: 85, kf: 5 } }, b: { lean: -10, leg: { hf: 85, kf: 100 } },
    why: 'Assis, les ischios sont plus étirés qu\'allongé : nettement plus de gain (Maeo 2021).',
    do: ['Genoux alignés avec l\'axe de la machine', 'Buste penché vers l\'avant pour plus d\'étirement', 'Retour lent'],
    avoid: ['Bassin qui décolle', 'Mouvement sec'],
  },
  {
    id: 'leg_ext', name: 'Leg extension', place: 'gym', kind: 'iso', muscles: ['quads'], hl: ['thigh'],
    base: SEATED, eq: [{ t: 'box', c: [0, 0.48, -0.05], s: [0.4, 0.08, 0.5] }, ...incline(-12, [0, 0.56, -0.12]).slice(0, 1)], yaw: 80,
    a: { lean: -12, leg: { hf: 90, kf: 95 } }, b: { lean: -12, leg: { hf: 90, kf: 5 } },
    why: 'Isole les quadriceps, en particulier le droit fémoral que le squat travaille peu.',
    do: ['Dos contre le dossier', 'Monte jusqu\'à jambes presque tendues, tiens 1 s', 'Descente lente'],
    avoid: ['Lancer la charge', 'Soulever les fesses'],
  },
  {
    id: 'mollets', name: 'Mollets debout', place: 'both', kind: 'iso', muscles: ['mollets'], hl: ['shin'],
    eq: [{ t: 'box', c: [0, 0.05, 0.12], s: [0.6, 0.1, 0.22], col: 'frame' }, { t: 'db', axis: 'z' }], yaw: 85, tempo: [1, 1, 2, 1],
    a: { leg: { af: -15 } }, b: { leg: { af: 30 } },
    why: 'Les mollets réagissent surtout à l\'amplitude : talon bien en dessous de la marche, pause en bas.',
    do: ['Avant du pied sur une marche', 'Descends le talon au maximum, pause 1 s', 'Monte sur la pointe, tiens 1 s'],
    avoid: ['Rebondir', 'Plier les genoux'],
  },
  /* ---------- Abdos ---------- */
  {
    id: 'releve_jambes', name: 'Relevé de jambes suspendu', place: 'both', kind: 'core', muscles: ['abdos'], hl: ['torso', 'thigh'],
    base: { mode: 'hang' }, eq: [{ t: 'pullup' }], yaw: 80,
    a: { arm: { sa: 160 }, leg: { kf: 10 } }, b: { arm: { sa: 160 }, leg: { hf: 100, kf: 15 } },
    why: 'Le plus efficace des abdos sans machine. Utilise la barre de traction.',
    do: ['Enroule le bassin en haut, pas seulement les jambes', 'Pas d\'élan', 'Genoux pliés si c\'est trop dur'],
    avoid: ['Se balancer', 'Monter les jambes sans enrouler le bassin'],
  },
  {
    id: 'crunch', name: 'Crunch', place: 'both', kind: 'core', muscles: ['abdos'], hl: ['torso'],
    base: { mode: 'floor' }, yaw: 90,
    a: { pitch: -90, arm: { sf: 160, ef: 140, eh: 'u', sa: 40 }, leg: { hf: 55, kf: 100 } }, b: { pitch: -90, lean: 32, arm: { sf: 160, ef: 140, eh: 'u', sa: 40 }, leg: { hf: 55, kf: 100 } },
    why: 'Enroulement du buste : la fonction principale du grand droit. Lest possible avec un haltère sur la poitrine.',
    do: ['Enroule la colonne, vertèbre par vertèbre', 'Expire en montant', 'Bas du dos au sol'],
    avoid: ['Tirer sur la nuque avec les mains', 'Monter le buste droit sans enrouler'],
  },
  {
    id: 'gainage', name: 'Gainage', place: 'both', kind: 'core', time: 45, muscles: ['abdos'], hl: ['torso'],
    base: { mode: 'floor' }, yaw: 80, tempo: [2, 1, 2, 1],
    a: { pitch: 84, arm: { sf: 84, ef: 88, eh: 'u', sa: 5 } }, b: { pitch: 85, lean: -2, arm: { sf: 85, ef: 90, eh: 'u', sa: 5 } },
    why: 'Stabilité du tronc. Utile, mais le crunch et le relevé de jambes font plus pour le volume des abdos.',
    do: ['Ligne droite des épaules aux talons', 'Serre les fessiers et rentre le ventre', 'Respire normalement'],
    avoid: ['Fesses en l\'air', 'Bassin qui tombe'],
  },
];

export const EX = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

// Programmes : ordre justifié (Simão 2012 : le plus lourd et le plus technique d'abord, quand tu es frais).
export const PROGRAMS = {
  home: [
    { id: 'hA', name: 'Haut · poussée', tag: 'Pecs, épaules, triceps', items: [
      ['dc_halt', 'En premier : le plus lourd et le plus technique, quand tu es frais.'],
      ['dips', 'Les pecs et triceps sont chauds : les dips prolongent le travail au poids du corps.'],
      ['dev_mil', 'Épaules ensuite : les triceps sont déjà sollicités, donc avant de les isoler.'],
      ['elev_lat', 'Isolation du deltoïde latéral, que les développés touchent peu.'],
      ['ext_tri_tete', 'Triceps en dernier : isolés quand les gros mouvements sont faits.'],
      ['pompes', 'Finition au poids du corps, jusqu\'à 1 ou 2 répétitions de l\'échec.'],
    ] },
    { id: 'hB', name: 'Bas du corps + abdos', tag: 'Cuisses, fessiers, abdos', items: [
      ['bulgare', 'Le plus exigeant en premier, jambes fraîches.'],
      ['rdl', 'Ischios et fessiers en étirement, après le travail des quadriceps.'],
      ['hip_thrust', 'Fessiers hanches tendues : complète le roumain.'],
      ['goblet', 'Volume pour les quadriceps quand la charge du bulgare est épuisée.'],
      ['mollets', 'Petit muscle, isolé en fin de séance.'],
      ['releve_jambes', 'Abdos en fin de séance : un tronc fatigué plus tôt gênerait les jambes.'],
      ['gainage', 'Pour finir, sans charge.'],
    ] },
    { id: 'hC', name: 'Haut · tirage', tag: 'Dos, épaules, biceps', items: [
      ['tractions', 'Le gros mouvement de dos en premier, quand tu peux faire le plus de répétitions.'],
      ['row_halt', 'Épaisseur du dos, appuyé : le bas du dos n\'est pas sollicité après les tractions.'],
      ['pullover', 'Grand dorsal étiré, ce que les tractions ne font pas.'],
      ['oiseau', 'Arrière d\'épaule, avant les bras.'],
      ['elev_lat', 'Deuxième séance de la semaine pour les épaules latérales (2 fois par semaine, Schoenfeld 2016).'],
      ['curl_incl', 'Biceps étirés, en premier parmi les bras.'],
      ['curl_marteau', 'Brachial et avant-bras pour finir, utile pour la prise en escalade.'],
    ] },
  ],
  gym: [
    { id: 'gA', name: 'Haut · poussée', tag: 'Pecs, épaules, triceps', items: [
      ['dc_incl', 'Haut des pecs en premier : la partie la plus en retard chez la plupart des gens.'],
      ['dc_barre', 'Développé lourd, pecs déjà chauds.'],
      ['ecarte_poulie', 'Isolation des pecs après les développés.'],
      ['dev_mil', 'Épaules avant de fatiguer les triceps en isolation.'],
      ['elev_lat_poulie', 'Deltoïde latéral avec tension constante.'],
      ['ext_tri_poulie', 'Triceps étirés en dernier.'],
    ] },
    { id: 'gB', name: 'Bas du corps', tag: 'Cuisses, fessiers, abdos', items: [
      ['squat', 'Le plus lourd et le plus technique en premier.'],
      ['rdl_barre', 'Ischios en étirement pendant que le dos est encore frais.'],
      ['presse', 'Volume pour les cuisses sans charger le dos.'],
      ['leg_curl', 'Ischios en isolation, position assise (Maeo 2021).'],
      ['leg_ext', 'Quadriceps en isolation pour finir les cuisses.'],
      ['mollets', 'Petit muscle en fin de séance.'],
      ['releve_jambes', 'Abdos pour finir.'],
    ] },
    { id: 'gC', name: 'Haut · tirage', tag: 'Dos, épaules, biceps', items: [
      ['tirage_vert', 'Largeur du dos en premier.'],
      ['row_poulie', 'Épaisseur du milieu du dos.'],
      ['row_halt', 'Un bras à la fois pour corriger les déséquilibres.'],
      ['face_pull', 'Arrière d\'épaule et santé des épaules.'],
      ['curl_bayes', 'Biceps étirés.'],
      ['curl_marteau', 'Avant-bras et prise, utile pour l\'escalade.'],
    ] },
  ],
};
export const PROG = Object.fromEntries([...PROGRAMS.home, ...PROGRAMS.gym].map(p => [p.id, p]));

// Séries, répétitions et repos selon le type d'exercice, l'orientation (esthétique ou force) et le niveau.
// Hypertrophie : 6 à 30 répétitions proches de l'échec se valent (Schoenfeld 2021), repos de 2 à 3 min sur les gros mouvements
// (Schoenfeld 2016), 1 à 3 répétitions de l'échec (Refalo 2023). Force : 3 à 6 répétitions lourdes, repos plus longs.
export function prescription(ex, { focus = 'hyper', level = 'mid', goal = 'muscle', place = 'home' } = {}) {
  const force = focus === 'force' && ex.kind === 'comp';
  let sets = ex.kind === 'comp' ? (level === 'beg' ? 3 : 4) : 3;
  if (level === 'adv' && ex.kind !== 'core') sets++;
  if (ex.kind === 'core') sets = 3;
  const reps = ex.time ? [30, 60] : force ? [3, 6] : ex.kind === 'comp' ? (place === 'home' && ex.eq?.some(e => /db/.test(e.t)) ? [8, 15] : [6, 12]) : ex.kind === 'core' ? [10, 15] : [10, 20];
  const rest = force ? 210 : ex.kind === 'comp' ? 150 : ex.kind === 'core' ? 60 : 75;
  const note = goal === 'cut' ? 'En sèche, garde les charges et le nombre de séries : c\'est ce signal qui protège le muscle (Helms 2014).'
    : goal === 'bulk' || goal === 'muscle' ? 'En prise de masse, ajoute une répétition ou un peu de charge dès que tu atteins le haut de la fourchette.'
    : 'Au maintien, la même séance entretient et peut encore faire progresser.';
  return { sets, reps, rest, note, rir: force ? '2 à 3 répétitions en réserve' : '1 à 2 répétitions en réserve' };
}

// Autres sports, avec leur dépense en MET (Compendium des activités physiques, Ainsworth 2011 et Herrmann 2024).
export const SPORTS = [
  ['lift', 'Musculation', 3.5], ['climb', 'Escalade', 5.8], ['run', 'Course à pied (8 km/h)', 8.3], ['bike', 'Vélo', 7.5],
  ['swim', 'Natation (crawl modéré)', 5.8], ['walk', 'Marche', 3.5], ['hike', 'Randonnée', 5.3], ['foot', 'Football', 7.0],
  ['basket', 'Basket', 6.5], ['tennis', 'Tennis', 7.3], ['bad', 'Badminton', 5.5], ['box', 'Boxe (sac)', 5.5],
  ['mma', 'Arts martiaux', 10.3], ['row', 'Rameur', 7.0], ['circuit', 'Circuit training, CrossFit', 8.0], ['rope', 'Corde à sauter', 11.8],
  ['yoga', 'Yoga', 2.5], ['pilates', 'Pilates', 3.0], ['stretch', 'Étirements, mobilité', 2.3], ['ski', 'Ski alpin', 5.3],
  ['surf', 'Surf', 3.0], ['rugby', 'Rugby (loisir)', 6.3], ['volley', 'Volley-ball (loisir)', 3.0],
];
export const SPORT = Object.fromEntries(SPORTS.map(([k, n, met]) => [k, { k, n, met }]));
