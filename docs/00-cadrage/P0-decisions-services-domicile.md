# P0 — Décisions de cadrage pour les services à domicile

**Statut :** décisions techniques et produit retenues pour préparer l'implémentation
**Date :** 29 décembre 2026
**Périmètre :** première version de MonarQue Mobile Center, services techniques à Lubumbashi

## 1. Objet et règle de sortie

P0 transforme l'intention « services techniques, domicile prioritaire » en règles
implémentables et vérifiables. Elle ne crée pas encore les tables ni les routes.
Les phases suivantes devront respecter ce document, les décisions ouvertes et le
contrat API existant.

P0 est considérée comme terminée lorsque :

- les règles ci-dessous sont documentées et reliées au plan V2 ;
- les limites externes, commerciales et légales sont explicitement séparées des
  décisions techniques ;
- P1 peut implémenter le catalogue, la demande de service, la localisation et
  les premiers contrôles d'accès sans inventer de comportement financier ou
  confidentiel.

## 2. Décisions retenues

| ID | Sujet | Décision P0 | Statut de preuve |
| --- | --- | --- | --- |
| P0-01 | Lancement géographique | Lubumbashi uniquement au lancement. Les zones couvertes sont configurables et aucune demande ne doit être promise hors zone active. Kolwezi reste désactivée par défaut. | Décision produit retenue ; découpage exact des quartiers à configurer |
| P0-02 | Priorité de canal | `HOME` est le parcours principal. `STORE` est le parcours secondaire et `DROP_OFF` est sa variante de dépôt en boutique. | Décision produit retenue |
| P0-03 | Offre de lancement | Trois niveaux : service standard (diagnostic/réparation smartphone et maintenance/réparation informatique), devis manuel (travaux complexes, surveillance et intervention personnalisée), service restreint (déblocage légal après vérification). | Décision produit retenue ; tarifs finaux à fournir |
| P0-04 | Demande client | Toute demande est créée au nom d'un compte client MMC. Un formulaire de préqualification peut rester incomplet, mais aucun dossier opérationnel ne peut exister sans `customerAccountId`. | Règle métier bloquante |
| P0-05 | Créneaux | Fuseau `Africa/Lubumbashi`, par défaut du lundi au samedi de 08:00 à 18:00. Le dimanche est indisponible par défaut. Les horaires restent configurables et ne constituent pas un SLA. | Valeur par défaut technique ; capacité réelle à confirmer |
| P0-06 | Réservation | Le client demande un créneau ; l'équipe confirme ou propose une alternative. La demande ne garantit ni technicien ni intervention avant confirmation. Chaque changement est historisé avec son auteur et sa raison. | Décision de workflow retenue |
| P0-07 | Frais de déplacement | Aucun frais caché ni calcul automatique silencieux. Un éventuel frais de déplacement doit être configuré par zone, affiché comme ligne de devis et figé dans le snapshot avant l'approbation du client. Sans politique configurée, la demande passe en devis manuel. | Décision financière prudente ; barème à valider |
| P0-08 | Identification du besoin | Le client saisit le besoin, les symptômes, le canal, la zone/adresse utile, le créneau souhaité et son contact. IMEI, numéro de série et photos ne sont demandés que lorsqu'ils sont nécessaires au service. | Décision UX et minimisation retenues |
| P0-09 | Déblocage légal | Revue manuelle obligatoire. Preuve de propriété ou d'autorisation, identifiants de l'appareil et consentement sont requis. Aucun contournement d'Activation Lock, FRP, iCloud ou mécanisme comparable ; aucun travail avant état `VERIFIED`. | Règle de sécurité ; validation juridique et procédure opératoire requises |
| P0-10 | SAV | Un SAV est rattaché à un service terminé et restitué dans la V1. Le triage peut demander des preuves et proposer une résolution versionnée acceptée par le client. Aucune durée de garantie ou promesse légale n'est affichée avant validation de la politique commerciale et juridique. | Règle de sécurité ; politique SAV à formaliser |
| P0-11 | Restitution | À domicile, la clôture exige un compte rendu de visite et une confirmation client selon le moyen configuré. En boutique, elle exige une preuve de remise avec acteur, date, état de l'appareil et accessoires. Une notification seule ne vaut pas preuve de restitution. | Décision de workflow ; moyen de confirmation à choisir |
| P0-12 | Localisation | L'adresse exacte appartient au client et au dossier actif. Elle est visible seulement par le support autorisé, le coordinateur terrain et les intervenants affectés, au strict nécessaire. Elle n'est jamais exposée publiquement ni écrite dans les logs applicatifs. | Règle de confidentialité ; validation légale requise |
| P0-13 | Rétention | Pendant l'activité, la localisation est conservée pour l'exécution. Valeur technique provisoire : suppression/anonymisation de l'adresse 12 mois après clôture et conservation des métadonnées d'audit 24 mois, avec une tâche configurable. Ces durées ne sont pas une déclaration de conformité. | Paramètre provisoire ; validation légale et métier requise |
| P0-14 | Consentements | Le système versionne le texte, la finalité, l'horodatage et le compte pour la localisation, les photos, l'audio et les notifications lorsqu'ils sont utilisés. | Exigence technique ; contenu juridique à fournir |
| P0-15 | Équipe terrain | Création d'un rôle `FIELD_COORDINATOR`/coordinateur terrain limité aux zones, créneaux, affectations et replanifications. Aucun droit d'administration, de sécurité ou de paiement ne lui est accordé par défaut. | Décision d'autorisation retenue |

