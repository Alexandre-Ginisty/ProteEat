# ProteEat

Prends ton plat en photo. ProteEat liste les aliments, estime leur poids et calcule calories, protéines, glucides et lipides.

L'appli est une page web qu'on installe sur l'écran d'accueil de l'iPhone. Il n'y a pas d'App Store, pas de compte Apple Developer et pas d'abonnement.

## Pourquoi

Les applis de suivi nutritionnel avec reconnaissance photo sont presque toutes payantes. Pour 2 à 4 repas par jour, le quota gratuit de l'API Gemini de Google suffit. ProteEat appelle donc Gemini directement depuis le téléphone, avec ta propre clé.

## Installer

1. Crée une clé gratuite sur [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Sur l'iPhone, ouvre l'appli dans Safari : https://alexandre-ginisty.github.io/ProteEat/
3. Appuie sur Partager, puis « Sur l'écran d'accueil ».
4. Ouvre ProteEat, colle ta clé dans les réglages et règle ton objectif de protéines.

## Utiliser

- Appuie sur l'appareil photo et prends ton plat.
- Gemini renvoie chaque aliment avec son poids en grammes et ses valeurs pour 100 g.
- Corrige ce qui est faux. Quand tu changes les grammes, les totaux se recalculent. Tu peux retirer ou ajouter un aliment.
- Si Gemini s'est trompé d'aliment, écris une précision (« c'est du tofu, pas du poulet ») et relance l'analyse.
- Ajoute le repas au journal. L'accueil montre les totaux du jour et la progression vers ton objectif de protéines.

## Quota gratuit

L'appli essaie plusieurs modèles Gemini dans l'ordre. Si l'un est saturé ou a épuisé son quota du jour, elle passe au suivant. Chaque modèle Flash donne environ 20 analyses gratuites par jour, et les modèles Flash-Lite environ 500. La liste se modifie dans les réglages.

## Vie privée

Il n'y a pas de serveur. La clé API, les objectifs et les repas restent dans le stockage de Safari sur ton téléphone. Les photos ne partent que vers l'API Gemini, au moment de l'analyse.

Si tu effaces les données du site dans Safari, tu perds ton historique. Le bouton « Exporter » des réglages enregistre un fichier JSON de sauvegarde.

## Code

Le code tient dans `index.html` : HTML, CSS et JavaScript, sans dépendance ni étape de build. Pour le lancer en local :

```sh
python3 -m http.server 8765
```
