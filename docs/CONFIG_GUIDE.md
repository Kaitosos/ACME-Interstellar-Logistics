# ACME Interstellar Logistics – Config Guide (v3.0)

Dieses Dokument erklärt **alle Config-Dateien** detailliert. Game Designer können hier nachschlagen, wie sie Inhalte erweitern, balancieren und neue Mechaniken hinzufügen – komplett ohne Code-Änderungen.

## 1. Zentrale Datei: `config/balance.json`

Das Herzstück. **Jede Zahl** die das Gefühl beeinflusst, lebt hier.

### Wichtige Blöcke

**starting_conditions**
- `company_capital`, `player_wealth`, `board_confidence`, `corruption_score` etc. → Startwerte für neue Spiele.

**profit**
- `use_custom_formula: true` + `formula`: Die mächtigste Stelle.
  - **Verfügbare Variablen im Context** (werden automatisch aus Route/Ship/Planet/State aufgelöst):
    - `base_profit`
    - `distance`
    - `cargo_capacity`
    - `ships_on_route`
    - `maturity_bonus`
    - `embezzlement_percent`
    - `planet_market_size`
    - `target_type` ("planet" | "faction" | "blackmarket")
    - `corruption_score`
    - `military_power_on_route`
    - `route_active_rounds`
  - Beispiel-Formel (aktuell in Datei):
    ```js
    "base_profit * (1 + (cargo_capacity - 80) * 0.005) * max(0.4, (1 - distance * 0.06)) * (1 + maturity_bonus) * (1 + (ships_on_route - 1) * 0.12) * (1 - embezzlement_percent * 0.012) * (target_type === 'blackmarket' ? 1.35 : (target_type === 'faction' ? 1.15 : 1.0))"
    ```

**personal_scandals**
- `base_risk_formula`: Wird bei `seduce` (Verführen) verwendet.
  - **Context-Variablen**:
    - `seduction_vulnerability` (aus NPC Archetype)
    - `corruption_score`
    - `active_affairs_count`
    - `loyalty_to_npc`
    - `rounds_since_affair_start`
    - `player_personal_reputation`
  - Formel-Beispiel:
    ```js
    "seduction_vulnerability * 0.48 + corruption_score * 0.65 + (active_affairs_count * 7) - loyalty_to_npc * 0.35 + (rounds_since_affair_start * 1.2)"
    ```

**blackmarket**, `hangar`, `trade_routes`, `ship_age`, `highscore`, `audit_risk`, `board_confidence`, `embezzlement.quote_levels` → Selbsterklärend durch Kommentare in der Datei.

**Empfehlung für Balancing**: Immer zuerst hier ändern. Die Formel-Engine erlaubt extrem feines Tuning ohne Code-Touch.

---

## 2. `config/planet_types.json`

Definiert alle Planeten.

**Wichtige Felder pro Eintrag**:
- `government_type` → Referenz auf `government_types.json`
- `base_market_size`, `corruption_level`, `tax_rate`, `stability`
- `has_blackmarket: true/false`
- `special_rules`: Array von Strings (wird in Events/Triggern genutzt)
- `flavor_text.discovered / trouble / revolution`

**Hinzufügen eines neuen Planeten**:
1. Neuen Eintrag in `entries` hinzufügen.
2. `id` eindeutig (z.B. `ice_moon_9`).
3. Optional neue `government_type` in `government_types.json` anlegen.
4. Fertig. Der `UniverseGenerator` verteilt ihn automatisch.

---

## 3. `config/government_types.json`

Modifier pro Regierungstyp + mögliche Events.

**modifiers**:
- `tax_rate_base`, `bribery_cost_multiplier`, `audit_sensitivity`, `blackmarket_protection`

`possible_events` → Liste von Event-IDs, die auf solchen Planeten häufiger triggert.

---

## 4. `config/factions.json`

Fraktionen + ihre Einstellung zu verschiedenen Aktivitäten.

**Wichtige Felder**:
- `attitude_blackmarket`: "very_friendly" | "friendly" | "neutral" | "hostile"
- `profit_modifier`, `risk_modifier` → Multiplikatoren in Profit-Formeln (wenn `target_type === 'faction'`)
- `special_deals`
- `flavor_text.contact / deal`

**Beziehung zum Spieler** wird in `GameState.factionRelations[factionId]` gespeichert und durch Deals/Bestechungen/Events verändert.

---

## 5. `config/ships.json`

Schiffstypen.

**Wichtig**:
- `sell_price_formula` → Kann eigene Formel haben (Context: `base_price`, `age`, `corruption_score`)
- `unlock_conditions`: `min_round`, `company_reputation_min`, `corruption_score_min`, `faction_relation_min: {faction_id, value}`

