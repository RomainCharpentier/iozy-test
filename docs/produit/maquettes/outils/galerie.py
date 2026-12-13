# Fabrique maquettes/index.html (la galerie) à partir des pages de maquettes.
# L'inventaire des écrans est relu dans les pages à chaque lancement : il ne peut pas
# diverger d'elles. Usage : python outils/galerie.py  (depuis docs/produit/maquettes)
import html
import io
import os
import re

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DOMAINES = [
    ('lancement.html', 'Lancer', 'lancement-accueil',
     "Accueil, arrivée par un lien, première visite, reprise après un rechargement.",
     'B · deux portes et la mémoire'),
    ('salon.html', 'Salon', 'salon-hote',
     "Inviter (code et QR), voir arriver, tester le son, régler à la demande, salon contributif.",
     "B · le salon d'accueil"),
    ('manche.html', 'Manche', 'manche-devinette',
     "Le cœur du jeu : essais jugés tout de suite, fil des trouvailles, indice, révélation de 8 s.",
     'B · essais et fil des trouvailles'),
    ('manche-classique.html', 'Manche classique', 'classique-indice',
     "Règle classique par défaut, thème au-dessus du cadran, indice dessous à place fixe.",
     'Proposition du 2026-12-12'),
    ('manches-speciales.html', 'Manches spéciales', 'variantes-paliers-2', "Une manche de temps en temps change de règle : par paliers, à l'image, éclair.", 'Proposition du 2026-12-12'),
    ('profil-simple.html', 'Profil allégé', 'profil-carte', "Le Profil devient une carte de joueur, la même pour les autres ; les phrases d'explication partent.", 'Proposition du 2026-12-13'),
    ('ecran-salon.html', 'Écran de salon', 'ecran-manche',
     "La télé montre, les téléphones jouent : jumelage, manette, animateur, coupure.",
     "A + B · l'onglet ouvert, puis le code"),
    ('fin.html', 'Fin de partie', 'fin-podium',
     "Podium, moments forts, récapitulatif, contestation d'un extrait, partage.",
     'B · podium, moments, récap'),
    ('packs.html', 'Packs', 'packs-bibliotheque',
     "Bibliothèque, page d'un pack, import en lot, santé de la banque, corbeille, conflit.",
     'B · packs + banque'),
    ('soirees.html', 'Soirées', 'soirees-fiche',
     "La mémoire des parties : liste, fiche d'une soirée, chiffres d'un joueur, invité sans compte.",
     'B · la soirée comme unité'),
    ('design-system.html', 'Design system', 'ds-jeu',
     "Principes, contrastes mesurés, typographie, composants, états, mouvement, appareils.",
     'Charte « Néon maîtrisé » prolongée'),
    ('prototype.html', 'Prototype jouable', 'proto-bureau-saisie',
     "Une partie complète contre trois robots, règle actuelle ou proposée, au bureau ou en manette.",
     'Mesure la durée et l’écart des scores'),
    ('personnage.html', 'Personnage 2D', 'pz-reveal',
     "Un personnage à habiller : quatre solutions, trois rendus, atelier, troupe en manche, podium.",
     '1 · poupée SVG en calques, rendu anime'),
]

