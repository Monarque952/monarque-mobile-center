# Exigences fonctionnelles et critères d'acceptation — V1

**Statut : baseline de cadrage, non implémentée.** Les scénarios ci-dessous définissent les comportements attendus, pas des tests déjà réussis.

Codes : **MUST** = obligatoire en V1 ; **OPEN** = règle métier détaillée à arbitrer avant de coder le module.

## Catalogue, sans stock

| ID | Priorité | Exigence et critère vérifiable |
|---|---|---|
| CAT-01 | MUST | Créer/éditer/retirer de la vente des produits : neufs, occasion/reconditionné, tablettes, ordinateurs, accessoires et pièces détachées. |
| CAT-02 | MUST | Gérer des variantes adaptées (couleur, capacité, état, etc.) sans attribut ni enregistrement de quantité disponible. |
| CAT-03 | MUST | Pour tout variant géré via Medusa, **désactiver le suivi de stock** ; toute trace de champ de gestion de stock propre à MMC dans les écrans/processus opérationnels est interdite. |
| CAT-04 | MUST | Marquer chaque variante **active/inactive** indépendamment. La variante inactive n'est pas proposée à l'achat ; si toutes les variantes sont inactives, la fiche produit est exclue des listes et recherches publiques. |
| CAT-05 | MUST | Un ancien URL, un panier sauvegardé, une API directe ou une requête mobile ne permettent jamais de finaliser une nouvelle vente d'une variante inactive. |
| CAT-06 | MUST | Conserver les lignes et informations historiques des commandes déjà passées quand une variante est désactivée ou masquée. |
| CAT-07 | MUST | Aucun écran ni endpoint MMC ne propose une saisie, augmentation, décrémentation ou réservation de stock. La **quantité achetée** sur une ligne de commande reste autorisée. |
| CAT-08 | MUST | Recherche/filtre/catégories et images sur web/PWA/iOS/Android, respectant tous le même état de visibilité. |

## Tarifs, parcours d'achat et commandes

| ID | Priorité | Exigence et critère vérifiable |
|---|---|---|
| COM-01 | MUST | Choisir par produit/service un parcours : **achat direct**, **commande soumise à confirmation MMC**, ou **demande de devis**. |
| COM-02 | MUST | Pour un parcours soumis à confirmation, empêcher la capture/validation d'un paiement avant la confirmation explicite de MMC, selon la politique à définir. |
| COM-03 | MUST | Les changements d'état d'une demande, commande et livraison sont persistés avec horodatage et identité de l'acteur. |
| COM-04 | MUST | Prix visibles en USD et CDF, selon une politique **OPEN** ; valeur et devise réellement acceptées restent figées dans la commande, sans conversion implicite ultérieure. |
| COM-05 | MUST | Codes promotionnels et remises traçables ; refus d'un code expiré ou invalide. |
| COM-06 | MUST | Paiement en ligne et à la remise, sans simuler la réussite d'un paiement non confirmé par le prestataire ou le personnel habilité. |
| COM-07 | MUST | Ne pas créer deux commandes ni deux encaissements en cas de requête rejouée ou de webhook reçu plusieurs fois. |
| COM-08 | MUST | Suivi client et équipe pour retrait, livraison ou expédition, avec preuve de remise selon règle OPEN. |
| COM-09 | MUST | Dossier de devis avec proposition, acceptation/refus et lien vers commande si le devis est accepté. |
| COM-10 | MUST | Avis et notes clients avec garde-fous contre abus, modalités de publication **OPEN**. |

## Services techniques, reprises et SAV

| ID | Priorité | Exigence et critère vérifiable |
|---|---|---|
| SRV-01 | MUST | Un client déclare une panne ou une prestation et ouvre un dossier de réparation/maintenance/déverrouillage. |
| SRV-02 | MUST | Dossier = appareil, motif, diagnostic, devis, approbation, intervention, contrôle, restitution et historiques d'états. |
| SRV-03 | MUST | Technicien voit les dossiers autorisés ; ne voit pas automatiquement paiements ni conversations hors de son périmètre. |
| SRV-04 | MUST | Des notifications sont émises aux changements d'état pertinents, selon consentement et possibilités de la plateforme. |
| SRV-05 | MUST | Garantie/SAV : dossiers de réclamation reliés à commande ou prestation, avec état et historique. |
| SRV-06 | MUST | Reprise/échange : évaluation et acceptation individuelles ; aucune entrée automatique en stock/inventaire. |
| SRV-07 | MUST | Déverrouillage : une procédure de vérification des droits sur l'appareil doit être définie avant déploiement. |