Neue Schiffe erscheinen automatisch im Hangar, sobald Bedingungen erfüllt sind (wird in zukünftiger Erweiterung des Route/Hangar UI gehandhabt).

---

## 6. `config/events.json`

**Das mächtigste Tool für Narrative und Balancing.**

Jedes Event hat:
- `trigger_conditions`: Sehr flexibel (siehe Beispiele im Pflichtenheft und in der Datei)
  - `blackmarket_deals_with_faction_min: {faction_id, value}`
  - `active_affairs_count_min`
  - `corruption_score_min`
  - `story_tag_exists`, `story_tag_age_min`
  - `rival_exists`, `board_confidence_max` etc.
- `options[]` mit `costs`, `effects`, `risk_roll` (mit `success_chance` + `success_effects` / `failure_effects`)
- `risk_roll` kann `game_over_type: "personal_scandal"` oder `"prison"` setzen.

**Neues Event hinzufügen**:
1. Neuen Eintrag in `entries`.
2. Gute `trigger_conditions` schreiben.
3. 2–4 Optionen mit unterschiedlichem Risk/Reward.
4. Flavor-Texte in `flavor_text.json` oder direkt hier (Corporate Euphemism Dictionary nutzen!).

---

## 7. `config/npc_archetypes.json`

Interne Manager/Rivalen.

**Wichtig für Affären**:
- `seduction_vulnerability: 0-100` → Wird direkt in die `personal_scandals` Formel eingespeist.

`behavior_rules` steuern zukünftige NPC-AI (z.B. "will_sabotage_if_player_too_successful").

---

## 8. `config/flavor_text.json`

**Corporate Euphemism Dictionary** (Pflicht!):
```json
"corporate_euphemisms": {
  "embezzlement": ["Ressourcenoptimierung", "Effizienzsteigerung", ...],
  "affair_seduction": ["Team-Building-Maßnahme", "persönliche Synergie", ...],
  ...
}
```

Wird vom UI und Event-Texten bevorzugt genutzt, damit der zynische Ton konsistent bleibt.

`personal_news[]` → Wird bei hohem `corruption_score` oder aktiven Affären in den News-Ticker injiziert (mit SECRET Badge).

---

## 9. `config/onboarding.json` + `config/training_modules.json`

**Progressive Disclosure + Corporate Training Modules**

- `milestones[]`: `unlock_after_round` + `feature` (z.B. "seduce_action") + `training_module_id`
- `training_modules` haben `pages[]` mit `text` + optional `image` (Pfad unter `assets/training/`)

Der `OnboardingManager` prüft nach jeder Runde und feuert `onboarding:featureUnlocked` Events. Die UI zeigt dann automatisch das Multi-Page Modal.

**Senior Modus** überspringt alles (über `starting_paths.json` oder URL-Param `?senior=true`).

---

## 10. `config/starting_paths.json` (Karrierewege)

Drei empfohlene Wege (schnell anpassbar):
- `fast_climber`
- `old_hand` (mit initial_story_tags und früherem Black Market)

Jeder Weg kann `senior_mode_override` haben.

---

## 11. `config/ui_text.json`

Nur Labels und Tooltips. Keine Business-Logik.

---

## Formel-Variablen Übersicht (für alle Formeln)

| Kontext          | Verfügbare Variablen                                      |
|------------------|-----------------------------------------------------------|
| Profit           | base_profit, distance, cargo_capacity, ships_on_route, maturity_bonus, embezzlement_percent, planet_market_size, target_type, corruption_score, military_power_on_route, route_active_rounds |
| Personal Scandal | seduction_vulnerability, corruption_score, active_affairs_count, loyalty_to_npc, rounds_since_affair_start, player_personal_reputation |
| Ship Sell        | base_price, age, corruption_score                         |
| Allgemein        | min(), max(), clamp(), abs(), round(), floor(), ceil()    |

---

## Tipps für Game Designer

1. **Immer zuerst `balance.json` anpassen** – das gibt den meisten Impact.
2. **Events sind König** – Narrative, Balancing, Black Market, Affären, Rivalen – alles läuft über Events.
3. **Corporate Euphemisms** konsequent nutzen → konsistenter zynischer Ton.
4. **Testen**: `?senior=true` in URL für schnelles Testen aller Features.
5. **Neue Mechanik?** → Meist reicht ein neuer Event + Formel-Anpassung + Eintrag in `onboarding.json`.

Das System ist so designed, dass Game Designer **maximale Macht** haben, ohne Programmierer zu brauchen.

Viel Spaß beim Erschaffen dunkler, dreckiger, profitabler Imperien.

— Das ACME-Team