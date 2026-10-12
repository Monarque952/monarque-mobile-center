# ADR-003 — Vendre sans stock, masquer sans perdre l'historique

**Statut : règles fonctionnelles arrêtées ; détail d'intégration à prouver.**

## Principes

- Aucune table, mesure ou événement MMC de stock (quantité disponible, dépôt, mouvement, réservation, réapprovisionnement, seuil).
- Une ligne de commande conserve une **quantité achetée** (par exemple deux appareils), sans suggérer l'existence de deux unités en stock.
- Les fournisseurs ne sont pas modélisés en V1, et MMC ne déclare pas détenir des marchandises qu'elle ne possède pas.

## Modèle de publication

Par **variante Medusa**, MMC enregistre :
- `variant_id` — référence unique vers Medusa ;
- `sale_status` : ACTIVE | INACTIVE ;
- `sale_mode` : DIRECT | CONFIRMATION | QUOTE_ONLY ;
- `updated_at`, `updated_by`, `revision` (version monotone), raison interne optionnelle ;
- éventuellement date de revalidation commerciale interne (jamais « stock disponible »).

**Règle produit :** un produit n'est listé que si au moins une variante est commercialement ACTIVE. La fiche ne présente et ne vend que les variantes ACTIVE. Une variante INACTIVE est inaccessible à une nouvelle transaction, mais les anciens documents restent consultables.

**Règle panier :** l'article inactif ne peut être ajouté, et s'il était dans un panier enregistré, une erreur claire invite à le retirer ; il n'est jamais facturé silencieusement.

**Règle paiement :** aucun paiement ne peut être initié/finalisé pour une nouvelle demande contenant une variante devenue INACTIVE. La vérification se fait côté serveur à toutes les frontières d'achat, avec hooks Medusa et contrôles dans MMC Core ; état indisponible ou absence de réponse du contrôleur = refus.

## Anti-contournement / concurrence

- Un seul endpoint MMC de validation des demandes côté clients ; Medusa inaccessible publiquement.
- Pour chaque acceptation de commande, contrôle final du statut et de la `revision` avant autorisation du paiement.
- Si la disponibilité change durant une opération asynchrone, la commande n'est pas automatiquement considérée payable : retourner à l'état de confirmation, annuler une autorisation lorsque possible, ou enclencher remboursement/traitement d'exception.
- Une fois une commande acceptée et en cours d'exécution, la désactivation commerciale **ne réécrit pas rétroactivement la transaction**.
- Pour éviter une promesse trompeuse, `ACTIVE` signifie « proposé à la vente ou sur confirmation », pas une preuve de stock fournisseur.
- Journal d'audit à chaque activation/désactivation ; seul personnel autorisé peut modifier ce statut.

## Parcours commerciaux retenus

### DIRECT
Panier → vérification finale MMC → prix/devise approuvés → paiement ou option de remise → commande acceptée. **Disponible seulement** si l'équipe choisit explicitement ce mode pour la variante.

### CONFIRMATION (défaut)
Demande → `AWAITING_MMC` → revue humaine des conditions commerciales → offre horodatée, valable **24 heures** (paramétrable) → acceptation client → paiement ou à la remise → commande Medusa. Si le délai expire, la demande revient en révision.

### QUOTE_ONLY
Demande de devis avec informations spécifiques → traitement par MMC → devis → acceptation client → parcours commande/paiement. Ne pas créer artificiellement une commande payée avant acceptation.

**Décision stratégique :** `CONFIRMATION` est le mode par défaut de toutes les nouvelles variantes ; l'activation de `DIRECT` exige une décision explicite du personnel habilité. Cela réduit le risque d'encaissement pour un produit inaccessible auprès d'un tiers. Le délai d'offre de 24 h est un réglage logiciel initial, révisable après expérience métier, pas une promesse de disponibilité fournisseur.

## Scénarios d'acceptation

1. Achat via URL ancienne, API, application native, panier enregistré après désactivation : rejet.
2. Deux variantes d'un produit, l'une inactive : fiche conservée ; seule la seconde est proposée.
3. Toutes variantes inactives : produit absent des listes publiques ; accès direct sans option d'achat et sans dévoiler de données privées.
4. Panne du service disponibilité au checkout : échec sans prélèvement.
5. Demande sur confirmation : aucune capture de fonds avant approbation client et MMC.
6. Offre échue : impossible de payer son ancien montant.
7. Historique de commande d'un appareil masqué : consultable par son propriétaire et agents autorisés.

## Sources

- Medusa : https://docs.medusajs.com/resources/commerce-modules/product/variant-inventory
- Hooks de validation : https://docs.medusajs.com/resources/recipes/erp

La faisabilité de la double protection (BFF + hooks) sera démontrée par un PoC avant lancement du commerce.
