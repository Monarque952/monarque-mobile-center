# P5 — Portail client simplifié

## Décision UX

Le portail client expose cinq destinations principales :

1. `Accueil` ;
2. `Demander un service` ;
3. `Mes demandes` ;
4. `Messagerie` ;
5. `Compte`.

Les appareils, devis USD, notifications et garanties/SAV ne sont pas supprimés.
Ils sont accessibles depuis le compte, le tableau de bord ou le contexte d’une
demande. Cette réduction évite de présenter au client une console technique.

## Parcours livré

`/services` est le CTA principal et consomme exclusivement le catalogue public
MMC (`GET /v1/public/services`). Le parcours comporte trois étapes :

1. choisir le service actif ;
2. choisir le canal (`HOME` prioritaire ou `BOUTIQUE`), l’appareil concerné
   lorsque le service l’exige, puis décrire simplement le besoin ;
3. vérifier et envoyer la demande.

L’envoi appelle `POST /v1/service-requests`. Le compte client, l’état du service
et l’appartenance de l’appareil sont contrôlés par le backend. Le navigateur ne
recalcule ni les droits ni les règles de service.

`/interventions` agrège les demandes modernes et les anciens dossiers techniques
pour préserver l’historique. Les demandes modernes ont un détail dédié sous
`/requests/:id`, qui affiche l’état client et la prochaine action serveur.

## États couverts

- chargement avec skeletons ;
- erreur API avec relance ;
- formulaire invalide avec erreurs par champ ;
- succès après création ;
- absence d’appareil lorsque le service en exige un ;
- absence de demandes ;
- demande introuvable ;
- compte sans accès redirigé par `AppShell` vers la connexion.

## Contraintes conservées

- aucune promesse de prix ou d’encaissement dans le formulaire initial ;
- aucune position GPS demandée prématurément : le lieu exact sera demandé dans
  l’étape d’intervention à domicile, avec consentement et précision ;
- aucune dépendance à WhatsApp ou à un fournisseur externe ;
- l’ancien lien `/interventions/new` redirige vers le parcours canonique `/services`.

## Reste avant la porte P5

Une validation navigateur réelle doit encore couvrir les largeurs mobiles,
clavier, lecteur d’écran, session expirée et mode hors ligne sur l’instance
API réelle. Cette qualification est une preuve d’exploitation, pas un nouveau
contrat métier.
