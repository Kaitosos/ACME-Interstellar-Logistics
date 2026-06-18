# Pflichtenheft: ACME Interstellar Logistics
## Technical Specification für Browser-Implementierung

**Version:** 1.0  
**Datum:** 2026-06-16  
**Ziel:** Vollständige, modulare, konfigurierbare und testbare Implementierung als Offline-Browsergame  
**Tech-Stack:** HTML5, CSS3, Vanilla JavaScript (ES6+), IndexedDB  

---

## 1. Architektur-Philosophie

### 1.1 Kernprinzipien

1. **Separation of Concerns:** Jedes System (Universum, Handel, Events, Politik, UI) ist ein eigenes, unabhängiges Modul.
2. **Config-Driven Development:** Keine "Magic Numbers", keine hardcoded Strings. ALLE spielrelevanten Daten leben in JSON-Config-Dateien.
3. **Dependency Injection:** Module kommunizieren über klar definierte Interfaces, nicht durch direkte Imports.
4. **Testability First:** Jedes Modul muss ohne UI, ohne Speicherung, ohne andere Module testbar sein.
5. **Human-Readable:** Code ist primär Dokumentation. Jede Funktion, jede Klasse, jede Config-Datei ist selbsterklärend.

### 1.2 Modul-Übersicht

```
acme-interstellar/
├── src/
│   ├── core/                    # Kern-Engine (RNG, State, Event Bus)
│   ├── config/                  # ALLE Config-Dateien (JSON)
│   ├── universe/                # Universums-Generierung & Planeten
│   ├── trade/                   # Handels- & Routen-System
│   ├── politics/                # Interne Firma & NPCs
│   ├── events/                  # Event-System & Trigger-Logik
│   ├── player/                  # Spieler-State & Progression
│   ├── ui/                      # Rendering & Interaktion (nur hier DOM!)
│   ├── onboarding/              # OnboardingManager, Meilensteine & Progressive Disclosure
│   ├── storage/                 # IndexedDB Wrapper
│   └── game/                    # Game Loop & Phasen-Orchestration
├── tests/                       # Unit-Tests für jedes Modul
├── docs/                        # API-Dokumentation
└── index.html
```

---

## 2. Config-System (Das Herzstück)

### 2.1 Design-Regeln für Configs

- **Jede Config-Datei ist ein JSON-Objekt** mit klarer Struktur.
- **Jeder Eintrag hat einen eindeutigen ID-String** (z. B. `planet_type_neo_tokyo`).
- **Jeder Eintrag hat einen `version`-Field** für zukünftige Migrationen.
- **Kommentare sind erlaubt** als `_comment`-Felder (werden vom Loader ignoriert).
- **Referenzen zwischen Configs** erfolgen über ID-Strings, nie über Index-Positionen.
- **Balancing-Werte sind zentralisiert** in `balance.json`, nie verstreut.

### 2.2 Config-Dateien (vollständige Liste)

#### 2.2.1 `config/planet_types.json`
Definiert alle verfügbaren Planeten-Typen.

```json
{
  "_schema": "planet_type",
  "_version": 1,
  "entries": [
    {
      "id": "neo_tokyo",
      "name": "Neo-Tokyo",
      "description": "Ein riesiger korporativer Stadtplanet. Steuern sind hoch, aber der Markt ist unermesslich.",
      "government_type": "corporatocracy",
      "base_influence": 85,
      "base_market_size": 95,
      "corruption_level": 80,
      "stability": 60,
      "tax_rate": 0.30,
      "special_rules": ["high_taxes", "bribery_standard", "blackmarket_protected"],
      "flavor_text": {
        "discovered": "Willkommen in Neo-Tokyo. Bringen Sie Credits. Viele Credits.",
        "trouble": "Die Steuerbehörde von Neo-Tokyo hat Ihre Bücher angefordert. Das ist nie gut.",
        "revolution": "Die Neon-Lichter flackern. Die Konzerne zittern."
      }
    },
    {
      "id": "freihafen_7",
      "name": "Freihafen-7",
      "description": "Keine Regierung, keine Steuern, keine Garantien. Anarchie im All.",
      "government_type": "anarchy",
      "base_influence": 20,
      "base_market_size": 60,
      "corruption_level": 95,
      "stability": 15,
      "tax_rate": 0.00,
      "special_rules": ["no_taxes", "pirate_heaven", "no_protection"],
      "flavor_text": {
        "discovered": "Freihafen-7. Hier gibt es keine Gesetze, nur Gewehre.",
        "trouble": "Piraten haben Ihre Route überfallen. Wer hätte das gedacht?",
        "revolution": "Eine neue Gang übernimmt den Hafen. Geschäft wie üblich."
      }
    }
  ]
}
```

#### 2.2.2 `config/government_types.json`
Definiert Regierungstypen und deren Regeln.

```json
{
  "_schema": "government_type",
  "_version": 1,
  "entries": [
    {
      "id": "corporatocracy",
      "name": "Korporatokratie",
      "description": "Von Konzernen geführt, für Konzerne. Bestechung ist Standardverfahren.",
      "modifiers": {
        "tax_rate_base": 0.25,
        "bribery_cost_multiplier": 0.5,
        "audit_sensitivity": 0.3,
        "blackmarket_protection": 0.8
      },
      "possible_events": ["tax_audit", "corporate_takeover", "insider_trading_scandal"],
      "flavor_prefix": "Der Vorstand von"
    },
    {
      "id": "democracy",
      "name": "Demokratie",
      "description": "Transparent, langsam, nervig. Korruption ist möglich, aber riskant.",
      "modifiers": {
        "tax_rate_base": 0.15,
        "bribery_cost_multiplier": 2.0,
        "audit_sensitivity": 0.8,
        "blackmarket_protection": 0.2
      },
      "possible_events": ["election_interference", "media_scandal", "whistleblower_protection"],
      "flavor_prefix": "Das Parlament von"
    }
  ]
}
```

#### 2.2.3 `config/factions.json`
Definiert Fraktionen, die auf Planeten existieren können.

```json
{
  "_schema": "faction",
  "_version": 1,
  "entries": [
    {
      "id": "yakuza_neo_tokyo",
      "name": "Die Yakuza von Neo-Tokyo",
      "description": "Organisiertes Verbrechen mit Business-Casual.",
      "typical_governments": ["corporatocracy", "anarchy"],
      "attitude_trade": "friendly",
      "attitude_blackmarket": "very_friendly",
      "attitude_bribery": "neutral",
      "attitude_military": "hostile",
      "special_deals": ["protection_racket", "laundering_service"],
      "power_base": 70,
      "flavor_text": {
        "contact": "Die Yakuza schicken einen Mann im teuren Anzug. Er lächelt nicht.",
        "deal": "'Geschäft ist Geschäft', sagt er. Sie wissen, dass er lügt."
      }
    }
  ]
}
```

#### 2.2.4 `config/events.json`
Das zentrale Event-Archiv. JEDES Event ist hier definiert.

