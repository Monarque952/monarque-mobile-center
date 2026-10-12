# Registre des décisions — V1

**Mise à jour : 12 octobre 2026.** Le responsable du projet a confié le cadrage détaillé à l'architecture. Ce document distingue décisions techniques prises, décisions **conditionnelles** et vérifications externes obligatoires.

Statuts : **RETENU** = règle de conception ; **À ÉPROUVER** = le principe est retenu, preuve de faisabilité attendue ; **BLOQUANT** = impossible à certifier sans élément externe ; **À PARAMÉTRER** = valeurs d'exploitation à fournir par MMC avant ouverture des fonctions concernées.

| ID | Sujet | Statut | Décision ou condition |
|---|---|---|---|
| D-01 | PSP paiement en ligne RDC | **BLOQUANT** | Aucun prestataire déclaré validé ; audit contractuel/KYC, frais, devises, webhooks, sandbox et vrai encaissement indispensables. Simulateur autorisé hors prod. |
| D-02 | Confirmation disponibilité partenaire | **RETENU** | Mode `CONFIRMATION` par défaut ; `DIRECT` ou `QUOTE_ONLY` seulement par paramétrage habilité. |
| D-03 | Devis/offre | **RETENU** | Offre versionnée, expirant au bout de **24 h** par défaut, accepté explicitement ; durée administrable. |
| D-04 | USD/CDF | **RETENU** | Deux prix explicites saisis ; aucune conversion invisible ; montant/devise de règlement figés par transaction. |
| D-05 | Taxes, factures, mentions légales | **BLOQUANT** | Validation juridique/fiscale RDC indispensable avant émission de factures réelles ; aucun taux inventé. |
| D-06 | Livraison et retrait | **À PARAMÉTRER** | Méthodes distinctes, zones et frais administrables ; commencer Kolwezi/Lubumbashi ; preuve de remise. |
| D-07 | Authentification | **À ÉPROUVER** | Email + mot de passe/récupération, téléphone vérifié + OTP SMS via service vérifié ; MFA renforcé pour agents. SMS traité comme facteur à risque : alternative maintenue. |
| D-08 | Suppression des comptes et rétention | **BLOQUANT** | Chemin de suppression app + web retenu ; conservation effective à fixer avec conformité locale et politiques Apple/Google. |
| D-09 | Avis/évaluations | **RETENU** | Avis attachés aux commandes/services vérifiés, modération avant publication, anti-abus. |
| D-10 | Réparations | **RETENU** | Machine à états formalisée, preuve de dépôt et restitution, devis accepté avant travail payant. |
| D-11 | Déverrouillage | **BLOQUANT** | Obligatoire : procédure d'autorisation/propriété validée et périmètre légal avant toute prestation. |
| D-12 | Reprise/échange | **RETENU** | Dossier d'évaluation individuel, justification de propriété et preuve de transfert ; jamais de stock MMC. |
| D-13 | Messagerie | **RETENU** | Une conversation persistante par client, boîte MMC, attribution, médias privés, ACL serveur, aucun échange client-client. |
| D-14 | Notifications | **À ÉPROUVER** | Centre interne + push avec consentement et solution de repli ; prestataires et comptes APNs/FCM/web push à connecter/tester. |
| D-15 | Données personnelles | **BLOQUANT** | Politique de collecte, consentements, conservation, sécurité et hébergement à faire valider avant production réelle. |
| D-16 | Extension géographique | **RETENU** | Commercialisation initiale Kolwezi et Lubumbashi ; autres zones désactivées par défaut et extensibles avec règles logistiques. |
| D-17 | Garanties/retours | **BLOQUANT** | Flux SAV conçu ; durées et politiques légales/commerciales à établir et publier avant mise en ligne. |
| D-18 | Intégration Medusa | **À ÉPROUVER** | Medusa v2 officiel, source intouchable, BFF privé, hooks validation et mapping identité : PoC d'intégration. |
| D-19 | Comptes développeurs iOS/Android | **À PARAMÉTRER** | Publier sous identité organisationnelle quand comptes vérifiés ; comptes Apple/Google, branding, confidentialité et processus d'examen restent à préparer. |
| D-20 | Hébergement et exploitation | **À PARAMÉTRER** | PostgreSQL + stockage média privé ; secrets externes, sauvegarde/restauration, environnements dev/staging/prod ; coûts/hébergeur selon budget confirmé. |

## Arbitrages architecturaux transversaux

- **Un seul point d'entrée API MMC public**. Medusa Store/Admin sont isolés sur réseau privé. Tout client mobile/web passe par des contrats MMC.
- **Monolithe modulaire** pour MMC Core au lancement, pas de microservices avant justification.
- **Codes sources séparés** : Medusa v2 comme dépendance et extension officielle ; logique métier spécifique propriété MMC.
- **Politique de visibilité par variante** ; une ancienne commande conserve ses références historiques.
- **Rejet par défaut si disponibilité ou autorisations non vérifiables**.
- **Pas de données de stock ni de registre fournisseur**.
- **Prix déclarés en USD + CDF** ; opérations monétaires idempotentes et vérifiables.
- **Une conversation client ↔ MMC** avec notes internes strictement filtrées.
- **Ordre de développement** : PoC sécurité/commerce/identité avant multiplication des interfaces.

## Vérifications encore nécessaires pour l'activité réelle

La carte blanche permet de définir une architecture et des règles d'expérience ; elle ne permet **pas** d'affirmer qu'un PSP accepte contractuellement MMC, ni de certifier des règles fiscales, délais de livraison réels, conditions de garanties ou stockage de données conforme. Ces sujets restent explicitement BLOQUANTS et seront vérifiés avec des parties compétentes.

## Registre des preuves

Chaque décision `À ÉPROUVER` doit être associée à un test reproductible et une PR. Chaque décision `BLOQUANT` doit recevoir une pièce justificative (contrat, validation de conformité, démonstration de paiement, politique officielle ou document commercial approuvé). Changer le statut sans preuve n'est pas autorisé.

Documents associés :
- [Parcours et états](parcours-et-etats-metier-v1.md)
- [Matrice des droits](matrice-permissions-v1.md)
- [Messagerie](messagerie-v1.md)
- [ADR-002 — API et identité](../01-architecture/ADR-002-bff-securite-et-identite.md)
- [ADR-003 — Disponibilité](../01-architecture/ADR-003-disponibilite-commandes.md)
- [ADR-004 — Prix et paiements](../01-architecture/ADR-004-prix-paiement-et-monnaies.md)
