# P2 — Localisation, rendez-vous, dispatch et visites

**Statut : livré côté backend, à intégrer dans les clients après stabilisation du contrat**

## Décision de géolocalisation

La position est capturée à la demande, après une action explicite du client. MMC
ne lance ni suivi continu, ni collecte en arrière-plan. Le client confirme la
position avant enregistrement et peut compléter une adresse, un repère et une
ville. La source est conservée (`DEVICE_GPS`, `MAP_PIN` ou `MANUAL`) avec la
précision annoncée en mètres, l'heure de capture et la version du consentement.

Le backend conserve des coordonnées WGS84 à sept décimales et ne prétend pas
qu'une position est parfaite : la précision fournie par le terminal est utilisée
comme une marge d'incertitude. Une position est `COVERED` seulement si toute la
marge reste dans le rayon de la zone. Elle devient `NEEDS_CONFIRMATION` si la
marge touche la limite ou si la précision dépasse 100 m, et `OUT_OF_ZONE` si
même le bord le plus favorable est hors zone. Une demande à domicile ne peut
être confirmée que lorsqu'elle est `COVERED`.

La capture web/mobile doit être faite sur un contexte sécurisé HTTPS, après
permission explicite, avec un appel ponctuel haute précision et un délai borné.
En cas de refus, d'indisponibilité ou de précision insuffisante, l'interface
doit proposer le repère/adresse et la pose manuelle d'un point sur carte. Aucun
géocodeur tiers n'est requis pour P2.

## API livrée

### Zones

- `GET /v1/public/service-zones` — zones actives, sans coordonnées internes ;
- `GET /v1/staff/service-zones` ;
- `POST /v1/staff/service-zones` ;
- `PATCH /v1/staff/service-zones/:zoneId` ;
- `DELETE /v1/staff/service-zones/:zoneId` — désactivation logique.

### Localisation d'une demande à domicile

- `POST /v1/service-requests/:requestId/location` ;
- `GET /v1/service-requests/:requestId/location` ;
- `DELETE /v1/service-requests/:requestId/location` — archivage contrôlé.

Le propriétaire client peut écrire/lire sa localisation. Le support, les
ventes et la coordination terrain peuvent la lire selon leur rôle. Un technicien
ne la reçoit que dans la mission qui lui est affectée. Une demande en cours ou
planifiée ne peut pas perdre sa localisation.

### Créneaux

- `POST /v1/service-requests/:requestId/appointments` ;
- `GET /v1/appointments` et `GET /v1/appointments/:appointmentId` ;
- `POST /v1/staff/appointments/:appointmentId/confirm` ;
- `POST /v1/staff/appointments/:appointmentId/reschedule` ;
- `POST /v1/staff/appointments/:appointmentId/cancel`.

Les fenêtres sont futures, durent de 15 minutes à 8 heures et ne peuvent pas
se chevaucher pour une même demande.

### Disponibilité, affectation et visite

- `POST/GET /v1/staff/technician-availability` ;
- `POST/GET /v1/staff/field-assignments` ;
- `GET /v1/staff/field-assignments/:assignmentId` ;
- `POST /v1/staff/field-assignments/:assignmentId/events`.

L'affectation exige un rendez-vous confirmé, un technicien actif et une plage
de disponibilité couvrante. Un verrou transactionnel PostgreSQL et une seconde
vérification dans la transaction évitent les doubles affectations concurrentes.
Une demande possède au plus une affectation active dans P2.

La machine de visite est :

```text
ASSIGNED → EN_ROUTE → ARRIVED → IN_PROGRESS → COMPLETED
     └────────────── CANCELLED depuis chaque état actif ──────────────┘
```

La clôture exige un compte rendu. Elle clôture transactionnellement le rendez-
vous et la demande, et conserve l'événement de visite, l'acteur, l'heure, le
compte rendu et la référence de preuve éventuelle.

## Preuves et limites restantes

- migration PostgreSQL `0015_wealthy_black_tarantula.sql` appliquée localement ;
- contrat OpenAPI exporté et validé ;
- intégration locale : création de position, couverture, ACL, rendez-vous,
  disponibilité, dispatch, transitions et clôture ;
- tests négatifs : latitude invalide, accès client à une mission, clôture sans
  compte rendu et règles de couverture ;
- le consentement est versionné techniquement, mais la formulation juridique,
  la durée de rétention et les quartiers de couverture restent à valider avant
  ouverture publique ;
- le frontend web client branche désormais la capture ponctuelle et ses états
  refus/timeout/précision insuffisante dans F2 ; les clients natifs réutiliseront
  le même contrat sans changer la logique serveur ;
- aucun envoi WhatsApp ni géocodeur externe n'est introduit dans P2.

## Sources de décision

- [MDN — Geolocation.getCurrentPosition](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition)
- [W3C — Geolocation API](https://www.w3.org/TR/2021/WD-geolocation-API-20210520/)
- [W3C — Geolocation API test suite](https://dev.w3.org/geo/api/test-suite/)