```json
{
  "_schema": "event",
  "_version": 1,
  "entries": [
    {
      "id": "event_tax_audit_neo_tokyo",
      "title": "Die Steuerfahnder von Neo-Tokyo",
      "category": "planet_specific",
      "severity": "high",
      "flavor_text": "Die Regierung von Neo-Tokyo hat Ihre Finanzunterlagen angefordert. Ihr Accountant ist seit gestern verschwunden. Das ist kein gutes Zeichen.",
      "trigger_conditions": {
        "planet_id": "neo_tokyo",
        "blackmarket_rounds_consecutive": 5,
        "audit_risk_min": 30
      },
      "immediate_effects": {
        "audit_risk": 15,
        "planet_reputation": -10
      },
      "options": [
        {
          "id": "cooperate",
          "label": "Offiziell kooperieren",
          "description": "Zahlen Sie die Strafe und akzeptieren Sie die Konsequenzen.",
          "requirements": {
            "company_capital_min": 200000
          },
          "costs": {
            "company_capital": 200000
          },
          "effects": {
            "company_reputation": 5,
            "planet_routes_locked": 3
          },
          "risk_roll": null,
          "flavor_result": "Sie zahlen die Strafe. Der Vorstand applaudiert Ihrer 'Transparenz'. Ihre persönlichen Konten bleiben unberührt."
        },
        {
          "id": "bribe_investigator",
          "label": "Den Ermittler bestechen",
          "description": "Jeder hat einen Preis. Hoffentlich auch dieser Ermittler.",
          "requirements": {
            "player_corruption_score_min": 20
          },
          "costs": {
            "player_wealth": 100000
          },
          "effects": {
            "corruption_score": 10,
            "planet_corruption_level": 5
          },
          "risk_roll": {
            "description": "Der Ermittler könnte ehrlich sein...",
            "success_chance": 0.70,
            "success_effects": {
              "audit_risk": -20,
              "flavor": "Der Ermittler nimmt das Geld. Er lächelt zum ersten Mal. Die Akte wird 'verlegt'."
            },
            "failure_effects": {
              "audit_risk": 50,
              "game_over_chance": 0.3,
              "game_over_type": "prison",
              "flavor": "Der Ermittler ist ehrlich. Er zeigt Ihnen seine Abzeichen. Dann zeigt er Ihnen Handschellen."
            }
          }
        },
        {
          "id": "eliminate_investigator",
          "label": "Ermittler 'verschwinden' lassen",
          "description": "Direkt, teuer, effektiv. Aber nicht ohne Spuren.",
          "requirements": {
            "company_military_min": 40
          },
          "costs": {
            "player_wealth": 50000,
            "company_military": 10
          },
          "effects": {
            "company_reputation": -30,
            "audit_risk": -40
          },
          "risk_roll": {
            "description": "Wenn es schiefgeht, ist das ein Mordfall.",
            "success_chance": 0.85,
            "success_effects": {
              "flavor": "Der Ermittler ist verschwunden. Neo-Tokyo hat viele Abgründe."
            },
            "failure_effects": {
              "game_over_chance": 0.8,
              "game_over_type": "prison",
              "flavor": "Der Ermittler hatte einen Bodyguard. Der Bodyguard hatte eine Kamera. Sie hatten einen Anwalt."
            }
          }
        },
        {
          "id": "abandon_planet",
          "label": "Planet verlassen",
          "description": "Manchmal ist der beste Deal der, den man nicht macht.",
          "requirements": null,
          "costs": {
            "route_cancellation_penalty": 0.5
          },
          "effects": {
            "all_routes_to_planet_cancelled": true,
            "company_capital": -50000
          },
          "risk_roll": null,
          "flavor_result": "Sie ziehen sich zurück. Neo-Tokyo vergisst Sie schnell. Der Vorstand fragt, warum der Umsatz sinkt."
        }
      ],
      "delayed_effects": [
        {
          "delay_rounds": 5,
          "condition": "option_chosen == 'bribe_investigator' AND risk_roll_success == true",
          "effects": {
            "planet_corruption_level": 10,
            "flavor": "Die Bestechung von Neo-Tokyo hat sich herumgesprochen. Die Korruption dort ist jetzt institutionalisiert."
          }
        }
      ]
    }
  ]
}
```

#### 2.2.5 `config/npc_archetypes.json`
Definiert NPC-Charakter-Typen für die interne Politik.

```json
{
  "_schema": "npc_archetype",
  "_version": 1,
  "entries": [
    {
      "id": "ambitious_sociopath",
      "name_pool": ["Sarah", "Victor", "Alexandra", "Marcus"],
      "surname_pool": ["Chen", "Voss", "Kowalski", "Nakamura"],
      "base_loyalty": 15,
      "base_ambition": 95,
      "base_competence": 80,
      "behavior_rules": [
        "will_audit_if_audit_risk_high",
        "will_sabotage_if_player_too_successful",
        "can_be_bribed_but_will_betray_later"
      ],
      "flavor_text": {
        "intro": "{name} schaut Sie an wie ein Investor eine Bilanz: kalt, berechnend, hungrig.",
        "threat": "'Ich weiß, was Sie tun', sagt {name}. Sie lächelt. Das ist schlimmer als wenn sie schreien würde.",
        "defeat": "{name} wird versetzt. Ihr neuer Job: Leiter der Niederlassung auf einem Eisplaneten."
      }
    }
  ]
}
```

#### 2.2.6 `config/balance.json`
ZENTRALE Balancing-Datei. Alle Zahlen, die das Spielgefühl bestimmen.

```json
{
  "_schema": "balance",
  "_version": 1,
  "_description": "ZENTRALE BALANCING-DATEI. Änderungen hier wirken sich global aus.",
  "starting_conditions": {
    "company_capital": 1000000,
    "company_reputation": 50,
    "company_military": 20,
    "worker_satisfaction": 70,
    "board_confidence": 60,
    "player_wealth": 50000,
    "audit_risk": 10,
    "corruption_score": 0,
    "personal_reputation": 30
  },
  "round_thresholds": {
    "early_game_end": 5,
    "mid_game_start": 6,
    "late_game_start": 16,
    "extreme_game_start": 30
  },
  "board_confidence": {
    "warning_threshold": 30,
    "critical_threshold": 10,
    "fired_threshold": 0,
    "gain_per_profitable_route": 2,
    "loss_per_unprofitable_route": 3,
    "loss_per_scandal": 15
  },
  "audit_risk": {
    "investigation_threshold": 50,
    "external_authorities_threshold": 70,
    "near_certain_threshold": 90,
    "base_increase_per_embezzlement_percent": 0.5,
    "blackmarket_base_risk": 8,
    "bribery_base_risk": 5,
    "whistleblower_risk_per_unhappy_worker": 2
  },
  "embezzlement": {
    "quote_levels": [
      { "percent": 0, "risk_multiplier": 0, "profit_multiplier": 0 },
      { "percent": 5, "risk_multiplier": 1, "profit_multiplier": 0.5 },
      { "percent": 10, "risk_multiplier": 2, "profit_multiplier": 1.0 },
      { "percent": 20, "risk_multiplier": 4, "profit_multiplier": 2.5 },
      { "percent": 50, "risk_multiplier": 10, "profit_multiplier": 8.0 }
    ]
  },
  "highscore": {
    "multipliers": {
      "early_retirement": 0.5,
      "standard": 1.0,
      "experienced": 1.5,
      "veteran": 2.0
    },
    "retirement_thresholds": {
      "early": 10,
      "standard": 20,
      "experienced": 30
    },
    "fired_penalty": 0.2,
    "prison_penalty": 0.0,
    "severance_per_5_rounds": 1.0
  },
  "universe_generation": {
    "planet_count_min": 8,
    "planet_count_max": 15,
    "distance_min": 1,
    "distance_max": 10,
    "faction_per_planet_min": 2,
    "faction_per_planet_max": 4
  }
}
```

#### 2.2.7 `config/flavor_text.json`
ALLE zynischen Texte, zentralisiert.

```json
{
  "_schema": "flavor_text",
  "_version": 1,
  "news_ticker": [
    "ACME Corp meldet Rekordgewinne. CEO kauft fünften Mond. Arbeiter erhalten Gutschein für Kantine.",
    "Studie belegt: 98% aller Manager bei ACME sind 'extrem zufrieden'. Die anderen 2% wurden letzte Woche gefeuert.",
    "Planet Neo-Tokyo führt 'Freiwillige Überstundenpflicht' ein. ACME gratuliert zur 'flexiblen Arbeitskultur'."
  ],
  "success_messages": {
    "embezzlement_small": "Ausgezeichnet! Sie haben {amount} Credits 'optimiert'. Der Vorstand applaudiert Ihrer Effizienzsteigerung.",
    "embezzlement_large": "Beeindruckend! {amount} Credits sind auf Ihr Konto gewandert. Die Buchhaltung hat 'technische Probleme'.",
    "rival_defeated": "{name} wurde wegen 'Unregelmäßigkeiten' versetzt. Ihr Schreibtisch ist jetzt Ihr Schreibtisch."
  },
  "game_over": {
    "fired": "Sie wurden gefeuert. Ihre Abfindung beträgt {severance} Credits. Der Vorstand dankt für Ihre 'wertvolle Mitarbeit'.",
    "prison": "Sie sitzen in einer Zelle auf dem Gefängnismond. Ihr Vermögen wurde konfisziert. Ihr ehemaliger Rivale besucht Sie nie.",
    "death": "Sie sind tot. Die Todesursache ist 'unbekannt'. Die Police hat keine Ressourcen für die Ermittlung.",
    "lost_in_space": "Ihr Schiff ist verschwunden. Die Versicherung zahlt nicht. Ihre Familie erhält eine Blume und ein Formular."
  },
  "retirement": {
    "standard": "Sie gehen in den Ruhestand. Ihr Vermögen: {wealth} Credits. Sie kaufen eine kleine Insel. Die Firma vergisst Sie in 3 Tagen.",
    "golden": "Sie gehen mit einer goldenen Fallschirm-Abfindung. Ihr Vermögen: {wealth} Credits. Sie kaufen einen Planeten. Der alte CEO grinst neidisch."
  }
}
```

#### 2.2.8 `config/ui_text.json`
Alle UI-Labels, Buttons, Tooltips.

