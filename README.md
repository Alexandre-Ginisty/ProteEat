# ProteEat

Prends ton plat en photo. ProteEat trouve les aliments, mesure les portions et calcule protéines, calories, glucides, lipides et fibres. Les valeurs viennent de la table officielle Ciqual 2025 de l'ANSES.

Appli gratuite, sans compte, sans serveur. Tes données restent sur ton téléphone.

## Télécharger

Dernière version : [page des releases](https://github.com/Alexandre-Ginisty/ProteEat/releases/latest).

L'appli n'est pas sur les stores. Ton téléphone va prévenir qu'elle vient d'une source inconnue. C'est normal.

### Android

1. Sur le téléphone, ouvre la page des releases et télécharge `ProteEat-x.y.z.apk`.
2. Ouvre le fichier. Android demande d'autoriser l'installation depuis le navigateur : accepte.
3. Installe, puis ouvre ProteEat.

Pour mettre à jour, installe le nouvel APK par-dessus. Tes données sont gardées.

### iPhone

Apple n'installe que des applis signées. Sans compte développeur payant, il faut signer l'appli avec ton identifiant Apple depuis un ordinateur :

1. Télécharge `ProteEat-x.y.z-unsigned.ipa` sur ton ordinateur.
2. Installe [Sideloadly](https://sideloadly.io) (Mac ou Windows) et branche ton iPhone.
3. Glisse le fichier `.ipa` dans Sideloadly, entre ton identifiant Apple, clique sur Start.
4. Sur l'iPhone : Réglages, Confidentialité et sécurité, Mode développeur, active-le et redémarre.
5. Réglages, Général, VPN et gestion de l'appareil : fais confiance à ton identifiant Apple.

Avec un identifiant Apple gratuit, la signature dure 7 jours. Refais l'étape 3 pour la prolonger. Tes données sont gardées.

## Premier lancement

1. Crée une clé gratuite sur [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Dans ProteEat, Paramètres (roue en haut) : colle la clé (une seule fois). Puis Profil (rond en haut) : sexe, âge, taille, poids, activité et objectif.

## Ce que fait l'appli

- **Photo d'un plat.** Gemini repère l'assiette et les couverts pour l'échelle, puis estime chaque portion (surface, épaisseur, densité), avec une fourchette basse et haute. Il ajoute l'huile ou la sauce qu'on ne voit pas. Chaque aliment est ensuite relié à la table Ciqual.
- **Correction.** Tu changes un nom ou des grammes, tu ajoutes une remarque (« c'est du tofu »), et l'IA refait le calcul à partir de tes corrections.
- **Objectifs.** Calculés à partir de ton profil avec des sources scientifiques (Mifflin-St Jeor, ISSN, EFSA, OMS), listées dans l'appli.
- **Journal.** Protéines, calories, macros, fibres, eau par verre (petit, moyen, grand), note de chaque repas.
- **Stats.** Historique sur 7, 30 ou 90 jours, calendrier des jours réussis, courbe de poids lissée, protéines par repas.
- **Scanner.** Code-barres d'un produit : note sur 100, additifs et leur niveau de risque (EFSA, ANSES, CIRC), allergènes, meilleures alternatives. Données Open Food Facts.
- **IA.** Bilan de la journée, idées de repas selon ce qu'il te reste et ce que tu as chez toi, saisie d'un repas par texte.
- **Entraînement.** Planning de la semaine (muscu, escalade et 20 autres sports), programmes maison (banc, barre de traction, barre de dips, haltères) et salle, plus de 30 exercices avec un mannequin 3D animé, les points à faire et à éviter, les séries, répétitions et repos selon ton objectif. Séance guidée (un exercice à la fois, repos minuté) ou libre (tu coches tes séries), chronomètre qui continue même si l'appli est fermée, historique, records et volume par muscle.
- **Objectifs.** Sèche, maintien, prise de masse légère ou intensive : calories, protéines et rythme de poids visé changent avec le mode. Orientation esthétique ou force pour l'entraînement.

## Quota gratuit de Gemini

L'appli essaie plusieurs modèles dans l'ordre et passe au suivant quand l'un est saturé ou à court de quota. Environ 20 analyses par jour et par modèle Flash, et environ 500 en Flash-Lite. Les Paramètres affichent ce qu'il reste.

## Code

HTML, CSS et JavaScript sans framework dans `www/`, emballés en applis Android et iOS par [Capacitor](https://capacitorjs.com). GitHub Actions compile l'APK et l'IPA à chaque tag `v*`.

```sh
node tests/nutrition.test.mjs          # tests des calculs
cd www && python3 -m http.server 8765  # version navigateur pour développer
```
