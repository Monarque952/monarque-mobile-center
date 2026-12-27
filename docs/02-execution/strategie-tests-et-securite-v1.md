# Stratégie de vérification et release gates — MMC V1

**Statut : politique de qualité retenue ; tests unitaires et d’intégration du backend V1 implémentés.**

## Pyramide de vérification

1. **Unitaires** : calcul de prix/devise, règles de transition, politiques de disponibilité, permissions, validations et idempotence.
2. **Intégration** : Medusa officiel + extensions MMC Core + DB, autorisations sur API, contrats de paiement simulé, fichiers, webhooks, outbox et migrations.
3. **Contrats** : validation OpenAPI, clients Swift/Kotlin/Web, événements WebSocket versionnés.
4. **E2E** : parcours d'achat direct/sur confirmation/devis, réparation, reprise, SAV, messages et livraison, sans divergence entre plateformes.
5. **Sécurité** : BOLA/IDOR, session, MFA, CSRF, CORS, injection, chargement fichiers, expirations, secrets, permissions de rôle, charge raisonnable, rate-limit.
6. **Opérations** : sauvegarde **et restauration prouvée**, alerting, rollback, reprise après panne PSP/SMS/Internet et redéploiement.

## Jeux d'essai prioritaires

| ID | Cas à exécuter | Succès attendu |
|---|---|---|
| SEC-01 | Client B devine message, commande, fichier ou service de A | Pas de fuite et rejet côté API/WS/fichier |
| SEC-02 | Agent livreur essaie de lire une conversation | Refus |
| SEC-03 | Agent révoqué conserve socket ouverte | Plus aucun accès, abonnements interrompus |
| CAT-01 | Produit entièrement désactivé | Absent de la recherche et non commandable |
| CAT-02 | Variante 1 inactive, variante 2 active | 1 masquée ; 2 commandable |
| CAT-03 | Panier ancien + variante devenue inactive | Échec de checkout sans débit |
| CAT-04 | Medusa Store API attaquée de l'extérieur | Inaccessible hors de l'API MMC |
| CAT-05 | Service disponibilité indisponible | Checkout refuse sans débit |
| CART-01 | Conflit de révision statut à la confirmation | Pas de vente interdite ou procédure d'exception tracée |
| PAY-01 | Webhook PSP envoyé deux fois/hors ordre | Un seul enregistrement financier fiable |
| PAY-02 | Redirection « paiement réussi » falsifiée | Ne passe jamais PAID |
| PAY-03 | Paiement à la remise choisi | Pas PAID sans saisie autorisée + preuve |
| PAY-04 | Offre expirée présentée au paiement | Refus, demande nouvelle offre |
| FIN-01 | Changement de prix catalogue | Ancienne commande conserve montant/devise |
| SRV-01 | Devis réparation non approuvé | Intervention payante non lançable |
| SRV-02 | Remise appareil sans preuve | Statut RETURNED impossible |
| MSG-01 | Client A utilise conversation ID B | Aucun accès |
| MSG-02 | Upload suspect ou mauvaise extension MIME | Aucune distribution |
| MSG-03 | Retry de message client après coupure | Un message, pas de doublon |
| IAM-01 | Création répétée compte ↔ customer Medusa | Un mapping unique et réparable |
| IAM-02 | Suppression de compte | Anonymisation/suppression appropriées, archives légalement nécessaires documentées |
| MOB-01 | Même client sur quatre interfaces | Historique, dossiers et conversation cohérents |
| REL-01 | Restoration DB sur environnement de test | Données intègres et reprise vérifiée |

## Qualité minimale des livrables Codex

- Dépendances verrouillées, licence contrôlée, sources Medusa non patchées.
- `lint`, `typecheck`, `unit`, `integration` et `build` reproductibles en CI dès qu'un outil existe.
- Tests **négatifs** indispensables sur parcours à risque : le « chemin heureux » ne suffit jamais.
- Issues référencées par PR ; preuves dans les commentaires de la PR : commandes exécutées, traces de test, scénarios manuels, limites connues.
- Aucune donnée client réelle en développement/tests ; secrets uniquement via gestion externalisée.
- Toute PR qui introduit une dépendance commerciale critique nécessite une revue de licence et de disponibilité.

## Critères de blocage absolu avant production

- Paiement en ligne non qualifié/testé en environnement réel.
- Accès inter-clients possible (API, websockets ou fichiers).
- Achat de variante inactive possible.
- Autorisation / captation PSP déclenchée sans offre en cours de validité.
- Fuite de secrets et comptes admin non sécurisés.
- Absence de chemin de suppression de compte exigé par les stores.
- Absence de restauration testée / de journal d'incidents.
- Fonctionnalité V1 demandée manquante ou simulée sans l'indiquer.

## Sources

- OWASP API Security Top 10 : https://api-security.owasp.org/editions/2023/fr/0x11-t10/
- Apple account deletion : https://developer.apple.com/kr/help/app-review/guideline-reference/5-1-1-account-deletion
- Google account deletion : https://support.google.com/googleplay/android-developer/answer/18258653
- NIST Digital Identity SP800-63B : https://pages.nist.gov/800-63-4/sp800-63b/authenticators/
