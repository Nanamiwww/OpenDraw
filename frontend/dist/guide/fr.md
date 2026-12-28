# OpenDraw 2.0.0 · Guide illustré

## Démarrage et espace de travail

<a id="guide-01"></a>

### Premier dessin

Utilisez Windows 10/11 x64 et Microsoft Edge WebView2. Décompressez tout le dossier et lancez `OpenDraw.exe`. Les associations peuvent attendre. Les clients IA utilisent l’édition MCP. Les orbitales locales nécessitent `OpenDraw-3D` et `OpenDraw-xTB`.

![① Structure　② Outils　③ Espace de nomenclature　④ Propriétés　⑤ Style du document　⑥ ±](figs/fr/overview.webp)

Ouvrez `aspirin.chemdoc` avec `Ctrl+O`. Appuyez sur `V` et double-cliquez sur une liaison pour sélectionner la molécule. Comparez les noms chinois et anglais en ③, puis vérifiez la formule C₉H₈O₄ en ④. Enregistrez une copie de travail avec `Ctrl+Shift+S`.

#### Parcours par tâche

- [Flèches et conditions](#guide-17) → [Voies de synthèse](#guide-62) → [Styles de revues](#guide-22) → [Exporter une figure](#guide-34)
- [Crochets, orbitales et formes](#guide-60) → [Couleur, groupes et taille](#guide-61)
- [Comparer les deux noms](#guide-24) → [Fiches et champs](#guide-31) → [Échanger des structures](#guide-35)
- [Recherche de sous-structures](#guide-43) → [Squelette commun et groupes R](#guide-45) → [Équilibrage et rendement](#guide-47)
- [Prédire les déplacements RMN](#guide-49) → [Mesurer et exporter les pics](#guide-50) → [Profil isotopique](#guide-52)
- [Connecter un client MCP](#guide-39) → [Nommage par lot](#guide-40)

- **Démarrage et espace de travail**　[Personnaliser l’espace de travail](#guide-89)
- **Importation et bibliothèques locales**　[Extraire la structure d’une image](#guide-75) · [Bibliothèque locale de composés](#guide-76) · [Bibliothèque locale de réactions](#guide-99)
- **Dessin et édition des structures**　[Motifs de répétition](#guide-79) · [Édition fine](#guide-91) · [Chiralité axiale, hélicoïdale et planaire](#guide-92) · [Conception de polymères](#guide-94)
- **Texte, mise en page et styles**　[Incliner une structure sur la page](#guide-55) · [Disposer les structures en grille](#guide-56) · [Gérer les repères](#guide-78) · [Variantes de disposition](#guide-90) · [Uniformiser le style](#guide-93)
- **Nomenclature chimique**　[Indices de position et groupes](#guide-77)
- **Propriétés, fiches et séries**　[Calculer selon les proportions](#guide-64) · [Tableau des substituants](#guide-65) · [Aligner et comparer les squelettes](#guide-66) · [Fiches des composés](#guide-70) · [Énumération et filtrage](#guide-80) · [Différences de structure](#guide-95) · [Données atomiques](#guide-96) · [Séries de composés](#guide-97) · [Exporter les figures et tableaux d’une série](#guide-98)
- **Réactions, voies et stœchiométrie**　[Vérifier la voie de réaction](#guide-67) · [Quantités par étape](#guide-81) · [Répartition et comparaison de voies](#guide-100)
- **RMN et spectrométrie de masse**　[Spectres mesurés](#guide-71) · [Simulation au premier ordre](#guide-72) · [Simulation de spin](#guide-84) · [Comparer les spectres RMN](#guide-101)
- **Propriétés en solution et photophysique**　[Dissociation et partage](#guide-73) · [Émission et chromaticité](#guide-85) · [Ajustement des durées de vie](#guide-86) · [Rendement quantique relatif](#guide-87) · [Stern–Volmer](#guide-88) · [Prédire le pKₐ, le log S et la structure fine isotopique](#guide-102) · [Associer les spectres](#guide-103)
- **Conformères 3D et chimie numérique**　[Conformères 3D](#guide-74) · [Orbitales moléculaires](#guide-83) · [Gaussian et ORCA](#guide-104)
- **Exportation, Office et MCP**　[Exporter en ZIP](#guide-68) · [Historique local](#guide-69) · [Comparer après relecture](#guide-82) · [Enregistrer une copie compatible](#guide-105)

> [!TIP]
> Rouvrez ce guide avec **Aide → Guide illustré…**. Utilisez la recherche et cliquez sur une figure pour l’agrandir. Voir aussi [Onglets, langue et apparence](#guide-53) et [Mises à jour](#guide-54).

<a id="guide-02"></a>

### Dessiner l’anisole

Créez un dessin avec `Ctrl+N`. Tracez d’abord une liaison, puis remplacez son extrémité libre par un groupe méthoxy.

1. Placez le pointeur dans une zone vide, appuyez sur `B` et cliquez pour placer le benzène. Vérifiez les trois doubles liaisons alternées du cycle à six chaînons.
2. Revenez dans le vide et appuyez sur `1` pour une liaison simple. Cliquez sur un sommet à droite du cycle pour prolonger une liaison vers l’extérieur.

![① B → 1　② Enter → OMe](figs/anisole.webp)

![COc1ccccc1](figs/anisole2.webp)
3. Pointez l’**extrémité libre** et tapez `Enter` → `OMe` → `Enter`. Le méthyle doit être relié au cycle par l’oxygène. Si OMe remplace un atome du cycle, annulez avec `Ctrl+Z` et recommencez à l’extérieur.
4. Appuyez sur `V` et double-cliquez sur une liaison du cycle. Vérifiez C₇H₈O à droite. **Structure → Groupes abrégés → Développer les abréviations** révèle la liaison O–C. Rétablissez l’abréviation avec `Ctrl+Z`.

> [!TIP]
> Si `B` donne Br, le pointeur était sur un atome. Annulez et placez-le dans le vide.

#### Vérifier le nom chinois

Sélectionnez toute la molécule, faites un clic droit dans le vide du cadre et choisissez **Générer le nom chinois**. Vérifiez **甲氧基苯** (méthoxybenzène) sous la structure et `COc1ccccc1` dans **Chimie**.

<a id="guide-03"></a>

### Nommer une sélection

![① Générer le nom chinois　② Générer le nom anglais　③ Autres modes de nomenclature　④ Espace de nomenclature](figs/fr/context.webp)

1. Appuyez sur `V`. Double-cliquez sur une liaison ou encadrez la structure. Faites un clic droit **dans une zone vide de la sélection**. Sur la liaison, vous ouvririez le menu d’édition de cette liaison.
2. Choisissez ① **Générer le nom chinois** / ② **Générer le nom anglais**. Le nom apparaît sous la structure. Pour avoir les deux noms, sélectionnez de nouveau la structure et lancez l’autre commande.
3. Pour comparer les noms avant insertion, appuyez sur `Ctrl+K`. Sans sélection, l’analyse porte sur tout le dessin.

#### Consulter un nom spécialisé

- Sélectionnez un seul composant chargé complet, puis ③ **Autres modes de nomenclature → Afficher les noms des ions…**. Pour un ion complexe, incluez tous les ligands liés au centre.
- Pour une structure biochimique prise en charge, choisissez **Autres modes de nomenclature → Afficher les noms biochimiques…**, puis **Copier le nom chinois** / **Copier le nom anglais**. Pour l’insérer, changez de méthode de nomenclature en ④. Voir [Sucres, peptides et nucléosides](#guide-27) et [Nom manquant](#guide-28).

> [!TIP]
> Toutes ces commandes figurent aussi dans **Structure**. Pour nommer un sel, regroupez le composant principal et les contre-ions dans une fiche et vérifiez les charges et les proportions. Voir [Sels et groupes](#guide-32).

<a id="guide-04"></a>

### Fichiers et onglets

![① Ouvrir…　② Historique et récupération　③ Importer　④ Bibliothèque locale　⑤ Exporter…　⑥ Préférences…](figs/fr/file.webp)

1. Appuyez sur `Ctrl+O` et maintenez Ctrl pour sélectionner `aspirin.chemdoc` et `figure-text.chemdoc`. Chaque fichier s’ouvre dans un onglet distinct.
2. Dans `figure-text`, utilisez `Ctrl+Shift+S` pour enregistrer `route-practice.chemdoc`. Survolez l’onglet pour vérifier le chemin complet. `Ctrl+S` enregistre désormais dans ce fichier.
3. Modifiez le texte. Un point apparaît jusqu’à l’enregistrement par `Ctrl+S`. Avancez avec `Ctrl+Tab` et revenez avec `Ctrl+Shift+Tab`. Chaque onglet conserve sélection, vue et historique.

| Action | Marche à suivre |
| --- | --- |
| Nouveau | `Ctrl+N` ou +. Dans la barre d’onglets, utilisez ←/→ pour naviguer et Home/End pour atteindre les extrémités. Jusqu’à 32 onglets par fenêtre standard. |
| Ctrl+Shift+L | Recherchez un fichier. Faites glisser les onglets pour les réorganiser. Voir [Onglets, langue et apparence](#guide-53). |
| Fichier → Fichiers récents | Huit fichiers. Les onglets ouverts gardent les modifications. Lecture seule. Ctrl+S peut demander une destination. « Effacer la liste des fichiers récents et les autorisations de lecture antérieures » conserve les fichiers sur le disque. |
| Déposer des fichiers | Déposez-les dans une fenêtre standard pour les ouvrir séparément. |
| Fichier → Importer → Importer sur le canevas… | Activez d’abord l’onglet cible. Le contenu inséré reste sélectionné pour le déplacer. Annulez avec `Ctrl+Z`. |
| Fermer l’onglet | ×, clic du milieu ou `Ctrl+W`. Delete fonctionne sur l’onglet actif au clavier. Après le dernier, le dessin reste vide. |
| Fichier → Quitter | La fermeture demande confirmation pour chaque onglet modifié. En cas d’annulation ou d’échec, la fenêtre reste ouverte. |

`Ctrl+S` enregistre seulement l’onglet actif. Après ouverture de MOL, SDF ou SMILES, indiquez le chemin au premier enregistrement. Même après exportation par `Ctrl+E`, gardez le `.chemdoc` avec structures, styles, textes, flèches, fiches et contrôles d’importation.

Si le fichier sur disque a changé ou disparu, utilisez **Enregistrer une copie**, changez le nom et comparez les versions. Le fichier source d’un autre onglet est protégé.

<a id="guide-05"></a>

### Récupération et applications par défaut

1. Si WebView2 se ferme de façon inattendue, cliquez sur **Réessayer** pour relancer OpenDraw. Dans une fenêtre de dessin ordinaire, choisissez **Fichier → Historique et récupération → Récupérer les dessins non enregistrés…** ou cliquez sur **Afficher…** dans le message de démarrage.
2. Repérez la copie par l’heure, la vignette et le nombre d’atomes, de textes et de flèches. **Fermé sans enregistrer** inclut les dessins abandonnés volontairement. Si **Peut être ouvert dans une autre fenêtre** apparaît, vérifiez d’abord la fenêtre d’origine.
3. **Restaurer** ouvre une copie non enregistrée dans un nouvel onglet. Vérifiez les dernières modifications et enregistrez sous un autre nom avec `Ctrl+Shift+S`. Pour un objet Office, contrôlez aussi le dernier contenu transmis à Word ou PowerPoint.
4. Après vérification, **Supprimer** supprime une sauvegarde. **Supprimer les autres sauvegardes** indique le nombre de copies et, après confirmation, supprime toutes celles qui ne sont pas en cours d’utilisation.

Chaque modification actualise la sauvegarde locale. Une nouvelle copie commence après environ 10 minutes de travail supplémentaires. La durée habituelle est de 30 jours, avec 20 copies au total et 6 par session et par document. Les copies actives sont protégées. L’enregistrement efface la sauvegarde automatique correspondante. Les dernières modifications peuvent manquer après un incident. En cas d’échec, enregistrez aussitôt un nouveau fichier natif et vérifiez-le. Si l’espace manque, la copie précédente est conservée sans les dernières modifications.

#### Définir les applications par défaut

![① Format　② Définir les applications par défaut　③ Revérifier](figs/fr/files.webp)

Dans **Fichier → Préférences… → Applications par défaut…**, `.chemdoc` est présélectionné. Vous pouvez ajouter MOL (`.mol`), SDF (`.sdf`, `.sd`), SMILES (`.smi`, `.smiles`). Cliquez sur **Définir les applications par défaut**. Si les paramètres de Windows s’ouvrent, choisissez OpenDraw. De retour, cliquez sur **Revérifier** et cherchez **S’ouvre avec cette application** à chaque ligne.

Sous **OpenDraw absent de la liste ?**, l’inscription pour tous exige les droits d’administrateur du compte connecté et un dossier local protégé pour OpenDraw. Confirmez l’application par défaut dans Windows. Vous pouvez fermer le message initial. Le double-clic Office se règle séparément dans [Modifier dans Word ou PowerPoint](#guide-37).

<a id="guide-53"></a>

### Onglets, langue et apparence

![Chercher un fichier ouvert](figs/fr/switcher.webp)

![Langue de l’interface](figs/fr/languages.webp)

#### Travailler sur plusieurs dessins

- Appuyez sur `Ctrl+Shift+L` et saisissez une partie du nom ou du chemin. Sélectionnez avec ↑ ou ↓. Entrée ouvre, Échap annule. Une coche marque le fichier actif et un point les modifications non enregistrées.
- Déplacez les onglets par glissement ou donnez le focus à un onglet et utilisez `Ctrl+Shift+←` ou `Ctrl+Shift+→`. Faites défiler la barre au besoin. Un clic central ferme l’onglet.
- Pour l’ajout de structures par **Fichier**, le changement de dessin et l’enregistrement, voir [Fichiers et onglets](#guide-04).

#### Langue de l’interface

Ouvrez **Affichage → Langue de l’interface / Language…** et cliquez sur une langue. Menus, panneaux et manuel intégré changent ensemble. Votre choix est mémorisé.

Les noms des composés restent disponibles en chinois et en anglais. Textes du dessin, noms de fichiers et de modèles personnels et champs des fiches restent inchangés.

Dans `OpenDraw-Manual.html`, la navigation change le texte, les légendes et les captures. Tous les chapitres existent en dix langues.

Au premier lancement, la première langue prise en charge dans la liste système est retenue, sinon l’anglais. Votre choix est prioritaire.

#### Préférences

Ouvrez **Fichier → Préférences…** ou tapez `Ctrl+,` pour la langue, les raccourcis d’atomes et **Mes abréviations**. La fenêtre autonome permet aussi de régler les applications par défaut et l’édition par double-clic dans Word / PPT.

L’aspect clair est actif par défaut. Activez **Mode sombre** ici ou dans **Affichage**. Cochez **Garder la zone de dessin blanche** pour vérifier les couleurs sur blanc. Copie, impression et export conservent les couleurs d’origine.

<a id="guide-54"></a>

### Mises à jour

Dans une fenêtre de dessin standard, ouvrez **Aide → Mise à jour…**. La version actuelle figure sous le titre.

![① Mode de mise à jour　② Vérifier　③ Mises à jour et confidentialité](figs/fr/updater.webp)

| ① Mode de mise à jour | Fonctionnement |
| --- | --- |
| Vérification manuelle | Par défaut. Cliquez sur ② pour consulter les versions stables de GitHub. Si une nouvelle version existe, choisissez **Télécharger la mise à jour**. |
| Vérifier et signaler les mises à jour | Vérification quotidienne si le logiciel est ouvert. À la notification, décidez de télécharger ou non. |
| Télécharger et installer à la fermeture | Télécharge et vérifie la mise à jour. Vous pouvez annuler l’installation ici avant de quitter. |

1. Quand la mise à jour est prête, enregistrez vos dessins. Fermez les autres fenêtres OpenDraw, les éditeurs intégrés à Office et les serveurs MCP.
2. Quittez normalement. Après installation, relancez depuis le dossier d’origine et vérifiez la version.
3. Si des fichiers ont changé ou si le manifeste signé manque, ouvrez **Versions**. Extrayez le paquet complet dans un autre dossier vide. Gardez les originaux et vos dessins.

Voir ③ pour les échanges réseau. La vérification exclut structures, noms et chemins locaux. L’installation automatique accepte uniquement les paquets signés de même édition et sauvegarde la version précédente.

<a id="guide-89"></a>

### Personnaliser l’espace de travail

![① Espace de travail　② Barre d’outils　③ Rechercher une commande　④ Raccourci supplémentaire　⑤ Appliquer](figs/fr/guide-workspace.webp)

1. Ouvrez **Affichage → Espace de travail → Personnaliser l’espace de travail…**. Choisissez Dessin, Synthèse, Analyse ou Publication en ①. Réglez la position du panneau, la molette et le bouton central.

2. ② affiche les outils. Cherchez en ③, cochez pour ajouter ou cliquez sur × pour retirer. Sélectionnez un raccourci libre en ④ puis cliquez sur ⑤. Utilisez **Rétablir les valeurs par défaut** pour réinitialiser.

## Importation et bibliothèques locales

<a id="guide-06"></a>

### Importer des structures

Ouvrez avec `Ctrl+O` ou ajoutez au dessin avec **Fichier → Importer → Importer sur le canevas…**. Les deux acceptent `.chemdoc`, MOL, SDF / SD, SMI / SMILES, RXN, `.inchi` et les `.txt` contenant des SMILES ou InChI. Voir aussi [Importer des SMILES de réaction et des fichiers RXN](#guide-57) et [Ouvrir et vérifier un fichier ChemDraw](#guide-58). Sur ordinateur, la limite par fichier lu ou document natif enregistré est de 64 MiB. En cas d’erreur d’encodage, réenregistrez dans l’application source en UTF-8 ou UTF-16 avec BOM. Gardez l’original pour vérifier les pertes.

![① SMILES / InChI　② Aide à la saisie　③ Importer](figs/fr/import.webp)

**Importer deux composés.** Sur une page vide, utilisez `Ctrl+I` ou **Fichier → Importer → Importer un SMILES ou un InChI…**. Collez les deux lignes et cliquez sur **Importer**.

```text
CCO EtOH-01
CC(=O)Oc1ccccc1C(=O)O ASA-01
```

Chaque ligne commence par une structure, suivie au besoin d’une espace et du nom de la fiche. `Shift+Enter` insère une ligne, `Enter` valide. `@`, `@@`, `/`, `\` codent la stéréochimie. RDKit calcule localement les coordonnées 2D. Sélectionnez toute la deuxième structure et vérifiez à droite `ASA-01` et C₉H₈O₄. Corrigez les lignes invalides puis validez à nouveau. Si le moteur se charge encore, patientez.

**InChI standard.** Essayez séparément l’éthanol `InChI=1S/C2H6O/c1-2-3/h3H,2H2,1H3`. Un identifiant par ligne, au plus 64 par lot et 32 768 caractères par ligne. Chaque structure est reconstruite et vérifiée hors ligne. Un seul échec annule tout l’ajout. Corrigez les lignes signalées. Un InChIKey ne suffit pas. La normalisation peut modifier le dessin et la position des protons.

**MOL et SDF.** V2000 et V3000 sont acceptés. Une table de connectivité MOL peut réunir plusieurs ions d’un sel. La lecture SDF conserve les noms et champs des fiches valides. Les fiches ignorées restent hors du dessin. **Détails** donne le numéro initial, le nom disponible et le motif pour les 8 premières. L’échec d’une fiche unique laisse le dessin intact.

Atomes et liaisons de requête, correspondances de réaction, groupes S complexes et attributs non pris en charge peuvent bloquer l’import MOL/SDF. Exportez une copie 2D explicite avec charges, H explicites, isotopes, liaisons en coin et géométrie des doubles liaisons. Les images ne s’ouvrent pas comme structures. Ouverture directe des fichiers ChemDraw `.cdx` et `.cdxml`, voir [Ouvrir et vérifier un fichier ChemDraw](#guide-58).

<a id="guide-07"></a>

### Vérifier un import

![① À vérifier　② Localiser sur le canevas　③ Marquer comme vérifié](figs/fr/check.webp)
![Vérifier la structure](figs/fr/structure-check.webp)

1. Ouvrez **Structure → Vérifier l’import…**. Le nombre entre parenthèses indique les éléments à vérifier. Vous pouvez aussi sélectionner la structure signalée et cliquer sur **Détails** à droite. [Copie 3D](#guide-117)
2. Sous **À vérifier**, lisez la source et la note. **Localiser sur le canevas** sélectionne la structure. Comparez au fichier ou à un dessin validé et corrigez si besoin.
3. Rouvrez et cliquez sur **Marquer comme vérifié** ou sur **Vérifié** à droite. Pour réexaminer, choisissez **Tous → Remettre à vérifier**. Seuls les 200 premiers éléments s’affichent. **Tout marquer comme vérifié** inclut aussi les éléments en attente masqués.

| Avis | À vérifier |
| --- | --- |
| N–H déduit ou incertain | Azote porteur, ordres des liaisons aromatiques et tautomère. La formule ne localise pas H. |
| Projection 3D | Vérifiez les coins et doubles liaisons. `Ctrl+Shift+K` réorganise la 2D. Gardez l’original 3D. |
| Groupe S incomplet | Atomes, points d’attache, motifs répétés et abréviations. Un nouvel export ne restaure rien. |
| Groupes mixtes ou relatifs | Vérifiez leur conservation. AND / OR exclut un nom absolu unique, un SMILES ordinaire ou un InChI standard. Si un ancien fichier a perdu les groupes, les coins peuvent être lus comme absolus. |

**Vérifié** change seulement le statut, sans déplacer H, restaurer les groupes ni valider la configuration.

Ouvrez **Structure → Vérifier la structure** en dessinant. Cliquez sur une ligne pour sélectionner les objets concernés. Vérifiez d’abord la valence et le nombre d’hydrogènes. Examinez les chevauchements, longueurs, angles et orientations des coins. Le bilan utilise les coefficients enregistrés ou 1 par défaut.

<a id="guide-08"></a>

### Rechercher une structure par son nom

![① Nom　② Interroger PubChem　③ Chercher et insérer](figs/fr/lookup.webp)

1. Ouvrez **Rechercher par nom…** avec `Ctrl+Shift+N`. Saisissez en ① un nom chinois ou anglais, par exemple `2-(乙酰氧基)苯甲酸`. Vérifiez l’aperçu local et la formule brute, puis cliquez sur ③. Un nom sélectionné au préalable sur le dessin remplit le champ. Vérifiez les liaisons en coin et les doubles liaisons par rapport à R/S et E/Z.
2. `aspirin` et `acetaminophen` sont reconnus hors ligne. Cochez ② pour les noms anglais inconnus ou un numéro CAS comme `50-78-2`. Dans Données, vérifiez `PUBCHEM_COMPOUND_CID` et `PUBCHEM_IUPAC_NAME` du premier résultat de PubChem. Annuler interrompt la recherche.
3. La saisie nomme la fiche. Comparez `3-cyanopyridine 1-oxide` et `pyridine-3-carbonitrile oxide`. À formule égale, O se lie à l’azote du cycle ou à celui du nitrile. Vérifiez la stéréochimie, le sel et l’hydratation. `Ctrl+Z` annule l’insertion.
4. Après modification, sélectionnez une fiche périmée. **Relancer la recherche** actualise le CID et le nom IUPAC disponible. **Retirer les données obsolètes** efface les noms et identifiants de recherche périmés. Les noms saisis et les autres champs sont conservés. Vérifiez les noms saisis et les titres d’origine inconnue.
5. Essayez `Leu-D-Glu-L-aThr-D-Val-Leu` ou `cyclo-(Ala-Gly-)`. Dans `ambo-Ala-Leu`, seule l’alanine présente les deux configurations. La proportion reste indéterminée.

> [!WARNING]
> **Réseau.** Les noms chinois sont traités localement. Seule l’activation de ② permet d’envoyer à PubChem un nom anglais non reconnu ou un numéro CAS. Une nouvelle recherche par structure envoie le SMILES actuel. Pour les échantillons confidentiels, décochez ② et évitez cette recherche.

<a id="guide-57"></a>

### Importer des SMILES de réaction et des fichiers RXN

Ouvrez `esterification.rsmi` avec Ctrl+O ou saisissez une réaction par ligne avec Ctrl+I. Utilisez `réactifs>agents>produits` et séparez les composants par des points. Sans agent, écrivez par exemple `CCO>>CC=O`. Chaque structure et la flèche restent modifiables.

Écrivez plusieurs étapes sur une ligne sous la forme `A>agent>B>agent>C`. Des étapes saisies sur des lignes séparées sont reliées quand l’une utilise le produit d’une autre. Les deux sont disposées en [voie de synthèse](#guide-62).

![① Correspondance initiale　② Paires d’atomes　③ Copier le SMILES de réaction](figs/fr/rx-input.webp)

Choisissez Analyse → Analyse de réaction → Correspondance des atomes. Consultez les numéros d’origine dans ①, vérifiez les paires dans ② et utilisez ③ pour copier la réaction dans un nouveau dessin.

Importez jusqu’à 32 réactions à la fois, avec 36 composants au maximum par réaction. Avec correspondances, chaque côté accepte 84 atomes. Chaque numéro de 1 à 999 est unique par côté. Le .chemdoc conserve les numéros d’origine. Les paires fixées manuellement restent valables pour la session.

**Fichiers RXN** Ouvrez, déposez ou ajoutez un fichier `.rxn` V2000 ou V3000, ou collez le texte `$RXN` sur le canevas. Vérifiez réactifs, produits et agents au-dessus de la flèche. Limites de 36 composants au total et 2 048 atomes par rôle. Corrigez à la source les numéros répétés ou supérieurs à 999 et les éléments discordants. Les marqueurs de centre réactionnel sont perdus.

Les fichiers MDL RDfile qui ne contiennent que des réactions sont acceptés. Voir [section 67](#guide-96).  Ctrl+E puis **Fichier de réaction RXN** exporte une étape entière en mode automatique, V2000 ou V3000. Pour modifier les rôles ou les paires, exportez depuis la [fenêtre de correspondance](#guide-48). Enregistrez le `.chemdoc` pour conserver textes, quantités et mise en page.

<a id="guide-58"></a>

### Ouvrir et vérifier un fichier ChemDraw

Ouvrez `aspirin.cdxml` avec Ctrl+O. Les fichiers binaires `.cdx` s’ouvrent de la même façon. Appuyez sur V, cliquez sur ① et vérifiez ② à droite. En mode Auto, le trait court est à l’intérieur du cycle benzénique. Vous pouvez choisir un côté ou centrer une liaison carbonyle.

![① Double liaison du cycle　② Position de la liaison double](figs/fr/cdxml.webp)

Structures, liaisons en coin, textes, flèches, couleurs, crochets, formes, orbitales et liaisons multicentres restent modifiables. Une abréviation à un seul point d’attache peut être développée si elle contient une table de connectivité. Les pages se suivent verticalement. Un message indique ce qui a été simplifié ou omis, comme les tableaux, les spectres et les images incorporées. Comparez avec l’original.

Sauvez le `.chemdoc` avec Ctrl+Shift+S, exportez en [CDXML ou CDX](#guide-82) avec Ctrl+E. Vérifiez les paires d’atomes à chaque étape. Conservez aussi le SMILES de réaction pour les numéros de correspondance.

L’export d’un fragment en CDX ou CDXML recalcule les hydrogènes implicites aux coupures et peut développer une abréviation isolée. Sélectionnez la molécule entière pour garder toutes les liaisons et les libellés d’origine.

Rouvrez dans OpenDraw. Vérifiez l’écartement des doubles liaisons, la base des coins pleins et hachurés et les conditions de chaque flèche. Modifiez une durée et testez l’autre format. Si les coordonnées dépassent les limites du CDX, utilisez le CDXML. Vérifiez aussi la disposition et les liaisons à destination.

Pour conserver les déclarations de solvate, exportez les enregistrements SDF complets. Une flèche barrée indique une absence de réaction. Si une étiquette contredit la structure, vérifiez le numéro d’atome indiqué dans le fichier source.

<a id="guide-75"></a>

### Récupérer une structure intégrée ou tracer un squelette carboné

![① Original / Aperçu　② Seuil de détection　③ Éléments, connectivité et ordres de liaison vérifiés　④ Insérer la structure](figs/fr/image-carbon.webp)

1. Ouvrez `carbon-skeleton.png` via **Fichier → Importer → Extraire la structure d’une image**. Comparez l’original et l’aperçu en ①. Au besoin, encadrez une structure en laissant une marge blanche et réglez ②.
2. Vérifiez le cycle à six chaînons et les trois doubles liaisons alternées. Cochez ③ puis cliquez sur ④. Lancez **Vérifier la structure** et confirmez C₆H₆.
3. La structure intégrée au PNG ou SVG est prioritaire. Le lecteur de dessins reconnaît certains symboles. Cliquez sur les atomes ou les liaisons de l’aperçu pour corriger les éléments ou les ordres de liaison. Recadrez sur une structure sur fond blanc sans croisement ni liaison stéréochimique.

> [!WARNING]
> Comparez le résultat à l’image d’origine. Vérifiez en particulier les liaisons en coin, les hétéroatomes et les charges.

<a id="guide-76"></a>

### Bibliothèque locale de composés

![① Ajouter les structures du dessin　② SMARTS　③ Résultats　④ Insérer la structure](figs/fr/compound-library.webp)

1. Ouvrez `series.chemdoc` et désélectionnez tout. Dans **Fichier → Bibliothèque locale → Bibliothèque locale de composés**, ajoutez les six structures avec ①. Vous pouvez aussi ajouter des fichiers ou dossiers locaux, dans la limite de 5 000 fiches.
2. Choisissez **Sous-structure**, saisissez `c1ccccc1` en ② et lancez la recherche. Vérifiez le cycle et les substitutions en ③, puis la stéréochimie séparément. **Structures similaires** classe selon la similarité des empreintes de Morgan.
3. Avec ④, les coordonnées 2D sont régénérées. L’index conserve les identifiants, noms et noms de fichiers. Gardez les originaux. Supprimer une fiche laisse le fichier source intact. Vérifiez les lignes `.smi` ignorées pour extension non prise en charge et les entrées SDF incomplètes avant de les réimporter.

<a id="guide-99"></a>

### Bibliothèque locale de réactions

![① Équation de réaction　② Aperçu de la structure　③ Ajouter à la bibliothèque](figs/fr/guide-catalog.webp)

1. Ouvrez `allocation.chemdoc` et **Fichier → Bibliothèque locale → Bibliothèque locale de réactions → Ajouter depuis le dessin**. Cochez les étapes en ① et vérifiez ②. Pour le texte des flèches, cochez **Inclure les conditions de la flèche** avant la collecte. Enregistrez en ③. Les modifications restent provisoires jusqu’au clic sur ③. Utilisez **Annuler les modifications de cette réaction** pour une seule réaction ou **Annuler l’ajout du lot** pour le lot entier.

2. Recherchez par réactif, agent ou produit. Utilisez **Insérer la réaction** pour réutiliser et **Enregistrer les composants** pour conserver les composants. **Exporter les résultats…** place les résultats dans un ZIP à restaurer via **Importer des fichiers…**.

## Dessin et édition des structures

<a id="guide-09"></a>

### Outils et éléments

**Outils** en bas à gauche affiche groupes et raccourcis. Les boutons à triangle mémorisent l’outil. Cliquez en bas à droite, faites un clic droit ou maintenez 0,4 s. Au clavier, placez le focus puis utilisez `↓` ou `Alt+Enter`. Sur le canevas, la barre d’état annonce l’effet du clic. `F1` ouvre **Aide → Raccourcis et commandes**.

| Groupe | Outils | Actions courantes |
| --- | --- | --- |
| Sélection | Sélection / déplacement (cadre), Lasso, Gomme | `V` dernier mode de sélection, `E` effacer |
| Liaisons | Liaison simple, Liaison double, Liaison triple, Coin plein, Coin hachuré | `1` · `2` · `3` · `W` · `H` |
| Autres liaisons | Liaison dative, Liaison hachurée parallèle, Liaison ondulée, Liaison épaisse, Liaison discontinue, Double liaison croisée | Cliquez sur la liaison à modifier. |
| Chaînes et cycles | Chaîne carbonée, Cycle benzénique, Cyclohexane, Cyclopentane, Modèles de structures | `Z` · `B` · `6` · `5` |
| Autres cycles | Cyclopropane, Cyclobutane, Cycloheptane, Cyclooctane, [chaises](#guide-10) | `4`, `7`, `8` selon la taille. Sur une liaison, `V` fusionne un triangle, `3` crée une triple liaison. |
| Atome | C, N, O, S, Cl · Autres éléments (F, Br, I, P, H, B, Tableau périodique) | Cliquez à vide pour placer, sur un atome pour remplacer. Tirez depuis l’atome pour une liaison simple. |
| Notes | Texte, Charge positive, Charge négative, Radical, Flèche, Liaison hydrogène | `T` Texte, `A` Flèche de réaction |
| Formes | Formes et traits, Crochets, Main levée, Aspect des cycles, Orbitales, Symboles chimiques | [Crochets, orbitales et formes](#guide-60) |

![Autres éléments → Tableau périodique](figs/fr/table.webp)

<a id="guide-10"></a>

### Raccourcis contextuels

Sauf pour les libellés multiples, visez l’objet ou une zone vide pour changer d’outil. Dans un champ, vous écrivez.

| Touche | Vide | Sur un atome | Sur une liaison |
| --- | --- | --- | --- |
| `1` `2` `3` | Simple, double, triple | Simple · carbonyle ou acétyle · phényle | Simple, double, triple |
| `4`–`8` | Cycle de cette taille | `4` Coin plein, `5` Coin hachuré, `6` c-C₆H₁₁, `7` c-C₅H₉, `8` =CH₂ | Fusionner ce cycle |
| `9` / `0` | Chaise, `9` gauche en haut, `0` droite en haut | `9` deux méthyles ou isopropyle, `0` liaison simple vers la fermeture du cycle | Fusion sur une liaison simple |
| `A` | Flèche de réaction | Phényle | Fusionner un benzène |
| `Z` | Chaîne carbonée | Alcynyle | Fusionner un cyclopentadiène |
| `B` | Cycle benzénique | Br | Liaison épaisse |
| `H` | Coin hachuré | H | Coin hachuré · `Shift+H` Liaison hachurée parallèle |
| `W` | Coin plein | N | Coin plein |
| `V` | Dernier mode de sélection | — | Fusionner un cycle à 3 |
| `D` `Y` | — | `D` → ²H | Tirets · ondulée |
| `L` `C` `R` | — | Cl · C · R | Double à gauche, centrée, à droite |

Dans le vide, tapez `9` pour **Cyclohexane chaise (gauche en haut)** ou `0` pour **Cyclohexane chaise (droite en haut)**, puis cliquez. Avec l’outil liaison simple, cliquez sur un carbone pour une liaison équatoriale ou glissez dans l’axe. Avec le benzène, `Shift` alterne les doubles liaisons.

**Sur un atome** · `Q X Shift+C Shift+N` → O, X, Cl, Na. `C N O S P F I K` → C, N, O, S, P, F, I, K. `M E` → Me, Et. `Shift` + `P A E O F B S` → Ph, Ac, CO₂Me, OMe, CF₃, B, Si. Ces touches reprennent les usages de ChemDraw. Réglages dans [Abréviations et touches personnelles](#guide-63). Après substitution, vérifiez charge, isotope et nombre de H imposé.

#### Autres liaisons

![① Liaison hachurée parallèle　② Liaison ondulée (configuration inconnue)　③ E/Z ?](figs/fr/bonds.webp)

Pour modifier une liaison, visez son milieu. Pour en tracer une, choisissez le type et tirez dans la direction voulue.

<a id="guide-11"></a>

### Liaisons, chaînes et cycles

**Tracer une liaison.** Cliquez dans le vide pour commencer ou sur un atome pour suivre la direction proposée. Le tracé s’aligne sur un angle voisin adapté ou sur un pas de 15°. `Alt` libère l’angle, `Shift` la longueur. Relâchez sur un atome pour créer ou modifier la liaison.

**Ordre.** Des clics avec **Liaison simple** enlèvent d’abord le style spécial puis font défiler 1 → 2 → 3 → 1. Avec **Liaison double**, cliquez sur une double liaison ordinaire ou faites un clic droit et choisissez **Position de la liaison double → Auto / Centrer / Gauche / Droite**. Seul le trait parallèle se déplace.

**Tracer une chaîne carbonée.** Appuyez sur `Z` dans une zone vide. Faites glisser depuis cette zone ou un atome. Le pas angulaire est de 15°. `Shift` inverse le zigzag. Maintenez `Ctrl` dès le départ ou en cours de tracé pour tourner. Revenez en arrière pour raccourcir. Un clic ajoute trois liaisons dans le vide ou une sur un atome. `Alt` + clic reprend le dernier nombre de carbones ajouté dans cet onglet.

C≡C–, –C≡C et =C= sont alignés par défaut. Glissez jusqu’à l’atome cible. Si les deux extrémités ne s’alignent pas, le dessin reste intact. Pour éviter un atome ou un libellé, inversez le zigzag ou revenez en arrière et déviez le tracé. Glissez avec `Alt` pour un angle libre.

**Fixer le nombre de carbones.** Pendant un glissement normal, maintenez le bouton enfoncé et tapez un nombre de `1` à `200`. Corrigez avec `Backspace`. Avec `12` dans le vide, C₁₂ correspond à 12 carbones et 11 liaisons. À partir d’un atome, +C₁₂ ajoute 12 carbones. Relâchez pour valider ou annulez avec `Esc`. La saisie de chiffres est inactive en mode de tracé avec changements de direction.

**Cycles.** Survolez la cible avec le cycle choisi. Vérifiez l’aperçu et la barre d’état. Si besoin, tournez ou écartez le voisin.

| Cible | Résultat |
| --- | --- |
| Vide | Pose isolée. Glissez pour pivoter, `Alt` libère le pas de 15°. |
| Milieu d’une liaison | Cliquez pour partager ce côté ou faites glisser vers le côté voulu. Vérifiez l’aperçu puis relâchez. |
| C ordinaire à deux liaisons d’un cycle saturé | Un outil de cycle saturé partage ce C pour une jonction spiro. |
| Hétéroatome, étiquette de groupe ou benzène sur C ayant ≥2 voisins | Une liaison est ajoutée. Posez un benzène sur un sommet du benzène pour le biphényle. |

**Relier par une liaison simple.** Choisissez un cycle ou un modèle et cliquez avec `Alt` sur un atome de valence disponible. Par exemple, avec l’outil cyclopentane, cliquez ainsi sur un sommet du cyclohexane pour relier les cycles sans partager cet atome. Pour les fusionner, faites glisser depuis une liaison vers le côté voulu. Si les cycles restent séparés, zoomez pour vérifier.

![① Tirez depuis le milieu de la liaison　② Vérifiez l’aperçu bleu　③ Relâchez pour former le naphtalène](figs/drag-ring.webp)

<a id="guide-12"></a>

### Étiquettes et groupes abrégés

Appuyez sur `V` et double-cliquez sur un atome, survolez-le puis appuyez sur `Enter` ou `F2`, ou choisissez **Modifier l’étiquette…** au clic droit. `Enter` valide, `Esc` annule. Validez à vide pour rétablir un carbone du squelette. Limite de 200 caractères par étiquette.

Avec l’outil de sélection, cliquez sur deux carbones terminaux en maintenant Maj. Ne sélectionnez que des atomes. Tapez `N` pour l’azote ou `Shift+O` pour OMe. Une liaison incompatible annule toute la modification. `Ctrl+Z` rétablit les deux sites.

| Saisie à copier | Utilisation |
| --- | --- |
| `13CH3`, `D`, `T` | ¹³CH₃ terminal, deutérium ou tritium. |
| `NH3+`, `O-`, `Fe3+` | Fixez le nombre de H et la charge. Vérifiez les liaisons voisines. |
| `OMe`, `CO2Et`, `NHBoc`, `CH2OH`, `B(OH)2`, `PPh3` | Sélectionnez les groupes reconnus et utilisez **Structure → Groupes abrégés → Développer les abréviations**. Pour mémoriser les groupes longs, voir [Abréviations et touches personnelles](#guide-63). |
| `R1`, `Ar` | Paramètres génériques. Un groupe non défini empêche le calcul de la masse totale et de l’analyse élémentaire complète. |
| `[Ar]`, `[Ac]`, `[Pr]`, `[Ts]` | Les crochets imposent un élément. `Ac` désigne l’acétyle, `[Ac]` l’actinium. |

Le développement vise les sites reconnus sélectionnés ou, sans sélection, le dessin entier. Les paramètres et le texte libre ne donnent pas de structure définie.

Pour représenter un groupe déjà dessiné par Boc, faites un clic droit sur la liaison simple de raccordement, choisissez **Identifier le groupe terminal…** et [vérifiez l’aperçu](#guide-63).

> [!TIP]
> Pour les numéros de figure ou conditions, cliquez à vide avec **Texte**. Une étiquette atomique modifie l’interprétation de la structure.

<a id="guide-13"></a>

### Charge, isotopes et radicaux

![① Élément ou étiquette　② Autres propriétés atomiques　③ Afficher le symbole C](figs/fr/atom.webp)

Sélectionnez un atome, modifiez **Élém./texte** et validez avec `Enter`. Si le panneau est masqué, activez **Affichage → Propriétés**. Dépliez **Autres propriétés atomiques**.

| Propriété | Action |
| --- | --- |
| Charge | Réglage direct par `−2 − 0 + +2`. Par pas de −8 à +8 avec les outils de charge ou au survol par `+` / `=`, `-`. |
| Isotope | Le nombre de masse 1–999 est une limite de saisie. Laissez vide pour l’abondance naturelle. |
| Radical | 0, 1 ou 2 électrons célibataires. Clic avec l’outil ou `.` au survol pour 1 → 2 → 0. |
| Nombre de H | Vide pour le calcul automatique, `0` pour aucun H. Revérifiez après un changement d’ordre. |
| Doublets libres | 0 à 4 doublets ou outil de doublet dans **Symboles chimiques**. Affichage seul, valence inchangée. |
| Afficher le symbole C | Pour ce seul carbone. Clic droit pour afficher ou **Masquer le symbole C**. |

Deux points radicalaires sur un atome représentent deux électrons célibataires, un triplet en MOL (`RAD=3`). Pour un doublet libre, utilisez **Doublets libres**. Ces points ne représentent pas un singulet (`RAD=1`). Vérifiez séparément la multiplicité de spin de la molécule, voir [Solvates et déclarations](#guide-33).

En sélection partielle, atomes et liaisons sont séparés. **Mixte / Valeurs multiples** signale des valeurs différentes. Tout changement s’applique à la liste. Pour la molécule entière, utilisez **Atomes et liaisons → Édition groupée…** puis **Terminer l’édition**. Modifiez les atomes isolés dans **Atomes et liaisons**. Un cadre orange signale la valence. Vérifiez élément, ordre, charge, nombre de H et attaches.

<a id="guide-14"></a>

### Stéréochimie et coordination

![① Stéréochimie et trait　② Position de la liaison double　③ Supprimer la liaison](figs/fr/bond.webp)

| Représentation | Tracé et contrôle |
| --- | --- |
| Coin plein, Coin hachuré | Tirez depuis le centre stéréogène, pointe au départ. Pour convertir une liaison, cliquez sur le trait près du centre. Recliquez avec le même outil ou choisissez **Inverser le coin** au clic droit pour l’inverser. |
| Liaison ondulée (configuration inconnue) | Pour une configuration indéterminée sur une liaison simple. Hachures parallèles, tirets et trait gras ont leurs outils. Ces styles imposent une liaison simple. |
| Double liaison croisée (géométrie inconnue) | Recliquez pour rétablir une double liaison normale. Certains petits cycles et macrocycles conjugués gardent un tracé ordinaire. Vérifiez le type et la note à droite. |
| Liaison dative | Tirez du donneur vers l’accepteur. Recliquez ou choisissez **Inverser la liaison dative** au clic droit. Une flèche de réaction ne lie pas les atomes. |

Activez **Affichage → Affichage des structures → Afficher R/S et E/Z**. Placez **Modèles de structures → Biomolécules → L-alanine** et cherchez le S violet au centre chiral. L’attribution dépend de RDKit. Une absence de marque n’exclut pas la stéréoisomérie.

**Configuration.** Avec un H implicite, privilégiez un seul coin. Le contrôle de structure repère les ambiguïtés. Le retournement de la structure échange les coins pleins et hachurés pour conserver la configuration. Pour l’énantiomère, modifiez et vérifiez les centres.

Sélectionnez l’origine d’un coin ou un centre déjà groupé. Dans **Autres propriétés atomiques → Configuration**, choisissez **Absolue / Mélange (AND) / Relative (OR)**. Réutilisez un groupe de la molécule ou créez-en un via **Stéréogroupe / Nouveau groupe**. Sélection multiple, annulation et rétablissement possibles.

`&1` et `or1` restent visibles sans R/S. Numérotation dès 1 par molécule et type. R dans `R &1` décrit seulement le dessin. Le drapeau chiral V2000 à 0 peut donner AND. Vérifiez la configuration absolue avant conversion groupée. Conservez les groupes en `.chemdoc`, V3000 ou CDXML.

> [!TIP]
> Une flèche de réaction ne contribue pas à la formule brute. Vérifiez toute liaison dative entre deux carbones isolés. En cas d’erreur, sélectionnez la liaison et choisissez **Convertir en flèche de réaction**. Annulez avec `Ctrl+Z`.

<a id="guide-15"></a>

### Utiliser et créer un modèle

1. À gauche, ouvrez **Chaînes et cycles → Modèles de structures**. Recherchez `NDI` et cliquez sur **Diimide de naphtalène (NDI)** ou validez le premier résultat par `Enter`. Noms chinois, anglais et abréviations sont acceptés, par exemple `indole` et `THF`. `Esc` efface la recherche puis ferme la bibliothèque.
2. Cliquez à vide pour poser, glissez pour tourner. `V` revient à la sélection.
3. Survolez un atome ou une liaison pour voir l’aperçu. Un carbone terminal peut se confondre avec celui du modèle. Ailleurs, une liaison simple est possible. Partez d’un côté compatible pour choisir le sens de fusion. Si le site est occupé, changez de point ou placez le modèle à part. Pour garder le carbone terminal, cliquez dessus avec `Alt` afin de relier le modèle par une liaison simple.
4. L’étoile en haut à droite gère les favoris. **Récents** conserve 12 choix. Sur un onglet actif, parcourez les catégories avec `←`, `→`, `Home` et `End`.

![① Chercher un modèle　② Sélection　③ Enregistrer comme modèle](figs/fr/templates.webp)

![① Nom du modèle　② Atome　③ Enregistrer le modèle](figs/fr/saveTpl.webp)

#### Mes modèles

1. Double-cliquez une liaison pour toute la structure ou entourez un fragment au lasso. Seuls les atomes sélectionnés et leurs liaisons internes sont conservés, sans notes ni flèches isolées.
2. **Structure → Enregistrer comme modèle…** / **Modèles de structures → Enregistrer comme modèle…**
3. Nommez le fragment et **cliquez sur l’atome d’attache** dans l’aperçu. Vérifiez le cercle bleu et cliquez sur **Enregistrer le modèle**. Retrouvez-le dans **Mes modèles**. Supprimez sur la vignette. Si besoin, cliquez aussitôt sur **Annuler** dans l’avis.

Limites locales de 200 modèles, 80 caractères par nom, 2 000 atomes et 4 000 liaisons chacun. Groupes stéréo relatifs ou mixtes, certaines géométries du Pt, solvates déclarés et contrôles d’import peuvent bloquer la sauvegarde. Consultez **Structure → Vérifier l’import…** et gardez une copie native.

<a id="guide-16"></a>

### 100 modèles intégrés

Parcourez la bibliothèque par catégorie. **Biphényle** figure dans **Autres**, car ses deux cycles benzéniques sont reliés par une liaison simple sans arête commune.

| Catégorie de modèle | Modèle |
| --- | --- |
| Hétérocycles aromatiques (14) | Pyridine, Pyrimidine, Pyrazine, Pyridazine, 1,3,5-triazine, Furane, Thiophène, Pyrrole, Imidazole, Pyrazole, Oxazole, Thiazole, 1,2,3-triazole, Tétrazole |
| Hétérocycles saturés (10) | Pipéridine, Pyrrolidine, Morpholine, Pipérazine, Tétrahydrofurane, Tétrahydropyrane, 1,4-dioxane, Oxirane, Azétidine, Tétrahydrothiophène |
| Cycles fusionnés (26) | Naphtalène, Anthracène, Phénanthrène, Pyrène, Fluorène, Indène, Tétraline, Indole, Benzofurane, Benzothiophène, Benzimidazole, Benzothiazole, Quinoléine, Isoquinoléine, Quinoxaline, Purine, Carbazole, Acridine, Phénothiazine, Phénoxazine, Dibenzofurane, Dibenzothiophène, Phénazine, 1,10-Phénanthroline, Pérylène, Triphénylène |
| Fluorophores / colorants (17) | Coumarine, 1,8-naphtalimide, Diimide de naphtalène (NDI), Diimide de pérylène (PDI), BODIPY, Fluorescéine (lactone), Fluorescéine (dianion), Rhodamine B (lactone), Rhodamine B (cation), Rhodamine B (zwitterion), Cyanidine (cation), Anthraquinone, Dicétopyrrolopyrrole (DPP), Triphénylamine, Tétraphényléthylène, Porphyrine, Benzothiadiazole (BTD) |
| Biomolécules (25) | Glycine, L-alanine, L-phénylalanine, L-cystéine, L-tyrosine, L-tryptophane, L-lysine, L-proline, L-arginine, L-asparagine, Acide L-aspartique, L-glutamine, Acide L-glutamique, L-histidine, L-isoleucine, L-leucine, L-méthionine, L-sérine, L-thréonine, L-valine, Adénine, Guanine, Cytosine, Thymine, Uracile |
| Autres (8) | Adamantane, 18-couronne-6, Cyclopentadiène, Norbornane, Décaline, Cyclohexène, 1,4-cyclohexadiène, Biphényle |

<a id="guide-60"></a>

### Crochets, orbitales et formes

![① Motif répété　② État de transition　③ Liaison hydrogène　④ Liaison multicentre　⑤ Orbitales　⑥ Cycle coloré et cercle](figs/objects.webp)

Ouvrez `objects.chemdoc` pour les essayer. Ces objets ne changent que le dessin, pas la formule, le nom ni un fichier MOL. Les outils se trouvent à gauche dans le groupe Formes, les liaisons hydrogène et autres traits dans le groupe Notes. Le petit triangle d’un bouton [ouvre](#guide-09) les autres outils de son groupe.

| Outils | Utilisation |
| --- | --- |
| Crochets, parenthèses, accolades | Sélectionnez la structure puis Objet → Mettre entre crochets pour [ ]ₙ ou [ ]‡. Ou cliquez sur la structure ou tracez un cadre. Double-cliquez pour l’indice. Réglez à droite l’exposant, le style ou l’affichage d’un seul côté. |
| Liaisons hydrogène, trait discontinu | Faites glisser d’un atome à l’autre |
| Liaison multicentre, liaison dative multicentre | Faites glisser du métal au centre d’un cycle ou au milieu d’une liaison. La liaison dative porte une flèche |
| Rectangle, rectangle arrondi, ellipse, cercle | Faites glisser. Shift donne un carré ou un cercle, Alt dessine depuis le centre |
| Trait droit, trait discontinu, trait épais, trait ondulé, arc | Faites glisser du début à la fin. Déplacez le milieu d’un arc pour le courber |
| Courbe libre, courbe fléchée, courbe fermée | Dessinez en maintenant le bouton de la souris. Des extrémités proches se rejoignent |
| Orbitale p, orbitale s, orbitale hybride, lobe seul, orbitale d, orbitale d (z²) | Cliquez sur un atome ou faites glisser pour fixer la direction. L’ombrage et la phase se règlent à droite |
| Doublets libres, électron célibataire | Cliquez sur un atome pour y attacher le symbole. Recliquez pour ajouter des doublets. |
| Plus encerclé, moins encerclé, cation radicalaire, anion radicalaire, δ⁺, δ⁻, état de transition ‡, obèle † | Cliquez pour les placer. Les signes encerclés ne sont que des dessins. Charge positive et Charge négative changent la charge |
| Colorer un cycle, cycle délocalisé (cercle) | Cliquez à l’intérieur du cycle. Cliquez de nouveau pour l’enlever |

Faites glisser les carrés autour d’une forme sélectionnée pour changer sa taille et la poignée ronde pour la tourner. Couleur, remplissage, type de trait et épaisseur se règlent à droite.

> [!NOTE]
> **Électron célibataire** sur un atome marque un radical et affecte le nombre d’hydrogènes et l’export MOL. Sur une zone vide, le symbole est graphique.

<a id="guide-63"></a>

### Abréviations et touches personnelles

![① Abréviation et côté　② Avant et après　③ Réduire en abréviation](figs/fr/nick.webp)

`Ctrl+I` → `CC(C)(C)OC(=O)N[C@@H](CO)C(=O)OC`

**Identifier un groupe prédéfini.** Sur une amine protégée par Boc, faites un clic droit sur la liaison simple entre l’azote et le carbone du carbonyle du groupe protecteur. Choisissez **Identifier le groupe terminal…**. En ①, vérifiez Boc, le côté et les 7 atomes. Si les deux côtés conviennent, choisissez le bon. Comparez le point de raccordement et les liaisons en coin en ②, puis cliquez sur ③. `Esc` annule.

La détection porte sur les groupes terminaux de 2 à 200 atomes ayant un seul point de raccordement. Le dessin reste intact si l’identité ne peut être vérifiée ou si l’opération ferait perdre des correspondances atomiques ou des quantités. Le développement peut réorganiser le groupe. Pour retrouver les positions initiales, appuyez immédiatement sur `Ctrl+Z`.

#### Mes abréviations

1. Sélectionnez un substituant relié au reste de la molécule par une seule liaison simple. Choisissez **Structure → Groupes abrégés → Réduire en abréviation…** et vérifiez la composition affichée.
2. Saisissez un nom comme `OTEG`. Enregistrez-le dans **Mes abréviations** pour le réutiliser dans d’autres dessins. Pour remplacer la sélection, cochez aussi l’option de réduction de la sélection et cliquez sur **OK**.
3. La formule, la masse et le SMILES utilisent le groupe entier. **Structure → Groupes abrégés → Développer les abréviations** rétablit la structure. Le dessin contient les définitions pour une ouverture sur un autre ordinateur.

Dans **Structure → Groupes abrégés → Mes abréviations…**, consultez ou supprimez les abréviations enregistrées. Pour un groupe isolé, placez un `R` au point d’attache et sélectionnez tout le groupe avant de le contracter.

Aide → Personnaliser les raccourcis d’atomes liste les lettres utilisées sur un atome. Cliquez sur « Ajouter une touche », appuyez sur `T`, saisissez `OTBS` et enregistrez. `T` place ensuite cette étiquette sur l’atome survolé. « Rétablir les valeurs par défaut » annule toutes les modifications. Seules, les touches `A` et `Z` ajoutent un phényle et un éthynyle. `Shift+A` donne Ac par défaut. Vous pouvez attribuer `Shift+Z`.

<a id="guide-79"></a>

### Motifs de répétition

![① Étiquette du motif　② Aperçu　③ Longueur de chaîne　④ Insérer une copie](figs/fr/guide-repeat.webp)

1. Ouvrez `repeat-unit.chemdoc` et choisissez **Structure → Conception de séries et de polymères → Motifs de répétition**. Pour définir un motif, sélectionnez ses atomes internes avec une liaison simple traversant chaque extrémité.
2. Réglez l’étiquette et l’enchaînement en ①. Sélectionnez **Copie développée** en ②. Entrez 3 en ③ et vérifiez C₈H₁₈O₃.
3. Cliquez sur ④ pour insérer une chaîne modifiable séparément. Le développement accepte un seul motif linéaire tête-à-queue, de 1 à 128 répétitions. Revenez à l’aperçu du motif pour conserver uniquement les crochets et l’étiquette.

<a id="guide-91"></a>

### Édition fine

![① Définir l’orientation　② Aperçu de la structure　③ Appliquer](figs/fr/guide-turn.webp)

`Ctrl+I` → `C[C@@H](O)C(=O)O`

1. Appuyez sur `V` et sélectionnez une liaison, par exemple entre le centre stéréogène de l’acide lactique et le carbone du carboxyle. Vous pouvez aussi sélectionner deux atomes de la même molécule avec `Shift`. Appuyez sur `Ctrl+R`, choisissez **Définir l’orientation** en ① et entrez 45°. L’angle se mesure dans le sens horaire depuis l’horizontale vers la droite. La structure entière effectue la rotation la plus courte pour s’aligner sur la direction choisie. Vérifiez ② et cliquez sur ③.

**Rendre des liaisons parallèles.** Cliquez sur la liaison de référence, puis sur une liaison de chaque autre molécule avec `Shift`. Appuyez sur `Ctrl+R` et choisissez **Parallèle à la première liaison**. Pour une rotation relative, sélectionnez une structure entière et entrez un angle sous **Rotation horaire**.

Pour faire pivoter ou retourner la structure autour d’un atome, sélectionnez-le et choisissez **Objet → Édition fine → Transformer autour de l’atome…**.

2. Avec Maj sélectionnez deux liaisons simples de substituants et utilisez **Permuter les substituants…**. Changer de site modifie la connectivité. Sur le carbone terminal d’un alkyle linéaire, réglez le nombre de carbones avec **Modifier la chaîne carbonée…**.

3. Sous **Verrouiller et isoler** choisissez **Verrouiller la sélection**, **Déverrouiller la sélection** ou **Tout déverrouiller**. Après **Masquer la sélection** ou **Isoler la sélection**, revenez avec **Afficher tous les objets**.  [Assembler deux structures](#guide-119)

<a id="guide-119"></a>

### Assembler deux structures

![① Mode　② Aperçu　③ Structure fixe　④ Appliquer](figs/fr/guide-join.webp)

1. Appuyez sur `6` et cliquez à deux endroits libres pour tracer deux cycles à six sommets. Avec `V`, sélectionnez un carbone sur le premier, puis un autre sur le second avec `Shift`. À droite, choisissez **Assembler les structures…**.

2. En ①, **Liaison simple** relie les cycles. Avec **Fusionner les atomes**, le composé spiro en ② possède un carbone commun. Le bleu repère la jonction dans l’aperçu. Vérifiez la formule brute.

3. La première structure reste fixe. Cliquez sur ③ pour inverser ce choix. Appliquez avec ④. `Ctrl+Z` rétablit les deux structures.

**Fusion par une arête.** Sélectionnez une liaison simple dans chaque cycle. Pour former du naphtalène à partir de deux cycles benzéniques, choisissez une double liaison par cycle afin de respecter la valence du carbone.

L’assemblage modifie la connectivité. Les marques stéréochimiques, les verrouillages et les fiches liées peuvent le bloquer. Pour déplacer les motifs, voir [Sélection et rotation](#guide-120).

<a id="guide-92"></a>

### Chiralité axiale, hélicoïdale et planaire

![① Configuration　② Nom　③ Appliquer](figs/fr/guide-axis.webp)

1. Importez l’[6]hélicène ci-dessous avec Ctrl+I. Ouvrez **Structure → Chiralité axiale, hélicoïdale et planaire**, choisissez P ou M en ①, vérifiez ② et cliquez sur ③.

```
c1ccc2c(c1)ccc1ccc3ccc4ccc5ccccc5c4c3c12
```

2. N’indiquez qu’une configuration connue. Certains allènes, biaryles encombrés et [2.2]paracyclophanes monosubstitués sont admis. Effacez avec **Non précisé**. Conservez un `.chemdoc` ou une fiche SDF complète.

<a id="guide-94"></a>

### Conception de polymères

![① Architecture　② Monomère　③ Ajouter un bloc　④ Copier　⑤ Insérer la structure](figs/fr/guide-chains.webp)

1. Ouvrez **Structure → Conception de séries et de polymères → Conception de polymères**. En ① choisissez **Copolymère à blocs** avec Cl et OH aux extrémités. En ② choisissez PS puis PMMA avec n et m.

2. Ajoutez des blocs en ③. Vérifiez crochets, extrémités et ordre. Copiez les noms en ④ et insérez les motifs en ⑤. Pour une chaîne finie, sélectionnez **Copie développée** et saisissez des longueurs entières.

## Texte, mise en page et styles

<a id="guide-18"></a>

### Texte, indices et exposants

![2a (85%)](figs/fr/text.webp)

![① Corps (pt)　② Interligne (×)　③ Rotation (°)　④ Format chimique](figs/fr/details.webp)

**Édition → Rechercher et remplacer du texte…** · `EtOH` → `MeOH`

Appuyez sur `Ctrl+H` pour modifier des légendes ou des conditions de réaction. Sélectionnez une flèche pour inclure les conditions qui lui sont liées. Chaque ligne indique la première modification d’une zone de texte et le nombre de remplacements. Décochez les zones à conserver. Un remplacement vide supprime les occurrences. `Ctrl+Z` annule toute l’opération. Les libellés atomiques, les noms générés et les fiches moléculaires sont conservés.

**Texte**. Avec `T`, cliquez à vide. Un clic sur un atome modifie son étiquette. `Enter` insère une ligne, `Ctrl+Enter` valide, `Esc` annule. Rouvrez par double-clic ou avec `Enter` ou `F2` au survol. Valider à vide supprime le texte. Modifier un nom généré le dissocie de la structure.

**Caractères sélectionnés.** **B** (`Ctrl+B`), **I** (`Ctrl+I`), **x²**, **x₂** règlent gras, italique, exposant et indice. Changez police ou couleur et insérez via **Symboles** (α, β, λ, Φ, Å, ±, ×, →, ⇌, ≤, ≥). La saisie garde le texte brut. Un aperçu apparaît si possible. Vérifiez les indices après validation.

Activez **Format chimique** à droite. Certains indices sont automatiques. Utilisez `^` et `_`, avec des accolades pour plusieurs caractères.

| À copier | Résultat à vérifier |
| --- | --- |
| `H2O`, `C6H5OH` | H₂O, C₆H₅OH |
| `SO4^{2-}`, `Fe^{3+}` | SO₄²⁻, Fe³⁺ |
| `λ_{em} = 520 nm` | Seul em est en indice. |
| `10^{-3} mol L^{-1}` | 10⁻³ mol L⁻¹ |
| Élém./texte · `R^a`, `BAr^F_4` | Automatique · `R1`, `CO2Me`, `C1-6alkyl` |

Pour garder un souligné dans un identifiant, désactivez le format ou tapez `\_`. Pour du texte brut, sélectionnez seulement le texte puis **Copier le texte** au clic droit.

**Blocs entiers.** Avec `V`, sélectionnez un ou plusieurs blocs. Réglez taille (2–400 pt), police, couleur, interligne (0,5–5×), largeur (1–10 000 pt), angle (−360° à 360°), gras, italique et alignement gauche, centré ou droit. Effacez taille et police pour suivre le style, choisissez **Par défaut** pour la couleur, effacez la largeur pour l’ajuster au texte. Un bloc seul a une poignée à droite.

<a id="guide-19"></a>

### Sélection et déplacement

| But | Action |
| --- | --- |
| Structure connectée | `V` puis double-clic sur une liaison, ou clic droit sur un atome ou une liaison et **Sélectionner toute la structure**. Sur un atome de fiche, **Sélectionner toute la fiche** inclut la fiche entière. |
| Modifier la sélection | Tracez un cadre dans le vide ou choisissez le lasso via le triangle. `Shift`+clic ajoute ou retire un objet. Maintenez `Shift` pour ajouter une zone. `Esc` annule le lasso. |
| Texte, flèches, liaisons | Englobez tout le bloc de texte au rectangle, son centre au lasso. Incluez les deux bouts de la flèche. Les deux atomes incluent leur liaison. |
| Déplacer la structure | Sans sélection, tirez une liaison. Sinon, tirez le contenu, le vide intérieur ou le bord du cadre. |
| Déplacer un atome | Désélectionnez puis tirez l’atome. Sur un atome non voisin, une fusion est possible. Surveillez l’indication de cible. Des propriétés incompatibles annulent la fusion. |
| Déplacer et copier | Flèches pour déplacer, `Shift` ×10. Faites glisser avec `Ctrl` pour copier. `Ctrl+D` répète le décalage. `Ctrl+Z` annule, `Ctrl+Y` ou `Ctrl+Shift+Z` rétablit. |

**Parcourir le dessin sans le déplacer.** Annulez la sélection, pointez un atome ou une liaison et utilisez les flèches pour passer de l’un à l’autre. Maintenez `Shift` pour rester sur le même type d’objet ou `Shift+Alt` pour passer à un atome d’une structure voisine. Vérifiez la surbrillance avant de saisir un élément ou un ordre de liaison. Déplacez la souris ou appuyez sur `Esc` pour quitter.

**Supprimer.** `Suppr` ou `Retour arrière` supprime la sélection. Sans sélection, la commande vise l’objet pointé. Un clic sur une liaison sélectionne aussi les deux atomes. Pour ne couper que la liaison, faites un clic droit et choisissez **Supprimer la liaison**. Un carbone isolé sans étiquette peut disparaître. Avec `E`, cliquez ou faites glisser pour effacer.

`Esc` annule le glissement, désélectionne puis revient à l’outil de sélection. Changer d’outil désélectionne aussi. `Ctrl+A` sélectionne tout. Le clic droit à vide propose **Coller** ou **Tout sélectionner**, avec une sélection **Appliquer le style de revue · Réorganiser la structure · Rotation et symétrie · Aligner et répartir · Enregistrer comme modèle…**. Une liaison a son propre menu prioritaire.

![① Faites glisser la sélection avec Ctrl　② Ctrl+D répète l’espacement](figs/drag-copy.webp)

<a id="guide-120"></a>

### Sélection et rotation autour d’un point

![① Centre de la sélection　② Carbone du carbonyle fixe　③ 60° dans le sens horaire](figs/drag-turn.webp)

1. Ouvrez `aspirin.chemdoc`. Appuyez sur `V` et double-cliquez sur une liaison. Avec `Alt`, faites glisser le centre ① sur le carbone du carbonyle inférieur. Maintenez `Shift` pour désactiver l’aimantation.

2. Vous pouvez aussi cliquer sur la poignée de rotation, puis sur le pivot. Vérifiez ②. Faites glisser la poignée jusqu’à 60° comme en ③. `Alt` libère l’angle et `Esc` annule. Changer de sélection réinitialise le centre.

Vous pouvez aussi choisir **Structure → Transformation et perspective → Définir le centre de rotation** et cliquer sur le canevas. La commande devient **Réinitialiser le centre de rotation**.

3. Sélectionnez une liaison et tapez `Ctrl+R` pour fixer une extrémité. Après avoir tourné une molécule entière, sélectionnez-en une autre et tapez `F4` ou choisissez **Répéter la rotation** dans le même menu. Les raccourcis personnalisés priment.

**Sélection multiple.** `Shift` et un double-clic ajoutent ou retirent la molécule. Sur le canevas, `Tab` et `Shift+Tab` passent d’une structure à l’autre. Glisser entre les cadres ne les déplace pas.

**Contour.** Le cadre et le lasso surlignent les objets en direct. Maintenez Espace pour déplacer le contour. `Esc` garde la sélection précédente. Un seul geste annule le déplacement par flèche maintenue.

<a id="guide-20"></a>

### Aligner et réorganiser

#### Aligner et répartir

1. Disposez deux structures et une flèche de gauche à droite en espaçant les objets extrêmes. Encadrez les trois ou ajoutez avec `Shift`. Ajoutez les conditions ensuite.
2. Alignez les centres sur une horizontale avec **Structure → Aligner et répartir → Centrer verticalement**, puis **Répartir horizontalement**. Les extrêmes restent fixes, les autres égalisent les écarts entre bords. En cas de chevauchement, écartez les extrêmes.
3. En colonne, utilisez **Centrer horizontalement → Répartir verticalement**. L’alignement gauche, droit, haut ou bas est aussi accessible à droite sous **Disposer**. Il faut 2 objets pour aligner, 3 pour répartir. Une structure connexe même partiellement sélectionnée compte en entier.

#### Rotation et symétrie · Réorganiser la structure

| Commande | Portée et effet |
| --- | --- |
| Poignée ronde en haut | Pas de 15°, libre avec `Alt`. Pour un bloc de texte seul, saisissez l’angle à droite. |
| Rotation précise · `Ctrl+R` | Prendre une liaison ou deux atomes comme repère. Voir [Édition fine](#guide-91). |
| Carré en bas à droite | Échelle proportionnelle, voir [Couleur, groupes et taille](#guide-61). |
| Structure → Transformation et perspective → Tourner de 90° à droite / Tourner de 90° à gauche | Sélection, sinon tout le dessin, autour de son centre |
| Structure → Transformation et perspective → Retourner horizontalement / Retourner verticalement | `Ctrl+Shift+H` / `Ctrl+Shift+V` · Sélection, sinon tout le dessin |
| Structure → Réorganiser la structure | `Ctrl+Shift+K` utilise RDKit. Un atome suffit pour la structure entière et d’autres composants de la fiche peuvent bouger. Sans sélection, toutes. Si la structure ou l’espace ne le permettent pas, le motif est indiqué. |
| Structure → Disposition et style → Uniformiser les longueurs de liaison | Ajuste la médiane des longueurs de chaque structure à la cible du document sans changer les rapports. Le style peut remplacer les tailles et styles locaux. Pour une déformation locale, essayez d’abord le nettoyage. |

![Adamantane et fluorénone avant et après réagencement](figs/cleanup.webp)

Les noms liés suivent la structure, les flèches et notes restent fixes. Écartez les voisins si besoin. `Ctrl+Z` annule.

<a id="guide-21"></a>

### Vue et propriétés

![Affichage](figs/fr/view.webp)

![① Nom de fiche　② Rotation et symétrie　③ Atomes et liaisons](figs/fr/name.webp)

- `Ctrl+molette` zoome au pointeur. Dans **Affichage**, utilisez `Ctrl+=` ou `Ctrl+-`. Cliquez sur le pourcentage dans la barre d’état pour choisir un préréglage ou saisir de 5 % à 1600 %.
- `Ctrl+0` affiche tout, `Ctrl+1` revient à 100 % et `Ctrl+2` cadre la sélection. Avec **Zoom par cadre** (`Ctrl+3`), tracez un cadre ou cliquez pour doubler le zoom. `Échap` annule. `Ctrl+4` rétablit la vue précédente.
- `Molette / Shift+molette` défile verticalement ou horizontalement. Glissez avec Espace ou le bouton du milieu pour déplacer la vue.
- **Affichage** · Colorer les atomes, Afficher les CH₃ terminaux, Afficher R/S et E/Z, Afficher les numéros d’atome, Grille, Propriétés. Faites glisser le bord côté canevas pour régler la largeur. Un double-clic la rétablit.
- Les numéros suivent l’ordre actuel des atomes, indépendamment des indices de nomenclature. Grille, numéros et marques stéréo violettes sont absents des images ordinaires. Ajoutez du texte pour les notes permanentes. Alignement et réactions dans [Aligner et disposer une réaction](#guide-59).

**Résultats et dessin côte à côte.** En haut à droite de l’analyse, choisissez **Ancrer à droite / Ancrer en bas**. Tirez la séparation, double-cliquez pour rétablir. Faites glisser pour déplacer la vue, utilisez la molette pour zoomer et double-cliquez pour afficher tout le dessin. Recliquez sur le bouton actif pour détacher la fenêtre.

Dans la vue ancrée, la structure repérée est surlignée temporairement. Les valeurs restent intactes et le dessin est suspendu. Fermer rétablit la vue et la sélection. L’ancrage est mémorisé.

<a id="guide-22"></a>

### Styles de revues

![① Styles de revue　② Comparer les styles　③ Structures sélectionnées　④ Appliquer au document　⑤ Modifier les paramètres](figs/fr/style.webp)

Ouvrez **Fichier → Style du document → Styles de revue…** pour comparer la même structure. D’ACS 1996 à Nature, le trait passe de 0,6 à 0,595 pt et les étiquettes atomiques de 10 à 6 pt. Dépliez **Détails du style** pour les sources. Le tableau donne les préréglages du logiciel. Vérifiez les consignes de la revue avant envoi.

| Style | Longueur de liaison (pt) | Épaisseur de trait (pt) | Étiquettes d’atomes (pt) | Légendes (pt) |
| --- | --- | --- | --- | --- |
| ACS 1996 | 14.4 | 0.6 | 10 | 10 |
| RSC | 12.2 | 0.5 | 7 | 7 |
| Norme Wiley | 12.6 | 0.6 | 9 | 9 |
| Wiley-VCH (Angewandte) | 17 | 0.75 | 12 | 12 |
| Nature | 10.8 | 0.595 | 6 | 6.5 |
| Science | 12 | 0,55 | 7 | 7 |
| Elsevier | 13 | 0,6 | 8 | 8 |
| Thieme (Synthesis/Synlett) | 10.12 | 0.567 | 6 | 6 |
| Présentation / affiche | 28.8 | 1.2 | 20 | 20 |

<a id="guide-23"></a>

### Style personnel

![① Longueur de liaison　② Enregistrer sous　③ Enregistrer le style](figs/fr/editor.webp)

**Dessin entier.** **Appliquer au document** adapte structures et flèches à la longueur de liaison et uniformise styles locaux et tailles manuelles. Le zoom s’ajuste aussi, donc la taille apparente peut peu changer. Un style enregistré appliqué au document est repris pour les nouveaux dessins. Le préréglage initial est ACS 1996.

**Sélection.** Sélectionnez les objets, choisissez un style à droite via **Style de la sélection → Changer de style…** puis **Appliquer à la sélection**. Un seul atome suffit pour sa structure entière. Les textes et flèches sélectionnés sont inclus. La barre supérieure indique le style du document. Consultez les valeurs locales dans **Style de la sélection → Paramètres et sources**. Le double-clic applique aussitôt. Préférez d’abord le bouton de portée.

**Réglages personnels.** Utilisez **Fichier → Style du document → Modifier les paramètres du style…** pour le document et **Style de la sélection → Modifier les paramètres…** pour la sélection. Longueur de liaison, épaisseur, largeur des traits gras ou coins, marge des étiquettes et espacement des hachures se règlent en pt ou cm. L’écart des doubles liaisons est un pourcentage de leur longueur. Les deux corps sont en pt. Polices disponibles — Arial, Helvetica, Times New Roman. Entrez des valeurs positives et **Enregistrer sous**, puis **Enregistrer le style**. Pour l’utiliser, sélectionnez-le dans la liste puis appliquez. Passez par **Modifier les paramètres…** pour modifier ou **Supprimer ce style** pour retirer.

<a id="guide-55"></a>

### Incliner une structure sur la page

Ouvrez `perspective-before.chemdoc`. Appuyez sur V et double-cliquez sur une liaison pour sélectionner la molécule entière. Faites glisser le trapèze ① en haut à droite. Observez le cycle et l’angle ②, puis relâchez. La poignée ronde sert à tourner dans le plan.

![① Poignée de perspective　② Angle　③ Perspective de la structure](figs/fr/perspective.webp)

Vous pouvez aussi choisir Structure → Transformation et perspective → Perspective de la structure ou Ctrl+Shift+D et faire glisser la sélection. Shift limite l’axe, Alt affine le réglage et Échap annule. Les touches fléchées permettent un réglage par pas. Utilisez ③ pour incliner à nouveau. Désactivez l’épaisseur selon la profondeur ou choisissez « Rétablir la vue de face ».

Comparez avec `perspective-after.chemdoc`. Les connexions et le sens des coins restent inchangés. Le fichier .chemdoc conserve le réglage. Ctrl+E exporte la vue en SVG. Les formats MOL et SDF utilisent les coordonnées de face.

Si deux liaisons d’une même structure se croisent sans atome commun, un espace peut apparaître sur le trait arrière selon l’angle et la place disponible. Cet espace reste transparent en SVG. Le croisement n’ajoute aucun atome et les coins restent intacts.

<a id="guide-56"></a>

### Disposer les structures en grille

Ouvrez `series.chemdoc`, appuyez sur Ctrl+A et choisissez Structure → Disposition et style → Disposer les structures en grille. Réglez le nombre de colonnes et l’espacement. Vérifiez les dimensions. Si le style de revue définit des largeurs de colonne, essayez une ou deux colonnes.

![① Colonnes　② Espacement　③ Appliquer](figs/fr/grid.webp)

Cliquez sur ③. Les longueurs de liaison sont conservées. Les composants d’une même fiche et les noms générés se déplacent ensemble. Ctrl+Z annule la mise en page en une fois.

Sélectionnez au moins deux entrées complètes. En présence de flèches, sélectionnez uniquement les structures. Les flèches et les textes libres restent en place. En cas de chevauchement, ajustez l’espacement ou déplacez les annotations.

<a id="guide-61"></a>

### Couleur, groupes et taille

![① Grouper　② Ordre　③ Couleur　④ Crochets　⑤ Redimensionner](figs/fr/objmenu.webp)

Sélectionnez au moins deux objets. Maintenez `Ctrl+Shift+Alt` et appuyez sur L, C ou R pour les aligner à gauche, au centre ou à droite, ou sur T, M ou B pour les aligner en haut, au milieu ou en bas. À partir de trois objets, utilisez les mêmes touches avec H ou V pour répartir les espaces horizontalement ou verticalement.

Sélectionnez atomes, liaisons, textes ou flèches et choisissez une couleur ou un surlignage à droite ou dans le menu Objet. Une couleur choisie à la main l’emporte sur Affichage → Affichage des structures → Colorer les atomes. Le cercle barré rétablit la valeur par défaut.

Ctrl+G groupe les objets sélectionnés. Un clic sélectionne alors tout le groupe, Alt+clic un seul objet. Ctrl+Shift+G dégroupe. Les groupes ne concernent que la sélection et le déplacement, pas les [fiches](#guide-32). Premier plan et Arrière-plan changent l’ordre des textes, des flèches et des formes.

Pour deux liaisons qui se croisent dans une même structure, cliquez sur la partie visible d’une liaison ordinaire. Dans le menu Objet, choisissez Premier plan ou Arrière-plan. Ordre par défaut rétablit l’affichage initial. Les liaisons en coin et les croisements trop serrés sont exclus.

Faites glisser le carré en bas à droite de la sélection pour la redimensionner avec ses textes et ses traits. Avec Shift, la taille du texte et l’épaisseur des traits ne changent pas. Objet → Redimensionner accepte un pourcentage. Pour une publication, préférez un [style de revue](#guide-22).

<a id="guide-78"></a>

### Gérer les repères

![① Ajouter un repère　② Position　③ Appliquer](figs/fr/guide-guides.webp)

1. Activez **Affichage → Règles**. Avec l’outil de sélection, tirez un repère depuis la règle du haut ou de gauche. Ouvrez **Affichage → Repères → Gérer les repères**.
2. Cliquez sur ① et réglez l’orientation et la position en ②. Essayez une verticale à 3 cm et une horizontale à 6,45 cm. Cliquez sur ③. Déplacez la structure pour accrocher un bord ou son centre. Alt suspend l’accrochage.
3. Sélectionnez un ou plusieurs objets. Utilisez **Ajouter aux bords de la sélection** pour les quatre bords ou **Ajouter au centre de la sélection** pour le centre.
4. Dans le sous-menu **Repères**, activez ou désactivez **Afficher les repères** et **Verrouiller les repères**. Pour supprimer un repère déverrouillé, double-cliquez dessus ou ramenez-le sur la règle. Utilisez **Effacer les repères** pour tous les supprimer. Les repères restent propres à l’onglet et sont exclus des fichiers enregistrés ou exportés.

<a id="guide-90"></a>

### Variantes de disposition

![① Variantes de disposition　② Orientation du substituant　③ Appliquer](figs/fr/guide-layout.webp)

1. Sélectionnez une molécule entière et ouvrez **Structure → Disposition et style → Variantes de disposition**. Comparez les chaînes en ① et ②, puis validez en ③. Pour déplacer une seule portion, sélectionnez-la et utilisez **Ajuster la sélection uniquement**.

2. Sélectionnez le noyau NDI et utilisez **Nettoyer en conservant la sélection fixe** pour le conserver. Pour plusieurs opérations, choisissez **Objet → Verrouiller et isoler**, puis **Fixer les positions des atomes**, **Fixer les angles de liaison** ou **Fixer le système cyclique**. Le sommet d’un angle fixe aussi ses voisins. Annulez avec **Libérer tous les atomes**.

<a id="guide-93"></a>

### Uniformiser le style

![① Colonnes　② Largeur de colonne　③ Repères des panneaux　④ Appliquer](figs/fr/guide-plate.webp)

1. Ouvrez `series.chemdoc`. Sous **Fichier → Style du document → Styles de revue…** choisissez par exemple Science ou Elsevier. **Structure → Disposition et style → Uniformiser le style** conserve la disposition existante.

2. Pour une nouvelle grille, choisissez **Disposer les structures en grille**, indiquez 3 colonnes en ① ou ajustez la largeur en ②. Choisissez a, b, c en ③. Vérifiez puis cliquez sur ④. Ctrl+E permet de contrôler largeur finale, corps et épaisseur des traits.

## Nomenclature chimique

<a id="guide-24"></a>

### Comparer les deux noms

Ouvrez `rule-20.chemdoc`. Désélectionnez avec `Esc` puis appuyez sur `Ctrl+K`. Commencez par le complexe de platine de la première ligne. Pour le dessin, voir [Matériaux et complexes](#guide-26).

![① Structures à nommer　② Nomenclature　③ Nom, formule ou motif　④ Afficher sur le canevas　⑤ Insérer　⑥ Insérer le nom chinois / Insérer le nom anglais　⑦ Copier le tableau](figs/fr/workbench.webp)

1. En ① choisissez la sélection ou tout le canevas. En ② choisissez **Systématique**. En ③ entrez `01` ou une partie du nom. Cliquez sur une ligne pour vérifier aperçu, noms chinois et anglais, formule et notes.
2. En ⑤ copiez ou insérez le nom dans la langue souhaitée. Pour modifier la structure, ④ **Localiser sur le canevas** ferme l’espace de travail et la sélectionne.
3. Effacez la recherche avant l’insertion groupée en ⑥. Pour une liste sans texte sur le dessin, utilisez ⑦. Voir [Filtrer et insérer](#guide-25).

<a id="guide-25"></a>

### Filtrer et insérer

#### Vérifier le filtre

- **Incomplets** liste les structures sans nom chinois ou anglais. **Avec notes** filtre les avertissements. Recherchez par nom, formule, numéro ou message.
- Les avis et en-têtes TSV suivent la langue de l’interface. Dépliez **Afficher le message d’origine** pour les détails. Les noms restent en chinois et en anglais.
- Jusqu’à 30 lignes par page. `↑` et `↓` changent de ligne, `Home` et `End` vont aux extrémités du filtre. **Arrêter** interrompt le calcul, **Régénérer les noms** le relance.

#### Insérer · Copier le tableau · Exporter en TSV…

1. À droite, **Insérer** vise une ligne. Les boutons chiffrés en bas insèrent ou actualisent les noms disponibles dans la langue choisie parmi les lignes filtrées, jusqu’à 300 à la fois. `Ctrl+Z` annule le lot.
2. **Copier le tableau** permet de coller dans un tableur. **Exporter en TSV…** écrit du texte tabulé. Les deux incluent **toutes les lignes traitées** du filtre sur toutes les pages. Après arrêt, les lignes non calculées sont exclues.
3. Vérifiez nomenclature, règles et motifs. Masse et charge nette sont séparées. Voir [Formule et identifiants](#guide-29) et [Masse et analyse élémentaire](#guide-30).

#### Après modification

Cliquez sur le nom automatique pour voir système, langue et règles. Utilisez **Régénérer** dans l’avis ou répétez la commande sur la structure. La saisie manuelle rompt le lien.

**Structure → Autres modes de nomenclature → Derniers résultats de nomenclature…** affiche les motifs et localise les résultats directs. Vérifiez attaches, H imposés, charges, configuration, **Vérifier l’import…** et fiche. Hors couverture, conservez le dessin et vérifiez le nom séparément.

<a id="guide-26"></a>

### Matériaux et complexes

Ouvrez `rule-20.chemdoc`. Charges et liaisons de coordination identifient les ligands. Les deux N et les deux Cl⁻ pointent vers Pt²⁺. Charge nette 0. Le tracé usuel avec des liaisons simples Pt–Cl ne convient pas à cette règle.

![N → Pt²⁺ ← Cl⁻](figs/ptRight.webp)

![Pt–Cl ×](figs/ptWrong.webp)

| Structure | Nom chinois | Nom anglais |
| --- | --- | --- |
| Complexe de Pt | 二氯·(4,4′-二叔丁基-2,2′-联吡啶-κ²N,N′)合铂(II) | dichlorido(4,4′-di-tert-butyl-2,2′-bipyridine-κ²N,N′)platinum(II) |
| Cycle fusionné au Se | 4,4-二甲基-4H-二硒吩并[3,2-b:2′,3′-d]硅杂环戊二烯 | 4,4-dimethyl-4H-diselenopheno[3,2-b:2′,3′-d]silole |
| Bisphosphonate | P,P′-(苯-1,4-叉基)二膦酸四甲酯 | tetramethyl P,P′-(1,4-phenylene)bis(phosphonate) |
| Dithiocarbamate | N,N-二乙基二硫代氨基甲酸乙酯 | ethyl N,N-diethylcarbamodithioate |

#### Couverture et contrôle

La nomenclature couvre aussi les composés organiques usuels acycliques et cycliques. Certains noms sont conservés. Le nom anglais n’est pas toujours le nom préféré de l’IUPAC.

| Domaine | Exemples | À vérifier |
| --- | --- | --- |
| Optoélectronique | Squelettes fusionnés et spiro, cycles Se/Te, groupes aldéhyde, carboxyle, cyano et sulfonique | Sens de fusion, têtes de pont, H indiqués, sites d’oxydation et de substitution. |
| Réactifs organiques | Acides diboroniques et bisphosphoniques, certains esters, dithiocarbamates, xanthates, thiurames et organométalliques | Gardez C–métal. Vérifiez l’ordre S/O. Ni agrégation ni espèces en solution ne sont déduites. |
| Minéraux et complexes | Oxydes, oxoacides, sels, certains complexes halogénés, bipyridines substituées, phénanthroline, phosphines et éthers-couronnes | Donneur → métal. Vérifiez charge et coordinence. Gardez les contre-ions dans la même fiche. |

> [!TIP]
> Ouvrez `rule-22.chemdoc` pour quatre exemples de la règle 22 en vigueur. Exemples de la règle 21 avec un ion complexe de Ru et un composé spiro dans [Exemples complexes](#guide-42).

<a id="guide-27"></a>

### Sucres, peptides et nucléosides

Ouvrez `rule-20-biochemical.chemdoc`, appuyez sur `Ctrl+K` et choisissez **Nomenclature → Biochimique**. Vérifiez les liaisons en coin, l’ordre des résidus et les points d’attache.

![① Biochimique　② Sélection　③ Insérer](figs/fr/bio.webp)

| Structure | Nom chinois | Nom anglais |
| --- | --- | --- |
| Nucléoside modifié | 2′-脱氧-2′-氟-5-碘-5′-O-甲基胞苷 | 2′-deoxy-2′-fluoro-5-iodo-5′-O-methylcytidine |
| Nucléotide cyclique | 腺苷-3′,5′-环磷酸 | adenosine 3′,5′-cyclic phosphate |
| Tripeptide cyclique | 环-(甘氨酰-丙氨酰-亮氨酰-) | cyclo(glycyl-L-alanyl-L-leucyl) |
| Acide aminé protégé | N-(苄氧羰基)-L-丙氨酸异丙酯 | propan-2-yl N-(benzyloxycarbonyl)-L-alaninate |

> [!NOTE]
> Dans le premier exemple, 5 appartient à la base et 5′ au sucre. Dans le deuxième, les deux liaisons ester du phosphate aboutissent au même phosphore. Une structure peut conserver ses noms systématique et biochimique.

<a id="guide-28"></a>

### Nom manquant

#### Une seule langue ou aucun nom

Lisez d’abord la note de la ligne et sélectionnez la structure entière. Vérifiez groupes R indéfinis, valence, imports à contrôler, stéréochimie manquante et déclarations contradictoires de la fiche.

#### Si le dessin semble correct

- Les sucres et noms biochimiques exigent configuration et liaisons correctes. Aperçu par **Structure → Autres modes de nomenclature → Afficher les noms biochimiques…**.
- Vérifiez composant principal, contre-ions et stœchiométrie. `CCN.Cl` peut donner le chlorhydrate d’éthylamine. `C.Cl` ne définit pas un chlorhydrate.
- La disposition ne suffit pas à déduire géométrie et proportions du solvant. Vérifiez la source puis renseignez **Données**.

| Famille | Exemples pris en charge | Contrôles |
| --- | --- | --- |
| Nucléosides et nucléotides | 22 formes de bases, dont certains dérivés halogénés ou méthylés. Quelques formes désoxy, fluoro, O-méthyl ou isopropylidène, mono- à triphosphates, bisphosphates et phosphates cycliques 2′,3′ ou 3′,5′. | Stéréochimie complète du sucre. Polyphosphate acide libre ou entièrement déprotoné. Une seule espèce de contre-ion en quantité adaptée (Li⁺, Na⁺, K⁺, Mg²⁺, Ca²⁺). |
| Acides aminés et peptides | Ornithine, citrulline, homosérine, homocystéine, sélénocystéine, sélénométhionine, norvaline, norleucine et certaines protections terminales. Jusqu’à 16 résidus linéaires ou 12 en cycle tête-à-queue. | Vérifiez configuration, sens des liaisons peptidiques et protections. Des limites de liaison, ramification, combinaison et nombre d’atomes subsistent. |

#### Documents fournis

Voir `docs/naming-144-r22.md` pour la règle 22. `docs/naming-guide.md` · `docs/naming-144.md` décrivent l’usage et les huit cas de la règle 21 dans [Exemples complexes](#guide-42). Dans `docs`, `materials-r19.md`, `coordination-rule19.md`, `nucleosides-r19.md` traitent des matériaux, complexes et nucléosides de la règle 19. Exercez-vous avec `structure-and-naming.chemdoc`, `rule-17.chemdoc`.

Avant soumission, vérifiez les italiques des stéréodescripteurs et indices d’éléments anglais. Le dessin en formate certains. Revérifiez dans le logiciel de mise en page après copie de texte brut ou export TSV.

<a id="guide-42"></a>

### Exemples complexes

Ouvrez `rule-21.chemdoc` et choisissez `Ctrl+K` → **Tout le canevas** → **Systématique**. Cliquez sur une ligne pour comparer la structure et les deux noms à droite.

![Ru²⁺ · κ²N,N′ · Se · P=S](figs/d-rule-21.webp)

Les deux N de chaque ligand pointent vers Ru²⁺, soit six liaisons de coordination. Les cycles spiro partagent un seul carbone, numéroté 3 et 9′. Le biuret a deux carbonyles centraux et deux aryles terminaux différents.

| Nom chinois | Nom anglais |
| --- | --- |
| 三(4,4′-二苯基-2,2′-联吡啶-κ²N,N′)合钌(II)离子 | tris(4,4′-diphenyl-2,2′-bipyridine-κ²N,N′)ruthenium(II) |
| 螺[2-苯并呋喃-3,9′-硒杂蒽]-1-酮 | spiro[2-benzofuran-3,9′-selenoxanthen]-1-one |
| 1-(4-氟苯基)-5-(4-甲氧基苯基)缩二脲 | 1-(4-fluorophenyl)-5-(4-methoxyphenyl)biuret |
| 2-苯氧基-1,3,2-二氧磷杂环己烷 2-硫化物 | 2-phenoxy-1,3,2-dioxaphosphorinane 2-sulfide |
| 2′-O-乙基腺苷 | 2′-O-ethyladenosine |
| N⁴-苄基-2′-脱氧胞苷-3′,5′-环磷酸 | N⁴-benzyl-2′-deoxycytidine 3′,5′-cyclic phosphate |
| 甘氨酰-4-(三氟甲基)-L-苯丙氨酸 | glycyl-4-(trifluoromethyl)-L-phenylalanine |
| 1,2-二(辛酰基)-sn-甘油-3-磷酰胆碱 | 1,2-dioctanoyl-sn-glycero-3-phosphocholine |

#### Biochimique

Dans `rule-21-biochemical.chemdoc`, choisissez **Biochimique**. Vérifiez en haut nucléoside modifié, phosphate cyclique et dipeptide. Sélectionnez la phosphocholine en bas. Gardez le coin du glycérol et les charges du phosphate et de l’azote quaternaire.

> [!TIP]
> `docs/naming-144.md` donne les huit noms chinois et anglais.

<a id="guide-77"></a>

### Indices de position et groupes

![① Indices de position et groupes　② Structure　③ Composé parent](figs/fr/guide-locants.webp)

1. Ouvrez `aspirin.chemdoc`, appuyez sur `Ctrl+K`, sélectionnez le résultat et cliquez sur ①.
2. Repérez en ② la position 1 portant le carboxyle et la position 2 adjacente. Survolez le groupe acétyloxy en ③ et suivez les liaisons mises en évidence.
3. Cliquez sur le groupe pour maintenir le surlignage, puis cliquez de nouveau pour l’effacer. Ces repères sont disponibles lorsque les atomes sont identifiés et restent hors du dessin.
4. Avec l’outil de sélection, survolez un nom généré ou un atome. Double-cliquez sur le nom et sélectionnez un fragment pour surligner les atomes associés. Copiez le nouveau nom depuis la barre d’état.

## Propriétés, fiches et séries

<a id="guide-29"></a>

### Formule et identifiants

![① Chimie　② Formule brute　③ HRMS　④ Propriétés estimées (RDKit)](figs/fr/chem.webp)
![Propriétés moléculaires en direct](figs/fr/live-props.webp)

Ouvrez `aspirin.chemdoc`, appuyez sur `V` et double-cliquez sur une liaison. Vérifiez à droite sous **Chimie** — C₉H₈O₄ · Masse moléculaire relative 180.16 · Masse exacte 180.0423 Da (valeur copiée 180.042259 Da) · Indice d’insaturation 6. La masse moléculaire relative est sans dimension. Copiez la formule par son icône.

#### Composition

La masse moléculaire relative utilise les masses atomiques moyennes. La masse exacte prend l’isotope naturel le plus abondant à chaque site non marqué. Sans marquage, c’est la masse monoisotopique. Les deux calculs respectent les isotopes spécifiés.

L’insaturation concerne une structure neutre unique. Vérifiez séparément P ou S à valence élevée et les radicaux. Les groupes non définis peuvent rendre la composition incomplète. Si une masse isotopique manque, les deux masses, la HRMS et l’analyse élémentaire sont suspendues.

#### Identifiants

Sélectionnez une structure pour copier son SMILES, son InChIKey ou son InChI. Cliquez sur un InChI long pour le développer. Si le dessin contient plusieurs structures indépendantes, choisissez celle à examiner.

#### Propriétés estimées (RDKit)

Comparez cLogP, surface polaire topologique (TPSA, Å²), nombres de donneurs et accepteurs de liaisons H et liaisons rotatives. Notez les mesures séparément.

Choisissez **Analyse → Propriétés moléculaires en direct**. Dans `series.chemdoc`, sélectionnez la première structure et cliquez sur **Fixer la référence**. Passez à la deuxième avec la flèche pour comparer masse molaire et TPSA. Seules les valeurs de la molécule active évoluent pendant le dessin. Changer de document efface la référence.

> [!TIP]
> Si la sélection ne contient que des flèches, du texte ou des formes, le panneau affiche leurs propriétés. Sélectionnez la molécule entière pour copier sa formule.

<a id="guide-30"></a>

### Masse et analyse élémentaire

#### Copier le modèle de rapport ionique

1. Sélectionnez une structure entière. À droite ouvrez **Chimie → HRMS (m/z calculé)**.
2. Choisissez l’ion observé. La masse exacte de l’aspirine est de 180.0423 Da. Les *m/z* calculés sont `[M + H]⁺` 181.0495, `[M − H]⁻` 179.0350. Ne remplacez pas le *m/z* de l’ion par la masse neutre.
3. Copiez la ligne voulue dans le rapport. Vérifiez l’ionisation, l’adduit et la charge. Complétez le blanc avec la valeur mesurée.

Les calculs ESI courants incluent la masse électronique. Les adduits Na⁺, K⁺ et NH₄⁺ sont des possibilités. Dans un mélange, isolez l’ion ou la molécule cible.

**Massif isotopique.** Avec Pt ou plusieurs Cl ou Br, le pic le plus intense peut différer du monoisotopique. Comparez écarts et intensités relatives, puis le *m/z* correspondant. Le pic de base, le plus intense du spectre, ne suffit pas à identifier l’ion cible.

#### Analyse élémentaire (calcul)

Pour l’aspirine, ouvrez **Analyse élémentaire (calcul)**. Les valeurs sont C 60,00 %, H 4,48 % et O 35,52 %. Copiez le modèle et saisissez vos mesures. Pour les sels et les solvates, vérifiez les [proportions](#guide-64).

> [!NOTE]
> Structures et champs sont enregistrés séparément. Après modification, contrôlez l’analyse élémentaire, le lot et les identifiants saisis à la main.

<a id="guide-31"></a>

### Fiches et champs

![① Données　② Nom de champ　③ Valeur du champ　④ Terminer](figs/fr/viewdata.webp)

1. Sélectionnez une molécule entière. Activez **Affichage → Propriétés** si nécessaire. Si seules les propriétés d’atome ou de liaison apparaissent, encadrez de nouveau toute la molécule.
2. En haut, entrez `ASA-01` dans **Nom de fiche** puis `Enter`. Ce nom sert à la première ligne MOL/SDF et au nom SMILES. Le nom systématique inséré sur le dessin est distinct.
3. Choisissez **Données → Ajouter un champ**. Dans le nom, utilisez `Alt+↓` ou la flèche pour choisir `Batch` et saisissez `B01`. Ajoutez `Source`, `Purity` ou un champ personnel. `Enter` ajoute une ligne. `Ctrl+Enter` ou **Terminer** termine.
4. Modifiez via **Modifier les champs**. × efface seulement la valeur. Vider le nom ou choisir **Supprimer le champ** supprime le champ, avec annulation possible. Un nom est requis. Pour vérifier l’échange, exportez en SDF, rouvrez et consultez **Données**.

Jusqu’à 20 000 fiches de 500 champs par dessin. Nom de fiche, nom de champ et valeur acceptent 500, 100 et 100 000 caractères. Si une donnée est tronquée, hors limite ou omise, vérifiez la source et divisez le lot. Les lignes vides terminent les champs SDF et sont retirées des valeurs à l’export.

<a id="guide-32"></a>

### Sels et groupes

![① Molécules et groupes　② Fusionner les fiches　③ Retirer les fiches (conserver les structures)…](figs/fr/record.webp)

Saisissez `Ctrl+I` → `[Na+]` → `Shift+Enter` → `[Cl-]` et importez les deux lignes. Encadrez les ions et choisissez **Structure → Molécules et groupes** → **Fusionner les fiches**. Entrez `Salt-01` dans **Nom de fiche** et ajoutez `Batch` = `B01`. Les ions partagent une fiche sans liaison chimique.

| But | Action et contrôle |
| --- | --- |
| Composé et contre-ions | Sélectionnez un composant, puis **Structure → Molécules et groupes → Sélectionner toute la fiche**. Vérifiez que tous les composants sont sélectionnés. |
| Champs différents | **Fusionner les fiches…** garde une fois chaque paire identique. Redéfinissez le nom. En cas de conflit, choisissez une valeur ou **Conserver tout par champ d’origine**. Vérifiez le nombre de champs avant **Fusionner**. |
| Séparer les composants | **Scinder la fiche** copie en général nom et champs ordinaires sur chaque partie. Revérifiez les noms. Les rapports solvate et cocristal disparaissent. La géométrie exige un complexe intact unique. D’autres déclarations non attribuables peuvent bloquer la division. |
| Conserver le dessin | **Retirer les fiches (conserver les structures)…** efface noms, champs et appartenance des fiches entières concernées. Structures et noms insérés restent. Annulez avec `Ctrl+Z`. |

Une liaison entre fiches peut en associer plusieurs à une structure. Si seule la principale serait écrite, utilisez **Fusionner…** ou **Fusionner d’abord…** à l’export. Vérifiez les champs secondaires.

<a id="guide-33"></a>

### Solvates et déclarations

**Solvant de cristallisation.** Dans une fiche, dessinez deux unités hôtes identiques et une molécule d’eau séparée. Sélectionnez la fiche, ouvrez **Données → Solvant de cristallisation…**, cochez **Eau**, réglez **Unités hôtes dessinées** à 2 puis cliquez sur **Appliquer le rapport**. Vérifiez le champ ci-dessous. Pour un sel, comptez l’unité formulaire équilibrée minimale. Cette déclaration de composition ne démontre pas la phase cristalline.

Choisissez 1 à 3 solvants distincts détectés, 1 à 23 unités hôtes, au plus 24 composants réels. Saisie possible comme `water 1; ethanol 1`. Les isotopes doivent correspondre au dessin. Eau, Eau lourde, Eau marquée à l’oxygène 18, Méthanol, Éthanol, Acétonitrile, Acétone, Tétrahydrofurane, Diméthylsulfoxyde, N,N-Diméthylformamide, Acétate d’éthyle, Isopropanol, Toluène, Éther diéthylique, n-Hexane, Dichlorométhane, 1,4-dioxane.

Entrez les déclarations vérifiées pour toute la fiche via **Données → Ajouter un champ**. Les noms se copient dans l’application ou le guide hors ligne. Préférez les fiches SDF entières.

| Nom de champ | Valeur et limites |
| --- | --- |
| `OPENDRAW_SOLVATE` | `water 1/2` — une eau pour deux unités. |
| `OPENDRAW_PT_GEOMETRY` | Platine(II) plan carré à deux ammines et deux halogénures, `cis` ou `trans`. |
| `OPENDRAW_COORD_GEOMETRY` | `square-cis`, `square-trans`, `oct-cis`, `oct-trans`, `fac`, `mer`. Avec trois ligands bidentates identiques pris en charge, `delta` (Δ), `lambda` (Λ) indiquent l’hélicité globale, δ et λ les cycles chélates locaux. Un seul champ géométrique. |
| `OPENDRAW_COCRYSTAL` | Rapport entier réduit, p. ex. `1/2`, de 2 ou 3 composants neutres classés par nom systématique anglais généré. Chacun 1–9, total ≤12. |
| `OPENDRAW_AXIAL_STEREO` | Axe biaryle unique pris en charge, `Ra` ou `Sa`. |
| `OPENDRAW_SPIN_MULTIPLICITY` | Valeur connue 1–9. Enregistrement seul, sans nom lié au spin. Le nombre d’électrons célibataires ne suffit pas. |
| `OPENDRAW_OCCUPANCY` | `variable` — occupation incertaine, sans nom à stœchiométrie entière exacte. |
| `OPENDRAW_MULTICENTRE` | `mu`, `eta`, `mu+eta` pour pontage ou coordination π. Conservez à part atomes coordinants et connexions. |

Une seule des cinq dernières déclarations par fiche. En cas de conflit ou de limite, conservez la source et consultez les notes de nomenclature.

<a id="guide-43"></a>

### Recherche de sous-structures

Ouvrez via `series.chemdoc` → `Ctrl+Shift+F` ou **Analyse → Recherche de sous-structure…**.

![① Requête de sous-structure　② Rechercher　③ Atomes trouvés　④ Sélectionner les résultats](figs/fr/lab-search.webp)

1. Choisissez **Tout le canevas** et SMARTS. Saisissez `c1ccccc1` en ① puis `Enter` ou ②. Les six structures doivent correspondre.
2. Survolez une vignette en ③ pour l’agrandir. Les atomes et liaisons correspondants sont en bleu clair. Cliquez pour sélectionner la partie sur le canevas.
3. Cliquez sur ④ pour tout sélectionner. Vérifiez avant de modifier.

| Requête | Exemple |
| --- | --- |
| SMARTS | `[F,Cl,Br,I]` trouve les halogènes dans trois structures. |
| SMILES | `COC` recherche le motif éther C–O–C. |
| Motifs sous la saisie | Cycle benzénique, Amide, Ester, Ester boronique, Azote aromatique |

Le compte exclut les doublons d’atomes et de liaisons par structure. Limite de 512 caractères et 128 atomes.

En mode ancré, ③ et ④ surlignent temporairement. Pour sélectionner et modifier, détachez d’abord la fenêtre selon [Vue et propriétés](#guide-21).

<a id="guide-44"></a>

### Comparer les propriétés

Ouvrez `series.chemdoc`, désélectionnez et choisissez **Analyse → Comparer les propriétés moléculaires…**.

![① Localiser la structure　② TPSA　③ Exporter en TSV　④ Filtres](figs/fr/lab-compare.webp)

1. En ④ réglez les filtres (Masse molaire 150–180 g/mol, TPSA ≥ 40 Å²). Les bornes sont incluses et les valeurs non arrondies. Il reste les lignes 3 et 5.
2. Cliquez sur ② pour trier par TPSA, puis pour inverser. Survolez ① pour agrandir, cliquez pour localiser. La casse des formules compte.
3. **Sélectionner les résultats**, copie et export TSV ③ incluent toutes les lignes filtrées. Pour plusieurs composants, seules les valeurs calculables apparaissent.
4. Après **Arrêter**, **Recalculer** garde les filtres. Copie et export à la fin.

| Colonne | Signification |
| --- | --- |
| M / Monoisotopique | Masse molaire (g/mol) / Masse monoisotopique (Da) |
| cLogP / TPSA | Logarithme décimal estimé du coefficient de partage octanol/eau / Surface polaire topologique (Å²) |
| HBD / HBA | Donneurs de liaison H / Accepteurs de liaison H |
| RotB / Rings / Ar rings | Liaisons rotatives / Nombre de cycles / Cycles aromatiques |
| Fsp³ | Fraction des carbones sp³ parmi tous les carbones |

<a id="guide-45"></a>

### Squelette commun et groupes R

Ouvrez `series.chemdoc` puis **Analyse → Analyse des squelettes et des groupes…**. En ① choisissez **Squelette commun et groupes R**.

![① Mode d’analyse　② Portée　③ R1　④ Localiser la structure](figs/fr/lab-series.webp)

1. En ② choisissez **Tout le canevas**. Le squelette commun d’acide benzoïque est bleu clair. R1 indique le site de substitution.
2. Survolez `F` / `OMe` en ③. À gauche, le fluor ou le méthoxy est mis en évidence. L’infobulle donne le SMILES d’origine, par exemple `CO[*:1]`. `[*:1]` relie au site 1 du squelette. H indique l’absence de substitution.
3. Cliquez sur ④ pour localiser. La référence de ΔM figure en bas. Copiez le tableau ou exportez en TSV ou SVG.

#### Sélection comme squelette

Dans une molécule, sélectionnez des atomes lourds connexes sans couper les systèmes cycliques. Rouvrez et choisissez **Sélection comme squelette** en ②. Sans noyau commun, réduisez la série ou modifiez le squelette.

Comparez 2 à 64 molécules individuelles entières. La recherche de squelette admet 100 atomes lourds connexes par molécule. Développez d’abord les abréviations.

<a id="guide-46"></a>

### Similarité et groupes

Gardez les six molécules de `series.chemdoc`. Dans **Analyse → Analyse des squelettes et des groupes…**, passez à **Similarité et regroupement**.

![① Mode d’analyse　② Seuil de regroupement　③ Tᵢⱼ　④ T · ΔM](figs/fr/lab-cluster.webp)

1. Réglez ② sur 0,50. Les deux groupes sont encadrés le long de la diagonale. Les lignes et colonnes suivent l’ordre des groupes et gardent les numéros des structures.
2. Survolez ③ pour voir une paire. Éloignez le pointeur pour rétablir la sélection. Sélectionnez par clic ou avec les flèches et localisez avec Entrée. La similarité T en ④ vaut 1 sur la diagonale.
3. Montez le seuil à 0,60 et comparez le nombre de groupes. **Exporter en SVG…** enregistre la matrice et **Exporter en TSV…** les valeurs.

La similarité de Tanimoto mesure le recouvrement des empreintes de Morgan de rayon 2. Le regroupement se fait autour d’une molécule centrale. Certaines paires du groupe peuvent rester sous le seuil. Ces empreintes ne distinguent pas tous les stéréoisomères.

<a id="guide-64"></a>

### Calculer la composition selon les proportions

![① Nombre　② Composition　③ Copier le tableau](figs/fr/measure-ratio.webp)

1. Sélectionnez une structure entière. Les molécules indépendantes ne sont pas additionnées par défaut. Fixez une référence dans les [propriétés en direct](#guide-29) pour comparer les écarts.
2. Dessinez et sélectionnez l’éthanol et l’eau. Dans **Chimie**, ouvrez **Calculer selon les proportions**. En ①, entrez 2 pour l’éthanol et 1 pour l’eau. Utilisez des entiers de 1 à 99.
3. Vérifiez C₄H₁₄O₃, la charge nette et 110,0943 Da (valeur copiée 110,094294 Da) en ②. Copiez avec ③. Le dessin reste intact. Validez les proportions des sels et solvates d’après la fiche de l’échantillon.

<a id="guide-65"></a>

### Créer une série à partir d’un tableau de groupes R

![① Tableau des substituants　② Colonnes · Aperçu　③ Insérer](figs/fr/series-table.webp)

1. Ouvrez `series-sites.chemdoc` puis **Structure → Conception de séries et de polymères → Générer des structures par table de groupes R**. Dans ①, saisissez un composé par ligne dans l’ordre identifiant, R1, R2.

```
ID R1 R2
1a H H
1b F H
1c Cl H
1d Br H
1e OMe H
1f CN H
```

2. Vérifiez OMe pour 1e et CN pour 1f en ②. Cliquez sur ③ pour insérer les copies en gardant le noyau. Avec **Remplacer les substituants**, cochez les groupes terminaux liés par une liaison simple. L’astérisque de `*OC` marque le point d’attache.
3. Sélectionnez le noyau pour **Nettoyer en conservant la sélection fixe**. Faites un clic droit sur une liaison simple hors cycle et utilisez **Pivoter autour du point d’attache** pour tourner un côté. Après déplacement d’une copie, répétez le décalage avec Ctrl+D.
4. Sélectionnez une partie d’un cycle ou les deux extrémités d’une chaîne. Seuls les autres atomes de la même structure peuvent se déplacer. La stéréochimie est conservée.

<a id="guide-66"></a>

### Aligner et comparer les squelettes

![① Référence　② Aperçu　③ Appliquer](figs/fr/series-fit.webp)

1. Ouvrez `series.chemdoc` puis **Structure → Conception de séries et de polymères → Aligner et comparer les squelettes**. Choisissez #1 en ①. En ②, les groupes hors du noyau sont surlignés. Dans #2, remplacer F par Cl ajoute 16,46 g/mol (au survol 16,455 g/mol).
2. Si la série est alignée, ③ est grisé. Tournez une molécule et réessayez. La référence reste fixe. Les autres molécules subissent une rotation et une mise à l’échelle uniforme. Vérifiez la stéréochimie en cas de correspondances multiples.
3. Repérez les paires avec **Vérifier les doublons et les isomères** puis numérotez la série avec **ID du composé**. Cochez **Verrouiller le numéro** pour conserver un identifiant.

<a id="guide-70"></a>

### Enregistrer les lots et vérifier la HRMS

![① Lots · HRMS　② Ion · m/z mesuré　③ Calculé　④ Appliquer](figs/fr/record-hrms.webp)

1. Ouvrez `synthetic-record.chemdoc` puis **Analyse → Fiches des composés**. Toutes les données sont simulées. Vérifiez Demo-01 et le lot Demo-A en ①. Ajoutez un lot par répétition.
2. En ②, choisissez `[M + H]+` et saisissez ESI et 153.054927. En ③, la valeur calculée est 153.0546 (au survol 153.054621), soit un écart de +2,0 ppm. Vérifiez charge et adduit.
3. Cliquez sur ④ et enregistrez le dessin. Après modification d’une structure, vérifiez son lien avec la fiche avant d’utiliser les mesures.

<a id="guide-80"></a>

### Énumération et filtrage

![① R2　② Énumérer　③ SDF　④ Insérer la sélection](figs/fr/guide-enumerate.webp)

1. Ouvrez `pyridine-r.chemdoc` et choisissez **Structure → Conception de séries et de polymères → Énumération et filtrage**. Gardez `H F Cl Br` pour R1 et saisissez `H F Me OMe` en ①.
2. Cliquez sur ②. Par symétrie, les 16 combinaisons donnent 15 structures distinctes. Filtrez par SMARTS ou par propriété. **Substitution sur un site** compare les structures qui diffèrent sur un seul site.
3. Cochez les lignes à exporter en SDF avec ③ ou à insérer avec ④. Le tableau est disponible en TSV et les doublons séparément. La limite est de 4096 combinaisons par calcul.

<a id="guide-95"></a>

### Différences de structure

![① Référence　② Variation　③ Toutes les modifications　④ Exporter en SVG…](figs/fr/guide-changes.webp)

1. Importez les deux bromoanisoles avec Ctrl+I. Ouvrez **Structure → Conception de séries et de polymères → Différences de structure** et choisissez la référence en ①.

```
COc1ccc(Br)cc1
COc1cc(Br)ccc1
```

2. Cliquez sur les liaisons rompues et formées en ② pour repérer le carbone lié à Br. Revenez avec ③ et exportez le SVG en ④. La symétrie autorise plusieurs appariements. Pour une version antérieure, utilisez **Historique local → Comparer à la version actuelle**.

<a id="guide-96"></a>

### Données atomiques

![① Nom de champ　② Valeur du champ　③ Enregistrer](figs/fr/guide-dat.webp)

1. Dans `aspirin.chemdoc` sélectionnez l’oxygène du carbonyle de l’acétyle. Ouvrez **Données atomiques → Ajouter des données atomiques**. Saisissez Site en ① puis Acetyl C=O en ② et cliquez sur ③.

2. Le dessin conserve les groupes DAT. En MOL ou SDF, cochez l’ajout des données atomiques et gardez le groupe sur une même fiche. Chargez les requêtes via **Recherche de sous-structure…**.

3. Après Ctrl+E en CDX ou CDXML, vérifiez réactifs et correspondances. Préférez CDXML pour les radicaux et listes d’éléments. En RDfile chaque étape a son RXN. Lots, quantités et mise en page restent dans le dessin.

<a id="guide-97"></a>

### Séries de composés

![① Portée　② Vue d’ensemble　③ Structure　④ Exporter figures et tableaux…](figs/fr/guide-desk.webp)

1. Ouvrez `ndi-series.chemdoc` et **Analyse → Séries de composés**. En ① choisissez le noyau R1, R2. Comparez noms, propriétés et HRMS des trois dérivés en ②.

2. Cochez les structures en ③ puis exportez figures et tableaux en ④. Les maxima mesurés d’absorption et d’émission et Φ proviennent de **Fiches des composés**.

![① Aperçu de la structure　② R1, R2　③ Aperçu　④ Ajouter une ligne](figs/fr/guide-derivatives.webp)

3. Cliquez sur **Modifier les groupes R**. D’après ① ci-dessous, entrez Me et Et en ②. Vérifiez les sites en ③ et ajoutez une ligne en ④. Donnez des identifiants uniques puis cliquez sur **Insérer** et enregistrez.

<a id="guide-98"></a>

### Exporter les figures et tableaux d’une série

![① Colonnes　② Figures　③ Exporter figures et tableaux…](figs/fr/guide-figures.webp)

1. Ouvrez `ndi-series.chemdoc`. Dans **Séries de composés**, cochez les structures dans **Vue d’ensemble** puis ouvrez **Figures**. Réglez le nombre de colonnes en ① et vérifiez les identifiants et l’orientation en ②.

2. Cliquez sur ③ et décompressez le ZIP dans un nouveau dossier. Utilisez les SVG pour la mise en page. Vérifiez chaque formule dans `Compounds.tsv`, puis les colonnes et les conditions de mesure avant de partager les fichiers.

## Réactions, voies et stœchiométrie

<a id="guide-17"></a>

### Flèches et conditions

![Flèche](figs/fr/arrowtools.webp)

![Conditions](figs/fr/arrows.webp)
![Modifier les conditions de plusieurs étapes](figs/fr/conditions.webp)

1. Sur fond vide, appuyez sur `A`. Cliquez pour une flèche à droite ou tracez par pas de 15° (`Alt` libère l’angle). Tirez ensuite une extrémité librement ou par pas avec `Shift`. Réglez aussi longueur et angle à droite.
2. Avec `V`, ne sélectionnez que cette flèche. À droite, utilisez **Flèche → Au-dessus** → `THF` → `Ctrl+Enter`. Puis **En dessous** → `25 °C, 2 h` → `Ctrl+Enter`.
3. Déplacez par la tige, réglez longueur et direction par les points aux extrémités. Vérifiez le recentrage des deux lignes. Recliquez sur la condition pour modifier. `Esc` annule.
4. Glissez une condition seule pour la détacher. Supprimer la flèche laisse les textes. Pour tout enlever, encadrez les deux textes et la flèche puis choisissez **Édition → Supprimer**.

Sur une flèche droite, ouvrez **Conditions…**. En haut, réactifs et catalyseur. En bas, solvant, température, durée et rendement. `60`, `2`, `85` donnent 60 °C, 2 h, 85 %. Essayez aussi `30 min`. Le texte reste en note.

Sélectionnez les flèches droites avec `Shift`. Même bouton, puis [modèle](#guide-67) ou THF, 25 et 2. Vérifiez chaque étape puis **Appliquer**. Par défaut, **Remplir uniquement les champs vides**. Champs vides, rendements et notes inchangés. `Ctrl+Z` annule le lot. Si les conditions masquent un réactif, décochez **Déplacer les structures de réactifs superposées** pour le garder en place. Si besoin, ajustez à la main.


| Notes → Flèche | Utilisation |
| --- | --- |
| Flèche de réaction, Flèche réversible ou d’équilibre | Processus unidirectionnel, réversible ou à l’équilibre |
| Flèche de résonance, Flèche de rétrosynthèse | Formes mésomères ou rétrosynthèse |
| Flèche courbe (doublet d’électrons), Demi-flèche (un électron) | Transfert d’un doublet ou d’un électron |
| Aucune réaction, Flèche en pointillés | Absence de réaction ou autre voie précisée en légende |
| Équilibre en faveur des produits, Équilibre en faveur des réactifs | La flèche longue indique le côté favorisé |
| Grosse flèche creuse, Inhibition (⊣), Flèche de dipôle | Processus, inhibition ou polarité de liaison |

Changez le type dans la liste. **Inverser le sens** permute les extrémités. Pour courbes et hameçons, déplacez le milieu ou réglez **Courbure**. **Inverser la courbure** change seulement la courbure. Pour un hameçon sans boutons de condition, annotez avec `T`.

**Étape suivante.** Sélectionnez une structure. `Ctrl+→` ajoute à droite une flèche qui évite le texte et une copie à modifier, avec les vérifications d’importation en attente. Les quatre directions fonctionnent. Voir [Voies de synthèse](#guide-62).

> [!TIP]
> Sélectionnez ensemble une flèche de réaction droite et un texte indépendant. Choisissez **Placer comme condition au-dessus** ou **Placer comme condition en dessous**. Pour détacher le texte, sélectionnez la condition puis **Dissocier de la flèche**.

<a id="guide-47"></a>

### Équilibrage et rendement

Ouvrez `esterification.chemdoc` puis **Analyse → Analyse de réaction → Tableau stœchiométrique…**. On voit dans l’ordre l’acide acétique, l’éthanol, l’acétate d’éthyle et l’eau.

![① Équilibrer　② Engagé / isolé　③ Masse théorique (mg)　④ Rendement (%)](figs/fr/lab-stoich.webp)

1. Vérifiez les réactifs au départ de la flèche et les produits à la pointe. Excluez solvants et catalyseurs sous **Rôle**. Si nécessaire, cliquez sur **Inverser la réaction**, puis sur ①. Les quatre coefficients valent 1.
2. Choisissez les unités. En ② entrez **1 mmol** d’acide et **3 mL** de solution d’éthanol à **0,5 mol/L**. On obtient 1,5 mmol d’éthanol, soit 1,5 équivalent. L’acide est limitant. Les équivalents se rapportent aux moles du premier réactif limitant. Le facteur compare chaque quantité à son besoin stœchiométrique. L’éthanol atteint 1,5 fois ce besoin, soit 50 % d’excès.
3. En ③ la masse théorique d’ester vaut 88,11 mg. Pour 75 mg isolés à 100 % de pureté, le rendement en ④ est de **85,1 %**. Laissez la masse d’eau isolée vide pour ignorer son rendement.
4. Les quantités restent dans l’onglet. Vérifiez le périmètre, cochez **Enregistrer avec le dessin**, fermez le tableau et enregistrez le `.chemdoc`. Un autre périmètre remplace le tableau de l’étape. Décochez pour effacer ses quantités (action réversible). Avant partage, vous pouvez tout effacer. Conservez l’original et le TSV. Les anciennes versions ne lisent pas les dessins protégés avec tableaux. Partagez une [copie compatible](#guide-105).

En mg ou g, vous pouvez préciser la pureté. En mL, indiquez la concentration molaire. L’équilibrage vérifie éléments, isotopes et charge. Si plusieurs solutions indépendantes existent, entrez les coefficients vous-même.

Cliquez sur la structure en début de ligne pour la localiser. Le tableau [s’ancre](#guide-21) et conserve vos saisies.

<a id="guide-48"></a>

### Correspondance des atomes

Dans `esterification.chemdoc`, choisissez **Analyse → Analyse de réaction → Correspondance des atomes…**. Vérifiez le rôle de chaque composant et comparez les atomes de même numéro.

![① Correspondance　② EtOH　③ EtOAc　④ Copier le SMILES de réaction　⑤ Paires d’atomes](figs/fr/lab-map.webp)

1. Si ① propose plusieurs solutions, comparez les liaisons rompues en orange, celles formées en bleu et le tableau des changements. La connectivité seule peut laisser un doute sur l’origine des atomes.
2. Pour conserver l’oxygène de l’éthanol dans l’ester, cliquez sur l’oxygène ② à gauche, puis ③ à droite. Un point près du numéro indique une paire fixée. O 7 se lie à C 2.
3. Recliquez sur l’atome fixé à gauche pour libérer la paire ou utilisez **Libérer les paires** pour recommencer. Si des produits manquent, cochez **Autoriser une correspondance partielle**.
4. Ouvrez ⑤ pour voir les paires. ↑ et ↓ changent de ligne, Espace fixe ou libère et Entrée localise. Zoomez avec + et −. Cliquez sur ④ pour copier le SMILES de réaction.

Le TSV contient les changements et les paires, le SVG le schéma. À dessin et périmètre inchangés, les paires fixées restent disponibles jusqu’à la fermeture. Enregistrez les [correspondances importées](#guide-57) en `.chemdoc`.

**Exporter en RXN…** écrit les rôles et correspondances actuels en RXN V3000. Exportez avant de fermer le document pour conserver les paires fixées temporairement.

<a id="guide-59"></a>

### Aligner et disposer une réaction

Ouvrez `esterification.chemdoc`. Appuyez sur `V` et faites glisser le produit par une liaison. Relâchez quand le pointillé rejoint la flèche. Maintenez `Alt` pour déplacer librement ou `Shift` en cours de déplacement pour bloquer un axe. `Esc` annule.

![Le produit est dans l’axe de la flèche. Les repères indiquent des espaces égaux de part et d’autre du signe +.](figs/snap-reaction.webp)

Affichage → Repères intelligents aligne aussi les bords et les lignes de base. Cliquez à l’angle des Règles pour passer des cm aux pt. Déplacez le Réticule pour fixer l’origine. Activez Aligner sur la grille si besoin. Les repères ne sont pas exportés.

Dans `figure-text.chemdoc`, double-cliquez sur la flèche. Tapez `Ctrl+Shift+X` ou choisissez Structure → Tracer une réaction → Organiser la réaction. Placez les réactifs au-dessus de la flèche. Pour plusieurs étapes, voir [74 · Voies de synthèse](#guide-62).

![① Espacement　② Longueur de flèche　③ Appliquer](figs/fr/rx-arrange.webp)

Réglez ①. Laissez ② vide pour adapter la flèche aux conditions. Une réaction plus large que la largeur totale est répartie sur plusieurs lignes. Vérifiez les signes + ajoutés et les légendes sous les structures. Cliquez sur ③. `Ctrl+Z` annule la mise en page.

<a id="guide-62"></a>

### Voies de synthèse

Ouvrez `route.chemdoc`. Ses six étapes tiennent sur une ligne et la barre d’état signale qu’elles dépassent deux colonnes. Cliquez sur ce message ou appuyez sur `Ctrl+Shift+X`.

![① Largeur totale　② Retour à la ligne　③ Alignement　④ Aligner les systèmes cycliques identiques　⑤ Appliquer](figs/fr/route.webp)

1. En ① choisissez une largeur d’une ou deux colonnes ou une largeur personnalisée. La voie se répartit sur cette largeur. **Sans retour à la ligne** garde une seule ligne.
2. Dans ②, choisissez la position de la flèche. **Flèche en début de ligne** place la flèche sur la ligne suivante. **Aller-retour (serpentin)** alterne le sens. **Garder les lignes et colonnes** conserve les sauts de ligne. Une flèche de réaction importée qui se retrouverait seule sur une ligne relie les deux lignes à la verticale.
3. Les conditions longues sont coupées en priorité après une virgule ou un point-virgule. Décochez **Couper les conditions longues** pour garder une seule ligne.
4. Cochez ④ si les cycles de même taille et orientation se correspondent sans ambiguïté. Les cycles benzéniques neutres et les cycles à six carbones fusionnés, comme dans le naphtalène, peuvent s’aligner malgré des formes de Kekulé différentes. La translation conserve les ordres de liaison. Cliquez sur ⑤. Conditions et noms suivent les structures. `Ctrl+Z` annule.

Pour n’organiser qu’une partie, sélectionnez d’abord ses structures et ses flèches. Les schémas ramifiés, convergents ou cycliques gardent leur forme. Ils sont alignés mais pas répartis sur plusieurs lignes. Choisissez toutes les flèches de réaction. En [édition par lot](#guide-67), cochez **Organiser la réaction à l’application** si disponible pour voir tout le schéma.

Pour dessiner vite, sélectionnez une structure, appuyez sur `Ctrl+→` et modifiez la copie derrière la nouvelle flèche. Ou appuyez sur `Ctrl+I` et saisissez le [SMILES de réaction](#guide-57) `A>agent>B>agent>C`.

<a id="guide-67"></a>

### Vérifier la voie de réaction

![① Tableau stœchiométrique…　② Fermer](figs/fr/route-check.webp)

1. Ouvrez `linked-yield.chemdoc` puis **Analyse → Analyse de réaction → Vérifier la voie de réaction**. En ①, vérifiez rôles et coefficients dans le tableau enregistré. Sans tableau, les coefficients valent d’abord 1. Un sous-produit omis peut entraîner une alerte.
2. Gardez **Enregistrer avec le dessin** coché et remplacez les 75 mg d’acétate d’éthyle obtenus par 70 mg. Le rendement passe de 85,1 % à 79,4 %. Vérifiez-le dans **Conditions** et utilisez **Utiliser le rendement**. Une saisie manuelle rompt le lien.
3. Fermez avec ②. **Modèles de réaction** propose des voies ramifiées, convergentes et parallèles. Remplacez les repères et vérifiez la disposition avec Ctrl+Shift+X. Les modèles enregistrés excluent fiches, tableaux et rendements.

En [édition par lot](#guide-17), choisissez **Reprendre ces conditions** avant la saisie pour copier les champs communs de l’étape affichée. Chaque étape conserve son rendement et ses notes. Utilisez **Modèles de conditions** pour enregistrer localement réactifs, catalyseur, solvant, température et durée. Cliquez sur l’aperçu pour l’agrandir, faites défiler le dessin et cliquez de nouveau pour revenir à la vue d’ensemble. Si la réaction a aussi été réorganisée, `Ctrl+Z` annule à la fois le texte et la mise en page.

> [!NOTE]
> Après un retour à la ligne, contrôlez réactifs et produits dans **Vérifier la voie de réaction**. Sélectionnez une flèche puis **Étape de la flèche sélectionnée** dans la feuille de calcul. Vérifiez la quantité obtenue et le rendement.

<a id="guide-81"></a>

### Quantités par étape

![① Quantité cible　② Étape 2　③ Indicateurs de masse　④ TSV　⑤ Enregistrer le plan](figs/fr/guide-plan.webp)

1. Ouvrez `stepwise.chemdoc` et choisissez **Analyse → Analyse de réaction → Quantités par étape**. En ①, fixez la cible à 6 mmol du produit de l’étape 2.
2. En ②, vérifiez que l’éthanol provient de l’étape 1. Des rendements de 80 % et 75 % donnent 60 % au total. Examinez les apports externes et les quantités par étape.
3. Comparez AE, RME et PMI en ③. Avec les proportions réellement engagées et 1,5 g d’autres apports à l’étape 2, le PMI vaut 4,90. Utilisez ④ pour exporter le TSV et ⑤ pour enregistrer le plan dans le dessin.

<a id="guide-100"></a>

### Répartition et comparaison de voies

![① Manque　② Répartition　③ Exporter en TSV…　④ Enregistrer le plan](figs/fr/guide-split.webp)

1. Ouvrez `allocation.chemdoc`. Cliquez sur ① dans **Analyse → Analyse de réaction → Quantités par étape**. En ② les branches demandent 40 mg et 35 mg sur 70 mg. Il manque 5 mg. Vérifiez origine, lots et masse obtenue.

2. Consultez rendement global, AE, PMI et facteur E dans **Comparer** et **Indicateurs de masse**. Exportez le TSV en ③ et enregistrez en ④. Dans **Vérifier la voie de réaction** vérifiez **Centre réactionnel…**, cochez la confirmation et utilisez **Exporter les étapes en ZIP…**.

3. Avec Ctrl+Shift+X fixez la largeur et cochez **Réorganiser après modification**. Vérifiez flèches et conditions après remplacement d’un intermédiaire. Adaptez d’abord les verrouillages gênants.

## RMN et spectrométrie de masse

<a id="guide-49"></a>

### Prédire les déplacements RMN

Dans `spectra.chemdoc`, ouvrez **Analyse → Prédiction RMN…**. Commencez par la première molécule, l’acétate d’éthyle.

![① Structure　② Noyau　③ Superposer　④ Fréquence d’observation　⑤ Site　⑥ Exporter l’analyse des pics　⑦ Copier les déplacements](figs/fr/nmr.webp)

1. En ① choisissez C₄H₈O₂ et en ② ¹H. Passez au DMSO-d₆. Avec ③ superposez la prédiction dans CDCl₃. Le bleu correspond au solvant actif, l’orange à la référence. Δδ vaut la valeur active moins la référence.
2. En ④ saisissez `600` et validez par Entrée. La fréquence sert à convertir les ppm en Hz. Réglez séparément la fréquence d’observation du ¹³C après avoir changé de noyau.
3. Pointez un pic bleu ou orange pour repérer son site en ⑤ et sur la structure. Dans le tableau, ↑ et ↓ changent de ligne, ← et → de spectre, principal ou de référence.
4. Avec ⑥ exportez le rapport SVG avec structure, vue actuelle et tableau complet des pics. Pour le zoom et les mesures, voir [Mesurer et exporter les pics](#guide-50).
5. Avec ⑦ copiez les déplacements prédits du spectre principal par δ décroissant. Pour ¹H, le nombre prévu de protons est entre parenthèses.

Pour ¹H et ¹³C, choisissez CDCl₃, DMSO-d₆ ou **Non précisé**. Les protons échangeables dans le DMSO-d₆ ont une prédiction générale sans écart de solvant. ¹⁹F et ³¹P utilisent des modèles généraux. **Modèles et données** indique erreurs et sources.

<a id="guide-50"></a>

### Mesurer et exporter les pics

Gardez le spectre ¹H de [Prédire les déplacements RMN](#guide-49) et désactivez la superposition. La position du pointeur figure en haut à droite. Près d’un pic, le site s’affiche à gauche.

![① Mesurer la distance　② Pics dans la plage　③ Δδ · Δν](figs/fr/nmr-tools.webp)

1. Avec ① faites glisser du pic vers 1,97 ppm à celui vers 1,18 ppm. L’écart en ③ utilise les valeurs non arrondies. À 600 MHz, 0,7909 ppm vaut environ 474,53 Hz.
2. Avec ② sélectionnez de 2,1 à 1,0 ppm. L’outil compte les sites prédits et les noyaux, ici deux sites et six protons.
3. Dans **Réglages**, choisissez la largeur des raies et le repère du solvant. Sélectionnez **Premier ordre** sous **Couplage**. Double-cliquez sur la ligne CH₂ de l’acétate d’éthyle et mesurez l’écart entre deux raies voisines du quadruplet (environ 7,1 Hz). En ¹H, vous pouvez aussi choisir **Simulation de spin**. Sans valeur J adaptée, seul le centre apparaît.

Graphique actif, + et − règlent le zoom, ← et → déplacent, ↑ et ↓ règlent la hauteur en 1D, `[` et `]` changent de vue, Début réinitialise. Cliquez sur un en-tête pour trier. Entrée cible le pic.

| Action | Méthode |
| --- | --- |
| Zoom | Molette autour du pointeur, cadre de zoom ou + et −. |
| Déplacement et hauteur | Glissez avec Maj ou le bouton central. Alt et la molette règlent la hauteur 1D. |
| Ciblage et retour | Double-cliquez sur la ligne. Revenez avec Vue précédente. Double-cliquez sur le tracé ou choisissez Spectre entier pour réinitialiser. |
| Étiquettes | Cliquez sur l’icône d’étiquette de la barre d’outils. |
| Export | Tableau ou TSV pour les valeurs. SVG et rapport gardent les repères. Revenez au zoom par cadre pour les effacer. Le rapport ajoute la structure et tous les pics. |

<a id="guide-51"></a>

### Corrélations 2D

Dans la fenêtre RMN, ouvrez **2D** en ① et choisissez le type de corrélation. L’axe horizontal donne les déplacements ¹H. L’axe vertical dépend du type choisi. Les deux sont en ppm.

![① 2D　② HSQC　③ δ ¹H · δ ¹³C](figs/fr/nmr-2d.webp)

| Type | Condition d’affichage d’un point |
| --- | --- |
| HSQC | ¹H et ¹³C reliés directement par une liaison. |
| HMBC | ¹H et ¹³C séparés par deux ou trois liaisons. |
| COSY | Protons portés par des atomes lourds voisins, séparés par trois liaisons. |

Pour l’acétate d’éthyle dans le DMSO-d₆, choisissez HSQC. En ③ sélectionnez la ligne vers 4,12 / 60,4 ppm. Le CH₂ du groupe éthoxy est repéré à gauche. Survolez ② puis les autres points. Tracez un cadre pour agrandir les deux axes.

Les points proviennent de la connectivité et des déplacements prédits. Leur taille ne renseigne pas sur l’intensité des pics croisés.

<a id="guide-52"></a>

### Profil isotopique

Dans `spectra.chemdoc`, ouvrez **Analyse → Prédiction du profil isotopique…** et sélectionnez la deuxième molécule, le 1,2-dibromobenzène.

![① Ion　② Pouvoir de résolution　③ Intensité relative minimale　④ m/z](figs/fr/ms.webp)

1. Réglez ① sur `[M + H]⁺`, ② sur 60000 et ③ sur 0,5 %. Les trois pics principaux à *m/z* 234.8753, 236.8732, 238.8712 ont des intensités proches du rapport 1∶2∶1.
2. Lisez en ④ le *m/z*, l’intensité relative et les composantes regroupées. Le pic de base est à 100 %. Le *m/z* monoisotopique affiché en bas peut différer de celui du pic le plus intense.
3. Augmentez le pouvoir de résolution et zoomez sur des pics voisins pour comparer la structure fine. Abaissez le seuil pour voir des pics faibles. Revenez au spectre complet, changez d’ion et exportez l’analyse.

Une structure de charge nette non nulle est calculée telle quelle. Pour une molécule neutre, choisissez un adduit, une déprotonation ou une charge multiple. La prédiction se limite à la distribution isotopique et exclut les ions fragments. `[M − H]⁻` retire en priorité un H non marqué, sinon un ¹H explicite. D et T sont exclus.

<a id="guide-71"></a>

### Comparer les spectres et les tables de pics

![① Importer des spectres　② Absorption · Émission　③ Normaliser · Exporter le tableau des pics](figs/fr/measured-data.webp)

1. Dans **Spectres mesurés** de `synthetic-record.chemdoc`, cochez les deux courbes simulées en ②. Importez séparément absorption et émission avec ①. Préparez deux colonnes TXT, CSV ou TSV, longueur d’onde en nm croissante ou décroissante et intensité. Les spectres JCAMP-DX continus en nm sont aussi acceptés. En cas d’erreur au point de contrôle différentiel, comparez la ligne indiquée à la dernière valeur de la ligne précédente.
2. La normalisation en ③ ne modifie que le graphique. Pointez la courbe pour lire l’intensité brute. Après un clic, ← → parcourt les points et ↑ ↓ change de spectre. Exportez les valeurs brutes, les pics ou le SVG. Le ZIP contient un TSV à deux colonnes par spectre et un tableau des pics.
3. Les pics sont à 400 et 500 nm, leurs largeurs à mi-hauteur sur fond nul à 36 et 56 nm. Vérifiez composé, lot et conditions avant **Ajouter une mesure à partir des pics**. Le déplacement de Stokes vaut 100 nm ou 5000 cm⁻¹.

<a id="guide-72"></a>

### Intégrales proton et éclatement du premier ordre

![① Simulation au premier ordre　② δ · Intégrale · J　③ Simuler](figs/fr/j-lines.webp)

1. Dans **RMN** de `synthetic-record.chemdoc`, vérifiez 400 MHz, DMSO-d₆ et les intégrales 8 / 8. Contrôlez les protons échangeables et les chevauchements sur le spectre original.
2. Dépliez ①. Dans ②, entrez par ligne déplacement en ppm, intégrale et J en Hz. `7.91 2 8.8` donne un doublet espacé de 0,022 ppm. Omettez J pour un singulet.

```
7.91 2 8.8
7.01 2 8.8
3.82 3
```

3. Essayez uniquement `7.20 2 8.4×2 1.2`. Six raies apparaissent en ③. Exportez positions et aires relatives en TSV. Seuls les couplages de spin ½ saisis sont simulés, sans effets du second ordre.

<a id="guide-84"></a>

### Simulation de spin

![① Réglages　② Couplage　③ CH₂　④ Exporter l’analyse des pics…](figs/fr/guide-spin.webp)

1. Ouvrez `spectra.chemdoc` et choisissez **Analyse → Prédiction RMN…**. Pour le spectre ¹H de l’acétate d’éthyle, ouvrez ① et sélectionnez **Premier ordre** en ②.
2. Double-cliquez sur la ligne CH₂ en ③ pour agrandir le quadruplet. L’écart entre raies est d’environ 7,1 Hz. Passez à **Simulation de spin** pour étudier les effets du couplage fort.
3. La simulation traite jusqu’à 7 protons par réseau local. Les réseaux plus grands utilisent l’approximation du premier ordre pour les couplages connus. Exportez l’analyse des pics en ④ et notez le solvant et la fréquence.

<a id="guide-101"></a>

### Comparer les spectres RMN

![① Référence　② Atome　③ Solvant　④ Lien　⑤ Exporter en SVG…](figs/fr/guide-signals.webp)

1. Dans `series.chemdoc` ouvrez **Analyse → Comparer les spectres RMN**. Choisissez la première structure en ①, C2 en ② et CDCl₃ en ③. Corrigez les correspondances en ④. Les deux noyaux suivent le même site.

2. Empilez ou superposez. Faites glisser pour agrandir, double-cliquez pour rétablir. Δδ utilise les centres non arrondis. Le carbone de la ligne 2 donne +0,03 ppm. Utilisez ⑤ pour le SVG et le TSV pour recalculer.

3. En [prédiction individuelle](#guide-49), choisissez un site 1D, saisissez **Attribution du pic** puis Entrée. Activez **Inclure les attributions** pour exporter les annotations.

## Propriétés en solution et photophysique

<a id="guide-73"></a>

### Ajuster le pKₐ à partir d’un titrage et estimer log D

![① Ajuster le pKₐ aux données de titrage　② pH et signal　③ Ajuster le pKₐ](figs/fr/titration.webp)

1. Dans **Analyse → Dissociation et partage**, dépliez ① et chargez `simulated-titration.tsv` avec **Charger les données…**. Les colonnes de ② donnent le pH puis un signal linéaire en fonction de la fraction de l’espèce.
2. Vérifiez les deux plateaux et cliquez sur ③. La simulation donne un pKₐ de 4,65. Choisissez **Utiliser la valeur ajustée** puis pH 4,65 et log P 2. La fraction neutre vaut 50 % et log D environ 1,70.
3. Le modèle suppose un seul équilibre et le passage de la seule forme neutre en phase organique. Pour une base, utilisez le pKₐ de l’acide conjugué. La structure estime log P de la forme neutre. Saisissez ou ajustez le pKₐ séparément.

<a id="guide-85"></a>

### Émission et chromaticité

![① Émission et chromaticité　② Spectre d’émission　③ Type d’intensité　④ Calculer　⑤ SVG](figs/fr/guide-emission.webp)

1. Ouvrez `synthetic-record.chemdoc` et choisissez **Analyse → Analyse photophysique…**. Sélectionnez **Émission et chromaticité** en ① et cliquez sur **Exemple**.
2. Importez ou collez en ② deux colonnes de longueurs d’onde (nm) et d’intensités. Choisissez l’énergie ou le nombre de photons en ③. Vérifiez la ligne de base et les bornes avant de cliquer sur ④. En présence de valeurs négatives après correction, l’intégrale tient compte du signe. Le barycentre et les coordonnées chromatiques restent vides. Vérifiez le minimum et la ligne de base.
3. Avec un pas de 2 nm, l’exemple donne un pic à 526 nm, une FWHM de 86,9 nm, un barycentre de 530,7 nm et une intégrale de 97,3. Choisissez CIE 1931 pour agrandir le diagramme au point (0,267 / 0,552).
4. Survolez les valeurs pour afficher plus de chiffres. En ⑤, exportez le SVG ou choisissez TSV pour les valeurs. Utilisez vos données pour ajouter une mesure. Les exemples servent à l’entraînement.

> [!TIP]
> Vous pouvez aussi ouvrir **Fiches des composés → Photophysique**. Vérifiez les conditions d’acquisition et les unités d’intensité pour l’échantillon et la référence.

<a id="guide-86"></a>

### Ajustement des durées de vie

![① Courbe de déclin　② Unité de temps　③ IRF　④ Calculer　⑤ SVG](figs/fr/guide-decay.webp)

1. Ouvrez **Fiches des composés → Photophysique → Ajustement des durées de vie**. En ①, saisissez le temps croissant et l’intensité. En ②, sélectionnez l’unité de temps et 1 à 3 composantes ou le mode automatique.
2. Réglez l’intervalle et le fond. Si vous disposez d’une IRF, entrez-la en ③ après alignement sur la même grille temporelle uniforme, avec autant de points que la décroissance. Cliquez sur ④.
3. Examinez les résidus et les erreurs types. Dans l’exemple, la durée de vie pondérée par les amplitudes τA vaut 2,37 ns et celle pondérée par les intensités τI vaut 3,83 ns. Exportez la figure ou les données en ⑤. Si le fond ajusté par le modèle de Poisson atteint la borne zéro, les SE supposent ce fond fixé à zéro. Pour une seule exponentielle, la plage de profil à ΔD = 3,84, si disponible, indique la sensibilité. Elle ne donne pas d’intervalle de confiance.

<a id="guide-87"></a>

### Rendement quantique relatif

![① Échantillon　② Référence　③ n　④ Φref　⑤ Calculer](figs/fr/guide-quantumyield.webp)

1. Ouvrez **Fiches des composés → Photophysique → Rendement quantique relatif**. Pour l’échantillon ① et la référence ②, entrez l’absorbance à l’excitation et l’intégrale corrigée en photons. Utilisez les mêmes conditions de mesure.
2. Entrez les deux indices de réfraction en ③ et le rendement de référence en pourcentage en ④. Utilisez un point ou au moins trois par série. Une ordonnée à l’origine libre exige au moins trois points par série.
3. Cliquez sur ⑤. Pour Φref = 55 %, l’exemple donne Φ = 46,59 %. SE reflète l’incertitude des pentes. Évaluez séparément l’étalonnage et les effets de filtre interne. Avec une ordonnée à l’origine fixée, un R² négatif indique une erreur supérieure à celle de la moyenne. Vérifiez le blanc et l’ordonnée à l’origine.

<a id="guide-88"></a>

### Stern–Volmer

![① Concentration et signal　② Unité de concentration　③ Extinction dynamique　④ Calculer](figs/fr/guide-quenching.webp)

1. Choisissez Stern–Volmer dans **Fiches des composés → Photophysique**. Entrez en ① la concentration en extincteur et l’intensité ou la durée de vie pour au moins trois concentrations distinctes, dont zéro.
2. Vérifiez l’unité et le signal en ② et cliquez sur ④. La régression utilise I₀/I ou τ₀/τ et fournit KSV en M⁻¹. Si R² est négatif avec l’ordonnée à l’origine fixée, vérifiez le blanc et la plage linéaire des concentrations.
3. Si l’extinction dynamique est établie indépendamment, entrez la durée de vie sans extincteur τ₀ (ns) en ③ puis cliquez sur ④ pour obtenir kq. La linéarité seule ne suffit pas à identifier le mécanisme.

<a id="guide-102"></a>

### Prédire le pKₐ, le log S et la structure fine isotopique

![① D’après la structure　② pH　③ Fraction neutre　④ Exporter les données…](figs/fr/guide-estimate.webp)

1. Importez `O=C(O)c1ccccc1` avec Ctrl+I. Dans **Analyse → Dissociation et partage**, ① estime pour l’acide benzoïque un pKₐ de 3,7 et un log S de −1,3 avec intervalles de prédiction à 90 %.

2. Entrez un pH de 3,75 en ② et lisez la fraction neutre en ③. Survolez pKₐ pour voir la valeur utilisée. La saisie remplace l’estimation. Exportez en ④.

![① Pouvoir de résolution　② Gaussien　③ Composantes fusionnées　④ Exporter l’analyse des pics…](figs/fr/guide-profile.webp)

3. Importez la caféine `Cn1cnc2c1c(=O)n(C)c(=O)n2C`. Ouvrez **Prédiction du profil isotopique**, choisissez [M + H]⁺, 30000 en ①, un seuil de 0,01 % puis **Gaussien** en ②.

4. Double-cliquez sur *m/z* 196,0901 en ③ pour voir les quatre contributions. Séparez-les avec **Isotopologues**. Exportez le rapport en ④.

> [!NOTE]
> Consultez **Méthode et domaine d’application** pour vérifier les données et le domaine de validité. Distinguez les prédictions des mesures.

<a id="guide-103"></a>

### Associer les spectres

![① Spectre　② Type　③ Structure associée　④ Ajouter aux fiches](figs/fr/guide-channels.webp)

1. Dans `synthetic-record.chemdoc`, ouvrez **Fiches des composés → Spectres mesurés**. Indiquez le même nouveau lot (par ex. Demo-B) et les mêmes conditions pour les deux courbes. Avec **Importer des spectres…** sélectionnez ensemble `simulated-abs.tsv` et `simulated-em.tsv`.

2. Cochez ①, vérifiez absorption et émission en ② et choisissez la même structure en ③. Après ④ cochez les deux courbes et utilisez **Ajouter une mesure à partir des pics** pour le décalage de Stokes. Pour CIE 1931 ne gardez que l’émission. Cliquez sur **Appliquer**. Vérifiez noms de fichiers et champs avant partage. [Unités](#guide-118)

<a id="guide-118"></a>

### Vérifier les unités d’émission

![① Données et unité d’origine　② Type d’intensité](figs/fr/guide-q-units.webp)

1. Choisissez l’émission dans Analyse photophysique. Pour l’exercice, remplacez Intensity dans la simulation `simulated-em.tsv` par `Emission (photons/s/nm)`. Collez en ①.

2. Vérifiez Photons en ②. W/nm exprime la puissance spectrale. Pour counts ou a.u., consultez les réglages de l’instrument. L’unité d’origine reste visible.

3. Le calcul CIE 1931 utilise l’énergie des photons pour la conversion. 560 mAU et 0.56 AU représentent la même absorbance. Vérifiez les données et unités d’origine dans le TSV.

## Conformères 3D et chimie numérique

<a id="guide-74"></a>

### Examiner et mesurer des conformères 3D

![① Coordonnées 3D du fichier　② Conformère · Affichage](figs/fr/conformer.webp)

1. Ouvrez `lactic-acid-3d.sdf` via **Analyse → Conformères 3D → Ouvrir un fichier 3D…**. La lecture des coordonnées ne demande aucun module supplémentaire et laisse le dessin 2D intact.
2. Faites glisser dans ① pour tourner, zoomez à la molette et réinitialisez avec Home. Choisissez dans l’ordre 2, 3 ou 4 atomes pour une distance, un angle ou un dièdre. Changez de conformère ou de style en ②.
3. Pour la génération depuis la 2D, placez le dossier `OpenDraw-3D` correspondant à côté de `OpenDraw.exe`. Spécifiez la stéréochimie. Les conformères ETKDGv3 sont optimisés par champ de force. Comparez ΔE dans un même calcul uniquement. Sans indication R/S ou E/Z, les candidats peuvent être des stéréoisomères distincts. La fenêtre 3D masque alors le ΔE du champ de force et bloque leur export.

<a id="guide-117"></a>

### Retrouver les coordonnées 3D

![① MOL 3D d’origine　② Marquer comme vérifié](figs/fr/guide-q-3d.webp)

1. Ouvrez `lactic-acid-3d.sdf`. Dans Vérification d’import du menu Structure, vérifiez les liaisons en coin, les doubles liaisons et les groupes stéréochimiques. Le dessin montre une projection 2D.

2. Si la copie 3D existe, ① exporte la table de connexion et les coordonnées d’origine avec un nouvel en-tête, sans champs SD. Gardez l’original. Les modifications du dessin ne changent pas la copie.

3. ② actualise le suivi. Le groupe AND laisse la configuration absolue indéterminée. Retirez la copie avant partage si nécessaire.

<a id="guide-83"></a>

### Orbitales moléculaires

![① Phase gazeuse　② HOMO　③ Énergies orbitalaires　④ Exporter…](figs/fr/guide-orbital.webp)

1. Utilisez la version avec `OpenDraw-3D` et `OpenDraw-xTB`. Ouvrez `dimethyl-ndi.chemdoc`, puis **Analyse → Orbitales moléculaires**. Gardez ① et cliquez sur **Calculer**.
2. Le calcul GFN2-xTB en un point sur le conformère issu du champ de force donne environ −11,49 eV pour la HOMO et −9,59 eV pour la LUMO, soit un écart de 1,90 eV. Les couleurs indiquent les phases.
3. Changez d’orbitale en ②. Faites glisser pour pivoter et zoomez avec la molette. Les vues sont synchronisées. Vérifiez les occupations en ③. Recalculez après un changement de conformère ou de milieu ALPB.
4. En ④, choisissez PNG, TSV, CUBE, XYZ ou un fichier d’entrée. Avec **Importer des fichiers…**, ouvrez un journal Gaussian ou ORCA. Vérifiez les niveaux issus de la même étape du calcul.

> [!NOTE]
> Les énergies dépendent de la méthode, du conformère et du milieu. L’écart HOMO–LUMO ne donne pas directement le gap optique.

[SOMO](#guide-106)　[ESP](#guide-107)　[CUBE / Molden](#guide-108)　[XYZ](#guide-109)　[ALPB](#guide-110)　[ODMO](#guide-112)

<a id="guide-111"></a>

### Géométrie fixe ou optimisée

![① Tâche　② Options de calcul　③ Évolution de l’écart](figs/fr/guide-q-task.webp)

1. Importez `O` avec Ctrl+I. Dans Orbitales moléculaires, choisissez en ① un calcul ponctuel à coordonnées fixes ou une optimisation qui déplace les atomes. Les deux donnent les orbitales de la géométrie finale.

2. Activez Échantillonner le potentiel électrostatique en ② et optimisez en phase gazeuse. En ③, l’écart de l’eau passe de 14.16 à 14.39 eV. Confirmez le minimum par un calcul de fréquences.

![① Orbitales à retracer　② Grille　③ Fichier d’entrée](figs/fr/guide-q-formats.webp)

3. Choisissez ① pour retracer les orbitales ou ② pour la grille CUBE de l’orbitale choisie. Cliquez ensuite sur Exporter. Esc ferme la liste.

4. ③ produit une entrée en phase gazeuse à exécuter séparément dans Gaussian ou ORCA.

<a id="guide-104"></a>

### Gaussian et ORCA

![① Chimie numérique　② Importer…　③ Aperçu de la structure　④ Tâche　⑤ Exporter…](figs/fr/guide-external.webp)

1. Importez `O` avec Ctrl+I. Dans **Analyse → Fiches des composés**, choisissez ①. Enregistrez les coordonnées (Å) dans `water.xyz`, importez en ② et vérifiez ③.

```
3
H2O
O 0 0 0
H 0.964 0 0
H -0.24 0.92 0
```

2. En ④, choisissez optimisation, PBE0, def2-TZVP, q = 0 et multiplicité 1. En ⑤, exportez un GJF pour Gaussian ou un INP pour ORCA. Pour les excitations verticales TD-DFT ou TDA, indiquez un singulet à couche fermée en phase gazeuse et le nombre d’états.
3. Lancez ce logiciel séparément. Après un arrêt normal, importez le `.log` ou `.out` complet en ②. Vérifiez la géométrie, la charge, le spin total et les niveaux HOMO / LUMO, SOMO ou α / β disponibles aux lignes indiquées. Cliquez sur **Ajouter aux fiches**, puis **Appliquer** et enregistrez.
4. Pour ΔE (enregistrement actif − référence), choisissez la même structure et les mêmes paramètres. ΔG exige aussi la convergence en phase gazeuse, des fréquences de vibration toutes positives, le même modèle thermique, la même température et la même pression. CSV / TSV en ⑤. [Orbitales](#guide-83)

> [!WARNING]
> La fiche résume le calcul. Gardez le journal. Les coordonnées seules ne donnent pas d’énergie. Vérifiez les modes pour confirmer un minimum. Recalculez après modification de la structure. Les anciennes versions peuvent refuser les nouveaux champs.

<a id="guide-112"></a>

### Retracer des orbitales archivées

![① Vérifier le fichier ODMO…　② Retracer les orbitales](figs/fr/guide-q-replay.webp)

1. Lancez un calcul ponctuel sur `CCO` en phase gazeuse. Avant de fermer, [exportez le fichier ODMO](#guide-111), cliquez sur Ajouter aux fiches et enregistrez le dessin.

2. Dans Fiches des composés → Chimie numérique, sélectionnez la fiche, puis le fichier `.odmo` via ①. Si les données correspondent, ② rétablit la vue et les orbitales sans recalcul. Sinon, la fiche reste intacte.

3. Vous pouvez importer directement le fichier dans la fenêtre des orbitales. SHA-256 vérifie son contenu. Vérifiez séparément la provenance ainsi que les coordonnées et coefficients avant tout partage.

<a id="guide-106"></a>

### Radicaux et spin

![① spGFN2-xTB · α / β　② Multiplicité　③ Canal de spin　④ Affichage et export](figs/fr/guide-mo-spin.webp)

1. Importez `[CH3]` avec Ctrl+I. Dans **Analyse → Orbitales moléculaires**, choisissez spGFN2-xTB en ①. Le radical méthyle est un doublet. Vérifiez 2S + 1 = 2 en ② avant de calculer.
2. En ③, alternez entre α et β pour examiner les occupations et les énergies de chaque canal. Ouvrez ④ et choisissez **Densité de spin** à gauche pour voir la différence des deux densités électroniques.
3. Avec GFN2-xTB classique, les deux spins partagent les orbitales spatiales. Le terme SOMO exige une occupation simple. Si les occupations sont fractionnaires, vérifiez leurs valeurs.

> [!WARNING]
> La polarisation de spin se limite ici à un point en phase gazeuse. Plusieurs centres radicalaires peuvent donner différents spins totaux, à vérifier. Le modèle apparié à 2S + 1 = 1 ne décrit pas les singulets à couche ouverte.

<a id="guide-107"></a>

### Optimisation géométrique et potentiel électrostatique

![① Optimisation　② Options de calcul　③ Échantillonner le potentiel électrostatique　④ Charges atomiques et moment dipolaire](figs/fr/guide-mo-esp.webp)

1. Importez `O` avec Ctrl+I. Dans **Analyse → Orbitales moléculaires**, sélectionnez ①, en phase gazeuse avec 2S + 1 = 1. Ouvrez ②, cochez **Échantillonner le potentiel électrostatique** et lancez le calcul.
2. ③ montre les points xTB sur la surface de van der Waals, en rouge pour les valeurs négatives et en bleu pour les positives. Dans **Affichage et export**, choisissez **Atomes et liaisons** à gauche, puis activez **Étiquettes de charge** et **Sens du dipôle**.
3. En ④, vérifiez les coordonnées (Å), charges partielles (e) et moment dipolaire (D). La flèche va de − vers +. Le TSV garde les coordonnées initiales et optimisées, le XYZ la géométrie optimisée.

> [!NOTE]
> Après convergence, une analyse des fréquences reste nécessaire pour identifier un minimum. Les charges partielles dépendent de la méthode. Pour un ion, le moment dipolaire dépend aussi de l’origine des coordonnées.

<a id="guide-108"></a>

### Lire des fichiers CUBE et Molden

![① Unité des coordonnées　② Type de données　③ Isovaleur　④ PNG…](figs/fr/guide-mo-file.webp)

1. Dans l’exemple précédent, exportez la LUMO de droite en CUBE. Ouvrez le fichier `.cube` via **Orbitales moléculaires → Importer des fichiers…**.
2. En ①, vérifiez l’unité des vecteurs d’axe et de l’origine, bohr ou Å. Choisissez ψ · MO en ② et ajustez ③ pour observer l’isosurface. Ne choisissez densité électronique, ESP ou NTO que si la source le confirme.
3. Enregistrez l’image avec ④. Un fichier `.molden` permet de choisir l’orbitale. Vérifiez d’abord spin, énergie et occupation. Seules certaines représentations de base sont prises en charge. Si Ene contient des occupations ou reste ambigu, les valeurs brutes s’affichent sans eV.

> [!NOTE]
> L’aperçu en lecture seule préserve le dessin et le dossier. Le type change la légende sans convertir les valeurs. Les traits sont estimés par distance. Si l’isosurface touche un bord, élargissez la grille d’origine.

<a id="guide-109"></a>

### Complexes métalliques à partir de coordonnées

![① Importer des fichiers…　② Multiplicité　③ Charge totale　④ Calculer](figs/fr/guide-mo-metal.webp)

1. Enregistrez cet exemple (Å) dans `cucl4.xyz`. Importez-le avec ① dans **Analyse → Orbitales moléculaires**.

```
5
CuCl4 demo
Cu 0 0 0
Cl 1.3 1.3 1.3
Cl 1.3 -1.3 -1.3
Cl -1.3 1.3 -1.3
Cl -1.3 -1.3 1.3
```

2. Fixez ② 2S + 1 = 2 et ③ q = −2. Vérifiez coordonnées, coordination, degré d’oxydation et spin. Cochez les deux cases et cliquez sur ④. Un MOL ou SDF 3D doit inclure tous les hydrogènes.

> [!WARNING]
> Aperçu limité aux complexes mononucléaires pris en charge, en un point en phase gazeuse. Ces coordonnées idéalisées ne déterminent ni la géométrie stable ni le spin de l’état fondamental.

<a id="guide-110"></a>

### Comparer les conformères et les milieux

![① Structure / Conformère　② Solvant　③ Exporter… TSV　④ Comparaison des niveaux d’énergie](figs/fr/guide-mo-series.webp)

1. Importez `CCO` avec Ctrl+I et ouvrez **Analyse → Orbitales moléculaires**. Dans **Options de calcul**, choisissez **Tous les milieux** et lancez un calcul en un point.
2. Avec ① et ②, vérifiez le même conformère d’éthanol en phase gazeuse et dans les six solvants ALPB. Exportez le TSV en ③ et ouvrez ④ pour comparer les niveaux (eV). L’énergie totale est en Eₕ. Le tableau conserve jusqu’à 48 lignes. Le graphique affiche les 12 dernières. α et β restent associés. Une annulation exclut tout le nouveau lot.
3. Avec **Tous les conformères**, les numéros suivent l’ordre des énergies initiales du champ de force. Dans **Affichage et export**, choisissez une seule vue et un fond transparent pour le PNG.

> [!NOTE]
> À conditions identiques, la fenêtre peut réutiliser les résultats. Exportez les données utiles avant de fermer. Avant toute comparaison, vérifiez la méthode, la charge, le spin et la géométrie.

<a id="guide-113"></a>

### Niveaux et charges de fragments

![① Largeur gaussienne　② Export　③ Écarts adjacents](figs/fr/guide-q-levels.webp)

1. Ouvrez `dimethyl-ndi.chemdoc` et lancez un [calcul ponctuel en phase gazeuse](#guide-83). Sous Analyse des calculs → Distribution des niveaux, réglez ① sur σ = 0.15 eV. Pondérez par le nombre d’orbitales ou leur occupation.

2. Exportez en TSV ou SVG avec ②. L’écart HOMO–LUMO en ③ vaut 1.8973 eV. La largeur ne modifie que la courbe. L’intégrale gaussienne sur la plage affichée peut différer légèrement du calcul par trapèzes sur les points exportés.

3. Dans Charges des fragments, entrez `1, 2, 4-6` pour additionner les charges partielles des atomes choisis. Les charges formelles figurent à part.

<a id="guide-114"></a>

### Géométrie et ordres de liaison

![① RMSD après alignement　② Numéros d’atome　③ Indice de Wiberg](figs/fr/guide-q-geometry.webp)

1. Après [optimisation de l’eau](#guide-111), ouvrez Géométrie et ordres de liaison. ① indique l’écart quadratique moyen des positions après élimination de la translation et de la rotation globales.

2. Entrez `2, 1, 3` en ②. L’angle H–O–H passe de 104.0° à 107.3°. Deux numéros donnent une distance et quatre un angle dièdre.

3. En ③, le WBO de O–H vaut 0.920. Les paires non signalées restent vides. Si le potentiel a été échantillonné, Potentiel électrostatique indique les quantiles des points de surface.

<a id="guide-115"></a>

### Examiner les profils d’orbitales

![① Colocalisation　② Plan　③ Paire d’atomes](figs/fr/guide-q-profile.webp)

1. Ouvrez Profils des orbitales pour la HOMO et la LUMO de [l’exemple des niveaux](#guide-113). ① vaut environ 0.54 et décrit la coïncidence spatiale des densités orbitalaires. On ne peut en déduire l’intensité de transition.

2. En ②, choisissez XY, XZ ou YZ et déplacez le curseur. En ③, entrez `1, 2` pour lire la densité entre les noyaux. Exportez les données en TSV ou la courbe en SVG.

3. Des niveaux voisins distants d’au plus 0.001 eV forment un groupe. Seuls les groupes complets sont sommés. Gardez le même pas de grille.

<a id="guide-116"></a>

### Comparer les charges des conformères

![① Export TSV　② Numéros du fragment　③ Variation de charge](figs/fr/guide-q-fragment.webp)

1. Importez `CCCCCC` avec Ctrl+I. Dans Options de calcul, choisissez Tous les conformères et lancez le calcul. Prenez la première ligne comme référence et passez de Regrouper par élément à Charges des fragments.

2. Entrez `2, 3` en ②. Les conformères de même origine et de même ordre atomique partagent les numéros. Entre fiches, indiquez les atomes dans l’ordre des éléments et isotopes de référence. Les lignes vides sont ignorées.

3. Lisez Δq en ③ et enregistrez avec ①. Comparez des conditions compatibles. Un écart d’énergie totale exige aussi la même molécule.

## Exportation, Office et MCP

<a id="guide-34"></a>

### Exporter une figure

![① Format　② Portée　③ Résolution　④ Arrière-plan　⑤ Largeur de sortie　⑥ Exporter](figs/fr/export.webp)

La largeur de sortie correspond par défaut à la taille réelle. Choisissez une largeur de colonne du style du document ou saisissez de 0,1 à 200 cm, marges comprises. Les formats PNG, TIFF, PDF, SVG et EMF conservent les proportions. Vérifiez le corps minimal, indices et exposants compris, et le trait le plus fin. Le dessin original reste intact. La résolution change seulement le nombre de pixels des images matricielles. Ouvrez **Vérification de la figure** pour régler les minima de corps et de trait exigés par la revue. Les indices sont indiqués séparément. **Localiser** revient au dessin. **Aperçu en gris** ne change pas les couleurs exportées.

1. Désélectionnez avec `Esc` ou choisissez **Tout le canevas**. Pour un extrait, encadrez tous les atomes, textes et flèches voulus, même sur plusieurs molécules ou fiches.
2. `Ctrl+E` / **Fichier → Exporter…** prend **Sélection seule** si une sélection existe, sinon tout. Vérifiez format, portée et aperçu. Format, résolution, fond et regroupement SDF sont mémorisés après export.
3. Vérifiez cm et largeur, pixels et dpi en PNG/TIFF, fiches, lignes et pertes pour les structures. Cliquez sur **Exporter…**, choisissez emplacement et nom, puis contrôlez dans l’application cible.

| Format | Usage | Options et limites |
| --- | --- | --- |
| PNG `.png` | Revues | 150, 300, 600 (défaut) ou 1200 dpi. Transparent ou blanc. Au-delà de 12 000 px par côté, les dpi baissent. |
| TIFF `.tif` | TIFF imposé | Fond blanc. Limites PNG. LZW sans perte, dpi inscrits. |
| PDF `.pdf` | Impression | Une page à la taille choisie. Polices intégrées, texte sélectionnable. Glyphes absents en image avec avis. |
| EMF `.emf` | Office | Dimensions physiques, redimensionnable. Double-clic Word ou PowerPoint sous Windows par `Ctrl+J`, voir [Modifier dans Word ou PowerPoint](#guide-37). |
| SVG `.svg` | Mise en page | Fond transparent ou blanc. Gardez les polices ou uniformisez-les sous **Texte SVG**. Désactivez **Vectoriser** pour modifier le texte dans Illustrator ou Inkscape. Les tracés figent la forme des lettres. |
| CDXML `.cdxml`, CDX `.cdx` | ChemDraw | Échange de structures, styles, couleurs, crochets et éléments graphiques. CDX est binaire. Préférez CDXML pour les radicaux ou les listes d’éléments. Voir [Ouvrir et vérifier un fichier ChemDraw](#guide-58). Vérifiez flèches, texte et liaisons. Dans les macrocycles conjugués, les doubles liaisons de géométrie indéterminée peuvent apparaître croisées. |

**Essai.** Exportez tout `figure-text.chemdoc` en SVG blanc. Vérifiez flèches, conditions, rendements et exposant ¹³C. En PNG à 600 dpi, vérifiez les dpi réels. Les dimensions non arrondies peuvent donner 1 px d’écart par rapport aux cm affichés. Si besoin réduisez la portée ou passez au vectoriel. Grille exclue.

`Ctrl+P` imprime. Le dessin est placé en taille réelle au milieu d’une page A4 et n’est réduit que s’il ne tient pas. Choisissez papier, orientation et taille dans la boîte de dialogue. Vérifiez l’aperçu dans **Fichier → Imprimer…** avant impression.

<a id="guide-35"></a>

### Échanger des structures

![① Format　② Groupement des fiches　③ MOL](figs/fr/sdf.webp)

![① SDF　② Groupement des fiches　③ MOL](figs/fr/sdfSplit.webp)

**Deux exports du sel.** Sélectionnez `Salt-01` de [Sels et groupes](#guide-32). Exportez les deux variantes SDF et rouvrez-les. **Par fiche** donne 1 fiche avec Na⁺, Cl⁻, nom et lot. **Par composante connexe** donne 2 fiches avec `Batch` sans nom du sel ni identifiants comme CAS. L’original est intact.

| Format | Usage | Options et limites |
| --- | --- | --- |
| MOL `.mol` | Structures 2D | **Version MOL → Auto / V2000 / V3000**. Une table pour tous les fragments. Nom en première ligne pour une fiche complète unique. Pas de champs personnels, textes ni flèches. |
| SDF `.sdf` | Bibliothèques et champs | **Version MOL + Groupement des fiches**. Gardez sels et mélanges groupés ou séparez leurs composants. Sans textes ni flèches. |
| SMILES `.smi` | Lots | Une ligne par fiche, nom facultatif. Sans autres champs, disposition ni coordonnées. |

**Quatre contrôles avant échange**

- V3000 pour liaisons de coordination, certains groupes stéréo, coordonnées trop longues ou plus de 999 atomes ou liaisons après développement des abréviations et H requis. Si V2000 bloque, lisez l’aperçu. **Auto** choisit par fiche.
- Les traits gras, hachurés parallèles et discontinus deviennent simples en MOL/SDF. Coins et ondulations peuvent rester. Joignez l’original pour le style.
- Pour géométrie et cocristaux, exportez des fiches SDF complètes. Un fragment peut perdre nom et identifiants ou être bloqué. À **Exporter la stéréochimie**, vérifiez l’original et choisissez **Annuler** en cas de doute.
- Les noms recherchés et identifiants suivis périmés sont exclus. Pour les noms du dessin, utilisez **Noms obsolètes → Régénérer** et vérifiez, ou choisissez ponctuellement **Exclure les noms obsolètes / Inclure les noms obsolètes**. Sélectionnez le nom automatique avec toute la structure. Les conditions suivent la flèche.

<a id="guide-36"></a>

### Presse-papiers

![① Image　② Autres formats](figs/fr/quick.webp)

Replacez le focus sur le canevas. Dans les champs de texte ou de données, les commandes agissent sur la saisie. Le canevas copie la sélection. Sans sélection, `Ctrl+C` et `Ctrl+J` prennent tout le dessin.

Le choix **Copier l’image → Image / Objet modifiable** copie aussitôt et règle le bouton principal. **Autres formats** copie du texte. Les raccourcis restent fixes. Si la copie est limitée à cette page, réessayez le presse-papiers système avant de coller ailleurs.

| But | Action |
| --- | --- |
| Image Office fixe | `Ctrl+C` / **Édition → Copier l’image**. Windows peut proposer EMF et PNG ensemble. L’application cible choisit. |
| Copie dans OpenDraw | `Ctrl+C`, changez de page, visez la destination et `Ctrl+V`. La structure interne est prioritaire. Elle suit la longueur de liaison cible et reste sélectionnée à proximité dans une zone libre. Une fiche entière devient indépendante. |
| Analogue sur place | Sélectionnez la structure mère, `Ctrl+D` (**Dupliquer la sélection**). Le texte saisi est copié, le numéro automatique reste sur l’original. |
| Déplacer | `Ctrl+X` puis `Ctrl+V`. Pour garder les liens, faites glisser ou utilisez les flèches. En cas d’échec ou de modification de la sélection ou du dessin, l’original reste. Sans sélection `Ctrl+X` copie seulement le dessin. |
| Depuis une autre application | Copiez un dessin ChemDraw ou le texte brut (SMILES, InChI, MOL, SDF, RXN, CDXML), puis `Ctrl+V` sur le canevas. Un bitmap seul ne restaure pas la structure. `Ctrl+Shift+V` retourne verticalement. |
| → ChemDraw | `Ctrl+C` inclut un format ChemDraw modifiable. Pour le texte seul, utilisez **Édition → Copier au format → Texte CDXML (ChemDraw)**. |
| Texte brut | Texte seul, clic droit **Copier le texte**. Pour la structure, **Édition → Copier au format → SMILES / Texte MOL / InChI / InChIKey**. **Code SVG** exige des atomes dans la sélection ou le dessin. |

Le SMILES copié relie les fragments par des points sur une ligne. Exportez `.smi` pour une ligne nommée par fiche. Les liaisons de coordination, configurations relatives ou groupes indéfinis peuvent exclure les identifiants standard. Utilisez alors le document natif ou un MOL/SDF adapté.

<a id="guide-37"></a>

### Modifier dans Word ou PowerPoint

![① Activer　② Diagnostic complet](figs/fr/office.webp)

1. Lancez OpenDraw pour Windows depuis un dossier fixe avec votre compte habituel. Dans **Fichier → Préférences… → Édition par double-clic Word / PPT…**, cliquez sur **Activer**, vérifiez le chemin et le test de lancement. **Utiliser cette version** s’applique aussi aux anciens objets intégrés. Le premier `Ctrl+J` propose **Activer et copier / Copier l’image seule**.
2. Sélectionnez structures et texte, utilisez `Ctrl+J` / **Édition → Copier l’objet modifiable** puis `Ctrl+V` dans Word ou PowerPoint de bureau sous Windows. Pour partir de zéro, cherchez `OpenDraw 结构式` dans Insertion → Objet.
3. Double-cliquez sur l’objet. Vérifiez en haut le nom du document cible. Seul cet objet est modifiable. Les onglets, Nouveau et Ouvrir sont indisponibles. Les fichiers déposés s’ajoutent à l’objet.
4. Faites une modification visible. **Actualiser le document** ou `Ctrl+S` la transmet aussitôt. Fermer normalement ou via **Fermer et actualiser le document** actualise aussi Office. Pour une copie `.chemdoc`, utilisez **Fichier → Enregistrer une copie dans un fichier…** / `Ctrl+Shift+S`.
5. Vérifiez dans Office, enregistrez le `.docx` ou `.pptx` et testez le double-clic après réouverture avant envoi. Le destinataire doit aussi disposer de l’association OpenDraw pour modifier.

**Ignorer les modifications et fermer** garde le dernier état transmis, y compris par `Ctrl+S`. En cas d’erreur de lecture, de déconnexion ou d’échec d’écriture, enregistrez d’abord une copie séparée. Vérifiez le document Office avant de réintégrer l’objet.

<a id="guide-38"></a>

### Diagnostic Office

| Symptôme | Premiers contrôles |
| --- | --- |
| Office traite l’objet comme une image | Recopiez l’original avec `Ctrl+J` sans choisir **Copier l’image seule**, puis collez. L’association ne convertit pas les PNG, EMF ou SVG déjà collés. |
| Ancienne version | Après déplacement ou mise à jour, vérifiez réglages, test de lancement et **Détails** dans **Fichier → Préférences… → Édition par double-clic Word / PPT…**. Au besoin fermez Office, lancez la bonne version depuis l’Explorateur et choisissez **Utiliser cette version / Réactiver**. |
| Déduction seule, autre version pour Office 32 bits ou échec au lancement | Notez le message. Collez une structure test dans un document Office vierge et double-cliquez avant le diagnostic complet. |
| Ouverture après désactivation | Après **Désactiver**, Windows peut utiliser l’association système. Vérifiez sa portée. **Retirer pour tous les utilisateurs…** requiert les droits administrateur et touche les autres utilisateurs. |

Un compte ordinaire suffit en général. En administrateur, lisez l’avis, car les deux associations peuvent changer. Pour une image, `Ctrl+C`.

#### Diagnostic complet…

> [!WARNING]
> **Sauvegardez le travail et le presse-papiers utile.** Le diagnostic remplace le presse-papiers par une structure test et associe cette version à la place de la précédente. PowerPoint ouvre brièvement une fenêtre. Pour le chemin et l’état, restez dans **Fichier → Préférences… → Édition par double-clic Word / PPT…**.

1. Ouvrez **Aide → Diagnostic Word / PPT…** en fenêtre normale ou **Diagnostic complet…** dans les réglages. Lisez les effets puis cliquez sur **Lancer le diagnostic**.
2. Vérifiez collage, insertion, double-clic, mise à jour, enregistrement et réouverture. Avec **Continuer en arrière-plan**, revenez par Aide. Fermer ne suffit pas. Utilisez **Arrêter** et attendez le nettoyage.
3. Distinguez **Réussi / Échec / Non confirmé / Non exécuté**. **Déduit / Référence** ne valent pas réussite mesurée. **Copier les résultats · Ouvrir le dossier des rapports · Relancer**. Le rapport partagé exclut les fichiers Office temporaires et journaux détaillés locaux.

<a id="guide-39"></a>

### Connecter un client MCP

Décompressez entièrement le paquet MCP Windows x64 dans un dossier fixe. OpenDraw peut rester fermé. Exécutez dans PowerShell depuis le dossier contenant `runtime` et `mcp`.

```powershell
.\runtime\node.exe .\mcp\config.mjs
```

Seule la configuration locale s’affiche. Ajoutez `opendraw` à `mcpServers` sans supprimer les autres services. Commande et argument correspondent à `runtime\node.exe` → `mcp\server.mjs`. Après déplacement, régénérez les deux chemins. Masquez identifiant et chemins avant partage.

Si Codex CLI est installé, utilisez cette commande dans le même dossier à la place de la fusion manuelle.

```powershell
codex mcp add opendraw -- (Resolve-Path .\runtime\node.exe).Path (Resolve-Path .\mcp\server.mjs).Path
```

Rechargez le service et vérifiez les neuf outils. Copiez leurs noms depuis l’application ou le guide. Demandez le nom de CCO puis sa formule et sa masse. Employez `{"format":"smiles","structure":"CCO"}` pour les deux appels.

| Outil | Entrée et résultat |
| --- | --- |
| `opendraw_name_structure` | Nommage unitaire. Par défaut `mode` = `systematic`, ou `biochemical`. CCO → 乙醇 / ethanol · `ruleVersion` = 22. |
| `opendraw_structure_from_name` | Utilisez `{"name":"(S)-2-羟基丙酸"}` pour obtenir la structure hors ligne. Le résultat contient généralement `mol`, ou `sdf` pour conserver une déclaration η⁵ ou une géométrie de coordination. |
| `opendraw_analyze_structure` | Formule, charge, masse molaire moyenne et masse monoisotopique de CCO — `C2H6O` · 0 · 46.069 g·mol⁻¹ · ≈46.041865 Da. SMILES / InChI / InChIKey. `null` → `warnings`. Le *m/z* tient aussi compte de la charge et de la masse électronique. |
| `opendraw_create_document` | Indiquez `"output":"chemdoc"`. Enregistrez `structuredContent.chemdoc` tel quel en UTF-8 dans un fichier `.chemdoc`. Ouvrez avec `Ctrl+O`. |
| `opendraw_name_batch` | 1 à 16 `records`, mode par fiche. Résumé et `rows` dans l’ordre initial. Voir [Nommage par lot](#guide-40). |
| `opendraw_structures_from_names` | Envoyez les noms chinois ou anglais dans `names` et obtenez les structures dans le même ordre. |
| `opendraw_analyze_batch` | Choisissez les `tasks` à appliquer aux `records` pour calculer les propriétés, la HRMS et les déplacements prédits. |
| `opendraw_spectra_batch` | Fournissez `emission` et éventuellement `absorption` pour obtenir intégrale, coordonnées CIE 1931 et pics. |
| `opendraw_reactions_batch` | Contrôlez chaque étape `rsmi` ou `rxn` et comparez les atomes appariés. |

<a id="guide-40"></a>

### Nommage par lot

Passez ces arguments à `opendraw_name_batch`.

```json
{
  "records": [
    {"format":"smiles","structure":"Cl[Mg]c1ccccc1"},
    {"format":"smiles","structure":"NCC(=O)NCC(=O)O","mode":"biochemical"},
    {"format":"smiles","structure":"C.Cl"}
  ]
}
```

Résultat attendu — `structuredContent` → `total` 3, `succeeded` 2, `failed` 1. Ligne 1, chlorure de phénylmagnésium. Ligne 2, glycylglycine. Ligne 3, `ok` = `false` car aucun azote basique adapté à la formation du sel n’est reconnu. `index` commence à 1. Une seule langue suffit au succès. Vérifiez séparément `names.zh`, `names.en`, `reasons`, `warnings` avant citation.

**Limites et dépannage**

- Entrez le texte brut dans `structure`. Pour `smiles`, une ligne sans nom, espace ni extension CXSMILES. Pour `mol`, une table complète jusqu’à `M  END`. Pour `sdf`, une fiche jusqu’à `$$$$` avec lignes vides entre champs. Placez chaque fiche dans un élément distinct.
- Par fiche, 256 atomes, 512 liaisons, 4 096 caractères SMILES. Limite de 131 072 unités UTF-16 par MOL/SDF et pour tous les textes du lot. Les erreurs de lecture ou de nommage peuvent être locales. Paramètres invalides, dépassement du lot, annulation ou délai dépassé affectent tout l’appel.
- Par service, 2 calculs simultanés, 8 avec la file, chacun en 15 s attente comprise. Chaque requête ou réponse est limitée à 2 MiB de JSON UTF-8. Si la file est pleine, réessayez plus tard. Réduisez le lot si le délai ou la taille est dépassé. Si les outils manquent, vérifiez le paquet MCP décompressé et les deux chemins absolus.
- Le service traite les entrées en mémoire locale via stdio, sans port réseau, lecture directe du dessin, du presse-papiers ou de chemins, ni sauvegarde automatique. Avec un modèle distant, les paramètres du client régissent la transmission et la conservation des structures, champs SDF et résultats.

Avec Python 3.10 ou ultérieur, lancez `python -B python/example.py` à la racine du dossier MCP. Vérifiez `ok`, `partial` et les éventuelles `errors` pour chaque ligne. `app.document_text("CCO")` fournit le texte natif. En cas d’échec d’un lot, `OpenDrawBatchError.completed` conserve les lignes déjà reçues.

<a id="guide-68"></a>

### Zones d’export et export par lot

![① Ajouter la sélection　② Nom de fichier　③ Exporter en ZIP　④ Appliquer](figs/fr/batch-pictures.webp)

1. Sélectionnez un texte ou une flèche, puis ouvrez **Édition → Reproduire la mise en forme**. Cliquez sur **Copier la mise en forme**, sélectionnez les cibles ou utilisez **Sélectionner les objets de même type**, puis **Appliquer la mise en forme**.
2. Sélectionnez une molécule dans `series.chemdoc`. Dans **Fichier → Zones d’export et export par lot**, ajoutez-la avec ①. Nommez ② `Figure 1` et choisissez PNG, 4,2 cm et 600 dpi. Vérifiez la taille du texte et l’épaisseur des traits à l’aide du [contrôle des illustrations](#guide-34).
3. Avec ③, exportez les figures et leur liste en ZIP. Pour garder les zones, cliquez aussi sur ④ et enregistrez le `.chemdoc`. Les zones suivent les objets. Redéfinissez-les après suppression des objets.

<a id="guide-69"></a>

### Enregistrer, restaurer et partager des copies

![① Enregistrer un instantané　② Document actif uniquement　③ Ouvrir une copie](figs/fr/snapshot.webp)

1. Dans **Fichier → Historique et récupération → Historique local**, entrez `Scheme A` en ① et enregistrez. Sélectionnez une ligne en ② pour l’aperçu puis ouvrez-la dans un nouvel onglet avec ③. Les instantanés manuels incluent les données expérimentales et restent jusqu’à suppression. L’option automatique conserve les 10 derniers par document.
2. Gardez le `.chemdoc` complet. Vérifiez les omissions avant **Enregistrer une copie compatible**. Les anciennes versions peuvent refuser l’original. Après import CDX ou CDXML, vérifiez le rapport et les paires d’atomes.
3. Sous Windows, Ctrl+C copie une image et Ctrl+J un objet Word / PPT modifiable. Vérifiez les champs joints. Les fiches expérimentales, spectres et historiques locaux sont exclus.

<a id="guide-82"></a>

### Comparer après relecture

![① Format　② Comparer après relecture　③ Exporter…](figs/fr/guide-readback.webp)

1. Ouvrez `aspirin.chemdoc`, appuyez sur `Ctrl+E` et choisissez CDXML en ①. Le contrôle est aussi disponible pour CDX, MOL, SDF, RXN et SMILES.
2. Développez ② pour comparer l’original et la structure relue par OpenDraw. L’aspirine compte 13 atomes lourds et 13 liaisons. Vérifiez aussi la stéréochimie, les groupes et les champs de la fiche.
3. En cas d’écart, ajustez le format ou la sélection avant de cliquer sur ③. Conservez le fichier `.chemdoc` et vérifiez la mise en page dans le logiciel destinataire.

**CDX / CDXML** Une condition par côté reste modifiable avec la flèche si elle lui est explicitement liée, proche et centrée. Les textes multiples ou ambigus restent en place. À l’export, utilisez **Comparer après relecture** pour vérifier conditions, style de texte et ordre des liaisons aux croisements. Conservez la stœchiométrie et le plan de charge dans un fichier `.chemdoc`.

<a id="guide-105"></a>

### Enregistrer une copie compatible

![① 1.0.43　② Enregistrer une copie](figs/fr/guide-compat.webp)

1. Vérifiez la version de compilation et **Version minimale** dans **Aide → À propos d’OpenDraw**. Deux versions 1.0.44 peuvent différer. Contrôlez le programme lancé par double-clic dans **Diagnostic Word / PPT…**.

2. Gardez l’original de `reaction-worksheet.chemdoc`. Dans **Fichier → Enregistrer une copie compatible**, lisez les omissions, cochez ① et cliquez sur ②. La copie 1.0.43 fixe les libellés des conditions. Stœchiométrie et correspondances restent dans l’original. Rouvrez avec la version cible. Les copies 3D, les unités spectrales et les champs de calcul étendus exigent une édition compatible telle que 2.0.0 16C. Utilisez 16D pour les listes d’éléments chargées et l’alignement automatique des cycles après modification.

La copie compatible ne contient pas les fiches expérimentales. Pour conserver les [calculs de la structure précédente](#guide-104), gardez l’original et ouvrez-le avec OpenDraw 2.0.0 ou une version ultérieure.

## Raccourcis et aide

<a id="guide-41"></a>

### Aide et signalement

![① Rechercher une commande　② Guide illustré　③ Diagnostic Word / PPT](figs/fr/help.webp)

Choisissez ① **Rechercher une commande…** ou appuyez sur `Ctrl+Shift+P`. Recherchez une commande, un outil ou un raccourci. Essayez `B` pour le cycle benzénique ou `Br` pour le brome. Utilisez ↑ et ↓ pour choisir, `Enter` pour exécuter, `Esc` pour quitter.

**Aide → Raccourcis et commandes** (`F1`) présente les gestes et permet de régler les touches atomiques. Version et licences dans **À propos d’OpenDraw → Licences tierces**. Copiez `OpenDraw-Manual.html` sur un autre ordinateur et double-cliquez pour lire hors ligne.

#### Aide-mémoire

| Tâche | Raccourci |
| --- | --- |
| Onglets | `Ctrl+N` Nouveau · `Ctrl+O` Ouvrir… · `Ctrl+S` Enregistrer · `Ctrl+Shift+S` Enregistrer sous… · `Ctrl+W` Fermer l’onglet · `Ctrl+Shift+L` Chercher un fichier ouvert |
| Affichage | `Ctrl+,` Préférences · `Ctrl+Shift+D` Perspective de la structure · `Ctrl+Shift+P` Rechercher une commande |
| Fichiers et recherche | `Ctrl+I` Importer · `Ctrl+Shift+N` Rechercher par nom… · `Ctrl+Shift+F` Recherche de sous-structure… · `Ctrl+E` Exporter… · `Ctrl+P` Imprimer… |
| Édition | `V` Sélection · `Ctrl+A` Tout sélectionner · `Ctrl+D` Dupliquer la sélection · `Ctrl+X` Couper · `Ctrl+V` Coller · `Ctrl+Z` Annuler · `Ctrl+Y` Rétablir |
| Office | `Ctrl+C` Copier l’image · `Ctrl+J` Copier l’objet modifiable |
| Structure | `Ctrl+K` Espace de nomenclature · `Ctrl+Shift+K` Réorganiser la structure · `Ctrl+Shift+X` Organiser réaction ou voie |
| Grouper | `Ctrl+G` Grouper · `Ctrl+Shift+G` Dégrouper · `Ctrl+←/↑/→/↓` Flèche et copie de structure |
| Affichage | `Ctrl+0` Ajuster à la fenêtre · `Ctrl+1` Taille réelle (100 %) · `Ctrl+2` Zoom sur la sélection · `Ctrl+3` Zoom par cadre · `Ctrl+4` Vue précédente · Espace + glisser |
| Texte | `T` Texte · `Ctrl+Enter` Terminer · `Esc` Annuler · `Ctrl+H` Rechercher et remplacer du texte · `Ctrl+Z` Annuler le lot |

#### Signaler un problème

Reproduisez avec un exemple fourni ou minimal. Copiez l’erreur depuis **Aide → Journal des erreurs…**. Les journaux restent locaux, sans envoi automatique. Précisez version, étapes et résultats attendu et obtenu. Pour un nom, joignez structure, langue, système et message. Avant GitHub Issues, retirez utilisateurs, chemins, structures inédites, champs et données personnelles des rapports.