## Comptes, agents et messagerie

| ID | Priorité | Exigence et critère vérifiable |
|---|---|---|
| MSG-01 | MUST | Exactement **une conversation générale** par identité client ; référence possible à plusieurs dossiers métiers sans créer de messagerie client-client. |
| MSG-02 | MUST | Client A ne peut pas lister, lire, deviner l'identifiant, envoyer à, ni accéder aux fichiers de client B, y compris par API/WebSocket/URL signée. |
| MSG-03 | MUST | Les seuls interlocuteurs du client sont des agents MMC autorisés ; aucune recherche de clients pour démarrer un dialogue. |
| MSG-04 | MUST | Échange de texte, images, documents, messages vocaux avec téléchargement/lecture contrôlés et limites à définir. |
| MSG-05 | MUST | Agents autorisés : boîte de réception, réponse, attribution et historique ; tout accès sensible fait l'objet de contrôles serveur. |
| MSG-06 | MUST | Autorisations revérifiées lors de la connexion et à chaque action WebSocket, pas uniquement à l'ouverture de la page. |
| IAM-01 | MUST | Compte client avec email et téléphone et plusieurs modes de connexion ; choix précis des facteurs **OPEN**. |
| IAM-02 | MUST | Rôles : super-admin, admin, support, ventes, techniciens, livreurs ; matrice d'autorisations détaillée requise avant les APIs. |
| IAM-03 | MUST | Sessions révocables, journaux d'audit des opérations sensibles, gestion sûre des données personnelles. |
| IAM-04 | MUST | Parcours de demande de suppression de compte et politique de conservation réglementaire documentés avant publication. |

## Interfaces, fiabilité et livraison

| ID | Priorité | Exigence et critère vérifiable |
|---|---|---|
| UX-01 | MUST | Site web responsive + PWA + **iOS natif** + **Android natif** dès la V1. |
| UX-02 | MUST | Design MMC : blanc dominant, violet, magenta accent ; lisibilité et accessibilité testées en mobile. |
| UX-03 | MUST | Le client retrouve les mêmes commandes, réparations et conversations sur chaque plateforme après identification. |
| NOT-01 | MUST | Notifications push sur plateformes compatibles, dans la limite des autorisations du client, sans données sensibles dans le push. |
| OPS-01 | MUST | Aucun compte/portail/fiche fournisseur en V1. |
| OPS-02 | MUST | Zones initiales Kolwezi et Lubumbashi, logistique variable selon région et méthode. |
| SEC-01 | MUST | Tout changement d'état sensible est autorisé et validé côté serveur ; tests négatifs obligatoires (accès inter-clients, variante inactive, double paiement). |
| REL-01 | MUST | Tests automatisés unitaires, intégration et parcours critiques ; sauvegarde/restauration et production contrôlée avant le premier lancement. Une préproduction devient obligatoire avant les mises à jour après ouverture publique. |

## Cas de test transversaux indispensables

1. Un article actif est ajouté au panier ; MMC le désactive ; la confirmation de commande échoue proprement, sur les quatre interfaces.
2. Un client disposant d'une ancienne commande peut consulter la ligne historique de l'article devenu inactif.
3. Le client A essaie d'accéder par ID, recherche, API, WebSocket et URL de média aux ressources du client B : toutes les tentatives sont rejetées.
4. MMC reçoit deux webhooks identiques de paiement : une seule transition de paiement et une seule commande/transaction effective.
5. Une réparation change de technicien : le personnel non autorisé perd l'accès aux éléments restreints.
6. Les mêmes données métier apparaissent dans les quatre interfaces après synchronisation.

## Critère de clôture

Une exigence n'est « terminée » que si son implémentation existe, qu'elle est couverte par des tests pertinents, que les tests sont passés et que la preuve (PR, CI, environnement) est consultable. L'absence de code à ce jour implique que **toutes les exigences sont non réalisées**.