```json
{
  "_schema": "ui_text",
  "_version": 1,
  "phases": {
    "1_title": "Phase 1: Strategische Planung",
    "1_description": "Planen Sie Routen, managen Sie Personal, optimieren Sie Ihre 'Effizienz'.",
    "2_title": "Phase 2: Prognose & Risiko",
    "2_description": "ACME-Intelligence analysiert Ihre Pläne. Die Zahlen lügen nicht. Sie schon.",
    "3_title": "Phase 3: Taktische Reaktion",
    "3_description": "Probleme sind Chancen. Für jemanden. Hoffentlich für Sie."
  },
  "buttons": {
    "plan_route": "Route planen",
    "add_embezzlement": "Optimierungsquote festlegen",
    "bribe_official": "Beamten bestechen",
    "open_blackmarket": "Schwarzmarkt eröffnen",
    "end_round": "Runde beenden",
    "save_game": "Spiel speichern",
    "load_game": "Spiel laden",
    "retire": "In Ruhestand gehen"
  },
  "tooltips": {
    "board_confidence": "Wie sehr der Vorstand Ihnen noch vertraut. Unter 30: Warnung. Unter 0: Gefeuert.",
    "audit_risk": "Wahrscheinlichkeit, dass Ihre kriminellen Aktivitäten entdeckt werden. Über 50: Gefahr.",
    "personal_wealth": "Ihr eigenes Vermögen. Das einzige, was zählt. Wird zum Highscore."
  }
}
```

---

## 3. Modul-Spezifikationen

### 3.1 Modul: `core/`

#### 3.1.1 `SeededRNG` (Klasse)

**Zweck:** Deterministischer Zufallsgenerator für reproduzierbare Universen.

**Interface:**
```javascript
class SeededRNG {
  /**
   * Erstellt einen neuen RNG mit einem Seed.
   * @param {string} seed - Alphanumerischer Seed
   */
  constructor(seed) {}

  /**
   * Gibt eine Zahl zwischen 0 und 1 zurück.
   * @returns {number} Float zwischen 0 (inklusive) und 1 (exklusive)
   */
  next() {}

  /**
   * Gibt eine Ganzzahl zwischen min und max zurück.
   * @param {number} min - Inklusives Minimum
   * @param {number} max - Inklusives Maximum
   * @returns {number} Ganzzahl
   */
  nextInt(min, max) {}

  /**
   * Gibt eine Zahl aus einer Normalverteilung zurück.
   * @param {number} mean - Mittelwert
   * @param {number} stdDev - Standardabweichung
   * @returns {number} Float
   */
  nextGaussian(mean, stdDev) {}

  /**
   * Wählt ein zufälliges Element aus einem Array.
   * @param {Array} array - Quellarray
   * @returns {*} Ein zufälliges Element
   */
  pick(array) {}

  /**
   * Mischt ein Array nach Fisher-Yates.
   * @param {Array} array - Zu mischendes Array (wird mutiert)
   * @returns {Array} Das gemischte Array
   */
  shuffle(array) {}
}
```

**Test-Anforderungen:**
- Gleicher Seed = identische Sequenz von `next()`-Werten
- 1.000.000 Aufrufe von `next()` ohne sichtbare Muster
- `shuffle()` verändert die Länge des Arrays nicht
- `pick()` funktioniert mit Arrays der Länge 1

---

#### 3.1.2 `GameState` (Klasse)

**Zweck:** Zentraler Zustandscontainer. ALLE Spiel-Daten leben hier.

**Interface:**
```javascript
class GameState {
  /**
   * Erstellt einen neuen Spielzustand.
   * @param {string} seed - Universums-Seed
   * @param {Object} balanceConfig - Geladene balance.json
   */
  constructor(seed, balanceConfig) {}

  /**
   * Aktuelle Runde.
   * @returns {number}
   */
  get round() {}

  /**
   * Firmenwerte.
   * @returns {CompanyValues}
   */
  get company() {}

  /**
   * Spielerwerte.
   * @returns {PlayerValues}
   */
  get player() {}

  /**
   * Universum.
   * @returns {Universe}
   */
  get universe() {}

  /**
   * NPCs.
   * @returns {Array<NPC>}
   */
  get npcs() {}

  /**
   * Aktive Routen.
   * @returns {Array<Route>}
   */
  get routes() {}

  /**
   * Spiel-Log (alle Entscheidungen und Events).
   * @returns {Array<LogEntry>}
   */
  get log() {}

  /**
   * Serialisiert den Zustand zu JSON.
   * @returns {Object} Rein datenbasierter Snapshot
   */
  serialize() {}

  /**
   * Stellt den Zustand aus JSON wieder her.
   * @param {Object} data - Serialisierter Zustand
   * @param {Object} balanceConfig - Balance-Config für Validierung
   * @returns {GameState}
   */
  static deserialize(data, balanceConfig) {}
}
```

**Test-Anforderungen:**
- `serialize()` → `deserialize()` = identischer Zustand
- Änderungen an Werten triggern keine Seiteneffekte
- `round` kann nur durch explizite `advanceRound()` erhöht werden

---

#### 3.1.3 `EventBus` (Klasse)

**Zweck:** Lose Kopplung zwischen Modulen. Kein Modul importiert direkt ein anderes.

**Interface:**
```javascript
class EventBus {
  /**
   * Registriert einen Listener für ein Event.
   * @param {string} eventName - z. B. 'round:start', 'planet:discovered', 'audit:triggered'
   * @param {Function} callback - (data) => void
   * @returns {string} Listener-ID zum Deregistrieren
   */
  on(eventName, callback) {}

  /**
   * Entfernt einen Listener.
   * @param {string} listenerId
   */
  off(listenerId) {}

  /**
   * Feuert ein Event.
   * @param {string} eventName
   * @param {Object} data
   */
  emit(eventName, data) {}

  /**
   * Feuert ein Event und wartet auf alle asynchronen Listener.
   * @param {string} eventName
   * @param {Object} data
   * @returns {Promise<Array>} Ergebnisse aller Listener
   */
  emitAsync(eventName, data) {}
}
```

**Test-Anforderungen:**
- Listener wird exakt einmal aufgerufen pro `emit()`
- `off()` verhindert weitere Aufrufe
- Asynchrone Listener blockieren nicht synchrone

---

### 3.2 Modul: `config/`

#### 3.2.1 `ConfigLoader` (Klasse)

**Zweck:** Lädt alle JSON-Configs, validiert sie und stellt sie als unveränderliche Objekte bereit.

**Interface:**
```javascript
class ConfigLoader {
  /**
   * Lädt alle Config-Dateien aus einem Basis-Pfad.
   * @param {string} basePath - z. B. './config/'
   * @returns {Promise<ConfigRegistry>}
   */
  static async loadAll(basePath) {}

  /**
   * Validiert eine Config-Datei gegen ihr Schema.
   * @param {Object} config - Geladene JSON
   * @param {string} schemaName - Name des Schemas
   * @throws {ConfigValidationError} Bei ungültiger Config
   */
  static validate(config, schemaName) {}
}

class ConfigRegistry {
  /**
   * Holt eine Config-Kategorie.
   * @param {string} name - z. B. 'planet_types', 'events', 'balance'
   * @returns {Object} Die Config (read-only Proxy)
   */
  get(name) {}

  /**
   * Holt einen spezifischen Eintrag aus einer Kategorie.
   * @param {string} category - z. B. 'planet_types'
   * @param {string} id - z. B. 'neo_tokyo'
   * @returns {Object|null}
   */
  getEntry(category, id) {}

  /**
   * Gibt alle IDs einer Kategorie zurück.
   * @param {string} category
   * @returns {Array<string>}
   */
  getAllIds(category) {}
}
```

**Test-Anforderungen:**
- Ungültige JSONs werfen `ConfigValidationError` mit lesbarer Nachricht
- `getEntry()` mit unbekannter ID gibt `null`, nicht `undefined`
- Modifikationen am zurückgegebenen Objekt werfen Fehler (read-only)

---

### 3.3 Modul: `universe/`

#### 3.3.1 `UniverseGenerator` (Klasse)

**Zweck:** Generiert aus einem Seed ein komplettes Universum.

