# Registre des décisions — V1

**Mise à jour : 18 décembre 2026.** Le registre distingue les décisions techniques prises, les décisions conditionnelles et les vérifications externes obligatoires.

## Décision stratégique validée

| ID | Sujet | Statut | Décision |
|---|---|---|---|
| D-21 | Ordre de lancement Mobile Center | **RETENU** | Lancement initial centré sur les services techniques à Lubumbashi. La vente d'appareils est reportée à une phase ultérieure, sans être supprimée du périmètre global. |
| D-22 | Priorité fonctionnelle | **RETENU** | Prioriser MMC Core, dossiers d'intervention, diagnostics, devis, réparations, déverrouillage légalement autorisé, maintenance, systèmes de surveillance, messagerie, notifications, garanties et SAV. |
| D-23 | Présentation commerciale initiale | **RETENU** | Avant réactivation de la vente, Mobile Center est présenté comme un service technique et de réparation, non comme une boutique d'appareils opérationnelle. |
| D-24 | Zone prioritaire de lancement | **RETENU** | Lubumbashi est la priorité commerciale initiale. Kolwezi reste dans la trajectoire du projet et pourra être activée selon la capacité opérationnelle. |

## Conséquences sur les décisions existantes

| ID | Sujet | Statut | Conséquence actuelle |
|---|---|---|---|
| D-01 | PSP paiement en ligne RDC | **REPORTÉ / BLOQUANT POUR LA VENTE** | Aucun paiement de vente réelle ne doit être activé. La qualification sera reprise lors de la phase de réactivation du commerce. |
| D-02 | Confirmation disponibilité partenaire | **REPORTÉ** | Concerne principalement la vente de produits ; ne bloque pas le lancement des services techniques. |
| D-03 | Devis/offre | **RETENU** | Le système de devis est prioritaire pour les interventions techniques et doit rester versionné et explicitement accepté. |
| D-04 | USD/CDF | **REPORTÉ POUR LE COMMERCE** | Les règles de prix de vente sont conservées pour la phase commerciale future ; les tarifs des services seront définis séparément et explicitement. |
| D-06 | Livraison et retrait | **REPORTÉ** | Ne bloque pas le lancement initial des services techniques ; les modalités de restitution des appareils confiés restent à spécifier. |
| D-10 | Réparations | **RETENU — PRIORITAIRE** | La machine à états, la preuve de dépôt/restitution, le diagnostic et le devis accepté avant travail payant sont prioritaires. |
| D-11 | Déverrouillage | **BLOQUANT POUR LE SERVICE CONCERNÉ** | Aucune prestation ne doit être lancée sans procédure validée d'autorisation et de propriété. |
| D-13 | Messagerie | **RETENU — PRIORITAIRE** | Une conversation persistante par client, médias privés et ACL serveur pour les échanges liés aux interventions. |
| D-15 | Données personnelles | **BLOQUANT POUR LA PRODUCTION** | Politique de collecte, consentements, conservation, sécurité et hébergement à valider avant traitement réel de clients. |
| D-17 | Garanties/retours | **BLOQUANT POUR LE SERVICE CONCERNÉ** | Les garanties et le SAV doivent être formalisés avant lancement des interventions réelles. |
| D-18 | Intégration Medusa | **REPORTÉ POUR LE LANCEMENT INITIAL** | Medusa reste réservé aux fonctions commerciales futures ; MMC Core peut être développé et testé indépendamment pour les services. |

## Règles conservées

- Un seul point d'entrée API MMC public.
- Monolithe modulaire pour MMC Core au lancement.
- Contrôle des autorisations côté serveur.
- Messagerie privée client ↔ MMC, sans échange entre clients.
- Stockage privé des documents et médias.
- Pas de données de stock ni de registre fournisseur.
- Aucun secret ni donnée client réelle dans le dépôt.
- Aucune déclaration de conformité ou de validation sans preuve.

## Conditions de réactivation de la vente

La vente sera réévaluée après stabilisation des services techniques, validation de l'organisation opérationnelle, clarification des fournisseurs, validation des paiements, de la facturation, des garanties, des retours, de la logistique et de la protection des données.

## Registre des preuves

Chaque décision À ÉPROUVER doit être associée à un test reproductible et une PR. Chaque décision BLOQUANT doit recevoir une pièce justificative adaptée. Changer un statut sans preuve n'est pas autorisé.

Documents associés :

- [Périmètre V1](perimetre-v1.md)
- [Orientation stratégique — services](orientation-strategique-services.md)
- [Parcours et états](parcours-et-etats-metier-v1.md)
- [Matrice des droits](matrice-permissions-v1.md)
- [Messagerie](messagerie-v1.md)
- [Roadmap](../02-execution/roadmap.md)
