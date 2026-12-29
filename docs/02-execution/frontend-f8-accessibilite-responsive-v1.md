# F8 — Accessibilité, responsive et robustesse frontend

## Statut

Implémentation terminée sur la branche `feat/frontend-f8-accessibility-responsive`.
La fusion reste conditionnée à la CI du commit exact de la PR et à une vérification post-fusion sur `main`.

## Périmètre livré

- lien d’évitement clavier vers le contenu principal ;
- landmark `main` stable et ciblable sur les espaces client et équipe ;
- annonce des retours de sauvegarde du profil avec `role="status"` et `aria-live` ;
- association du formulaire avec son retour d’état ;
- retour à la ligne maîtrisé pour les identités et adresses e-mail longues ;
- marge basse mobile suffisante pour que la navigation fixe ne recouvre pas les actions de formulaire ;
- `scroll-padding-bottom` tenant compte de la navigation mobile et de la zone sûre ;
- prise en charge de `prefers-reduced-motion` ;
- contrat CI vérifiant la présence des garde-fous et l’absence de stockage navigateur sensible ;
- contrat d’erreur API réessayable conservé pour les écrans de récupération réseau.

## Preuves exécutées

### Vérifications statiques et build local

Les commandes suivantes ont été exécutées sur cette branche :

- `pnpm frontend:f8:check` — succès ;
- `pnpm frontend:typecheck` — succès ;
- `pnpm frontend:lint` — succès ;
- `git diff --check` — succès.

La gate F8 a d’abord échoué sur l’absence du lien d’évitement, puis a été corrigée et repassée avec succès. Cette première exécution rouge est conservée comme preuve du caractère effectif du contrôle.

### Audit Edge à 390 × 844

Les routes suivantes ont été ouvertes dans Edge et contrôlées par le DOM :

- client : `/`, `/services`, `/interventions`, `/devices`, `/quotes`, `/messages`, `/notifications`, `/warranty` ;
- équipe : `/admin`, `/admin/operations`, `/admin/clients`, `/admin/dossiers`, `/admin/diagnostics`, `/admin/quotes`, `/admin/messages`, `/admin/warranty`, `/admin/security`.

Pour chaque route contrôlée :

- `main` est présent ;
- exactement un `h1` est présent ;
- la navigation rapide mobile est présente ;
- `scrollWidth = 375` pour une largeur de viewport de `390` ;
- aucun débordement horizontal n’a été détecté.

Le profil a également été contrôlé : le bouton de sauvegarde se termine à `754px`, la navigation fixe commence à `780px`, sans recouvrement. Le premier appui clavier `Tab` atteint le lien « Aller au contenu principal ».

## Limites explicites

Ces contrôles ne constituent pas à eux seuls une certification WCAG complète. Il reste à couvrir dans la qualification F9 :

- parcours clavier complet de chaque écran ;
- lecteur d’écran réel et vérification des annonces dynamiques ;
- mesure automatisée des contrastes sur toutes les variantes d’état ;
- validation visuelle aux largeurs tablette, laptop et grand écran ;
- simulation réseau dégradé, reprise et réessai de chaque opération mutante ;
- parcours fonctionnels complets client/équipe et contrôle des ACL en conditions de release candidate.

## Suite

F9 est la phase de qualification finale : données synthétiques persistantes, parcours métier bout en bout, notifications/outbox, transitions de dossiers, isolation inter-clients, audit visuel multi-breakpoints, puis décision de release. Elle ne doit pas être considérée comme terminée avant preuves exécutées et CI verte sur le commit exact.
