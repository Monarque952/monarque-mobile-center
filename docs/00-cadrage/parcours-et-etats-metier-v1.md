# Parcours et machines à états MMC V1

**Statut : référence fonctionnelle proposée par l'architecture.**  
Les noms d'états sont une **convention MMC**, pas nécessairement les états natifs Medusa. Ne pas les inscrire comme champs natifs Medusa sans traduction documentée.

## Règles communes

1. Chaque transition : acteur autorisé, état préalable, validation, date/heure, corrélation et journal d'audit.
2. Échec/indisponibilité d'un autre service : **aucune transition implicite vers un état de succès**.
3. Historique des commandes, devis et réparations : transitions append-only, corrections explicites et référencées.
4. Les services **ne sont pas un stock** : dossiers, appareils confiés temporairement et quantités facturées ne créent pas d'entrepôt/inventaire.
5. Deux commandes peuvent concerner la même variante sans décrémenter de quantité ; l'engagement commercial reste contrôlé par MMC.
6. Lorsqu'un client refuse une offre, la demande peut être révisée par nouvelle version, pas réécrite silencieusement.

## A. Demande commerciale en attente de MMC

```text
DRAFT → SUBMITTED → AWAITING_MMC → OFFERED → ACCEPTED → ORDER_PROCESSING
              \           ↘ REJECTED     ↘ EXPIRED      ↘ CANCELLED
               ↘ CANCELLED  ↘ NEEDS_INFO   ↘ REVISED
```

- **SUBMITTED** : la demande client est reçue, aucun paiement capturé.
- **AWAITING_MMC** : l'équipe recherche la disponibilité chez les partenaires hors système.
- **NEEDS_INFO** : précisions requises ; notification et retour possible à AWAITING_MMC.
- **OFFERED** : prix USD/CDF, devise réellement choisie, modalités de remise, livraison, échéance et `offer_version` figés. Début de validité proposé : 24h, configurable.
- **ACCEPTED** : acceptation explicite du client, avec version de l'offre.
- **ORDER_PROCESSING** : création idempotente de la commande Medusa, avec `medusa_order_id`; le statut de règlement suit un flux distinct.
- **REJECTED** : l'équipe ne peut pas honorer ; motif communiqué.
- **EXPIRED** : impossible de payer ou accepter une ancienne offre sans réémission.

**Gardes** : ne pas accepter une offre expirée, d'une autre identité, contenant une variante désactivée, ou dont le prix a été modifié sans réémission.

## B. Vente directe

```text
CART → CHECKOUT_VALIDATION → PAYMENT_PENDING/AT_DELIVERY → ORDER_CREATED → FULFILLMENT
                         ↘ BLOCKED ↘ FAILED
```

- Avant tout paiement, revérifier prix, devise, variant status, méthodes de livraison, droits, idempotence.
- Pour DIRECT, commande Medusa par workflow standard **si** les tests prouvent que les gardes MMC sont appliquées.
- Si un PSP confirme après expiration ou indisponibilité, traiter comme exception transactionnelle documentée : aucune livraison automatique, remboursement selon capacité du PSP, information au client.

## C. Commande (vue opérationnelle MMC)

```text
PLACED → CONFIRMED → PREPARING → READY_FOR_PICKUP / DISPATCHED → COMPLETED
       ↘ CANCELLED              ↘ DELIVERY_FAILED        ↘ RETURN_REQUESTED
```

- `PLACED` ne signifie pas `PAID`.
- `READY_FOR_PICKUP` pour retrait, `DISPATCHED` pour livraison/expédition.
- `COMPLETED` exige remise/confirmation humaine vérifiable ; ni notification push ni choix du livreur seul ne suffisent sans trace.
- `CANCELLED` nécessite une vérification des paiements, remboursements et engagements déjà accomplis.
- `RETURN_REQUESTED` ouvre un dossier SAV/retour, sans réécrire l'historique original.

## D. Paiement (indépendant de la commande)

```text
NOT_REQUIRED → PENDING → AUTHORIZED → PAID
                   ↘ FAILED   ↘ VOIDED
                   ↘ EXPIRED
PAID → REFUND_PENDING → PARTIALLY_REFUNDED → REFUNDED
                      ↘ REFUND_FAILED
```

- `AUTHORIZED` ≠ `PAID`; `PAID` après capture/confirmation vérifiée.
- À la remise : `PENDING` jusqu'à confirmation par agent habilité et preuve.
- Ne jamais accepter un événement PSP répété comme un second règlement ; conserver référence PSP et idempotency key.
- Les remboursements partiels conservent la somme remboursée et le solde non remboursé.

## E. Réparation, maintenance, déverrouillage autorisé