PARCOURS = [
    ('S1', 'Le vendredi de Romain', "Romain, hôte, au bureau : de l'accueil au récapitulatif.",
     ['lancement-accueil', 'salon-hote', 'salon-reglages', 'manche-devinette', 'manche-revelation',
      'fin-podium', 'fin-recap']),
    ('S2', 'Inès, invitée sur son téléphone', "Elle reçoit un lien, joue et partage, sans compte ni réglage.",
     ['lancement-m-invitation', 'lancement-m-prenom', 'salon-m-son', 'salon-m-invite',
      'manche-m-suggestions', 'manche-m-rate', 'manche-m-trouve', 'fin-m-podium', 'fin-m-partage']),
    ('S3', 'La soirée sur la télé', "La télé montre, chacun joue sur son téléphone, Romain anime.",
     ['ecran-jumelage', 'ecran-attente', 'ecran-m-manette', 'ecran-manche', 'ecran-m-manette-trouve',
      'ecran-revelation', 'ecran-podium', 'ecran-m-animateur']),
    ('S4', 'Préparer la soirée de Noël', "Romain importe une playlist, corrige, compose un pack et le prête.",
     ['packs-bibliotheque', 'packs-import', 'packs-a-verifier', 'packs-extrait', 'packs-page',
      'packs-m-lecture-seule']),
    ('S5', 'Chacun apporte ses extraits', "Salon contributif : les invités ajoutent des extraits, l'hôte garde les bons.",
     ['salon-contributif', 'salon-m-apport', 'manche-devinette', 'fin-apports']),
    ('S6', 'Quand ça casse', "Rechargement, coupure, extrait illisible, hôte parti, conflit d'écriture, serveur absent.",
     ['lancement-m-reprise', 'lancement-m-en-cours', 'manche-m-coupure', 'manche-m-illisible',
      'salon-m-nouvel-hote', 'ecran-coupure', 'packs-conflit', 'lancement-injoignable']),
    ('S7', 'Le lendemain', "Romain revient par le partage de Léa, retrouve la soirée et ses chiffres.",
     ['fin-m-partage', 'soirees-m-liste', 'soirees-fiche', 'soirees-joueur']),
]

ACTUEL = [
    ('accueil', 'Accueil « On joue ? »'), ('porte', 'Porte du nom'),
    ('rejoindre-mobile', 'Rejoindre, téléphone'), ('salon', 'Salon'), ('manche', 'Manche'),
    ('revelation', 'Révélation'), ('podium', 'Podium'), ('editeur', 'Éditeur (vignettes floutées)'),
    ('import', 'Import YouTube'),
]

# Écrans rangés sous « États » dans leur page mais qui font partie du parcours heureux.
PRINCIPAL = {'manche-m-suggestions', 'manche-m-trouve'}

ORDRE_PROTO = ['saisie', 'trouve', 'revelation', 'fin']

APPAREIL = {'desktop': 'Bureau 1280 × 800', 'mobile': 'Téléphone 375 × 780', 'tv': 'Télé 1920 × 1080'}


def lire(page):
    return io.open(os.path.join(ICI, page), encoding='utf-8').read()


def texte(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s)).strip()


def inventaire():
    ecrans = []
    for page, nom, *_ in DOMAINES:
        if page == 'prototype.html':
            continue
        s = lire(page)
        for m in re.finditer(r'<figure class="shot" id="([^"]+)">(.*?)</figure>', s, re.S):
            fid, corps = m.group(1), m.group(2)
            cap = re.search(r'<figcaption><b>(.*?)</b>', corps, re.S)
            dev = 'tv' if 'device tv' in corps else 'mobile' if 'device mobile' in corps else 'desktop'
            etat = 'États' in s[:m.start()].rsplit('<h2>', 1)[-1][:120]
            if fid in PRINCIPAL:
                etat = False
            nature = 'Référence' if page == 'design-system.html' else 'État' if etat else 'Parcours principal'
            ecrans.append({'id': fid, 'page': page, 'domaine': nom, 'dev': dev,
                           'legende': texte(cap.group(1)) if cap else '', 'etat': etat, 'nature': nature})
    return ecrans