**Interface:**
```javascript
class UniverseGenerator {
  /**
   * @param {SeededRNG} rng - Initialisierter RNG
   * @param {ConfigRegistry} config - Geladene Configs
   * @param {Object} balance - Balance-Config
   */
  constructor(rng, config, balance) {}

  /**
   * Generiert ein neues Universum.
   * @returns {Universe}
   */
  generate() {}
}

class Universe {
  /**
   * Alle Planeten.
   * @returns {Array<Planet>}
   */
  get planets() {}

  /**
   * Planet nach ID.
   * @param {string} planetId
   * @returns {Planet|null}
   */
  getPlanet(planetId) {}

  /**
   * Distanz zwischen zwei Planeten.
   * @param {string} planetA
   * @param {string} planetB
   * @returns {number}
   */
  getDistance(planetA, planetB) {}
}

class Planet {
  /**
   * Eindeutige ID.
   * @returns {string}
   */
  get id() {}

  /**
   * Anzeigename.
   * @returns {string}
   */
  get name() {}

  /**
   * Position im Universum.
   * @returns {{x: number, y: number}}
   */
  get location() {}

  /**
   * Aktuelle Attribute (können sich durch Events ändern).
   * @returns {PlanetAttributes}
   */
  get attributes() {}

  /**
   * Fraktionen auf diesem Planeten.
   * @returns {Array<PlanetFaction>}
   */
  get factions() {}

  /**
   * Aktive Routen zu diesem Planeten.
   * @returns {Array<Route>}
   */
  get activeRoutes() {}
}
```

**Test-Anforderungen:**
- Gleicher Seed + gleiche Configs = identisches Universum
- Planeten-Distanzen sind symmetrisch: `dist(A,B) == dist(B,A)`
- Jeder Planet hat mindestens 2 Fraktionen, maximal 4
- Keine zwei Planeten haben identische Koordinaten

---

### 3.4 Modul: `trade/`

#### 3.4.1 `RouteManager` (Klasse)

**Zweck:** Verwaltet alle Handelsrouten.

**Interface:**
```javascript
class RouteManager {
  /**
   * @param {GameState} state
   * @param {ConfigRegistry} config
   * @param {EventBus} eventBus
   */
  constructor(state, config, eventBus) {}

  /**
   * Plant eine neue Route.
   * @param {string} fromPlanetId
   * @param {string} toPlanetId
   * @param {string} shipId
   * @param {number} embezzlementPercent - 0, 5, 10, 20, 50
   * @returns {Route} Die geplante Route
   * @throws {RouteError} Bei ungültigen Parametern
   */
  planRoute(fromPlanetId, toPlanetId, shipId, embezzlementPercent) {}

  /**
   * Entfernt eine Route.
   * @param {string} routeId
   * @returns {boolean} Erfolg
   */
  cancelRoute(routeId) {}

  /**
   * Berechnet den erwarteten Profit einer Route.
   * @param {Route} route
   * @returns {ProfitProjection}
   */
  calculateProfit(route) {}

  /**
   * Führt alle Routen für eine Runde aus (wird von Game Loop aufgerufen).
   * @returns {Array<RouteResult>}
   */
  executeRoutes() {}
}

class Route {
  /**
   * Eindeutige ID.
   * @returns {string}
   */
  get id() {}

  /**
   * Startplanet.
   * @returns {string} Planet-ID
   */
  get from() {}

  /**
   * Zielplanet.
   * @returns {string} Planet-ID
   */
  get to() {}

  /**
   * Zugewiesenes Schiff.
   * @returns {Ship}
   */
  get ship() {}

  /**
   * Unterschlagungsquote in Prozent.
   * @returns {number}
   */
  get embezzlementPercent() {}

  /**
   * Runden bis zur Ankunft (0 = angekommen).
   * @returns {number}
   */
  get travelProgress() {}
}

class ProfitProjection {
  /**
   * Erwarteter Firmen-Profit.
   * @returns {number}
   */
  get companyProfit() {}

  /**
   * Erwarteter persönlicher Gewinn (Unterschlagung).
   * @returns {number}
   */
  get personalProfit() {}

  /**
   * Geschätztes Audit-Risiko durch diese Route.
   * @returns {number}
   */
  get auditRiskIncrease() {}

  /**
   * Geschätzte Erfolgswahrscheinlichkeit (0-1).
   * @returns {number}
   */
  get successChance() {}
}
```

**Test-Anforderungen:**
- `planRoute()` mit ungültiger Planet-ID wirft `RouteError`
- `embezzlementPercent` nur erlaubte Werte: 0, 5, 10, 20, 50
- `calculateProfit()` für identische Route + Config = identisches Ergebnis
- `executeRoutes()` reduziert `travelProgress` korrekt
- Angekommene Routen generieren Credits und triggern Events

---

### 3.5 Modul: `politics/`

#### 3.5.1 `NPCManager` (Klasse)

**Zweck:** Verwaltet alle NPC-Manager in der Firma.

**Interface:**
```javascript
class NPCManager {
  /**
   * @param {GameState} state
   * @param {ConfigRegistry} config
   * @param {SeededRNG} rng
   * @param {EventBus} eventBus
   */
  constructor(state, config, rng, eventBus) {}

  /**
   * Generiert die Start-NPCs für ein neues Spiel.
   * @param {number} count - Anzahl NPCs (aus balance.json)
   * @returns {Array<NPC>}
   */
  generateStartingNPCs(count) {}

  /**
   * Führt NPC-Aktionen für eine Runde aus.
   * @returns {Array<NPCAction>}
   */
  processNPCActions() {}

  /**
   * Interagiert mit einem NPC.
   * @param {string} npcId
   * @param {string} interactionType - 'bribe', 'sabotage', 'promote', 'demote', 'blackmail'
   * @param {Object} params - Interaktions-spezifische Parameter
   * @returns {InteractionResult}
   */
  interactWithNPC(npcId, interactionType, params) {}

  /**
   * Holt alle aktiven Rivalen (hohe Ambition, niedrige Loyalty).
   * @returns {Array<NPC>}
   */
  getRivals() {}

  /**
   * Holt alle Verbündeten (hohe Loyalty).
   * @returns {Array<NPC>}
   */
  getAllies() {}
}

class NPC {
  /**
   * Eindeutige ID.
   * @returns {string}
   */
  get id() {}

  /**
   * Anzeigename.
   * @returns {string}
   */
  get name() {}

  /**
   * Loyalty zum Spieler (0-100).
   * @returns {number}
   */
  get loyalty() {}

  /**
   * Ambition (0-100).
   * @returns {number}
   */
  get ambition() {}

  /**
   * Kompetenz (0-100).
   * @returns {number}
   */
  get competence() {}

  /**
   * Gesammelter 'Dirt' über diesen NPC (0-100).
   * @returns {number}
   */
  get dirt() {}

  /**
   * Aktueller Status.
   * @returns {string} 'active', 'demoted', 'fired', 'promoted', 'dead'
   */
  get status() {}

  /**
   * Ist dieser NPC ein Rivale?
   * @returns {boolean}
   */
  isRival() {}

  /**
   * Ist dieser NPC ein Verbündeter?
   * @returns {boolean}
   */
  isAlly() {}
}
```

**Test-Anforderungen:**
- `generateStartingNPCs()` erzeugt NPCs mit validen Werten (0-100)
- `isRival()` = `ambition > 70 AND loyalty < 40`
- `interactWithNPC()` mit unbekanntem `interactionType` wirft Fehler
- Bestochene NPCs erhöhen Loyalty, aber können später erpressen
- Sabotierte NPCs senken Competence, aber erhöhen Audit Risk

---

### 3.6 Modul: `events/`

#### 3.6.1 `EventEngine` (Klasse)

**Zweck:** Überwacht Trigger, wählt Events aus, führt sie aus.

**Interface:**
```javascript
class EventEngine {
  /**
   * @param {GameState} state
   * @param {ConfigRegistry} config
   * @param {SeededRNG} rng
   * @param {EventBus} eventBus
   */
  constructor(state, config, rng, eventBus) {}

  /**
   * Prüft alle Trigger und gibt aktive Events zurück.
   * @returns {Array<ActiveEvent>}
   */
  checkTriggers() {}

  /**
   * Führt ein Event aus (nach Spieler-Entscheidung).
   * @param {string} eventId
   * @param {string} optionId
   * @returns {EventResult}
   */
  executeEvent(eventId, optionId) {}

  /**
   * Verarbeitet verzögerte Effekte (wird am Ende jeder Runde aufgerufen).
   * @returns {Array<DelayedEffect>}
   */
  processDelayedEffects() {}

  /**
   * Prüft, ob ein globales Event ausgelöst werden sollte.
   * @returns {GlobalEvent|null}
   */
  checkGlobalTriggers() {}
}

class ActiveEvent {
  /**
   * Event-ID.
   * @returns {string}
   */
  get id() {}

  /**
   * Titel.
   * @returns {string}
   */
  get title() {}

  /**
   * Flavor-Text.
   * @returns {string}
   */
  get flavorText() {}

  /**
   * Verfügbare Optionen.
   * @returns {Array<EventOption>}
   */
  get options() {}

  /**
   * Auslöser (warum ist es passiert?).
   * @returns {string}
   */
  get triggerReason() {}
}

class EventResult {
  /**
   * Was ist passiert?
   * @returns {string}
   */
  get description() {}

  /**
   * Geänderte Werte.
   * @returns {Object} Map von Wert-Namen zu Delta
   */
  get changes() {}

  /**
   * Game Over ausgelöst?
   * @returns {boolean}
   */
  get isGameOver() {}

  /**
   * Typ des Game Over (falls zutreffend).
   * @returns {string|null}
   */
  get gameOverType() {}

  /**
   * Verzögerte Effekte, die hinzugefügt wurden.
   * @returns {Array<DelayedEffect>}
   */
  get delayedEffects() {}
}
```