```text
REQUESTED → AWAITING_RECEPTION → RECEIVED → DIAGNOSIS
DIAGNOSIS → QUOTED → APPROVED / DECLINED
APPROVED → IN_PROGRESS → QUALITY_CHECK → READY_FOR_RETURN → RETURNED → CLOSED
IN_PROGRESS → PAUSED / BLOCKED → IN_PROGRESS
QUALITY_CHECK → REWORK → QUALITY_CHECK
```

- Les états de la réparation **ne sont pas** des indicateurs de stock.
- `RECEIVED` signifie appareil confié à MMC avec preuve de dépôt (état, photos consenties, accessoires remis, numéro de dossier).
- `DIAGNOSIS` peut conclure sans intervention.
- `QUOTED` exige devis versionné ; aucun travail facturable non autorisé avant `APPROVED`.
- `DECLINED` renvoie à restitution ou clôture avec procédure de remise.
- `RETURNED` nécessite preuve de restitution, horodatage et identité du remettant.
- Toute prestation de déverrouillage nécessite vérification de propriété/droit d'intervention ; interdiction d'opérer en l'absence de preuve requise.

## J. Demande de service et intervention à domicile

La demande client est distincte du dossier technique. Elle doit toujours être
rattachée à un compte client MMC et peut être qualifiée avant la création ou la
liaison d'un appareil et d'un dossier de réparation.

```text
DRAFT → SUBMITTED → QUALIFYING → NEEDS_INFORMATION → QUOTED → ACCEPTED
       → SCHEDULED → IN_PROGRESS → COMPLETED → CLOSED
```

Sorties ou incidents possibles : `DECLINED`, `CANCELLED`, `OUT_OF_ZONE`, `NO_SLOT`,
`BLOCKED` et `REWORK`.

Règles :

- `HOME` est prioritaire ; `STORE` et `DROP_OFF` sont les canaux secondaires ;
- l'adresse exacte est requise pour le domicile, protégée par ownership, assignment et audit ;
- un créneau demandé n'est pas un créneau confirmé ;
- l'affectation et la replanification sont des actions du coordinateur terrain ou de l'administration ;
- la clôture à domicile exige un compte rendu et une preuve de confirmation de la restitution ;
- les frais éventuels sont affichés dans un devis versionné avant approbation ;
- une intervention ne peut pas être clôturée par une notification seule.

## F. Devis / service sur mesure

```text
REQUESTED → UNDER_REVIEW → ISSUED → ACCEPTED → LINKED_TO_ORDER
                                     ↘ REJECTED
                                     ↘ EXPIRED
                                     ↘ SUPERSEDED
```

Tout devis conserve son contenu et ses montants historiques ; une révision crée une nouvelle version, jamais un overwrite.

## G. Garantie / SAV / réclamation

```text
OPENED → TRIAGE → EVIDENCE_REQUIRED / IN_REVIEW → RESOLUTION_OFFERED
RESOLUTION_OFFERED → APPROVED → EXECUTING → RESOLVED → CLOSED
                   ↘ CONTESTED → IN_REVIEW
```

Résolutions possibles : réparation, remplacement (sans stock MMC), restitution, ajustement commercial, remboursement si approprié. La garantie juridique/commerciale précise reste conditionnée à validation.

## H. Reprise / échange

```text
REQUESTED → ASSESSMENT → OFFERED → ACCEPTED → HANDOVER_VERIFIED → SETTLED → CLOSED
                                 ↘ REJECTED             ↘ CANCELLED
```

Évaluation de l'appareil identifié, contrôle d'identité/propriété, montant ou remise, preuve de transfert, finalisation. **Aucun inventaire ni revente automatique**.

## I. Livraison

```text
AWAITING_ASSIGNMENT → ASSIGNED → PICKED_UP → IN_TRANSIT → DELIVERED
                                ↘ EXCEPTION → RESCHEDULED / RETURN_TO_SENDER
```

Pour retrait : READY_FOR_PICKUP → CUSTOMER_COLLECTED, distinct des statuts de livraison. Preuve de remise minimale et limitation des données accessibles au livreur.

## Invariants à tester

1. Jamais de `PAID` sans preuve d'encaissement.
2. Jamais de nouveau paiement d'une offre `EXPIRED`.
3. Jamais d'achat d'une variante `INACTIVE`.
4. Jamais de commande client B visible par client A.
5. Jamais de devis accepté sur une ancienne version.
6. Jamais de dossier `RETURNED` sans preuve de restitution.
7. Jamais de modification rétroactive des montants d'une commande.
8. Toute transition interdite échoue avec réponse explicite, sans changement partiel.