## 3. Règles visibles par parcours

### 3.1 Client

Le client doit pouvoir :

1. choisir un service en langage simple ;
2. choisir domicile ou boutique ;
3. indiquer son besoin sans remplir un dossier technique long ;
4. fournir une zone et une adresse uniquement lorsque le domicile est choisi ;
5. demander un créneau ;
6. suivre la qualification, la confirmation, le diagnostic, le devis, l'intervention et la restitution ;
7. approuver ou refuser un devis explicitant les montants et la devise ;
8. retrouver les messages, preuves et décisions dans son espace ;
9. ouvrir un SAV depuis un service terminé et restitué.

Le client ne doit jamais pouvoir :

- créer ou consulter le dossier d'un autre client ;
- modifier un prix, une preuve, un statut ou une affectation ;
- voir l'adresse ou les documents d'un autre client ;
- considérer une demande de créneau comme une confirmation d'intervention.

### 3.2 Équipe

Le support qualifie, communique avec le client et peut demander les informations
manquantes. Le coordinateur terrain gère couverture, disponibilité, créneaux et
affectation. Le technicien ne voit que les dossiers et la localisation nécessaires
à ses interventions affectées. L'administrateur garde les actions de configuration,
de sécurité et de supervision.

Toute action sensible doit laisser un événement d'audit : lecture ou modification
d'une localisation, vérification de propriété, changement de créneau, affectation,
approbation de devis, restitution et transition SAV.

## 4. État métier cible pour P1

La demande client précède le dossier technique :

`DRAFT → SUBMITTED → QUALIFYING → NEEDS_INFORMATION → QUOTED → ACCEPTED → SCHEDULED → IN_PROGRESS → COMPLETED → CLOSED`

Transitions alternatives : `DECLINED`, `CANCELLED`, `OUT_OF_ZONE`, `NO_SLOT`,
`BLOCKED`, `REWORK`.

Le canal, la zone, l'adresse et le créneau sont des attributs de la demande ou de
l'intervention ; ils ne doivent pas être encodés dans un titre ou une note libre.
Un dossier de réparation existant reste le dossier technique lié à la demande.
Cette séparation permet de faire évoluer plus tard la planification, le domicile
et la boutique sans réécrire les preuves de diagnostic et de restitution.

## 5. Limites et validations encore bloquantes

Les éléments suivants ne doivent pas être masqués par une implémentation :

- le barème final des déplacements, des diagnostics et des prestations ;
- les quartiers réellement desservis et la capacité quotidienne de l'équipe ;
- la règle de confirmation de restitution (signature, code à usage unique ou autre) ;
- la politique commerciale de garantie et de SAV ;
- la durée légale et opérationnelle de conservation des adresses, preuves et médias ;
- le contenu et la version des consentements ;
- les conditions exactes applicables aux prestations de déblocage.

Le socle technique peut fonctionner avec des valeurs configurables et un statut
`MANUAL_REVIEW`, mais ne doit pas inventer une promesse au client. La validation
juridique est distincte de la validation technique. Le Code du Numérique de la RDC
et les textes officiels publiés par le ministère doivent être relus avec le conseil
compétent avant ouverture publique ; ce document ne constitue pas un avis juridique.

Références officielles à conserver pour cette revue :

- [Médiathèque du ministère de l'Économie numérique de la RDC](https://economienumerique.gouv.cd/mediatheque/documents), dont le Code du Numérique ;
- [Agence pour le Développement du Numérique — textes légaux et réglementaires](https://adn.cd/fr/ressources/textes-legaux-et-reglementaires), dont la loi n°20/017 relative aux télécommunications et aux TIC.

## 6. Handoff d'implémentation

P1 doit livrer, dans cet ordre :

1. catalogue de services et règles de qualification ;
2. demande de service toujours rattachée à un compte client ;
3. zones et localisation protégée ;
4. créneaux configurables et demande de rendez-vous ;
5. permissions du coordinateur terrain et journal d'audit ;
6. liaison demande → dossier technique existant ;
7. tests positifs et négatifs pour hors-zone, absence de client, accès adresse,
   changement de créneau, déblocage sans preuve et restitution non confirmée.

Aucune interface ne doit devenir la source de vérité : les invariants, droits,
prix, devis, snapshots et transitions seront contrôlés par l'API MMC.