**Test-Anforderungen:**
- `checkTriggers()` findet nur Events, deren Bedingungen erfüllt sind
- `executeEvent()` mit ungültiger Option wirft Fehler
- Verzögerte Effekte werden exakt nach `delay_rounds` ausgeführt
- `checkGlobalTriggers()` berücksichtigt ALLE globalen Werte korrekt
- Risk Rolls verwenden den SeededRNG für Reproduzierbarkeit

---

### 3.7 Modul: `player/`

#### 3.7.1 `PlayerProgression` (Klasse)

**Zweck:** Verwaltet den Spieler-Zustand, Highscores, Pensionierung.

**Interface:**
```javascript
class PlayerProgression {
  /**
   * @param {GameState} state
   * @param {ConfigRegistry} config
   * @param {EventBus} eventBus
   */
  constructor(state, config, eventBus) {}

  /**
   * Berechnet den aktuellen Highscore.
   * @returns {number}
   */
  calculateCurrentScore() {}

  /**
   * Prüft, ob der Spieler in Rente gehen kann.
   * @returns {{canRetire: boolean, reason: string|null}}
   */
  canRetire() {}

  /**
   * Führt die Pensionierung durch.
   * @returns {RetirementResult}
   */
  retire() {}

  /**
   * Prüft Game Over Bedingungen.
   * @returns {GameOverCheck}
   */
  checkGameOver() {}

  /**
   * Berechnet die Abfindung bei Pensionierung.
   * @returns {number}
   */
  calculateSeverance() {}
}

class RetirementResult {
  /**
   * Endgültiger Highscore.
   * @returns {number}
   */
  get finalScore() {}

  /**
   * Abfindung.
   * @returns {number}
   */
  get severance() {}

  /**
   * Überlebte Runden.
   * @returns {number}
   */
  get survivedRounds() {}

  /**
   * Multiplikator.
   * @returns {number}
   */
  get multiplier() {}

  /**
   * Flavor-Text.
   * @returns {string}
   */
  get flavorText() {}
}

class GameOverCheck {
  /**
   * Ist das Spiel vorbei?
   * @returns {boolean}
   */
  get isOver() {}

  /**
   * Grund.
   * @returns {string|null} 'fired', 'prison', 'death', 'lost_in_space'
   */
  get reason() {}

  /**
   * Endgültiger Score (falls Gefeuert: 0.2x, sonst 0x).
   * @returns {number}
   */
  get finalScore() {}

  /**
   * Flavor-Text.
   * @returns {string}
   */
  get flavorText() {}
}
```

**Test-Anforderungen:**
- `calculateCurrentScore()` = `player.wealth * multiplier`
- `canRetire()` verlangt Mindest-Runden aus balance.json
- `retire()` bei `canRetire() == false` wirft Fehler
- `checkGameOver()` bei `board_confidence <= 0` gibt `isOver: true, reason: 'fired'`
- Score bei Gefeuert = `wealth * 0.2`, bei Tod = `0`

---

### 3.8 Modul: `game/`

#### 3.8.1 `GameLoop` (Klasse)

**Zweck:** Orchestriert die 3 Phasen, verwaltet den Spielablauf.

**Interface:**
```javascript
class GameLoop {
  /**
   * @param {GameState} state
   * @param {ConfigRegistry} config
   * @param {SeededRNG} rng
   * @param {EventBus} eventBus
   * @param {RouteManager} routeManager
   * @param {NPCManager} npcManager
   * @param {EventEngine} eventEngine
   * @param {PlayerProgression} playerProgression
   */
  constructor(state, config, rng, eventBus, routeManager, npcManager, eventEngine, playerProgression) {}

  /**
   * Startet Phase 1: Planung.
   * @returns {Phase1State}
   */
  startPhase1() {}

  /**
   * Beendet Phase 1 und startet Phase 2.
   * @param {Array<PlayerDecision>} decisions - Alle Planungs-Entscheidungen
   * @returns {Phase2State}
   */
  endPhase1(decisions) {}

  /**
   * Beendet Phase 2 und startet Phase 3.
   * @returns {Phase3State}
   */
  endPhase2() {}

  /**
   * Beendet Phase 3 und schließt die Runde ab.
   * @param {Array<PlayerDecision>} decisions - Alle Reaktions-Entscheidungen
   * @returns {RoundResult}
   */
  endPhase3(decisions) {}

  /**
   * Prüft, ob das Spiel vorbei ist.
   * @returns {GameOverCheck|null}
   */
  checkGameOver() {}

  /**
   * Spieler geht in Rente.
   * @returns {RetirementResult}
   */
  playerRetires() {}
}

class Phase1State {
  get availableActions() {}
  get currentRoutes() {}
  get availableShips() {}
  get npcOverview() {}
  get universeSnapshot() {}
  // Neu: Für Onboarding & Progressive Disclosure
  get unlockedFeatures() {}      // string[]
  get contextualHelpQueue() {}   // Array von Help-Einträgen
}

class Phase2State {
  get routeProjections() {}
  get riskAnalysis() {}
  get activeEvents() {}
  get npcThreats() {}
  get globalWarnings() {}
  // Neu: Für Onboarding & Progressive Disclosure
  get unlockedFeatures() {}
  get contextualHelpQueue() {}
}

class Phase3State {
  get externalProblems() {}
  get internalProblems() {}
  get personalOpportunities() {}
  get eventOptions() {}
  // Neu: Für Onboarding & Progressive Disclosure
  get unlockedFeatures() {}
  get contextualHelpQueue() {}
}

class RoundResult {
  get roundNumber() {}
  get financialResults() {}
  get triggeredEvents() {}
  get npcActions() {}
  get delayedEffectsAdded() {}
  get gameOver() {}
}
```

**Test-Anforderungen:**
- `startPhase1()` kann nur aufgerufen werden, wenn keine Phase aktiv ist
- `endPhase1()` ohne Entscheidungen ist erlaubt (leere Runde)
- `endPhase3()` führt `routeManager.executeRoutes()` aus
- `checkGameOver()` wird automatisch nach `endPhase3()` aufgerufen
- `playerRetires()` funktioniert nur in Phase 1 oder 3

---

### 3.9 Modul: `storage/`

#### 3.9.1 `SaveManager` (Klasse)

**Zweck:** Speichert und lädt Spielstände via IndexedDB.

**Interface:**
```javascript
class SaveManager {
  /**
   * @param {string} dbName - Name der IndexedDB
   */
  constructor(dbName) {}

  /**
   * Speichert einen Spielstand.
   * @param {string} saveName
   * @param {Object} gameState - Serialisierter Zustand
   * @returns {Promise<void>}
   */
  async save(saveName, gameState) {}

  /**
   * Lädt einen Spielstand.
   * @param {string} saveName
   * @returns {Promise<Object|null>}
   */
  async load(saveName) {}

  /**
   * Listet alle Spielstände.
   * @returns {Promise<Array<{name: string, date: string, round: number}>>}
   */
  async listSaves() {}

  /**
   * Löscht einen Spielstand.
   * @param {string} saveName
   * @returns {Promise<void>}
   */
  async deleteSave(saveName) {}

  /**
   * Exportiert einen Spielstand als JSON-String.
   * @param {string} saveName
   * @returns {Promise<string>}
   */
  async exportToJSON(saveName) {}

  /**
   * Importiert einen Spielstand aus JSON-String.
   * @param {string} jsonString
   * @returns {Promise<Object>}
   */
  async importFromJSON(jsonString) {}
}
```

**Test-Anforderungen:**
- `save()` → `load()` = identischer Zustand
- `listSaves()` gibt chronologisch sortierte Liste zurück
- `exportToJSON()` → `importFromJSON()` = identischer Zustand
- Löschen nicht-existenter Saves wirft keinen Fehler

---

### 3.10 Modul: `ui/`

#### 3.10.1 Design-Regeln für UI

- **DAS EINZIGE Modul, das direkt mit dem DOM interagiert.**
- Alle anderen Module sind DOM-agnostisch.
- UI empfängt Daten über den EventBus, nie durch direkten Import.
- UI sendet Spieler-Aktionen über den EventBus zurück zum GameLoop.
- Keine Business-Logik im UI-Modul. UI rendert nur.
- UI verwendet `data-testid` für Tests und `data-action` + Event-Delegation für Interaktionen (siehe 3.10.3). Keine Inline-Event-Handler im generierten HTML.

