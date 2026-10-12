# ADR-004 — Monnaies et paiements pour Kolwezi/Lubumbashi

**Statut : règles internes retenues ; mise en production du paiement en ligne BLOQUÉE tant qu'un prestataire n'est pas qualifié.**

## Tarification — choix arrêté

- Les responsables habilités saisissent **deux prix explicites** : USD et CDF, par variante (et par offre/devis le cas échéant).
- Ne **pas** afficher automatiquement un taux FX arbitraire ni effectuer un paiement dans une autre devise en dehors d'une règle transparente acceptée.
- Une seule **devise de règlement** est choisie pour chaque commande (USD ou CDF), avec montant, taxe applicable, frais de transport, remise, date d'acceptation et frais de paiement éventuels détaillés.
- Enregistrer des **snapshots immuables** de prix, devise et conditions sur commande/devis pour protéger l'historique contre les modifications futures du catalogue.
- Dans l'interface, présenter les deux prix si pertinents ; marquer visiblement la devise effective. Pas de conversion silencieuse au règlement.
- Les montants sont représentés en unités mineures / types décimaux précis, **jamais des nombres flottants JavaScript pour le calcul monétaire**. Paramétrage par devise/SDK officialisé lors du PoC.
- La facture doit respecter les règles locales applicables, à faire confirmer par un professionnel compétent avant mise en production.

## Paiement — choix arrêté

- **À la remise** : mode pris en charge via un prestataire manuel/système Medusa et une confirmation manuelle par un agent habilité. Le simple choix du client ne doit **jamais** positionner `PAID`.
- **En ligne** : intégration via un `Payment Module Provider` officiel/sur mesure **sans éditer Medusa** ; confirmation fiable (webhook signé OU interrogation authentifiée du prestataire) avant `PAID`.
- Paiement lié à commande/devis accepté : idempotency key, référence externe unique, montant/devise figés, journal des callbacks, traitement résilient des événements hors ordre ou répétés.
- La redirection « paiement réussi » vers le navigateur ne prouve **pas** l'encaissement.
- Annulations et remboursements ne sont jamais inventés ; procédures administratives explicites lorsque le prestataire ne prend pas en charge la fonction.
- Distinguer `PAYMENT_PENDING`, `AUTHORIZED`, `PAID`, `FAILED`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED` et statuts de commande.
- Paiement carte : préférer page hébergée/SDK du prestataire ; ne collecter ni conserver les numéros de carte sur les serveurs MMC.

## Fournisseurs d'API à étudier (PAS de choix de prestataire)

Les **documents de fournisseurs** ci-dessous mentionnent la RDC, mais leurs déclarations marketing ne prouvent pas la contractualisation possible pour MMC ni la qualité réelle du service.

| Prestataire potentiel | Déclarations documentées | Points à vérifier |
|---|---|---|
| IntaSend | Doc RDC avec collecte mobile money en CDF, M-Pesa/Airtel/Orange | onboarding d'une entité RDC, contrat, monnaie de versement, SLA, remboursement, support |
| Malipo | API RDC mobile money, sandbox/live, live USD annoncés | statut légal et contractuel, disponibilité réelle, CDF, payout |
| OPTGateway | Prétend accepter USD/CDF, mobile money et cartes | KYC, réalité production, tarification, réconciliation, contrôle de sécurité |
| UniPay Congo | API USD/CDF, opérateurs annoncés | KYC, exploitation, disponibilité opérateurs, webhooks |
| VidiPay | Doc intégration et tests USD/CDF | Documentation avertit que des flux de callback peuvent fonctionner sans connexion opérateur réelle ; ne pas l'accepter comme preuve de production |

**Critères de qualification obligatoires :** entité juridique et identité vérifiées, contrat marchand RDC, documentation API, environnement test avec comptes réels de sandbox, preuves de versement/réconciliation, politique de litige/remboursement, commissions, monnaies d'encaissement et de règlement, sécurité des webhooks, disponibilité/support, et validation interne d'un flux réel de faible montant. Les fournisseurs ne sont pas déclarés fiables ni approuvés sur la seule base de leur documentation.

## Politique conditionnelle

- Le développement du commerce avec **simulateur de paiement et paiement à la remise** peut avancer.
- Le bouton « paiement en ligne » de production reste désactivé jusqu'à validation technique ET commerciale d'au moins un PSP.
- Si aucun PSP n'est validé, MMC ne pourra pas lancer le **périmètre V1 complet tel que demandé** ; tout changement de périmètre nécessitera une décision explicite.

## Sources officielles / primaires

- Medusa payment providers : https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider
- Implémenter un provider : https://docs.medusajs.com/resources/references/payment/provider
- IntaSend RDC : https://developers.intasend.com/countries/drc/
- Malipo : https://docs.malipo.dev/fr/
- OPTGateway : https://optsolution.pro/
- UniPay Congo : https://www.unipaycongo.com/fr/api
- VidiPay : https://vidipay.tech/documentation/
- Apple biens physiques : https://developer.apple.com/app-store/review/guidelines/fr/
- Google Play biens physiques : https://support.google.com/googleplay/android-developer/answer/9858738?hl=fr
