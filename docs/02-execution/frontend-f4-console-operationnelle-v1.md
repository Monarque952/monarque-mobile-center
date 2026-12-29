# Frontend F4 — console opérationnelle complète

## Objectif

Donner à l'équipe une console réellement actionnable pour qualifier les demandes,
convertir un service en dossier, gérer la couverture domicile et les disponibilités,
affecter les missions et enregistrer leur exécution sans déplacer les règles métier
hors de l'API.

## Livré

- La file de qualification impose un motif pour les décisions bloquantes ou les
  demandes d'information et expose la conversion transactionnelle vers un dossier
  lorsque l'appareil est connu.
- Les zones de service actives peuvent être créées, désactivées et réactivées ;
  les coordonnées saisies restent soumises à la validation serveur.
- Les disponibilités techniciens peuvent être publiées et sont relues depuis
  l'API pour alimenter les fenêtres client.
- La console permet de sélectionner une mission, d'enregistrer `EN_ROUTE`,
  `ARRIVED`, `IN_PROGRESS`, `COMPLETED` ou `CANCELLED`, avec compte rendu obligatoire
  à la clôture.
- La position exacte n'est jamais incluse dans le read-model opérationnel. Elle
  n'est chargée qu'après une action explicite et l'API applique l'autorisation
  coordinateur/admin/technicien affecté ; un support reçoit un refus serveur.
- Les rendez-vous restent replanifiables ou annulables avec motif depuis F3.

## Règles conservées

- Le navigateur ne décide ni du rôle, ni de la couverture, ni des transitions.
- Les erreurs `403`, `409` et validations sont rendues par le flux d'action commun
  puis le read-model est rechargé.
- Les coordonnées exactes ne sont pas stockées dans l'état de la console avant
  la réponse autorisée de `GET /v1/staff/field-assignments/{assignmentId}`.

## Vérifications

Le gate `frontend:f4:check` vérifie la présence des contrôles, des adaptateurs,
des types et des routes backend. Les tests d'intégration field-operations couvrent
les ACL, l'affectation, les transitions et la clôture avec compte rendu.

La preuve navigateur Edge avec un compte synthétique persistant doit encore être
produite sur l'environnement live avant de marquer la couverture F4 comme complète.