#### 3.10.2 `UIManager` (Klasse)

**Interface:**
```javascript
class UIManager {
  /**
   * @param {EventBus} eventBus
   * @param {ConfigRegistry} config
   */
  constructor(eventBus, config) {}

  /**
   * Initialisiert alle UI-Komponenten und registriert Event-Listener.
   * Nutzt Event-Delegation auf data-action Attributen.
   */
  initialize() {}

  /**
   * Rendert den Dashboard-Hauptbildschirm (Phase 1).
   * Berücksichtigt freigeschaltete Features aus unlockedFeatures.
   * @param {Phase1State} state
   */
  renderDashboard(state) {}

  /**
   * Rendert die interaktive Sternenkarte.
   * @param {Universe} universe
   * @param {Array<Route>} routes
   */
  renderStarMap(universe, routes) {}

  /**
   * Rendert das Prognose-Dokument (Phase 2).
   * @param {Phase2State} state
   */
  renderForecast(state) {}

  /**
   * Rendert die Entscheidungs-Oberfläche inkl. Event-Optionen (Phase 3).
   * @param {Phase3State} state
   */
  renderDecisions(state) {}

  /**
   * Zeigt ein Event-Modal mit Optionen (wird aus Phase 3 oder EventEngine getriggert).
   * @param {ActiveEvent} event
   */
  showEventModal(event) {}

  /**
   * Zeigt einen generischen Bestätigungs-Dialog (für riskante Aktionen).
   * @param {string} title
   * @param {string} message
   * @param {string} confirmLabel
   * @param {string} cancelLabel
   */
  showConfirmationDialog(title, message, confirmLabel, cancelLabel) {}

  /**
   * Zeigt eine nicht-blockierende Toast-Benachrichtigung.
   * @param {string} message
   * @param {'info'|'success'|'warning'|'error'} [type='info']
   * @param {number} [duration=4000]
   */
  showToast(message, type, duration) {}

  /**
   * Rendert den Start-/Hauptmenü-Bildschirm (New Game, Load Game, etc.).
   * @param {Array} savesList - Liste aus SaveManager
   */
  renderMainMenu(savesList) {}

  /**
   * Zeigt Game Over Screen.
   * @param {GameOverCheck} gameOver
   */
  showGameOver(gameOver) {}

  /**
   * Zeigt Highscore-/Pensions-Screen.
   * @param {RetirementResult} result
   */
  showHighscore(result) {}

  /**
   * Aktualisiert den persistenten News-Ticker (Header-Bereich).
   * @param {Array<string>} messages
   */
  updateNewsTicker(messages) {}

  /**
   * Hebt ein First-Time-Feature hervor und zeigt kontextuellen Help-Text (Onboarding).
   * @param {string} featureId
   * @param {string} helpTextId
   */
  highlightFirstTimeFeature(featureId, helpTextId) {}
}
```

**Test-Anforderungen:**
- UI-Tests verwenden einen virtuellen DOM oder mocken `document` (z. B. mit @testing-library/dom + user-event)
- `renderDashboard()` ohne `initialize()` wirft Fehler
- Alle gerenderten Elemente haben `data-testid`-Attribute für Tests
- Keine Memory Leaks bei wiederholtem Rendern
- `showEventModal()`, `showConfirmationDialog()` und `showToast()` öffnen korrekte DOM-Elemente und feuern erwartete Bus-Events bei Interaktion
- `highlightFirstTimeFeature()` zeigt Tooltip/Highlight nur beim ersten Mal und markiert es als gesehen
- Event-Delegation über `data-action` Attribute funktioniert korrekt und emittiert die richtigen `ui:*` Events

---

#### 3.10.3 UI-Komponenten-Architektur & Interaktions-Handling

**Zweck:** Konkrete Umsetzung der UI-Schicht, damit der UIManager nicht zu einem monolithischen "God Object" wird.

**Architektur:**
- `UIManager` ist die zentrale **Facade** und Orchestrierungsschicht. Sie verwaltet den globalen Layout-Rahmen (Header mit News-Ticker, Phase-Navigation, Footer) und delegiert an kleinere, fokussierte Komponenten.
- Empfohlene Unter-Komponenten (können als eigene Klassen oder Module in `ui/` umgesetzt werden):
  - `StarMapComponent` – interaktive Karte mit Pan/Zoom/Tap (Touch + Mouse)
  - `RouteFormComponent` – Formular zum Planen von Routen (Planet-Auswahl, Schiff, Embezzlement-Quote)
  - `NPCPanelComponent` – Liste der Manager + Interaktions-Buttons (bribe, sabotage, promote, blackmail)
  - `EventModalComponent` / `ModalManager` – generisches Modal-System mit Focus-Trap und Escape-Handling
  - `ToastManager` – nicht-blockierende Toasts (Stacking, Auto-Dismiss)
  - `ContextualHelpManager` – First-Time-Tooltips, Info-Icons und Discovery Log

**Event-Handling (wichtig!):**
- `initialize()` richtet **Event-Delegation** auf dem Root-Container oder `document` ein.
- Interaktive Elemente tragen Attribute wie `data-action="plan-route"`, `data-npc-id="..."`, `data-event-option="bribe_investigator"`.
- Bei Klick/Submit wird ein entsprechendes Event über den `EventBus` emittiert, z. B.:
  - `ui:planRoute` { from, to, shipId, embezzlementPercent }
  - `ui:npcInteract` { npcId, action: 'bribe' | 'sabotage' | ... , params }
  - `ui:eventOptionChosen` { eventId, optionId }
  - `ui:retire`, `ui:saveGame`, `ui:loadGame`, `ui:embezzlementChanged`
- Der `GameLoop` / zuständige Manager hört auf diese Events und reagiert.
- Keine direkten Methodenaufrufe von UI auf andere Module!

**News-Ticker:**
- Wird über `updateNewsTicker()` aktualisiert und ist **immer sichtbar** (z. B. als feste Top-Bar oder Side-Panel). Funktioniert in allen Phasen.

**Performance & Partial Updates:**
- Für häufige Updates (z. B. nach Routen-Planung) sollten Sub-Komponenten eigene partielle DOM-Updates durchführen statt vollständiger Re-Renders des gesamten Dashboards.
- Schwere Animationen (StarMap) nutzen `requestAnimationFrame`.

**Zugänglichkeit & Mobile (siehe auch 7.4):**
- Alle interaktiven Elemente sind per Tastatur erreichbar.
- StarMap unterstützt Touch (Pan, Pinch-Zoom, Tap-to-Select) und Keyboard.
- Modals haben korrektes Focus-Management und ARIA-Attribute.

---

### 3.11 Onboarding & Progressive Disclosure

**Zweck:** Spieler schrittweise und ohne Überforderung an die komplexen Systeme heranführen, während die Architektur-Prinzipien (Config-Driven, Separation of Concerns, Testability) erhalten bleiben.

#### 3.11.1 Design-Philosophie

Das Onboarding folgt folgenden Prinzipien:

- **Kein klassisches lineares Tutorial.** Das Spiel verwendet **Progressive Disclosure** und ein **Contextual Help System** statt eines geführten Klick-Tutorials.
- **Config-Driven.** Alle Meilensteine, Freischaltungen und Help-Texte leben in JSON-Config-Dateien.
- **Keine Business-Logic in der UI.** Die UI entscheidet **nicht selbst**, welche Elemente sichtbar sind. Sie rendert nur das, was der State vorgibt.
- **Passend zum Ton.** Texte sind zynisch-unterhaltsam und nie belehrend.
- **Testbar.** Die Onboarding-Logik muss ohne UI testbar sein.

#### 3.11.2 Progressive Disclosure via Meilensteine

Neue UI-Elemente und Mechaniken werden schrittweise freigeschaltet:

- Nach Runde 1: Embezzlement-Optionen werden sichtbar
- Nach Runde 2–3: NPC-Panel und Interaktionsmöglichkeiten
- Nach Runde 5: Erweiterte Event-Optionen und Black Market
- Später: Komplexere Risiko-Analysen und Langzeit-Strategien

**Technische Umsetzung:**
- Es wird ein dedizierter `OnboardingManager` (siehe neuer Abschnitt 3.12) erstellt. Die Logik liegt **nicht** im UI-Modul.
- Meilensteine werden in `config/onboarding.json` definiert (bereits im Beispiel beschrieben).
- Der aktuelle Fortschritt wird im `GameState` als `unlockedFeatures: string[]` und `seenHelps: string[]` gespeichert.
- Die `Phase*State`-Objekte (Phase1/2/3) enthalten diese Informationen zusätzlich, damit `renderDashboard()`, `renderForecast()` etc. korrekt rendern können (z. B. gesperrte Buttons ausblenden oder mit Tooltip versehen).
- Die UI rendert **ausschließlich** das, was der State vorgibt – keine eigene Entscheidungslogik im UI.