def main():
    ecrans = inventaire()
    par_id = {e['id']: e for e in ecrans}
    for _, _, _, ids in PARCOURS:
        for i in ids:
            assert i in par_id, f'écran inconnu dans un parcours : {i}'
            assert os.path.exists(os.path.join(ICI, 'rendus', i + '.png')), f'rendu manquant : {i}'
    compte = {}
    for e in ecrans:
        compte[e['page']] = compte.get(e['page'], 0) + 1
    protos = sorted((f[:-4] for f in os.listdir(os.path.join(ICI, 'rendus')) if f.startswith('proto-')),
                    key=lambda n: (n.split('-')[1], ORDRE_PROTO.index(n.split('-')[2])))

    tuiles = []
    for page, nom, vignette, desc, reco in DOMAINES:
        n = compte.get(page)
        quant = f'{n} écrans' if n else f'interactif · {len(protos)} captures'
        tuiles.append(
            f'<a class="tile" href="{page}"><img loading="lazy" src="rendus/{vignette}.png" alt="">'
            f'<b>{html.escape(nom)}</b><span>{html.escape(desc)}</span>'
            f'<span class="meta">{quant} · <em>{html.escape(reco)}</em></span></a>')

    bandes = []
    for code, titre, desc, ids in PARCOURS:
        cases = []
        for n, i in enumerate(ids, 1):
            e = par_id[i]
            cases.append(
                f'<a class="step {e["dev"]}" href="{e["page"]}#{i}" title="{html.escape(e["legende"])}">'
                f'<img loading="lazy" src="rendus/{i}.png" alt="{html.escape(e["legende"])}">'
                f'<span><i>{n}</i>{html.escape(e["legende"])}</span></a>')
        bandes.append(
            f'<h3 id="{code.lower()}">{code} · {html.escape(titre)}</h3><p>{html.escape(desc)} '
            f'Récit détaillé : <a href="../conception/04-parcours-en-maquettes.md#{code.lower()}">conception/04</a>.</p>'
            f'<div class="strip">{"".join(cases)}</div>')

    actuel = ''.join(
        f'<a class="step desktop{" m" if a == "rejoindre-mobile" else ""}" href="actuel/{a}.png">'
        f'<img src="actuel/{a}.png" alt="{html.escape(t)}"><span>{html.escape(t)}</span></a>'
        for a, t in ACTUEL)

    lignes = []
    for e in ecrans:
        lignes.append(
            f'<tr><td>{html.escape(e["domaine"])}</td><td><a href="{e["page"]}#{e["id"]}"><code>{e["id"]}</code></a></td>'
            f'<td>{APPAREIL[e["dev"]]}</td><td>{e["nature"]}</td>'
            f'<td>{html.escape(e["legende"])}</td></tr>')
    for p in protos:
        vue = 'Bureau' if 'bureau' in p else 'Manette (téléphone)'
        lignes.append(
            f'<tr><td>Prototype jouable</td><td><a href="rendus/{p}.png"><code>{p}</code></a></td>'
            f'<td>{vue}</td><td>Capture d\'une partie jouée</td><td>Capture automatique du prototype (règle proposée).</td></tr>')

    nb = len(ecrans)
    n_mob = sum(e['dev'] == 'mobile' for e in ecrans)
    n_tv = sum(e['dev'] == 'tv' for e in ecrans)
    n_etat = sum(e['etat'] for e in ecrans)

    page = MODELE.format(
        nb=nb, n_bureau=nb - n_mob - n_tv, n_mob=n_mob, n_tv=n_tv, n_etat=n_etat, n_proto=len(protos),
        tuiles='\n'.join(tuiles), bandes='\n'.join(bandes), actuel=actuel, lignes='\n'.join(lignes))
    io.open(os.path.join(ICI, 'index.html'), 'w', encoding='utf-8', newline='\n').write(page)
    print(f'index.html : {nb} écrans, {len(protos)} captures du prototype, {len(PARCOURS)} parcours')


