# Décisions à arbitrer avant l'implémentation

**Statut : ouvert — les recommandations ci-dessous NE sont PAS des validations.**

| ID | Sujet | Décision nécessaire | Orientation proposée |
|---|---|---|---|
| D-01 | Paiements RDC | Prestataire(s) avec contrat et prise en charge effective RDC, USD/CDF, remboursements et webhooks | Vérifier juridiquement et techniquement avant intégration |
| D-02 | Contrôle fournisseur | À quel moment MMC confirme-t-elle une demande, délai et expiration d'une offre ? | Confirmation obligatoire par défaut sauf produit explicitement autorisé en achat direct |
| D-03 | Devis | Durée de validité, acomptes et acceptation | Devis horodaté, accepté explicitement avant passage en commande |
| D-04 | Prix | Deux tarifs saisis ou conversion, taux de référence et arrondi | Afficher et enregistrer prix exact par devise |
| D-05 | Taxation/facturation | Taxes applicables, mentions légales, reçu/facture | Validation comptable et juridique locale |
| D-06 | Livraison | Communes/quartiers couverts, tarification, prestataires, preuve de remise | Paramétrage par zone, méthodes distinctes |
| D-07 | Authentification | OTP email/SMS, mot de passe, récupération, vérification téléphone | Prioriser simplicité et sécurité, tester coût SMS |
| D-08 | Suppression des comptes | Conservation légale des transactions, effacement et anonymisation | Politique de suppression documentée pour toutes les plateformes |
| D-09 | Avis | Qui peut publier ? Publication automatique ou modération ? | Privilégier avis vérifiés et modération |
| D-10 | Réparations | États détaillés, photos avant/après, acomptes, refus, abandon | Machine à états avec historique |
| D-11 | Déverrouillage | Justificatifs d'autorisation/possession et limites des prestations | Procédure légale et anti-abus |
| D-12 | Reprise | Évaluation, remise, propriété et conservation physique | Dossier de transaction sans stock |
| D-13 | Chat | Attribution des agents, horaires, escalade, modération et durée d'archivage | Boîte MMC partagée avec attribution et journal d'audit |
| D-14 | Notifications | Prestataires push, consentements et templates | Paramètres par événement et plateforme |
| D-15 | Données personnelles | Politique, accès, conservation, hébergement, sauvegarde | Analyse de conformité avant collecte réelle |
| D-16 | Expédition | Zones hors Kolwezi/Lubumbashi et politique des frais | Lancement commercial local, extension paramétrable |
| D-17 | Garanties/retours | Durées, pièces couvertes, exclusions et remboursements | Politique écrite visible avant achat |
| D-18 | Intégration Medusa | Plugins/extension locale versus services externes selon les modules | PoC de disponibilité bloquante, sans patch du cœur |
| D-19 | Applications natives | Comptes développeurs, distribution, processus de publication et budget | Préparer les comptes et les règles de publication tôt |
| D-20 | Hébergement | Infra, région, coûts, sauvegardes, gestion secrets et monitoring | Environnement distinct dev/staging/production |

## Règle de décision

Pour chaque arbitrage : documenter le décideur, la date, la décision, ses conséquences, les critères de test et les éventuelles modifications au périmètre. Une proposition ou une hypothèse ne vaut pas validation.

La phase d'implémentation des paiements ne peut pas commencer avant D-01, D-04 et D-05. La collecte de données personnelles réelles est conditionnée à D-07, D-08 et D-15.