#### 3.11.3 Contextual Help System

Statt aktiver Anleitung gibt es kontextuelle Hilfen:

- **First-Time Tooltips:** Beim ersten Erscheinen einer neuen Mechanik (z. B. Embezzlement-Quote, Audit Risk) erscheint ein einmaliger, gut formulierter Tooltip.
- **Info-Icons:** Kleine "i"-Buttons neben komplexen Werten (Board Confidence, Corruption Score), die bei Klick einen kurzen, zynischen Erklärungstext zeigen.
- **Discovery Log:** Nach wichtigen Aktionen oder am Ende einer Runde erscheinen kurze, narrative Einträge im Stil des Spiels (z. B. „Du hast gelernt: Je höher die Unterschlagung, desto reicher du – aber desto unruhiger schläft der Vorstand.“).

Diese Texte leben ebenfalls in `config/ui_text.json` oder einer neuen `help_texts.json`.

#### 3.11.4 Technische Anforderungen

- Die Freischaltungslogik muss **rein datenbasiert** und über den `EventBus` kommunizieren.
- Es darf **keine direkten DOM-Manipulationen** durch Onboarding-Logik geben.
- Alle Texte müssen lokalisierbar/configbar sein.
- Das System muss leicht erweiterbar sein (neue Meilensteine nur per Config hinzufügen).

#### 3.11.5 Vorgeschlagene Config-Struktur (Beispiel)

```json
{
  "_schema": "onboarding",
  "_version": 1,
  "milestones": [
    {
      "id": "unlock_embezzlement",
      "unlock_after_round": 1,
      "feature": "embezzlement_slider",
      "help_text_id": "first_embezzlement"
    },
    {
      "id": "unlock_npcs",
      "unlock_after_round": 3,
      "feature": "npc_panel",
      "help_text_id": "first_npc_interaction"
    }
  ],
  "first_time_help": {
    "first_embezzlement": "Je höher die Quote, desto mehr Geld fließt auf Ihr privates Konto. Je höher die Quote, desto höher auch das Risiko, dass jemand Fragen stellt.",
    "first_npc_interaction": "Ihre Manager sind keine Roboter. Sie haben eigene Ambitionen. Manche sind nützlich. Manche sind gefährlich."
  }
}
```

---

### 3.12 `OnboardingManager` (Klasse)

**Zweck:** Zentrale, testbare Logik für Progressive Disclosure und kontextuelle Hilfe. Vollständig unabhängig von der UI.

**Interface:**
```javascript
class OnboardingManager {
  /**
   * @param {GameState} state
   * @param {ConfigRegistry} config
   * @param {EventBus} eventBus
   */
  constructor(state, config, eventBus) {}

  /**
   * Prüft nach jeder Runde, ob neue Meilensteine erreicht wurden und schaltet Features frei.
   * Feuert bei neuen Freischaltungen `onboarding:featureUnlocked` Events.
   * @param {number} currentRound
   * @returns {Array<string>} neu freigeschaltete Feature-IDs
   */
  checkAndUnlockMilestones(currentRound) {}

  /**
   * Gibt alle aktuell freigeschalteten Features zurück.
   * @returns {string[]}
   */
  getUnlockedFeatures() {}

  /**
   * Markiert einen kontextuellen Help-Text als "gesehen" (für First-Time Tooltips).
   * @param {string} featureId
   */
  markHelpAsSeen(featureId) {}

  /**
   * Holt den Help-Text für ein Feature (aus Config).
   * @param {string} featureId
   * @returns {string|null}
   */
  getContextualHelp(featureId) {}

  /**
   * Fügt einen Eintrag zum Discovery Log hinzu (nach wichtigen Aktionen).
   * @param {string} logEntry
   */
  addDiscoveryLogEntry(logEntry) {}

  /**
   * Gibt die letzten Discovery-Log-Einträge zurück (für Anzeige in UI).
   * @param {number} [limit=5]
   * @returns {string[]}
   */
  getRecentDiscoveryLog(limit) {}
}
```

**Test-Anforderungen:**
- `checkAndUnlockMilestones(round)` schaltet Features exakt nach den in `onboarding.json` definierten Runden frei.
- `getUnlockedFeatures()` gibt deterministische, sortierte Liste zurück.
- Events werden korrekt über den Bus emittiert.
- Logik ist komplett ohne DOM testbar.

**Integration:**
- Wird im `GameLoop` nach `endPhase3()` / Runden-Abschluss aufgerufen.
- `GameState` enthält die Felder `unlockedFeatures` und `seenHelps`.
- Die PhaseStates geben diese Information an die Render-Methoden des `UIManager` weiter.
- UI hört auf `onboarding:featureUnlocked` und kann dann `highlightFirstTimeFeature()` aufrufen.

---

## 4. Test-Strategie

### 4.1 Test-Organisation

```
tests/
├── core/
│   ├── SeededRNG.test.js
│   ├── GameState.test.js
│   └── EventBus.test.js
├── config/
│   ├── ConfigLoader.test.js
│   └── ConfigRegistry.test.js
├── universe/
│   ├── UniverseGenerator.test.js
│   └── Planet.test.js
├── trade/
│   ├── RouteManager.test.js
│   └── ProfitCalculation.test.js
├── politics/
│   ├── NPCManager.test.js
│   └── NPCInteraction.test.js
├── events/
│   ├── EventEngine.test.js
│   ├── TriggerLogic.test.js
│   └── DelayedEffects.test.js
├── player/
│   ├── PlayerProgression.test.js
│   ├── Highscore.test.js
│   └── GameOver.test.js
├── game/
│   ├── GameLoop.test.js
│   └── PhaseTransitions.test.js
└── storage/
    └── SaveManager.test.js
```

### 4.2 Test-Framework

- **Test-Runner:** Jest (oder Vitest für schnellere Ausführung)
- **Assertions:** Native `expect()`
- **Mocking:** Jest-Mocks für IndexedDB, DOM, Fetch
- **Coverage-Ziel:** 80% Code-Coverage für alle nicht-UI-Module

### 4.3 Test-Patterns

**Pattern 1: Deterministische Tests**
```javascript
describe('SeededRNG', () => {
  test('gleicher Seed gibt identische Sequenz', () => {
    const rng1 = new SeededRNG('test-seed-123');
    const rng2 = new SeededRNG('test-seed-123');

    const seq1 = Array.from({length: 100}, () => rng1.next());
    const seq2 = Array.from({length: 100}, () => rng2.next());

    expect(seq1).toEqual(seq2);
  });
});
```

**Pattern 2: Config-Driven Tests**
```javascript
describe('EventEngine', () => {
  test('event_tax_audit_neo_tokyo triggert nach 5 Runden Schwarzmarkt', () => {
    const config = loadTestConfig();
    const state = createTestState(config);
    const engine = new EventEngine(state, config, new SeededRNG('test'), new EventBus());

    // Simuliere 5 Runden Schwarzmarkt auf Neo-Tokyo
    for (let i = 0; i < 5; i++) {
      state.addBlackmarketRound('neo_tokyo');
    }

    const events = engine.checkTriggers();
    expect(events.some(e => e.id === 'event_tax_audit_neo_tokyo')).toBe(true);
  });
});
```

**Pattern 3: Isolierte Modul-Tests**
```javascript
describe('RouteManager', () => {
  test('berechnet Profit korrekt ohne Abhängigkeiten', () => {
    const state = createMinimalState();
    const config = loadMinimalConfig();
    const manager = new RouteManager(state, config, new EventBus());

    const route = manager.planRoute('planet_a', 'planet_b', 'ship_1', 10);
    const profit = manager.calculateProfit(route);

    // Erwarteter Profit basierend auf Config-Werten
    expect(profit.companyProfit).toBe(12345);
    expect(profit.personalProfit).toBe(1234); // 10% Unterschlagung
  });
});
```

**Pattern 4: Game Over Tests**
```javascript
describe('PlayerProgression', () => {
  test('Game Over bei board_confidence = 0', () => {
    const state = createTestState();
    state.company.boardConfidence = 0;

    const progression = new PlayerProgression(state, config, eventBus);
    const check = progression.checkGameOver();

    expect(check.isOver).toBe(true);
    expect(check.reason).toBe('fired');
    expect(check.finalScore).toBe(state.player.wealth * 0.2);
  });
});
```

---

## 5. Erweiterbarkeit