MODELE = '''<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Galerie — maquettes IozyTest</title>
<link rel="stylesheet" href="assets/maquettes.css">
<!-- Fichier fabriqué par outils/galerie.py : modifier le script, pas cette page. -->
<style>
  .lead {{ font-size: 16px !important; color: #d4d7f0 !important; max-width: 980px !important; }}
  .kpis {{ display: flex; gap: 12px; flex-wrap: wrap; margin: 18px 0 8px; }}
  .kpis div {{ background: #14162b; border: 1px solid rgba(255,255,255,.08); border-radius: 14px; padding: 10px 16px; min-width: 130px; }}
  .kpis b {{ display: block; font-size: 24px; color: #fff; }} .kpis span {{ font-size: 12.5px; color: #a9adcf; }}
  .tiles .tile .meta {{ display: block; margin-top: 6px; color: #8f93b8; font-size: 12px; }}
  .tiles .tile em {{ font-style: normal; color: #c4f5bf; }}
  .strip {{ display: flex; flex-wrap: wrap; gap: 14px 10px; padding: 4px 2px 12px; align-items: flex-start; }}
  .strip .step {{ flex: none; text-decoration: none; color: #b9bddc; display: flex; flex-direction: column; gap: 6px; }}
  .strip .step img {{ height: 150px; width: auto; border-radius: 8px; border: 1px solid rgba(255,255,255,.12); display: block; background: #0e0f1f; }}
  .strip .step.desktop span, .strip .step.tv span {{ max-width: 240px; }}
  .strip .step.mobile span {{ max-width: 120px; }}
  .strip .step.m img {{ height: 150px; }}
  .strip .step span {{ font-size: 11.5px; line-height: 1.35; }}
  .strip .step i {{ font-style: normal; font-weight: 800; color: #ff8db8; margin-right: 5px; }}
  .strip .step:hover img {{ border-color: #ff5c9a; }}
  .legend {{ display: grid; grid-template-columns: max-content 1fr; gap: 8px 14px; align-items: center; max-width: 980px; font-size: 13.5px; color: #b9bddc; }}
  table.inv {{ border-collapse: collapse; width: 100%; font-size: 13px; margin-top: 10px; }}
  table.inv th, table.inv td {{ text-align: left; padding: 6px 10px; border-bottom: 1px solid rgba(255,255,255,.07); vertical-align: top; }}
  table.inv th {{ color: #fff; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; position: sticky; top: 46px; background: #0b0c18; }}
  table.inv td {{ color: #b9bddc; }} table.inv code {{ font-size: 12px; }}
  .tag.old {{ background: #3b2a2a; color: #f3c2c2; }}
  ol.how li {{ margin: 4px 0; }}
</style>
</head>
<body class="gallery">
<header class="g-head"></header>
<main class="g-main">
<h1>Maquettes et prototypes</h1>
<p class="lead">L'expérience cible d'IozyTest, dessinée écran par écran : ce qui existe, les concepts comparés, la proposition retenue et tous ses états. Version 1 du 2026-12-03. Rien ici ne touche à l'application : ce sont des pages HTML autonomes, avec des données fictives.</p>
<div class="kpis">
  <div><b>{nb}</b><span>écrans dessinés</span></div>
  <div><b>{n_bureau} · {n_mob} · {n_tv}</b><span>bureau · téléphone · télé</span></div>
  <div><b>{n_etat}</b><span>écrans d'état (erreur, vide, coupure…)</span></div>
  <div><b>7</b><span>parcours en images</span></div>
  <div><b>1</b><span>prototype jouable ({n_proto} captures)</span></div>
</div>
<div class="note">Les noms (Romain, Léa, Hugo, Inès, Paul, Tim), les scores, les packs et les titres d'extraits sont <b>inventés</b>. Les vignettes de l'éditeur actuel sont floutées. Chaque page signale ses hypothèses ; les comportements que je n'ai pas pu vérifier dans le code sont marqués comme tels dans les légendes.</div>

<h2>Par domaine</h2>
<p>Chaque page suit le même ordre : <span class="tag avant">Avant</span> ce qui existe, <span class="tag wf">Fil de fer</span> trois concepts (prudent, optimisé, ambitieux) et leur comparaison, <span class="tag hf">Haute fidélité</span> le concept recommandé, <span class="tag etat">États</span> ce qui peut arriver d'autre.</p>
<div class="tiles">
{tuiles}
</div>

<h2>Parcours en images</h2>
<p>Les mêmes écrans, dans l'ordre où une personne les traverse. Un clic ouvre l'écran dans sa page, avec sa légende complète.</p>
{bandes}

<h2>Point de départ : l'application du 2026-12-03</h2>
<p>Les captures de l'app actuelle qui servent de « Avant » dans les pages. Faites en local, données de développement.</p>
<div class="strip">{actuel}</div>

<h2>Mode d'emploi</h2>
<ol class="how">
  <li><b>Ouvrir</b> : un double-clic sur <code>index.html</code> suffit, sans serveur. Les polices et les icônes sont dans <code>assets/</code>.</li>
  <li><b>Taille</b> : les écrans sont réduits pour tenir dans la page (bureau à 50 %, téléphone à 72 %, télé à 40 %). Ajouter <code>?render</code> à l'adresse d'une page les affiche à 100 %, sans en-tête ; les images de <code>rendus/</code> sont faites ainsi.</li>
  <li><b>Prototype</b> : <a href="prototype.html">prototype.html</a> se joue au clavier. Choisir la règle (actuelle ou proposée), le format, la vue (bureau ou manette) et la force des robots, puis « Lancer ». Le tableau sous la partie compare les mesures des deux règles.</li>
  <li><b>Refaire les images</b> : <code>outils/render.mjs</code> (Playwright) rend chaque écran dans <code>rendus/</code> ; <code>outils/prototype-test.mjs</code> joue des parties complètes et refait les captures du prototype ; <code>outils/galerie.py</code> refait cette page. Voir <a href="outils/LISEZMOI.md">outils/LISEZMOI.md</a>.</li>
</ol>
<h3>Étiquettes</h3>
<div class="legend">
  <span class="tag avant">Avant</span><span>Capture de l'application actuelle.</span>
  <span class="tag wf">Fil de fer</span><span>Structure seule, pour comparer des concepts sans juger les couleurs.</span>
  <span class="tag hf">Haute fidélité</span><span>Le concept recommandé, dans la charte « Néon maîtrisé ».</span>
  <span class="tag etat">États</span><span>Vide, erreur, coupure, droits, retard : ce qui arrive en dehors du parcours heureux.</span>
  <span class="tag reco">Recommandé</span><span>Le concept que je propose de construire, avec ses raisons et ses limites.</span>
  <span class="tag ids">A-07</span><span>Renvoi à une proposition de l'audit (<a href="../06-ameliorations.md">06</a>, <a href="../07-nouvelles-fonctions.md">07</a>, <a href="../08-decisions-a-revoir.md">08</a>).</span>
  <span class="tag old">Remplacé en v2</span><span>Pas encore utilisé : marquera une proposition remplacée, qui restera visible.</span>
</div>

<h2>Inventaire des écrans</h2>
<p>Relu dans les pages à chaque fabrication de la galerie. Les identifiants servent d'ancre : <code>salon.html#salon-hote</code>.</p>
<table class="inv">
<thead><tr><th>Domaine</th><th>Écran</th><th>Appareil</th><th>Nature</th><th>Légende</th></tr></thead>
<tbody>
{lignes}
</tbody>
</table>

<h2>Historique des propositions</h2>
<p>Une version suivante ajoute ses écrans sans effacer ceux-ci. Un écran remplacé garde sa place avec l'étiquette <span class="tag old">Remplacé en vN</span> et un lien vers son remplaçant ; les concepts non retenus (fils de fer A et C) restent sur leur page.</p>
<table class="inv">
<thead><tr><th>Version</th><th>Date</th><th>Contenu</th><th>Statut</th></tr></thead>
<tbody>
<tr><td>v1</td><td>2026-12-03</td><td>Huit domaines, {nb} écrans, sept parcours, design system, prototype jouable. Issue de la relecture de l'audit (<a href="../conception/01-revision-de-l-audit.md">conception/01</a>).</td><td>Proposée, à valider</td></tr>
</tbody>
</table>

<h2>Documents</h2>
<ul>
  <li><a href="../README.md">Sommaire de l'audit produit</a> (01 à 15).</li>
  <li><a href="../conception/README.md">Conception</a> : relecture de l'audit, architecture d'information, concepts, parcours, design system, contextes d'usage, fiches UX-01 à UX-07, évaluation de la vision.</li>
  <li><a href="../12-feuille-de-route.md">Feuille de route</a> et <a href="../13-backlog.md">backlog</a>, mis à jour avec les maquettes.</li>
</ul>
</main>
<script src="assets/maquettes.js"></script>
</body>
</html>
'''

if __name__ == '__main__':
    main()
