# Modèle de données conceptuel — MMC Core V1

**Statut : modèle fonctionnel normalisé ; le socle et le slice P1 sont migrés dans MMC Core.**
Medusa conserve les tables commerciales. Les noms de tables qui suivent appartiennent à MMC Core.

## Limites d'autorité

```text
MMC Identity (account)
   ├─ 1:1 ↔ Medusa Customer (association stable)
   ├─ 1:1 → MMC Conversation
   │             └─ 1:N → Message ── 0:N → Attachment
   ├─ 1:N → Service Request → 0:1 → Service Case (Repair/Unlock/Maintenance)
   ├─ 1:N → Commercial Request ── 1:N → Offer Revision
   ├─ 1:N → Trade-in Case
   ├─ 1:N → Warranty/SAV Case
   └─ 1:N → Notification

Medusa Product Variant 1:1 ↔ MMC Commercial Policy
Medusa Order 0:1 ↔ MMC Order Projection
Medusa Cart/Order 1:N ↔ Payment/Shipping workflow (Medusa)
MMC Core Event Outbox → notifications / reconciliation / audit
```

## Entités MMC (propositions de noms)

| Entité | Champs principaux | Contraintes |
|---|---|---|
| `accounts` | id, email, phone_e164, email_verified_at, phone_verified_at, status, created_at | email/phone uniques après politique de normalisation, aucun mot de passe en clair |
| `medusa_customer_links` | account_id, medusa_customer_id | uniques, intégrité référentielle logique et réconciliation |
| `staff_members` | id, account_id, status, location | pas de rôle auto-attribué |
| `staff_role_assignments` | staff_id, role, scope, assigned_by | contraintes d'escalade |
| `service_catalog` | id, code, category, name, active, requires_device | code unique, publication active uniquement |
| `service_requests` | id, customer_id, service_id, channel, title, state, revision, service_case_id?, appointment_id?, field_assignment_id? | propriétaire obligatoire, service actif, conversion unique et transactionnelle |
| `variant_policies` | medusa_variant_id, sale_status, sale_mode, revision, modified_by, modified_at | variante unique, jamais quantité disponible |
| `commercial_requests` | id, customer_id, status, sale_mode, created_at | propriétaire immuable |
| `request_lines` | request_id, medusa_variant_id, **purchase_quantity**, title_snapshot, amount_snapshot | quantité achetée ≠ stock |
| `offer_revisions` | id, request_id, version, currency, total_minor, expires_at, accepted_at, status | immutable après émission |
| `order_links` | request_id, medusa_order_id, accepted_offer_version | mapping idempotent et unique |
| `service_cases` | id, customer_id, case_type, device_description, state, service_channel, service_location_id?, appointment_id?, field_assignment_id?, assigned_technician_id | contrôle de propriété et de l'agent |
| `service_state_events` | case_id, from_state, to_state, actor_id, at, evidence_ref | append-only |
| `diagnostics` | case_id, report, prepared_by, prepared_at | historique |
| `service_quotes` | service_case_id, service_request_id?, service_id?, revision, currency, line_items, travel_fee_minor, total_minor, approval | snapshot versionné ; total = lignes + déplacement |
| `warranty_cases` | id, customer_id, medusa_order_id?, service_case_id?, status | au moins une origine vérifiable |
| `trade_in_cases` | id, customer_id, device_identification, evaluation, offered_price, status | sans inventaire ; preuve de propriété |
| `conversations` | id, client_account_id, assigned_agent_id?, status | **UNIQUE(client_account_id)** |
| `messages` | id, conversation_id, author_account_id, kind, body?, sent_at, status | auteur doit être client propriétaire ou agent habilité |
| `attachments` | id, message_id, object_key, mime, byte_size, sha256, scan_status | média privé, type contrôlé ; aucune URL publique persistante |
| `delivery_assignments` | id, medusa_order_id, assigned_driver_id, destination_data, status | livraison assignée |
| `payment_external_events` | id, provider, external_event_id, related_order_id, raw_hash, processed_at | contrainte unique pour idempotence |
| `notifications` | id, account_id, template_key, object_reference, channel, status | consentement et redaction |
| `audit_events` | id, actor_id, action, subject_id, result, timestamp, correlation_id | append-only, sans secrets |
| `outbox_events` | id, event_type, aggregate_id, version, payload, delivered_at | livraison au moins une fois, consommateurs idempotents |

### Services à domicile — P2

Le modèle P2 ajoute `service_zones`, `service_locations`, `appointments`,
`technician_availability`, `field_assignments` et `field_visit_events`.

- `service_locations` rattache une capture de lieu à un compte client et
  conserve ville, adresse/repère, latitude/longitude WGS84, précision, source,
  date de capture, consentement versionné et statut de couverture. La demande
  référence ce lieu ; l'archivage conserve l'historique.
- `service_zones` définit les zones actives de desserte. La liste publique ne
  révèle que l'identifiant, le code, la ville et le nom, jamais le centre ou le
  rayon interne.
- `appointments` est lié à une demande et porte sa fenêtre, son état, sa
  révision et ses décisions. Les chevauchements actifs sont refusés par l'API.
- `technician_availability` décrit les plages opérationnelles d'un technicien.
- `field_assignments` lie une demande, un rendez-vous confirmé et un technicien.
  `field_visit_events` conserve chaque transition de visite et sa preuve.

La précision GPS sert de marge d'incertitude dans le calcul Haversine. La
localisation exacte est exposée uniquement au propriétaire, au personnel
autorisé et au technicien de la mission correspondante.

## Règles de confidentialité

- Un compte client est autorité pour le propriétaire des dossiers et des messages ; ne jamais déduire cette propriété depuis un ID fourni par l'appelant.
- Les fichiers et les conversations n'ont pas d'URL fixe publiquement consultable.
- Ne jamais exposer le texte de messages, les documents personnels ou les coordonnées de livreurs au journal d'audit/analytics.
- Protéger particulièrement les identifiants d'appareils, justificatifs de propriété et preuves de remise ; définir rétention et suppression.
- Une seule conversation active par client ET pas de création d'une seconde conversation historique concurrente ; archivage dans la même conversation.

## Cohérence et évolution

- Identifiants techniques UUID/ULID non séquentiels proposés ; sécurité fondée sur l'autorisation, pas la difficulté à deviner l'ID.
- Relation cross-système par ID stable Medusa, aucune foreign key directe entre bases indépendantes.
- Événements transactionnels internes via **outbox** avec retry, déduplication et `correlation_id`.
- Historique prix/états en snapshot, pas de modification rétroactive.
- Chaque événement des paiements est indépendant du statut de commande MMC.
- PostgreSQL pour données transactionnelles, index sur états et références ; pagination par curseur pour conversations.
- Redis seulement pour files/notifications/cache volatile, jamais comme source d'autorité des commandes, paiements ou messages.

## Explicitement interdit

```text
inventory_items_mmc
warehouse_mmc
stock_movements
supplier_portal
supplier_accounts
customer_to_customer_chats
public_attachment_urls
```

## Preuves nécessaires

Modèle SQL et migrations soumis à revue : contraintes uniques (conversations, mapping, événements PSP), cascade/archivage contrôlés, et tests de migration montante/descendante. Aucun stockage de vrais documents clients dans les jeux de test.