### 5.1 Neue Planetentypen hinzufügen

1. Eintrag in `config/planet_types.json` hinzufügen
2. Optional: Eintrag in `config/government_types.json` (falls neuer Regierungstyp)
3. Optional: Eintrag in `config/factions.json` (falls neue Fraktion)
4. Optional: Eintrag in `config/events.json` (falls planetenspezifische Events)
5. Kein Code-Change nötig!

### 5.2 Neue Events hinzufügen

1. Eintrag in `config/events.json` hinzufügen
2. Trigger-Bedingungen definieren
3. Optionen mit Effekten definieren
4. Optional: Verzögerte Effekte definieren
5. Flavor-Text in `config/flavor_text.json` hinzufügen
6. Kein Code-Change nötig (außer neuer Trigger-Logik, die noch nicht existiert)

### 5.3 Neue NPC-Archetypen hinzufügen

1. Eintrag in `config/npc_archetypes.json` hinzufügen
2. Verhalten in `behavior_rules` definieren
3. Eventuell: Neue Interaktionslogik in `NPCManager` implementieren (falls neuer Interaktionstyp)

### 5.4 Balancing-Änderungen

1. Öffne `config/balance.json`
2. Ändere die gewünschten Werte
3. Speichern. Fertig.
4. Kein Code-Change, kein Re-Deploy nötig (wenn Configs extern geladen werden)

---

## 6. Dokumentation

### 6.1 Code-Dokumentation

- Jede Klasse hat einen JSDoc-Block mit Zweck, Parametern, Rückgabewerten
- Jede öffentliche Methode hat JSDoc
- Komplexe Algorithmen haben Inline-Kommentare
- Config-Dateien haben `_description`-Felder

### 6.2 API-Dokumentation

- Automatisch generiert aus JSDoc via `jsdoc`
- Veröffentlicht im `docs/`-Ordner
- Enthält:
  - Klassen-Übersicht
  - Methoden-Signaturen
  - Beispiel-Code für häufige Use-Cases
  - Config-Schema-Referenz

### 6.3 Erweiterungs-Guide

Eine separate Markdown-Datei `docs/EXTENDING.md` beschreibt:
- Wie man neue Planetentypen hinzufügt
- Wie man neue Events schreibt
- Wie man neue Fraktionen erstellt
- Wie man den zynischen Ton beibehält
- Beispiel: "So fügst du einen neuen Planeten in 5 Minuten hinzu"

---

## 7. Qualitätsanforderungen

### 7.1 Code-Qualität

- **ESLint:** Standard-Konfiguration mit strikten Regeln
- **Keine `var`:** Nur `const` und `let`
- **Keine `==`:** Nur `===` und `!==`
- **Maximale Funktionslänge:** 50 Zeilen (außer Konfigurations-Loader)
- **Maximale Dateilänge:** 300 Zeilen
- **Keine geschachtelten Callbacks:** Promises oder async/await

### 7.2 Performance

- Spielstart: < 3 Sekunden
- Runden-Berechnung: < 1 Sekunde
- Speichern/Laden: < 2 Sekunden
- Memory-Footprint: < 50MB für lange Spielstände
- 60 FPS für UI-Animationen (wenn vorhanden)

### 7.3 Browser-Kompatibilität

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+
- Mobile: iOS Safari 14+, Chrome Android 90+
- Offline-fähig: Service Worker für Caching (optional Post-MVP)

### 7.4 UI/UX, Accessibility & Mobile

**Ziel:** Das Spiel soll auf Desktop und Mobile gleichermaßen gut spielbar sein und modernen Barrierefreiheits-Standards entsprechen.

**Anforderungen:**
- **Accessibility (WCAG 2.2 AA angestrebt):**
  - Alle interaktiven Elemente (Buttons, Links, StarMap-Interaktionen) sind per Tastatur vollständig bedienbar.
  - Modals haben korrektes Focus-Trapping, `aria-modal` und `role="dialog"`.
  - Wichtige Werte (Board Confidence, Audit Risk, etc.) haben `aria-describedby` oder Info-Icons mit erklärendem Text.
  - Farbkontraste erfüllen mindestens AA-Standard (auch im Dark-Theme des Spiels).
  - Screenreader-taugliche Labels für alle dynamisch erzeugten Elemente (`aria-label`, `aria-live` für Toasts und News-Ticker).

- **Responsive & Mobile:**
  - Mobile-First CSS (Touch-Ziele mind. 44×44 px).
  - StarMap unterstützt Touch-Gesten: Pan, Pinch-to-Zoom, Tap-to-Select Planet/Route.
  - Keine Hover-only Interaktionen – alle wichtigen Aktionen haben auch Tap/Click-Äquivalente.
  - Phasen-Navigation und wichtige Buttons bleiben bei kleinem Viewport gut erreichbar (z. B. Sticky Footer oder Bottom-Sheet für Aktionen).

- **Performance & UX:**
  - Renders und schwere Berechnungen (StarMap) nutzen `requestAnimationFrame` und sind auf 60 FPS ausgelegt.
  - Partielle DOM-Updates wo möglich (siehe 3.10.3).
  - Visuelles Feedback bei allen Aktionen (Loading States, Success-Toasts, Error-States).
  - Keine Layout-Shifts durch dynamisches Ein-/Ausblenden von Onboarding-Elementen (Platzhalter oder sanfte Transitions).

- **i18n-Readiness:**
  - Keine Hardcoded UI-Strings im JavaScript. Alle Texte kommen aus `ui_text.json` (oder Erweiterungen davon).
  - Platzhalter für zukünftige Lokalisierung sind bereits in der Architektur vorgesehen.

---

## 8. Anhang: Beispiel-Implementierung

### 8.1 Minimale Modul-Struktur (Template)

```javascript
// src/example/ExampleModule.js

/**
 * Beispiel-Modul, das zeigt, wie ein Modul strukturiert sein sollte.
 * 
 * PRINZIPIEN:
 * 1. Reine Logik, kein DOM-Zugriff
 * 2. Konfiguration kommt von außen (Dependency Injection)
 * 3. Kommunikation über EventBus, nie direkte Imports
 * 4. Jede öffentliche Methode ist testbar ohne andere Module
 */

class ExampleModule {
  /**
   * Erstellt eine neue Instanz.
   * @param {GameState} state - Der aktuelle Spielzustand
   * @param {ConfigRegistry} config - Geladene Configs
   * @param {EventBus} eventBus - Event-Bus für lose Kopplung
   */
  constructor(state, config, eventBus) {
    this._state = state;
    this._config = config;
    this._eventBus = eventBus;

    // Private Hilfsmethoden
    this._validateConfig();
  }

  /**
   * Öffentliche Methode: Führt die Kernfunktion aus.
   * @param {string} param - Beschreibung des Parameters
   * @returns {Object} Ergebnis der Operation
   * @throws {ExampleError} Bei ungültigem Parameter
   */
  doSomething(param) {
    if (!param) {
      throw new ExampleError('Parameter darf nicht leer sein');
    }

    const configValue = this._config.get('example').someValue;
    const result = this._calculate(param, configValue);

    this._eventBus.emit('example:done', { result });

    return result;
  }

  // PRIVATE METHODEN (nicht testbar, nur via öffentliche Methoden)

  _validateConfig() {
    const required = ['example', 'balance'];
    for (const key of required) {
      if (!this._config.get(key)) {
        throw new ConfigError(`Config ${key} fehlt`);
      }
    }
  }

  _calculate(param, configValue) {
    return param * configValue;
  }
}

class ExampleError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ExampleError';
  }
}

export { ExampleModule, ExampleError };
```

### 8.2 Minimale Test-Struktur (Template)

```javascript
// tests/example/ExampleModule.test.js

import { ExampleModule, ExampleError } from '../../src/example/ExampleModule.js';
import { createTestState, loadTestConfig, createMockEventBus } from '../testUtils.js';

describe('ExampleModule', () => {
  let module;
  let state;
  let config;
  let eventBus;

  beforeEach(() => {
    state = createTestState();
    config = loadTestConfig();
    eventBus = createMockEventBus();
    module = new ExampleModule(state, config, eventBus);
  });

  describe('doSomething', () => {
    test('berechnet Ergebnis korrekt', () => {
      const result = module.doSomething(5);
      expect(result).toBe(50); // 5 * 10 (aus Test-Config)
    });

    test('wirft Error bei leerem Parameter', () => {
      expect(() => module.doSomething('')).toThrow(ExampleError);
    });

    test('feuert Event nach Berechnung', () => {
      const spy = jest.fn();
      eventBus.on('example:done', spy);

      module.doSomething(5);

      expect(spy).toHaveBeenCalledWith({ result: 50 });
    });
  });
});
```
