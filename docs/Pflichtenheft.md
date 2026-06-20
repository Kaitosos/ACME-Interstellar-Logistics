# Pflichtenheft: ACME Interstellar Logistics
## Technical Specification für Browser-Implementierung

**Version:** 3.0 (Finale Version)
**Datum:** 2026-06-20

**Änderungen in v3.0 (Finale Polishing):**
- Strukturelle Bereinigung und saubere Abschnittsnummerierung im gesamten Dokument (insbesondere im Config-Bereich um Black Market, Story Tags und Fraktions-/persönliche Beziehungen).
- Finale Konsolidierung aller Inhalte aus v2.0–v2.4:
  - Umfassende UI/UX-Spezifikation (Screen Inventory, Visual Design System, StarMap, Responsive Strategy, Delightful Interactions)
  - "Dunkel, dreckig und erotisch erlaubt"-Tone mit Affären, `personal_scandal` und persönlichen/secret News
  - Klare Trennung Fraktions-Beziehung vs. persönliche NPC-Beziehung (inkl. `seduce`)
  - Formula-basierte Risikoberechnung für Affären (`personal_scandals` Block in balance.json)
  - Corporate Euphemism Dictionary als **verpflichtende** Config-Datei
  - Persönliche News mit eigener Priorisierung und "Secret Knowledge" Visuals
  - MVP UI Scope Priorities für Programming
- Kein Inhalt wurde entfernt oder gekürzt. Alle Erklärungen, Beispiele, Formeln und UI-Details sind vollständig erhalten.
- Das Dokument ist jetzt professionell strukturiert, konsistent und bereit zur Präsentation beim Auftraggeber sowie zur Übergabe an Programming & UI Design.

**Ziel von v3.0:** Finale, saubere und präsentationsreife Version des Pflichtenhefts. Es vereint die starke UI-Spezifikation, die erweiterte narrative Mechanik und alle finalen technischen Entscheidungen in einem kohärenten, gut lesbaren Dokument.

**Änderungen in v2.0 (UI/UX & Cross-Platform Finalisierung):**
- Vollständige UI/UX-Spezifikation erweitert: Detailliertes Screen-Inventory, User Flows, Visual Design System, StarMap Technical Spec
- Responsive & Mobile-First Strategie mit klaren Breakpoints, Touch-Targets und vereinfachten Mobile-Views hinzugefügt
- CSS & Styling Guidelines (Vanilla JS tauglich) + Performance-Richtlinien für UI
- Keyboard Shortcuts, erweiterte Accessibility-Umsetzung (WCAG 2.2 AA konkretisiert)
- Onboarding UI-Details (Training Module Rendering, Bild-Handling, Platzierung) spezifiziert
- "Delightful Interactions" & Feedback-Patterns hinzugefügt, um Spielspaß zu maximieren (zufriedenstellende Animationen, Risk/Reward-Visualisierung, immersiver zynischer Ton)
- User Flow Diagrams (textuell) für kritische Pfade
- UI Component Inventory mit data-testid / data-action Beispielen
- Klare Vorgaben für Programming (partielle Updates, State-Management in UI, Testbarkeit) und Game Design (Balancing-Support durch klare Visuals, Narrative-Integration)
- Alle Änderungen so gestaltet, dass das Spiel auf Handy, Tablet und PC gleichermaßen Spaß macht und professionell wirkt

**Hinweis:** Dies ist die finale, umsetzbare Version 2.0. Der begleitende Entwurfsprozess-Draft liegt unter `ACME_Pflichtenheft_v2.0_DRAFT.md` (für interne Nachverfolgung).

**Änderungen in v1.6 (Finalisierungs-Runde):**
- Faction System mit aktuellem Black Market-Modell konsistent gemacht
- Save/Load-Spezifikation deutlich erweitert
- Konkrete Beispiel-Karrierewege hinzugefügt
- FormulaEvaluator-Implementierungsempfehlung hinzugefügt
- Test-Szenarien für kritische neue Systeme ergänzt
- Kleinere Inkonsistenzen bereinigt (Routen-Ziele, Onboarding + Karrierewege)
- Black Market, Story Tags und Demo Events aus v1.5 übernommen

**Änderungen in Version 1.2 (gemerged):**  
**Ziel:** Vollständige, modulare, konfigurierbare und testbare Implementierung als Offline-Browsergame  
**Tech-Stack:** HTML5, CSS3, Vanilla JavaScript (ES6+), IndexedDB  

**Änderungen in Version 1.2 (gemerged):**
- Vollständiges Schiff-System (inkl. Alter, Verkaufsformel, Hangar-Limit, Idle-Tracking)
- Neues TradeRoute-Modell mit Multi-Planet-Routen und mehreren Schiffen pro Route
- Erweiterte Profit-Berechnung (hoch konfigurierbar in balance.json)
- Detaillierte `executeAllRoutes()`-Logik
- Stark erweiterte Event-Engine + 10 Demo-Events
- Erweitertes Faktionen-System mit vielen Event-Trackern + FactionManager
- Integration von OnboardingManager
- Viele neue Config-Optionen für Balancing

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
              "scandal_type": "personal_scandal",   // NEU in v2.1 – erlaubt "Affäre mit Ermittler/in wurde aufgedeckt" als eigenständigen Skandal-Typ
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
      "seduction_vulnerability": 35,     // NEU in v2.1 – 0-100, wie leicht dieser NPC-Typ zu verführen ist (für Affären & persönliche Skandale)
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

#### 2.2.7.1 Corporate Euphemism Dictionary (NEU in v2.1)
Zusätzlich zu den statischen Texten in `flavor_text.json` wird empfohlen, eine zentrale Sammlung von wiederverwendbaren Corporate-Doublespeak-Phrasen anzulegen (entweder als separates Objekt in `flavor_text.json` oder als eigene kleine Datei `config/corporate_euphemisms.json`).

**Beispiel-Struktur:**
```json
{
  "euphemisms": {
    "embezzlement": ["Ressourcenoptimierung", "Effizienzsteigerung", "technische Anpassung"],
    "bribe": ["Vertrauliche Kooperation", "Beratungshonorar", "strategische Investition"],
    "affair_seduction": ["Team-Building-Maßnahme", "vertrauliche Abstimmung", "persönliche Synergie"],
    "audit": ["Synergie-Review", "Compliance-Check", "interne Qualitätssicherung"],
    "sabotage": ["Strategische Personalmaßnahme", "Neuausrichtung der Verantwortlichkeiten"],
    "blackmarket": ["Alternative Beschaffungskette", "grauer Markt", "nicht-offizielle Kooperation"]
  }
}
```

**Zweck:** Ermöglicht Game Designern extrem konsistente, zynische Texte zu schreiben, ohne ständig neue Formulierungen erfinden zu müssen. Besonders wertvoll bei Affären, Verführungen und persönlichen Skandalen.

**Entscheidung v2.4 (verpflichtend):** 
Die Datei `config/corporate_euphemisms.json` ist **verpflichtend** für alle Content-Erstellung. Der `ConfigLoader` muss sie laden und als Read-Only zur Verfügung stellen. Alle Flavor-Texte, Event-Optionen und News-Einträge sollen bevorzugt aus diesem Dictionary ziehen (oder es als Fallback nutzen). Dies stellt langfristig konsistenten, professionellen Corporate-Satire-Ton sicher.

#### 2.2.8 `config/ui_text.json`
Alle UI-Labels, Buttons, Tooltips.

### 2.2.9 `config/ships.json` (NEU in v1.2)
```json
{
  "_schema": "ship",
  "_version": 1,
  "entries": [
    {
      "id": "rusty_freighter",
      "name": "Rostiger Frachter",
      "description": "Billig, langsam, aber er tut's.",
      "speed": 2,
      "cargo_capacity": 80,
      "military_power": 5,
      "base_price": 150000,
      "maintenance_per_round": 2000,
      "sell_price_formula": {
        "type": "custom",
        "formula": "base_price * 0.65 - (age * 1200)",
        "min_value": 5000
      },
      "unlock_conditions": { "min_round": 0 }
    },
    {
      "id": "corporate_hauler",
      "name": "Corporate Hauler Mk. II",
      "speed": 4,
      "cargo_capacity": 150,
      "military_power": 25,
      "base_price": 650000,
      "maintenance_per_round": 8500,
      "sell_price_formula": {
        "type": "custom",
        "formula": "base_price * 0.70 - (age * 900)",
        "min_value": 8000
      },
      "unlock_conditions": {
        "min_round": 8,
        "company_reputation_min": 55
      }
    },
    {
      "id": "shadow_runner",
      "name": "Shadow Runner",
      "speed": 7,
      "cargo_capacity": 60,
      "military_power": 45,
      "base_price": 920000,
      "maintenance_per_round": 12000,
      "sell_price_formula": {
        "type": "custom",
        "formula": "base_price * 0.55 - (age * 1500) * (1 - min(0.7, corruption_score / 50))",
        "min_value": 3000
      },
      "unlock_conditions": {
        "min_round": 12,
        "corruption_score_min": 25
      }
    }
  ]
}
```

### 2.2.10 `config/balance.json` (erweitert in v1.2)
Füge folgende Blöcke hinzu:

```json
"hangar": {
  "starting_capacity": 4,
  "max_capacity": 12
},
"trade_routes": {
  "max_active_routes_base": 3,
  "max_active_routes_per_manager_npc": 1,
  "idle_penalty_start_round": 6,
  "idle_maintenance_multiplier": 1.8
},
"ship_age": {
  "age_increase_per_round": 1
},
"profit": {
  "_comment": "ZENTRALE PROFIT-BERECHNUNG – fast alles hier konfigurierbar.",
  "calculation_mode": "per_segment",
  "base_profit_per_segment": 1200,
  "distance_factor": {
    "enabled": true,
    "per_unit_distance": -28,
    "min_factor": 0.35
  },
  "cargo_multiplier": {
    "base": 1.0,
    "per_cargo_capacity_point": 0.0075
  },
  "multi_ship_modifiers": [
    {"min_ships": 1, "max_ships": 1, "multiplier": 1.00},
    {"min_ships": 2, "max_ships": 2, "multiplier": 1.18},
    {"min_ships": 3, "max_ships": 3, "multiplier": 1.28},
    {"min_ships": 4, "max_ships": 4, "multiplier": 1.32},
    {"min_ships": 5, "max_ships": 99, "multiplier": 1.25}
  ],
  "embezzlement": {
    "company_profit_reduction_per_percent": 0.011,
    "personal_wealth_gain_per_percent": 0.028,
    "audit_risk_increase_per_percent": 0.9
  },
  "planet_modifiers": {
    "market_size_weight": 0.85,
    "tax_rate_impact": 1.0,
    "corruption_level_risk_bonus": 0.5
  },
  "route_maturity_bonus": {
    "enabled": true,
    "rounds_active_for_level": 4,
    "bonus_per_level": 0.04,
    "max_bonus": 0.22
  }
}
```

### 2.2.11 `config/factions.json` (erweitert in v1.2)
Jede Fraktion bekommt zusätzlich:
```json
"profit_modifier": 1.15,
"risk_modifier": 0.85
```
(plus alle bestehenden Felder)

---

### 2.3 Configurable Formulas (neu in v1.2) – Stufe 2

Der Kunde kann an vielen Stellen **eigene Formeln als String** in den Config-Dateien definieren. Dies ermöglicht maximale Flexibilität beim Balancing ohne Code-Änderungen.

#### Grundprinzip

- Formeln werden als String gespeichert (z. B. `"base * cargo * (1 + maturity_bonus * 0.04)"`).
- Bei der Auswertung wird ein **Context-Objekt** übergeben, das alle verfügbaren Variablen enthält (Ship-Stats, Planet-Stats, Route-Stats, aktuelle Werte wie `distance`, `ships_on_route` etc.).
- Es gibt einen zentralen `FormulaEvaluator` (im `core/`-Modul), der die Formel sicher auswertet.

#### Unterstützte Features (vorgeschlagen)

- Grundrechenarten: `+ - * /`
- Klammern: `( )`
- Vergleiche & Logik: `> < >= <= == && ||`
- Funktionen: `min()`, `max()`, `clamp()`, `abs()`
- Variablen aus dem Context (werden dokumentiert)

#### 2.3.1 FormulaEvaluator – Technische Spezifikation (Ansatz 1)

**Empfohlener Ansatz:** Leichtgewichtiger Expression Parser

Wir setzen auf einen dedizierten, sicheren Expression Parser (Ansatz 1). Dieser ist die empfohlene Lösung, weil er die beste Kombination aus **Sicherheit, Wartbarkeit, Performance und Kontrolle** bietet.

**Gründe für diese Empfehlung:**
- Hohe Sicherheit (kein Zugriff auf JavaScript-Umgebung möglich)
- Volle Kontrolle über erlaubte Operationen
- Gute Performance
- Leicht erweiterbar
- Gut dokumentierbar für Game Designer

**Technische Anforderungen:**

1. **Sicherheit**
   - Der Parser darf **keinen** Zugriff auf globale Objekte (`window`, `document`, etc.) haben.
   - Es wird ausschließlich der übergebene Context verwendet.
   - Kein `eval()` oder `new Function()` mit unsicherem Code.

2. **Erlaubte Operatoren & Funktionen (Initialer Satz)**

   **Operatoren:**
   - Arithmetik: `+ - * /`
   - Vergleiche: `> < >= <= == !=`
   - Logik: `&& || !`

   **Funktionen (initial):**
   - `min(a, b, ...)`
   - `max(a, b, ...)`
   - `clamp(value, min, max)`
   - `abs(value)`
   - `round(value)`
   - `floor(value)`
   - `ceil(value)`

   Dieser Satz kann später erweitert werden (z. B. `hasFeature()`, `random()` etc.).

3. **Context-Handling**
   - Beim Aufruf von `evaluate(formula, context)` wird ein Context-Objekt übergeben.
   - Der Context enthält alle verfügbaren Variablen (z. B. `ship`, `planet`, `route`, `currentValues`).
   - Variablen können verschachtelt sein (z. B. `ship.cargo_capacity` oder `planet.market_size`).
   - Es muss eine klare Dokumentation geben, welche Variablen in welchem Kontext verfügbar sind (Profit, Black Market, Ship-Verkauf etc.).

4. **Error Handling & Fehlermeldungen**
   - Bei Syntaxfehlern oder unbekannten Variablen muss eine **lesbare Fehlermeldung** zurückgegeben werden (z. B. `"Unknown variable: 'ship_speed'` oder `"Unexpected token at position 12"`).
   - Im Fehlerfall sollte ein Fallback-Wert verwendet werden (z. B. `0` oder ein konfigurierbarer Default), damit das Spiel nicht abstürzt.
   - Fehler sollten geloggt werden (z. B. für Debugging durch Game Designer).

5. **Mathematische Edge-Cases**
   - Division durch Null (`x / 0`) → sollte `Infinity` oder einen definierten Fallback zurückgeben (z. B. `0`).
   - Mathematisch ungültige Operationen (z. B. `sqrt(-1)`) → Fallback oder Fehler.
   - Diese Verhalten müssen dokumentiert und konsistent sein.

6. **Erweiterbarkeit**
   - Der Parser soll so aufgebaut sein, dass neue Funktionen relativ einfach hinzugefügt werden können.
   - Es wird empfohlen, eine zentrale Registry für erlaubte Funktionen zu haben.

**Empfohlene Implementierungsstrategie (v1.6):**

**Empfehlung:** Einen **leichtgewichtigen eigenen Parser** schreiben (oder `jsep` + eigenen Evaluator verwenden).

**Begründung:**
- Maximale Sicherheit und Kontrolle
- Keine unnötigen Abhängigkeiten
- Bessere Fehlermeldungen möglich
- Einfacher erweiterbar für spielspezifische Funktionen

Der `FormulaEvaluator` sollte als Service im `core/`-Modul implementiert werden und von `RouteManager`, `BlackMarketManager` und `EventEngine` genutzt werden.

**Dokumentations-Empfehlung für Game Designer:**

Da der Kunde ein Team von Game Designern ist, sollte es eine klare interne Dokumentation geben, die folgendes abdeckt:
- Verfügbare Operatoren und Funktionen
- Verfügbare Variablen pro Kontext (Profit, Black Market, etc.)
- Beispiele für häufige Formeln
- Wie man Fehler in Formeln erkennt und behebt

Diese Dokumentation sollte zusammen mit der `config/`-Struktur gepflegt werden.

#### Beispiel: Profit-Formel (in `balance.json`)

```json
"profit": {
  "use_custom_formula": true,
  "formula": "base_profit * distance_factor * cargo_factor * multi_ship_factor * (1 + maturity_bonus) * (1 - embezzlement_percent * 0.011)",
  "_comment": "Der Kunde kann hier beliebige Formeln schreiben. Verfügbare Variablen: base_profit, distance_factor, cargo_factor, multi_ship_factor, maturity_bonus, embezzlement_percent, ships_on_route, route_active_rounds, planet_market_size, ship_cargo_capacity, ..."
}
```

#### Beispiel: Verkaufspreis eines Schiffs (in `ships.json`)

```json
"sell_price_formula": {
  "type": "custom",
  "formula": "base_price * 0.65 - (age * 1200) * (1 - min(0.8, corruption_score / 100))",
  "min_value": 5000
}
```

#### Zentrale Komponente: `FormulaEvaluator`

```javascript
class FormulaEvaluator {
  /**
   * Wertet eine Formel mit gegebenem Context aus.
   * @param {string} formula
   * @param {Object} context - z.B. { ship: {...}, planet: {...}, route: {...}, currentValues: {...} }
   * @returns {number}
   */
  evaluate(formula, context) {}
}
```

Dieser Evaluator wird überall dort verwendet, wo bisher harte Formeln standen (Profit, Sell Price, ggf. später Maintenance, Risk etc.).

#### Wichtige Hinweise zur Umsetzung

- Formeln werden **zur Laufzeit** geparst und ausgewertet.
- Es wird eine sichere Evaluierung verwendet (kein `eval` von beliebigem Code).
- Bei Fehlern in der Formel (Syntaxfehler, unbekannte Variable) wird ein klarer Fehler geworfen + Fallback auf Default-Werte.
- Alle verfügbaren Variablen pro Kontext werden in der Dokumentation (oder per Helper) aufgelistet.

Dieses System wird schrittweise überall dort eingeführt, wo Berechnungen stattfinden (Profit, Schiffsverkauf, später ggf. weitere Systeme).

---

### 2.4 Story Tag System (neu in v1.5)

**Zweck:**  
Ermöglicht es, narrative Zustände und Spieler-Entscheidungen dauerhaft zu tracken, auf die später in Events reagiert werden kann.

**Funktionsweise:**
- Story Tags sind **global**.
- Jeder Tag wird zusammen mit der **Runde** gespeichert, in der er gesetzt wurde.
- Events können prüfen, ob ein bestimmtes Tag existiert und wie alt es ist (z. B. „Tag 'yakuza_betrayed' ist älter als 5 Runden“).
- Tags können durch Events oder Entscheidungen gesetzt, entfernt oder überschrieben werden.

**Beispielhafte Verwendung:**
- Ein Event setzt den Tag `black_market_discovered`.
- Spätere Events können prüfen, ob dieser Tag existiert und entsprechend andere Texte oder Effekte haben.
- Tags können auch ablaufen oder durch andere Events überschrieben werden.

Dieses System ist bewusst einfach gehalten, damit Game Designer flexibel narrative Zustände verwalten können.

---

### 2.5 Black Market System (überarbeitet in v1.5)

#### Überblick
Der Black Market ist **keine separate komplexe Mechanik**, sondern vor allem eine **zusätzliche Handelsoption**. Der Spieler kann bei einer Route auswählen, ob er mit dem gesamten Planeten, einer bestimmten Fraktion oder direkt mit dem Schwarzmarkt handeln möchte (sofern verfügbar).

Deals laufen **primär über Events**. Es gibt keine eigene Deal-Oberfläche oder Timer-Mechanik außerhalb der normalen Phasen.

**Ablauf eines Black Market Deals:**
- **Phase 1**: Der Spieler plant die Route und wählt als Ziel „Schwarzmarkt“ (oder eine Fraktion mit aktivem Black Market).
- **Phase 2**: Die Route wird ausgeführt. Profit und Risiko werden über die hinterlegte **Formel** berechnet.
- **Phase 3**: Events können Konsequenzen auslösen (z. B. erhöhtes Audit-Risiko, neue Angebote, Reputationsveränderungen).

**Wichtige Regel:** Für jede Handelsoption (Planet / Fraktion / Schwarzmarkt) **muss** eine Formel hinterlegt sein. Ohne Formel kann nicht mit dieser Option gehandelt werden.

**Hinweis zur Fraktions-Stärke vs. Beziehung:**
Die **Stärke** einer Fraktion auf einem Planeten (Dominanz) ist unabhängig von der **Beziehung** des Spielers zu dieser Fraktion. Beides kann separat steigen oder fallen. Die Stärke beeinflusst vor allem, wie dominant die Fraktion auf Markt und Schwarzmarkt ist. Die Beziehung des Spielers beeinflusst hauptsächlich Profit-Modifier und Risiko (über Formeln).

#### Metriken (wichtig für Events & Formeln)

Es wird empfohlen, mindestens folgende Metriken zu tracken (erweiterbar durch den Kunden):

- `blackmarket_deals_with_faction` (pro Fraktion)
- `blackmarket_deals_total`
- `blackmarket_corruption_increase`
- `blackmarket_last_deal_round`
- `blackmarket_risk_level`

Diese Metriken stehen dem `FormulaEvaluator` und dem Event-System zur Verfügung und können durch Events verändert werden.

#### Bestechung von Fraktionen

Über die **Planetenübersicht** kann der Spieler eine Fraktion auswählen und diese mit einem beliebigen **Integer-Betrag** bestechen (reines Textfeld). Nur ganze Zahlen sind erlaubt – alles andere führt zu einer Fehlermeldung.

Bestechung wirkt sich auf Metriken und den Ruf bei der Fraktion aus (über Formeln oder Events steuerbar).

#### Integration in Routen

Bei der Routenplanung (Phase 1) kann der Spieler als Ziel auswählen:
- Den gesamten Planeten
- Eine bestimmte Fraktion auf dem Planeten
- Den Schwarzmarkt (falls verfügbar)

Jede dieser Optionen verwendet ihre eigene hinterlegte Formel für Profit und Risiko.

#### Demo Events (Beispiele)

Die folgenden Events dienen als **Beispiele**, wie Black Market-Events aussehen können. Der Kunde wird eigene Events schreiben. Diese Beispiele zeigen die Nutzung von Metriken, Story Tags und Formel-basierten Effekten.

**Beispiel-Event 1: "Zu viel des Guten"**

```json
{
  "id": "blackmarket_too_many_deals",
  "title": "Der Schwarzmarkt wird unruhig",
  "trigger_conditions": {
    "blackmarket_deals_with_faction_min": { "faction_id": "yakuza_neo_tokyo", "value": 8 }
  },
  "flavor_text": "Die Yakuza auf Neo-Tokyo haben bemerkt, dass du in letzter Zeit sehr häufig mit ihnen Geschäfte machst. Das gefällt nicht jedem in der Organisation.",
  "options": [
    {
      "id": "pay_respect",
      "label": "Einen 'Respektbeitrag' leisten",
      "costs": { "company_capital": 75000 },
      "effects": { "blackmarket_risk_level": -10 },
      "flavor_result": "Die Yakuza nehmen das Geld dankend an. Fürs Erste."
    },
    {
      "id": "ignore_warning",
      "label": "Die Warnung ignorieren",
      "effects": { "set_story_tag": "yakuza_warning_ignored" },
      "flavor_result": "Manche Dinge sollte man nicht ignorieren."
    }
  ]
}
```

**Beispiel-Event 2: "Neues Angebot nach Erfolg"**

```json
{
  "id": "blackmarket_new_opportunity",
  "title": "Ein besonderes Angebot",
  "trigger_conditions": {
    "blackmarket_deals_with_faction_min": { "faction_id": "yakuza_neo_tokyo", "value": 4 },
    "story_tag_exists": "yakuza_warning_ignored",
    "story_tag_age_min": { "tag": "yakuza_warning_ignored", "rounds": 5 }
  },
  "flavor_text": "Nachdem du die Warnung der Yakuza ignoriert hast, melden sie sich wieder – diesmal mit einem deutlich riskanteren, aber auch deutlich profitableren Vorschlag.",
  "options": [
    {
      "id": "accept_high_risk",
      "label": "Das Angebot annehmen",
      "effects": { 
        "blackmarket_risk_level": 25,
        "set_story_tag": "yakuza_high_risk_deal_accepted"
      },
      "flavor_result": "Manchmal muss man Risiken eingehen, um wirklich voranzukommen."
    },
    {
      "id": "decline",
      "label": "Ablehnen",
      "effects": { "blackmarket_risk_level": -5 },
      "flavor_result": "Manchmal ist die klügste Entscheidung, nichts zu tun."
    }
  ]
}
```

**Beispiel-Event 3: "Bestechung mit Konsequenzen"**

```json
{
  "id": "blackmarket_bribery_backlash",
  "title": "Die Bestechung fällt auf",
  "trigger_conditions": {
    "blackmarket_deals_with_faction_min": { "faction_id": "triad_freihafen", "value": 3 },
    "recent_bribery_on_faction": { "faction_id": "triad_freihafen", "rounds": 3 }
  },
  "flavor_text": "Deine häufigen 'Geschenke' an die Triaden auf Freihafen-7 sind nicht unbemerkt geblieben. Andere Fraktionen werden misstrauisch.",
  "options": [
    {
      "id": "double_down",
      "label": "Noch mehr investieren",
      "costs": { "company_capital": 120000 },
      "effects": { "blackmarket_corruption_increase": 20 },
      "flavor_result": "Manchmal muss man das Feuer mit Benzin löschen."
    },
    {
      "id": "distance_yourself",
      "label": "Abstand gewinnen",
      "effects": { 
        "blackmarket_risk_level": -8,
        "faction_relation_change": { "faction_id": "triad_freihafen", "amount": -15 }
      },
      "flavor_result": "Nicht jede Beziehung ist es wert, sie um jeden Preis aufrechtzuerhalten."
    }
  ]
}
```

---

### 2.5.1 Fraktions-Beziehung vs. Persönliche Beziehung zu NPCs (Klarstellung in v2.3)

Um Missverständnisse zu vermeiden, wird hier explizit zwischen zwei Ebenen unterschieden:

**1. Fraktions-Beziehung (Ruf bei der Fraktion)**
- Beeinflusst hauptsächlich **Profit-Modifier** und **Risiko** auf dem jeweiligen Planeten.
- Wird primär durch **Metriken** (Deals, Bestechungen, Events) und **Formeln** gesteuert.
- Die **Stärke/Dominanz** einer Fraktion auf einem Planeten ist **unabhängig** von der Beziehung des Spielers zu ihr.

**2. Persönliche Beziehung zu NPCs (inkl. Affären)**
- NPCs haben eigene Beziehungs- und Integritätswerte zum Spieler.
- Die Aktion `seduce` / Affäre starten beeinflusst primär die **persönliche Beziehung** zu diesem NPC.
- Ein guter Ruf beim NPC kann **indirekt** den Ruf bei der Fraktion verbessern (über Formel oder Event).
- Eine aufgedeckte Affäre kann zu einem `personal_scandal` führen, der **Board Confidence** und **persönlichen Ruf** stark senkt (Game Over möglich).

Diese Trennung ermöglicht es, dass der Spieler "persönliche Beziehungen pflegt", ohne dass jede Affäre automatisch die gesamte Fraktion betrifft – es sei denn, es eskaliert zu einem Skandal.

**Entscheidung v2.4 zum Einfluss von Affären auf Fraktions-Ruf:**
Eine erfolgreiche oder aufgedeckte Affäre beeinflusst den **Fraktions-Ruf** **nicht direkt** über einen festen Malus/Bonus. Stattdessen:
- Primär **über Events** (z.B. "Deine Affäre mit dem Yakuza-Boss wurde bekannt → Fraktion reagiert misstrauisch").
- Sekundär **über Formel** (z.B. temporärer kleiner Modifier auf `faction_relation_change` basierend auf `affair_success` und `scandal_severity`).
- Dies hält das System narrativ stark und vermeidet harte, undurchsichtige Kopplungen zwischen persönlichen und fraktionsweiten Beziehungen. Game Design behält volle Kontrolle über die Konsequenzen.

**Konkrete Konsequenzen von `seduce` / Affäre (v2.3 + Entscheidung v2.4):**
- Erfolgreiche Affäre → Temporärer Bonus auf Beziehung zu diesem NPC + Möglichkeit besserer Deals / Infos (über Formel oder Event).
- Entdeckte Affäre → Hohes Risiko für `personal_scandal` (Game Over Typ) + starker Malus auf Board Confidence und persönlichen Ruf.
- **Risiko-Berechnung (Entscheidung v2.4):** Der Risiko-Wert **muss** über den `FormulaEvaluator` berechnet werden. 

  **Empfohlene Beispiel-Formel** (in `balance.json` unter neuem Block `personal_scandals`):
  ```json
  "personal_scandals": {
    "base_risk_formula": "seduction_vulnerability * 0.55 + corruption_score * 0.75 + (active_affairs_count * 8) - loyalty_to_npc * 0.4",
    "min_risk": 5,
    "max_risk": 95,
    "exposure_chance_per_round": 0.08
  }
  ```
  Variablen im Context: `seduction_vulnerability`, `corruption_score`, `active_affairs_count`, `loyalty_to_npc`, `rounds_since_affair_start`.

  Dies hält das System flexibel balancierbar, während Programming eine klare, testbare Implementierung hat. Game Design kann die Gewichte später frei anpassen.

---

### 2.5.2 Verknüpfung Black Market + Persönliche Mechaniken

Der Black Market bleibt primär eine **wirtschaftliche Option** (via Route-Ziel + Events). 

Persönliche Mechaniken (Affären, Skandale) können jedoch indirekt Einfluss nehmen:
- Eine erfolgreiche Affäre mit einem einflussreichen NPC einer Fraktion kann **temporär bessere Black Market Konditionen** ermöglichen (über Formel oder Event).
- Ein `personal_scandal` kann zu erhöhtem `blackmarket_risk_level` oder Reputationsverlust bei mehreren Fraktionen führen.
- Story Tags wie `affair_with_yakuza_boss` können spätere Black Market Events triggern oder blockieren.

Diese Verknüpfung bleibt bewusst **formel- und eventbasiert**, damit Game Designer flexibel bleiben.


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

**Serialisierungsstrategie (Hybrid-Ansatz, erweitert in v1.6)**

Wir verwenden einen **Hybrid-Ansatz** für Save/Load. Dieser Ansatz hat sich als guter Kompromiss zwischen Einfachheit, Wartbarkeit und Zukunftssicherheit erwiesen.

**Grundprinzip:**
- **GameState** ist die zentrale Orchestrierungsinstanz.
- Klassen mit eigenem Zustand (`TradeRoute`, `SeededRNG`) implementieren `serialize()` und `static deserialize()`.
- Reine Datenstrukturen (z. B. `factionTrackers`) werden als Plain Objects serialisiert.
- Der **RNG-State** wird immer mitgespeichert, um deterministisches Verhalten nach dem Laden zu gewährleisten.

**Konkrete Serialisierungsregeln (v1.6):**

| Element                        | Serialisierung                          | Rekonstruktion bei Load                          | Bemerkung |
|--------------------------------|-----------------------------------------|--------------------------------------------------|---------|
| `ownedShips`                   | Array von Plain Objects                 | Über `config/ships.json` + IDs                   | Einfach |
| `tradeRoutes`                  | Eigene `serialize()` pro Route          | `TradeRoute.deserialize()` + Ship-IDs auflösen   | Wichtig |
| `factionRelations`             | Plain Object                            | Direkt übernehmen                                | Einfach |
| `factionTrackers`              | Plain Object (verschachtelt)            | Direkt übernehmen                                | Einfach |
| `unlockedFeatures`             | Array von Strings                       | Direkt übernehmen                                | Einfach |
| `storyTags`                    | Array von `{tag, roundSet}`             | Direkt übernehmen                                | Neu in v1.5 |
| `blackmarketMetrics`           | Plain Object                            | Direkt übernehmen                                | Neu in v1.5 |
| `SeededRNG`                    | Eigene `serialize()`                    | `SeededRNG.deserialize()`                        | Kritisch für Determinismus |

**Zu serialisierende Klassen / Strukturen:**

| Klasse / Struktur          | Eigene serialize() | Bemerkung |
|---------------------------|--------------------|---------|
| `GameState`               | Ja                 | Orchestriert alles |
| `TradeRoute`              | Ja                 | Waypoints + assignedShipIds |
| `SeededRNG`               | Ja                 | Seed + interner State |
| `ownedShips`              | Über GameState     | Array von Plain Objects |
| `factionRelations`        | Über GameState     | Plain Object |
| `factionTrackers`         | Über GameState     | Verschachteltes Object |

**Beispiel-Save-Format (vereinfacht):**

```json
{
  "version": 1,
  "timestamp": "2026-06-18T20:15:00Z",
  "round": 23,
  "rngState": {
    "seed": "abc123xyz",
    "internalState": "..."   // wird von SeededRNG bereitgestellt
  },
  "ownedShips": [
    {
      "id": "ship_001",
      "configId": "rusty_freighter",
      "age": 14,
      "idleRounds": 2,
      "currentRouteId": "route_north"
    }
  ],
  "tradeRoutes": [
    {
      "id": "route_north",
      "waypoints": ["neo_tokyo", "freihafen_7", "neo_tokyo"],
      "assignedShipIds": ["ship_001"],
      "status": "active"
    }
  ],
  "factionRelations": {
    "yakuza_neo_tokyo": 68
  },
  "factionTrackers": {
    "yakuza_neo_tokyo": {
      "deals_completed": 4,
      "last_interaction_round": 19
    }
  }
}
```

**Verantwortlichkeiten:**

- `GameState.serialize()` → Sammelt alle Daten und ruft bei Bedarf `serialize()` auf Unterobjekten auf.
- `GameState.deserialize(data, balanceConfig)` → Erstellt neue Instanzen und ruft bei Bedarf `deserialize()` auf.
- `SaveManager` bleibt relativ dünn — er ruft nur `GameState.serialize()` / `deserialize()` auf und kommuniziert mit IndexedDB.
- Beim Laden wird zuerst der RNG-State wiederhergestellt, damit nachfolgende Zufallsentscheidungen reproduzierbar sind.

Dieser Ansatz ist robust, gut testbar und erlaubt zukünftige Migrationen über das `version`-Feld.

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
   * @param {string} interactionType - 'bribe', 'sabotage', 'promote', 'demote', 'blackmail', 'seduce' (NEU in v2.1 – startet Affäre, nutzt seduction_vulnerability des NPC)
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
   * Unterstützt Multi-Waypoint-Routen und visuelle Darstellung aktiver Routen.
   * @param {Universe} universe
   * @param {Array<TradeRoute>} routes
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
  - `NPCPanelComponent` – Liste der Manager + Interaktions-Buttons (bribe, sabotage, promote, blackmail, **seduce** (NEU in v2.2 für Affären))
  - `EventModalComponent` / `ModalManager` – generisches Modal-System mit Focus-Trap und Escape-Handling
  - `ToastManager` – nicht-blockierende Toasts (Stacking, Auto-Dismiss)
  - `ContextualHelpManager` – First-Time-Tooltips, Info-Icons und Discovery Log

**Event-Handling (wichtig!):**
- `initialize()` richtet **Event-Delegation** auf dem Root-Container oder `document` ein.
- Interaktive Elemente tragen Attribute wie `data-action="plan-route"`, `data-npc-id="..."`, `data-event-option="bribe_investigator"`.
- Bei Klick/Submit wird ein entsprechendes Event über den `EventBus` emittiert, z. B.:
  - `ui:planRoute` { from, to, shipId, embezzlementPercent }
  - `ui:npcInteract` { npcId, action: 'bribe' | 'sabotage' | 'seduce' | ... , params }   // 'seduce' startet Affäre (nutzt seduction_vulnerability + Confirmation mit Skandal-Risiko)
  - `ui:eventOptionChosen` { eventId, optionId }
  - `ui:retire`, `ui:saveGame`, `ui:loadGame`, `ui:embezzlementChanged`
- Der `GameLoop` / zuständige Manager hört auf diese Events und reagiert.
- Keine direkten Methodenaufrufe von UI auf andere Module!

**News-Ticker:**
- Wird über `updateNewsTicker()` aktualisiert und ist **immer sichtbar** (z. B. als feste Top-Bar oder Side-Panel). Funktioniert in allen Phasen.
- **Unterscheidung Public vs. Personal (NEU in v2.2 für v2.1-Mechaniken):**
  - **Public News**: Normale Corporate-Meldungen (aus `news_ticker` in `flavor_text.json`). Neutrales Styling.
  - **Personal / Secret News** (nur für den Spieler sichtbar): Werden bei hoher `corruption_score` (> 40) oder aktiven Affären automatisch injiziert (aus `flavor_text.json` oder Corporate Euphemism Dictionary, z.B. "Deine Affäre mit [NPC] hat Spuren hinterlassen..."). 
    - **Visuelle Behandlung**: Leicht andere Hintergrundfarbe (z.B. dunkleres Card mit subtiler Accent-Warn-Linie), kleines Lock-Icon oder "privat"-Badge, leicht kursiver oder gedimmter Text. Tooltip bei Hover/Tap: "Diese Information sieht nur du – die Firma weiß (noch) nichts."
    - **Verhalten (Entscheidung v2.4)**: 
  - Persönliche/secret News bleiben **deutlich länger sichtbar** (mind. 2–3 Runden statt 1).
  - Bei vielen aktiven Story Tags / Affären: Es gibt eine eigene kleine "Secret News"-Priorisierung. Es werden immer die **2–3 neuesten/relevantesten** persönlichen Meldungen angezeigt + ein Counter ("+X weitere geheime Meldungen").
  - Visuell: Deutlichere Unterscheidung (dunkleres Card mit subtiler roter Accent-Linie + kleines Lock-Icon). Leiser, aber spürbarer Pulse beim Erscheinen ("Secret Knowledge Thrill").
  - Klick → öffnet kleines Detail-Modal mit Kontext + Möglichkeit, den Eintrag manuell zu archivieren.
  - **Immersions-Ziel**: Der Spieler soll das Gefühl haben, etwas Illegales/Geheimes zu wissen, während die offizielle Firma-Welt weiterläuft. Die längere Sichtbarkeit + eigene Queue verstärkt das "Ich bin der Einzige, der das weiß"-Gefühl massiv.
- **Initiale persönliche News** können über `initial_story_tags` in `starting_paths.json` getriggert werden (z.B. "past_rumor_affair" → erster persönlicher Ticker-Eintrag).

**Performance & Partial Updates:**
- Für häufige Updates (z. B. nach Routen-Planung) sollten Sub-Komponenten eigene partielle DOM-Updates durchführen statt vollständiger Re-Renders des gesamten Dashboards.
- Schwere Animationen (StarMap) nutzen `requestAnimationFrame`.

**Zugänglichkeit & Mobile (siehe auch 7.4):**
- Alle interaktiven Elemente sind per Tastatur erreichbar.
- StarMap unterstützt Touch (Pan, Pinch-Zoom, Tap-to-Select) und Keyboard.
- Modals haben korrektes Focus-Management und ARIA-Attribute.

---

### 3.10.4 UI für v1.3-Features (Pragmatischer Ansatz)

Für die in v1.3 hinzugekommenen Mechaniken (Multi-Waypoint-Routen, Black Market, erweiterte Faction-System, Ship Management) wird folgender pragmatischer UI-Ansatz verfolgt:

**StarMap (Canvas/SVG-basiert)**
- Unterstützt Pan und Zoom (Maus + Touch)
- Planeten werden als Kreise mit Namen dargestellt
- Aktive Routen werden als Linien zwischen Waypoints gezeichnet (auch bei >2 Waypoints)
- Klick auf einen Planeten öffnet ein Kontextmenü oder Side-Panel mit Aktionen (Route planen, Black Market öffnen, Fraktionen ansehen)
- Visuelle Unterscheidung zwischen aktiven Routen, Idle-Schiffen und normalen Planeten
- Keine komplexen Drag-and-Drop-Operationen auf der Karte (werden über Formulare gelöst)

**Route Planning**
- Wird über ein Modal oder dediziertes Panel geöffnet
- Möglichkeit, mehrere Waypoints nacheinander auszuwählen
- Auswahl von einem oder mehreren Schiffen aus dem Hangar
- Vorschau von erwartetem Profit und Risiko (nutzt den FormulaEvaluator)
- Bestätigungs-Button erstellt die `TradeRoute`

**Hangar / Ship Management**
- Eigene Ansicht oder Tab im Dashboard
- Liste aller eigenen Schiffe mit wichtigen Werten (Alter, Idle-Runden, aktuelle Route, Military Power)
- Aktionen pro Schiff: Verkaufen, einer Route zuweisen, Details ansehen
- Gesamtübersicht über Hangar-Auslastung

**Black Market**
- Wird über einen dedizierten Button oder im Planet-Kontextmenü geöffnet
- Eigenes Modal mit Liste der verfügbaren Deals
- Anzeige von Profit, Risiko und benötigter Military Power
- Optional: Auswahl von Schiffen für den Deal (zur Nutzung von Military-Bonus)
- Nach Abschluss des Deals werden Metriken aktualisiert und ggf. Events getriggert

**Faktionen / Diplomacy**
- Eigene Ansicht oder Tab
- Liste der bekannten Fraktionen mit Beziehungs-Balken
- Tooltip oder Detail-View zeigt aktuelle Metriken und Effekte
- Möglichkeit, direkt Aktionen wie "Bestechen" oder spezielle Deals auszuführen (falls in der Phase verfügbar)

Dieser Ansatz ist bewusst so gewählt, dass er mit vertretbarem Aufwand in Vanilla JS umsetzbar ist und später zu einer interaktiveren Variante erweitert werden kann.

---

#### 3.10.5 UI Component Inventory & Screen Descriptions (NEU in v2.0)

**Zweck:** Konkrete, implementierbare Beschreibung aller Screens, Views, Modals und Panels. Jeder Eintrag enthält Zweck, Layout-Idee, Schlüssel-Elemente, Interaktionen, Datenquellen und `data-testid` / `data-action` Beispiele. Das ermöglicht direkte Umsetzung ohne Interpretationsspielraum.

**MVP UI Scope Priorities (v2.3 Empfehlung):**
Für die erste implementierbare Version (MVP) sollten folgende UI-Bereiche priorisiert werden:
1. StarMap + Route Planning Flow (inkl. Zielauswahl Planet/Fraktion/Schwarzmarkt)
2. HUD (Metriken + News-Ticker mit Unterscheidung Public vs Personal)
3. Event Modal + Phase 3 Decisions
4. NPC Panel (inkl. seduce Button + Confirmation mit Risiko-Vorschau)
5. Black Market Modal (via Planet-Kontext oder dedizierter Button)
6. Training Module Modal (Multi-Page mit Bild-Unterstützung)

Alles andere (erweiterte Faction Views, komplexe Affären-Visualisierung, volle Mobile-Optimierung) kann in nachfolgenden Iterationen kommen. Dies hält den Scope für Programming machbar.

**Wichtige Prinzipien für alle Screens:**
- **Immersiver zynischer Corporate-Ton:** Alle Texte, Tooltips, Error-Messages und Flavor-Texte klingen wie interne ACME-Memos (trocken, ironisch, leicht dystopisch). Keine "freundlichen" Formulierungen.
- **Sofortiges visuelles Feedback:** Jede Aktion (Klick, Slider, Route-Plan) hat sofort spürbares Feedback (Toast + visuelle Änderung + ggf. kurze Animation).
- **Risk/Reward-Visualisierung:** Kritische Werte (Audit Risk, Board Confidence, Embezzlement) haben farbkodierte Progress-Bars/Gauges mit klarer "Danger Zone" (rot ab Schwellenwert).
- **Progressive Disclosure:** Nur freigeschaltete Features sind sichtbar oder prominent (grau/gesperrt für locked Features mit Hinweis auf Training Module).

**Haupt-Screens / Views:**

1. **Main Menu / Start Screen**
   - Zweck: Einstieg, New Game, Load, Senior Mode Toggle, Credits.
   - Layout: Zentriertes Card-Layout auf dunklem Hintergrund mit ACME-Logo (stylisiertes Raumschiff mit Krawatte). Unten News-Ticker-ähnliche "ACME Corporate News" (statisch oder leicht animiert).
   - Schlüssel-Elemente: "Neues Spiel starten" Button (öffnet Karriereweg-Modal), "Spiel laden" (Liste aus SaveManager), Toggle "Senior Modus (für Veteranen)" mit Erklärung.
   - Interaktionen: Karriereweg-Modal zeigt die 3 empfohlenen Wege mit Beschreibung, Startkapital, Schiffe, Besonderheit + "Schwierigkeit".
   - data-testid: `main-menu`, `btn-new-game`, `career-path-card-fast-climber`, `senior-mode-toggle`.
   - data-action: `start-new-game`, `load-save`, `toggle-senior-mode`.

2. **In-Game HUD (persistent über alle Phasen)**
   - Zweck: Immer sichtbare Orientierung + kritische Metriken.
   - Layout: Feste Top-Bar (Desktop) / Bottom-Bar oder collapsible Header (Mobile). Links: Runden-Zähler + Phase-Indikator. Mitte: News-Ticker (scrollend oder rotierend). Rechts: 4-5 Key-Metriken als kleine Cards/Gauges (Board Confidence, Audit Risk, Personal Wealth, Company Capital, Corruption Score).
   - Interaktionen: Klick auf Metrik → kurzer zynischer Tooltip oder öffnet Detail-Modal. News-Ticker klickbar → zeigt letzten News-Eintrag.
   - Delight: Bei steigendem Audit Risk pulsiert die Gauge leicht rot. Bei hohem Board Confidence leuchtet sie kurz grün.
   - data-testid: `hud-round-counter`, `hud-board-confidence-gauge`, `news-ticker`.

3. **Phase 1 Dashboard (Strategische Planung)**
   - Zweck: Hauptspielbildschirm – Planen, Verwalten, Überblick.
   - Layout (Desktop): 3-Spalten oder Grid: Links StarMap (60%), Mitte/Rechts Panels (Hangar, Active Routes, NPC Overview, Faction Summary). Unten oder Side: Schnell-Aktionen (Route planen Button, Embezzlement-Slider global?).
   - Mobile/Tablet: StarMap oben (full width, touch-optimized), darunter Tabs oder Bottom-Sheet für "Hangar", "Routen", "NPCs", "Fraktionen". "Route planen" als Floating Action Button.
   - Schlüssel-Elemente: Interaktive StarMap, Liste aktiver Routen (mit Profit-Vorschau, Status), Hangar-Übersicht (Schiffe mit Alter/Idle), NPC-Panel (kurze Cards mit Loyalty/Ambition-Bars + Interaktions-Buttons inkl. **"Verführen"** bei passenden NPCs).
   - Interaktionen: Planet-Klick → Context-Menu oder Side-Panel ("Route planen", "Black Market öffnen", "Fraktionen ansehen"). Schiff in Hangar → "Verkaufen" oder "Route zuweisen".
   - **NPC Seduce / Affäre (NEU in v2.2 für v2.1)**: Button "Verführen" erscheint nur, wenn `seduction_vulnerability` des NPCs hoch genug **und** player `corruption_score` ausreichend ist. Klick → Confirmation-Dialog mit Risiko-Vorschau (Chance auf `personal_scandal` + mögliche Vorteile wie bessere Beziehung / geheime Infos). Bei Erfolg: Subtiler visueller Marker am NPC (z.B. kleines Icon oder "vertraut"-Status) + Eintrag in Discovery Log + ggf. persönliche News. Fühlt sich riskant und privat an.
   - data-testid: `phase1-dashboard`, `starmap-container`, `route-list-item`, `hangar-ship-card`, `npc-card`, `npc-seduce-button`.
   - data-action: `open-route-planner`, `interact-npc`, `sell-ship`, `open-blackmarket`, `seduce-npc`.

4. **Route Planning Flow (Modal oder Dedicated Panel)**
   - Zweck: Komplexe aber intuitive Routen-Erstellung (auch Multi-Waypoint).
   - Layout: Modal (Desktop) oder Full-Screen / Bottom-Sheet (Mobile). Schritt-Modus oder simultane Auswahl.
     - Schritt 1: Waypoints auswählen (StarMap-Integration oder Liste + "Hinzufügen"). Unterstützt Drag-Reorder auf Desktop.
     - Schritt 2: Schiffe auswählen (Multi-Select aus verfügbaren, mit Kapazitäts- & Military-Summe).
     - Schritt 3: Embezzlement-Quote (Slider 0/5/10/20/50% mit Live-Vorschau: Erwarteter Company-Profit | Persönlicher Gewinn | Audit-Risk-Increase | Success-Chance).
     - Vorschau-Panel: Nutzt FormulaEvaluator → zeigt finale Zahlen + farbkodierte Risiko-Bewertung.
   - Interaktionen: "Route erstellen" Button (nur aktiv wenn valide). Bei hohem Embezzlement: zusätzlicher Confirmation-Dialog mit zynischem Warning-Text.
   - Delight: Live-Update der Vorschau bei jeder Änderung (debounced). Farbwechsel der Risiko-Anzeige.
   - data-testid: `route-planner-modal`, `waypoint-list`, `embezzlement-slider`, `profit-preview-panel`.
   - data-action: `add-waypoint`, `select-ship-for-route`, `create-route`, `confirm-high-embezzlement`.

5. **Phase 2: Prognose & Risiko**
   - Zweck: "Die Zahlen lügen nicht. Sie schon." – Spieler sieht die Konsequenzen seiner Pläne.
   - Layout: Dokumenten-ähnliches Interface (wie internes ACME-Report-PDF). Oben Zusammenfassung (Gesamt-Profit, Gesamt-Risiko, Board Confidence Impact). Darunter detaillierte Tabellen/Charts pro Route/Schiff + globale Warnungen (NPC Threats, Audit Risk Projection).
   - Interaktionen: Klick auf Route → Detail-Modal mit Breakdown. "Risiken akzeptieren & fortfahren" Button → geht zu Phase 3.
   - Delight: Subtile Animationen beim "Berechnen" (falls simuliert). Rote Flags bei hohen Risiken mit passendem zynischem Kommentar.
   - data-testid: `phase2-forecast`, `route-projection-row`, `global-risk-summary`.

6. **Phase 3: Taktische Reaktion**
   - Zweck: Auf Events, NPC-Aktionen und Probleme reagieren.
   - Layout: Liste von "Problemen & Opportunitäten" (kartenbasiert). Jede Karte = Event oder internes Problem. Unten persistente "Runde beenden" Button.
   - Interaktionen: Klick auf Event-Karte → öffnet `showEventModal` mit Optionen. Optionen haben klare Kosten/Effekte + Risk-Roll-Hinweis.
   - Delight: Nach Wahl einer Option → sofortiger Toast mit Ergebnis + visuelle Update der Metriken im HUD.
   - data-testid: `phase3-decisions`, `event-card`, `event-option-button`.

7. **Weitere wichtige Views/Modals:**
   - **Event Modal**: Zentriertes Modal mit Flavor-Text (groß, immersiv), Liste von Optionen (Cards mit Label, Description, Costs, Effects). Risk-Roll bei manchen Optionen als separater Abschnitt.
   - **Confirmation Dialog**: Für riskante Aktionen (z.B. Eliminate Investigator, hoher Embezzlement). Dunkles Overlay, klarer Warning-Text im Corporate-Ton.
   - **Black Market Modal**: Liste verfügbarer Deals (pro Fraktion oder allgemein). Jeder Deal zeigt Profit-Formel-Ergebnis, Risiko, benötigte Military. "Deal abschließen" Button.
   - **Hangar / Ship Management View**: Tabelle oder Card-Grid. Pro Schiff: Name, Age, Idle Rounds, Current Route, Stats. Buttons: Sell, Assign to Route, Details.
   - **Faction / Diplomacy View**: Liste oder Grid von bekannten Fraktionen. Beziehungs-Balken + Metriken (deals_completed etc.). Button "Bestechen" (öffnet einfaches Input-Modal für Betrag).
   - **Training Module Modal** (Onboarding): Multi-Page Modal. Header mit Title (Pflichtschulung 47-B...). Content-Area mit Text + optionalem Bild (responsive). Footer: "Weiter" / "Schließen & später lesen" + Progress-Dots.
   - **Game Over / Retirement Screen**: Dramatisches Full-Screen mit Flavor-Text (zynisch). 
     - Bei `game_over_type: "personal_scandal"` (NEU in v2.2): Besonders peinliche, zynische Narrative (der Spieler wird auf sehr persönlicher Ebene erwischt). Eigene Flavor-Texte aus `flavor_text.json` (oder Euphemism Dictionary). Visuell etwas "intimer"/beschämender Ton als normale Game Overs. Mögliche angepasste Konsequenzen (je nach Balancing).

**data-testid & data-action Konvention (verbindlich):**
- Alle interaktiven Elemente: `data-testid="unique-id"` + `data-action="action-name"` (optional mit weiteren data-* Attributen wie `data-npc-id`, `data-route-id`).
- Keine Inline onclick. Alles über Event-Delegation im UIManager.

---

#### 3.10.6 Visual Design System & Immersiver Ton (NEU in v2.0)

**Design-Philosophie:** 
Das visuelle Design unterstützt den zynischen Corporate-Satire-Ton. Es fühlt sich an wie ein internes ACME-Intranet aus dem Jahr 2147 – steril, effizient, leicht bedrohlich, mit ironischen Neon-Akzenten.

**Farbpalette (CSS Custom Properties / Design Tokens):**
```css
--color-bg-primary: #0f1117;          /* Dunkelstes Corporate Schwarz-Blau */
--color-bg-secondary: #181c24;
--color-bg-card: #1f242e;
--color-text-primary: #e6e8ed;
--color-text-secondary: #a8b0c0;
--color-accent-neon: #00f0ff;         /* Kaltes Cyan für "Tech" & Highlights */
--color-accent-warning: #ff9f1c;      /* Orange für Risiko/Warnung */
--color-accent-danger: #ff3b5c;       /* Rot für hohes Audit Risk / Game Over */
--color-accent-success: #00d68f;      /* Grün für Profit / Board Confidence */
--color-border: #2a303d;
```

**Typografie:**
- Headlines: Inter / System Sans Bold, 24-32px
- Body: Inter / System Sans Regular, 14-16px
- Data/Numbers: Monospace (z.B. JetBrains Mono oder System Mono) für Profit-Zahlen, Formeln – signalisiert "präzise, aber manipulierbar"
- Alle Texte: Gute Lesbarkeit auf Mobile (mind. 16px Body auf Touch-Geräten)

**Komponenten-Styles (Beispiele):**
- Buttons: Abgerundet (4-6px), klare States (hover: leichter Glow in Accent-Farbe, active: leichte Press-Animation, disabled: 50% opacity + Cursor not-allowed).
- Cards: Leichte Elevation (box-shadow), Border bei Hover.
- Gauges/Progress: Hintergrund grau, Fill in passender Farbe. Bei > Schwellenwert (z.B. Audit Risk >50) → Danger-Color + leichte Pulse-Animation.
- Modals: Dunkles Overlay (rgba(0,0,0,0.85)), zentriert, max-width 640px auf Desktop, full-width on Mobile with Safe-Area.

**Animation & Micro-Interactions (Delightful & Subtil):**
- Dauer: 150-250ms für die meisten (schnell, corporate).
- Easing: ease-out für die meisten, ease-in-out für Modals.
- Was animiert wird: 
  - HUD Metriken bei Änderung (Count-up Animation für Credits + kurzer Color-Flash).
  - StarMap: Smooth Zoom/Pan with requestAnimationFrame.
  - Button Clicks: Scale 0.98 + Glow.
  - Risk-Gauges: Smooth Fill + bei Danger Zone leichte "Heartbeat"-Pulse.
- Keine übertriebenen Partikel oder Screen-Shakes – der Sarkasmus kommt aus den Texten, nicht aus Effekten.

**Icon-Style:** 
Einfache, klare Line-Icons (ähnlich Heroicons oder Tabler) in der Accent-Farbe. Für Schiffe/Planeten: Minimalistische Vektoren oder einfache SVGs. Keine fotorealistischen Bilder außer in Training Modules (dort sind illustrative Diagramme erlaubt).

---

#### 3.10.7 StarMap Technical & Visual Specification (NEU in v2.0)

**Technische Entscheidung:** 
**Canvas** (mit 2D Context) as primary choice for performance with many planets + routes + zoom/pan. SVG only for very simple fallbacks or static elements. Reason: Better performance with interactions, easier hit-detection, better control over rendering loop.

**Visuelle Regeln:**
- Hintergrund: Subtiler Sternenfeld (einfache weiße Punkte mit unterschiedlicher Opacity + sehr leichte Parallax bei Pan – optional).
- Planeten: Kreise mit Radius je nach `base_market_size` (klein bis groß). Farbe abhängig von Government Type oder Stability (z.B. Corporatocracy = kühles Blau, Anarchy = aggressives Orange). Leichter Glow bei aktiven Routen oder hoher Fraktions-Präsenz.
- Planet-Label: Immer lesbar (Text mit Hintergrund oder Outline). Auf Mobile ggf. nur bei Tap sichtbar.
- Aktive Routen: Linien zwischen Waypoints. Bei Multi-Waypoint: durchgezogene Linie mit Pfeilrichtung (Loop). Farbe codiert Profit/Risiko (Grün = gut, Orange = mittel, Rot = riskant). Dicke proportional zu Anzahl Schiffe auf Route.
- Idle Schiffe / Hangar: Kleine Icons oder Markierungen auf dem Heimatplaneten (falls implementiert) oder separater Layer.
- Auswahl/Highlight: Pulsierender Ring oder Glow um ausgewählten Planeten. Kontextmenü erscheint als kleines Panel oder Tooltip (nicht native Browser-Contextmenu).

**Interaktions-Modell:**
- Desktop: Mouse Pan (Drag), Wheel Zoom, Click = Select Planet → öffnet Side-Panel oder Context-Menu with Actions.
- Mobile/Tablet: Touch Pan, Pinch-to-Zoom, Tap = Select, Long-Press = Context Actions.
- Keyboard: Tab durch Planeten (wenn fokussierbar gemacht), Enter = Select, Pfeiltasten für Pan (optional).
- Keine Drag-and-Drop für Waypoints auf der Karte (zu fehleranfällig) – stattdessen im Route Planner Formular.

**Performance & Rendering:**
- requestAnimationFrame Loop nur bei aktiver Interaktion (Pan/Zoom) oder bei State-Änderungen.
- Culling: Nur Planeten im aktuellen Viewport rendern.
- Level of Detail: Bei starker Zoom-Out → vereinfachte Darstellung (weniger Details, nur große Planeten).
- Max. 15 Planeten + 10-15 aktive Routen → sollte auf allen Zielgeräten flüssig laufen (60 FPS Ziel bei Interaktion).

**Zugänglichkeit auf der Karte:**
- Jeder Planet hat einen zugänglichen Button/Listeneintrag außerhalb der Karte als Alternative.
- Screenreader: Kurze Beschreibung "Planet Neo-Tokyo, 3 aktive Routen, hohe Korruption".

---

#### 3.10.8 User Flows & Phase Transitions (NEU in v2.0)

**Kritischer Flow 1: Neue Runde starten → Phase 1**
1. Spieler beendet vorherige Runde (Phase 3).
2. GameLoop führt executeRoutes(), verarbeitet Events, updated State.
3. UIManager rendert aktualisiertes Dashboard (Phase 1) mit neuen Metriken, neuen Events im Log, ggf. neuen Training Module Hinweis.
4. News-Ticker wird mit neuen Meldungen aktualisiert.
5. Spieler plant Routen, interagiert mit NPCs, etc.

**Kritischer Flow 2: Route planen (Multi-Waypoint + Embezzlement)**
1. Klick auf "Route planen" oder Planet → öffnet Route Planner Modal.
2. Spieler wählt Waypoints (kann mehrere hinzufügen, reorderbar).
3. Wählt 1-n Schiffe aus Hangar.
4. Stellt Embezzlement-Slider ein → Live-Update der Preview (Company Profit, Personal Gain, Audit Risk ↑, Erfolgschance).
5. Bei hohem Risiko: Bestätigungs-Dialog mit Text wie "Der Vorstand wird das sicherlich als 'effiziente Ressourcenallokation' verbuchen...".
6. Bestätigen → Route wird erstellt, Modal schließt, Dashboard updated sich partiell (neue Route in Liste + visuelle Linie auf StarMap).

**Kritischer Flow 3: Event in Phase 3**
1. Event triggert (z.B. aus Black Market oder NPC).
2. showEventModal öffnet sich mit Flavor-Text + Optionen.
3. Spieler wählt Option → EventEngine verarbeitet → Result-Toast + HUD Metriken updaten sich live + ggf. neuer Story Tag.
4. Spieler kann mehrere Events abarbeiten, dann "Runde beenden".

**Phase-Transition Visuals:**
- Sanfter Fade oder Slide zwischen Phasen (nicht abrupt).
- Phase-Indikator im HUD ändert Farbe oder Icon.
- Bei Übergang zu Phase 2: Kurze "Berechnung läuft..." Animation (zynischer Text: "ACME Intelligence analysiert Ihre kreative Buchhaltung...").

---

#### 3.10.9 Responsive, Mobile & Cross-Platform Strategy (NEU in v2.0)

**Ziel:** Das Spiel muss auf Phone, Tablet und Desktop **gleichermaßen spielbar und spaß** sein. Keine "Mobile Version light" – volle Feature-Parität wo sinnvoll, mit intelligenten Vereinfachungen.

**Breakpoints (Mobile First):**
- **Phone (< 480px):** Stark vereinfacht. StarMap full-width oben. Alle Panels als Bottom-Sheets oder Tabs. Floating Action Button für "Route planen". HUD als collapsible Top oder Bottom Bar. Touch-Targets mind. 44×44 px.
- **Tablet (480px – 1024px):** Hybrid. StarMap + 1-2 Panels nebeneinander möglich. Modals als große Cards.
- **Desktop (> 1024px):** Volles Multi-Panel Layout (StarMap dominant + Side Panels). Tastatur & Maus optimiert.

**Mobile-spezifische Anpassungen:**
- StarMap: Pinch-Zoom + Pan priorisiert. Tap-to-Select + Long-Press für Context Actions. Keine Hover-Only Infos.
- Formulare: Größere Inputs, native Date-Picker wo möglich, aber eigene Slider für Embezzlement (besser kontrollierbar).
- Modals: Auf Phone fast immer full-screen oder Bottom-Sheet with Swipe-to-Dismiss.
- Keine komplexen Drag-Operations auf Mobile (Route Planning über Listen + Buttons).
- Performance: Weniger gleichzeitige Animationen auf Low-End Devices (detect via `navigator.deviceMemory` oder einfach konservativ halten).

**Touch & Accessibility:**
- Alle Buttons und interaktiven Elemente haben mindestens 44×44 px Hit-Area (auch auf Desktop).
- Focus-Styles sichtbar (Outline oder Glow).
- ARIA-Labels auf allen dynamischen Inhalten (besonders HUD Metriken, News-Ticker as aria-live="polite").

---

#### 3.10.10 CSS, Styling & Performance Guidelines für Vanilla JS (NEU in v2.0)

**CSS-Strategie (verbindlich):**
- **Keine Frameworks** (kein Tailwind, Bootstrap etc. – reine Vanilla CSS + CSS Custom Properties).
- **Organisation:** Eine `styles/` Ordner mit:
  - `base.css` (Reset, Typography, Variables)
  - `components.css` (Buttons, Cards, Modals, Gauges, Forms)
  - `layout.css` (Grid, Flex, Responsive Utilities)
  - `starmap.css` (Canvas-spezifische Styles + Container)
  - `themes.css` (falls später mehrere Themes)
- **Naming:** BEM-ähnlich aber pragmatisch (`hud__metric`, `route-planner__preview`, `modal--event`).
- **Scope:** Styles sind komponentenspezifisch wo möglich (keine globalen Overrides nach Initialisierung).

**Performance-Richtlinien:**
- Partielle DOM-Updates bevorzugen: Statt `innerHTML = ...` auf ganzen Dashboard → nur betroffene Sub-Komponenten updaten (z.B. nur HUD Metriken via eigenem `updateMetrics()`).
- Schwere Berechnungen (z.B. Profit-Vorschau) im Web Worker oder zumindest nicht im Main Thread bei Interaktion.
- requestAnimationFrame strikt für StarMap und alle Animationen.
- Bilder (Training Modules): Lazy-Load + responsive `srcset` oder einfache `<img>` mit Object-fit.
- Memory: Keine Memory Leaks bei wiederholtem Öffnen/Schließen von Modals (Event Listener sauber entfernen).

**State-Management in UI:**
- `UIManager` hält **keinen persistenten State**. Es rendert immer aus den übergebenen `PhaseXState` Snapshots.
- Sub-Komponenten können temporären lokalen State haben (z.B. aktuelle Auswahl im Route Planner während des Modal offen ist), der bei Schließen verworfen wird.
- Bei State-Änderungen feuert GameLoop/UI Bus-Events, die zu re-renders führen.

---

#### 3.10.11 Keyboard Shortcuts, Accessibility & Delightful Feedback Patterns (NEU in v2.0)

**Keyboard Shortcuts (Desktop Power-User):**
- `R` → Route Planner öffnen
- `E` → Embezzlement-Slider fokussieren (falls global)
- `N` → Nächste Phase / Runde beenden (mit Confirmation bei offenen Risiken)
- `ESC` → Aktuelles Modal schließen
- `1/2/3` → Direkter Wechsel zu Phase 1/2/3 (wenn erlaubt)
- `?` → Zeigt Help/Keyboard Cheat Sheet (kleines Modal)
- Tab / Shift+Tab → Navigation durch fokussierbare Elemente (Planeten-Alternative, Buttons)
- Enter / Space → Aktiviert fokussiertes Element

**Accessibility Umsetzung (konkret):**
- Alle Modals: `role="dialog"`, `aria-modal="true"`, Focus Trap (einfacher JS-Helper), `aria-labelledby`.
- Dynamische Inhalte (News-Ticker, HUD Metriken, Event Results): `aria-live="polite"` oder `assertive` bei kritischen Changes.
- Gauges: `role="progressbar"` + `aria-valuenow`, `aria-valuemin`, `aria-valuemax` + Text-Alternative.
- Farben: Nie alleinige Informationsquelle (immer Text + Icon + Farbe).
- Screenreader-Tests: Mindestens mit VoiceOver (iOS) und NVDA (Windows) validieren.
- Ziel: WCAG 2.2 AA für alle interaktiven Flows.

**Delightful Feedback Patterns (machen das Spiel spaß):** 
- **Count-up Animation** für Credits & Wealth bei Profit (mit leicht übertriebener Dauer für Befriedigung).
- **Color Flash + Scale** bei positiven/negativen Metrik-Änderungen (grün für Profit, rot für Risk).
- **Toast Stack** mit unterschiedlichen Typen + Icon (Warning-Toasts bleiben länger sichtbar).
- **"Corporate Flavor" in Feedback:** Jeder Toast und jede Bestätigung hat einen kurzen, zynischen Einzeiler (aus `flavor_text.json` oder UI-Config).
- **Satisfying "Klick"** bei Button-Actions (subtiler Audio-Feedback optional, falls Sound später kommt – ansonsten visuelle Bestätigung).
- Bei erfolgreichem Black Market Deal oder hohem Profit: Kurze, aber spürbare "Erfolgspulse" auf relevanten HUD-Elementen.
- **Secret Knowledge Thrill (NEU in v2.2 für v2.1-Mechaniken)**: Wenn persönliche/secret News erscheinen oder eine Affäre erfolgreich gestartet wird → leiser visueller Pulse + leicht andere Farbgebung (nicht laut, sondern "intim"). Der Spieler soll spüren, dass er etwas Illegales/Geheimes weiß, während die offizielle Welt weiterläuft. Perfekt für das neue dunkle Tone.

---

### 3.11 Onboarding & Progressive Disclosure (aktualisiert in v2.0)

**Zweck:** Spieler schrittweise und ohne Überforderung an die komplexen Systeme heranführen, während der zynische, korporative Ton des Spiels erhalten bleibt.

#### 3.11.1 Design-Philosophie (Hybrid-Ansatz)

Das Onboarding kombiniert zwei Ansätze:

- **Progressive Disclosure** (Meilensteine): Neue Mechaniken werden nach bestimmten Runden oder Bedingungen freigeschaltet.
- **Corporate Training Modules**: Freischaltungen werden narrativ als interne Firmenschulungen verpackt. Diese Module können **mehrere Seiten** haben und **Bilder** enthalten.

Zusätzlich gibt es einen **"Senior Modus"**, mit dem der Spieler das Spiel von Anfang an mit allen Features freigeschaltet starten kann.

**Grundprinzipien:**
- Kein klassisches lineares Tutorial.
- Alles ist **Config-Driven** (`config/onboarding.json` + `config/training_modules.json`).
- Die UI rendert nur, was der `GameState` vorgibt.
- Texte sind zynisch-unterhaltsam und klingen wie interne Firmenkommunikation.
- Die Onboarding-Logik muss ohne UI testbar sein.

#### 3.11.2 Senior Modus

Beim Spielstart (oder in den Einstellungen) kann der Spieler den **Senior Modus** aktivieren.

**Effekte:**
- Alle Features sind von Runde 1 an freigeschaltet.
- Keine Training Modules erscheinen automatisch.
- Der Spieler kann trotzdem manuell auf verpasste Module zugreifen (über ein Archiv).
- Wird für erfahrene Spieler oder zum Testen empfohlen.

Dieser Modus wird im `GameState` als `seniorMode: boolean` gespeichert.

#### 3.11.3 Corporate Training Modules

Wenn ein neues Feature freigeschaltet wird, erscheint ein **Corporate Training Module** (Firmenschulung).

**Eigenschaften:**
- Kann **mehrere Seiten** haben (mit "Weiter"-Button).
- Kann **Bilder** enthalten (z. B. Diagramm "Wie man mehrere Schiffe auf einer Route einsetzt").
- Wird im zynischen Firmen-Ton geschrieben (z. B. "Willkommen zum Pflichtmodul 47-B: 'Synergieeffekte durch Multi-Asset-Logistik'").
- Der Spieler muss das Modul nicht sofort lesen – es kann später im Archiv erneut aufgerufen werden.
- Nach Abschluss wird das Feature dauerhaft freigeschaltet.
- **NEU in v2.1:** Training Modules dürfen leichte erwachsene Themen (Verführung, Affären, moralische Grauzonen) enthalten, solange der zynisch-korporative Ton und die Corporate-Satire erhalten bleiben.

**Beispiel-Modul-Struktur** (in `config/training_modules.json`):

```json
{
  "module_multi_ship_routes": {
    "title": "Pflichtschulung 47-B: Synergieeffekte durch Multi-Asset-Logistik",
    "pages": [
      {
        "text": "Sehr geehrte Führungskraft,\n\nab sofort können Sie mehrere Schiffe auf einer Route einsetzen. Dies erhöht den Profit, birgt jedoch auch Risiken.",
        "image": "assets/training/multi_ship_01.png"
      },
      {
        "text": "Beachten Sie: Je mehr Schiffe auf einer Route sind, desto höher ist der Multiplikator – aber auch die Aufmerksamkeit der Behörden.",
        "image": null
      }
    ],
    "unlock_condition": {
      "type": "round_reached",
      "value": 5
    }
  }
}
```

#### 3.11.4 Technische Umsetzung (erweitert in v2.0)

- Der `OnboardingManager` prüft nach jeder Runde (oder nach bestimmten Events), ob neue Meilensteine erreicht wurden und markiert das Training Module als "pending" im `GameState`.
- Die UI (UIManager + ContextualHelpManager / ModalManager) zeigt das Training Module **beim nächsten Phasenwechsel oder explizit auf Spieler-Wunsch** als **zentriertes Multi-Page Modal** an.
  - Struktur des Modals: Header mit zynischem Titel + Fortschritts-Dots (Seite X von Y). Content-Bereich: Text (gut lesbar, mit Absätzen) + optionales Bild (responsive, max-height begrenzt, mit Fallback "Diagramm wird geladen..."). Footer: "Weiter" Button (deaktiviert am Ende) + "Später lesen (Archiv)" + "Dieses Modul als gelesen markieren".
  - Bild-Handling: Einfache `<img>` mit `loading="lazy"`. Bilder liegen in `assets/training/`. Bei fehlendem Bild wird der Text-Bereich größer.
  - Navigation: Keyboard (Pfeile + Enter) + Touch-Swipe auf Mobile unterstützt.
- Das Modal **pausiert nicht** das Spiel komplett (Spieler kann es minimieren oder später öffnen), aber es ist prominent und blockiert nicht-kritische Interaktionen.
- Fortschritt (`unlockedFeatures`, `completedTrainingModules`, `seenHelps`) wird im `GameState` gespeichert und persistiert.
- Der `OnboardingManager` feuert Events wie `onboarding:featureUnlocked` und `onboarding:trainingModuleAvailable`. UI hört darauf und ruft `highlightFirstTimeFeature()` oder `showTrainingModule()` auf.
- **Archiv-Zugriff:** Im Hauptmenü oder über ein "?"-Icon im HUD gibt es einen "Corporate Training Archiv"-Bereich, in dem alle bereits gesehenen oder verpassten Module erneut geöffnet werden können (auch im Senior Modus).

**UI-spezifische Anforderungen an Training Modules:**
- Texte müssen dynamisch skalieren und gut auf Mobile lesbar sein (keine festen Pixel-Höhen).
- Bilder sind illustrative Diagramme oder Mockups (keine Fotos). Sie unterstützen den Lerninhalt, ohne den zynischen Ton zu brechen.
- Nach Abschluss eines Moduls: Kurzer Toast "Schulung abgeschlossen. Der Vorstand ist stolz auf Ihre Weiterbildung." + visuelles Highlight des neu freigeschalteten Features (z.B. neuer Tab oder Button leuchtet kurz auf).

#### 3.11.5 Config-Struktur

Meilensteine und Training Modules leben in:
- `config/onboarding.json` → Definition der Meilensteine und welche Features sie freischalten.
- `config/training_modules.json` → Die eigentlichen mehrseitigen Schulungsmodule mit Text und Bildern.

Der `OnboardingManager` liest beide Configs und steuert den Freischaltungs- und Anzeigeprozess.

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

---

*Pflichtenheft erstellt für ACME Interstellar Logistics – "Wir dokumentieren, damit andere unser Chaos verstehen können."*

---

## Anhang C: Wichtige v1.2-Erweiterungen (TradeRoute, Profit-Logik, Demo-Events, FactionManager)

### TradeRoute-Modell (neu in v1.2)
```javascript
class TradeRoute {
  get id() {}
  get waypoints() {}           // string[] – kann dynamisch verändert werden
  get assignedShipIds() {}     // string[]
  get status() {}              // 'active' | 'paused' | 'recalled'
  get shipsOnRouteCount() {}
  get totalMilitaryPowerOnRoute() {}
}
```

### `executeAllRoutes()` – Detaillierte Ablauflogik (pro Runde) [v1.2]

Diese Methode wird **einmal pro Runde** am Anfang von `endPhase3()` aufgerufen. Sie ist das Herzstück des Handels-Systems.

**Überblick**
- Jede aktive `TradeRoute` wird verarbeitet.
- Jedes Schiff auf einer Route wird **einzeln** bewegt.
- Profit wird **pro Schiff pro Segment** berechnet (empfohlen).
- Idle- und Age-Tracking laufen parallel dazu.
- Die Berechnung nutzt ausschließlich Werte aus `balance.json → profit`.

**Detaillierter Ablauf**

1. **Für jede aktive TradeRoute**
   - Hole alle zugewiesenen Schiffe (`assignedShipIds`)
   - Aktualisiere `shipsOnRouteCount` und `totalMilitaryPowerOnRoute` (wichtig für Event-Conditions)

2. **Für jedes Schiff auf der Route**
   - Bestimme den nächsten Waypoint
   - Erhöhe `travelProgress` des Schiffs um `ship.speed`
   - Wenn `travelProgress >= Distanz zum nächsten Waypoint`:
     - Schiff erreicht den nächsten Waypoint
     - `travelProgress = 0`
     - **Profit für dieses Segment berechnen** (siehe Punkt 3)
     - Weiter zum nächsten Waypoint
     - Falls letzter Waypoint erreicht → Loop zurück zum ersten Waypoint

3. **Profit-Berechnung pro Schiff pro Segment**
   - Wenn `balance.profit.use_custom_formula === true`, wird die Formel aus `balance.profit.formula` mit dem `FormulaEvaluator` ausgewertet.
   - Ansonsten wird die Standard-Logik mit den einzelnen Parametern aus `balance.json → profit` angewendet (wie in Stufe 1 beschrieben).
   - Verfügbare Variablen im Context: `base_profit`, `distance`, `cargo_capacity`, `ships_on_route`, `maturity_bonus`, `embezzlement_percent`, `planet_market_size`, `ship_speed`, `route_active_rounds` u.v.m.
   - Der berechnete `final_segment_profit` wird der **Firma** gutgeschrieben.
   - Der persönliche Anteil (durch Embezzlement) geht auf `player.wealth`.
   - Audit-Risiko wird entsprechend erhöht.

4. **Alternative Berechnung (`calculation_mode = "per_full_cycle"`)**
   - Profit wird nur einmal pro kompletter Runde durch alle Waypoints berechnet (weniger granular). Der Kunde kann hier ebenfalls eine eigene Formel hinterlegen.

5. **Globale Updates nach Verarbeitung aller Routen**
   - Alle Schiffe ohne aktive Route (`currentRouteId === null`) → `idleRounds + 1`
   - Alle Schiffe mit aktiver Route → `idleRounds = 0`
   - `age` jedes Schiffs um 1 erhöhen
   - Wartungskosten abziehen (mit Idle-Penalty aus `idle_and_risk_penalties`, falls das Schiff idle ist)

**Wichtige Hinweise**
- Ein Schiff kann immer nur auf **einer** Route gleichzeitig sein.
- Die Profit-Berechnung ist bewusst komplett über `balance.json` konfigurierbar, damit der Kunde selbst balancieren kann.
- Edge-Cases (0 Schiffe auf Route, sehr lange Distanzen, negative Werte etc.) müssen in der Implementierung abgefangen werden.

### Demo-Events (10 starke Beispiele)
Die 10 Demo-Events aus v1.1 (idle revolt, pirate raid, old ship breakdown, hangar overload, long-running route bonus, high military scandal, embezzlement temptation, new ship offer, massive idle crisis etc.) sind in der separaten v1.1-Datei dokumentiert und können hier übernommen werden.

### FactionManager + Tracker (neu in v1.2)
Siehe die detaillierte Beschreibung in der v1.1-Zusammenfassung (GameState-Erweiterung + viele Event-Conditions).

---

### Test-Szenarien (v1.6)

Um die neuen komplexen Systeme abzusichern, werden folgende Test-Szenarien empfohlen:

**1. Black Market Flow Test**
- Spieler plant Route mit Ziel "Schwarzmarkt"
- Route wird in Phase 2 ausgeführt
- Korrekte Formel wird angewendet
- Metriken (`blackmarket_deals_withXXfaction`) werden erhöht
- Story Tag wird bei Bedarf gesetzt
- Event in Phase 3 triggert korrekt

**2. Story Tag + Event Test**
- Event setzt Story Tag "yakuza_warning_ignored"
- 6 Runden später triggert ein Folge-Event, das das Alter des Tags prüft
- Korrekte Effekte werden angewendet

**3. executeAllRoutes mit verschiedenen Zielen**
- Eine Route mit Ziel "Planet"
- Eine Route mit Ziel "spezifische Fraktion"
- Eine Route mit Ziel "Schwarzmarkt"
- Alle drei verwenden unterschiedliche Formeln und produzieren unterschiedliche Ergebnisse

**4. Save/Load Roundtrip**
- Komplexer Spielstand mit mehreren aktiven Routen, Story Tags, Black Market Metriken und RNG-State
- Speichern → Neustart → Laden
- Alle Werte (inkl. RNG-State) müssen identisch sein

Diese Szenarien sollten als Basis für die Test-Suite dienen.

---

**Hinweis:** v1.6 ist die finale konsolidierte Version mit allen abgeschlossenen Systemen (Black Market, Story Tags, Karrierewege, Formula System, Onboarding).

---

### 3.13 Karrierewege (Starting Paths) – neu in v1.4

#### Überblick
Um den Spielern unterschiedliche Einstiege ins Spiel zu ermöglichen, wird ein System aus **Karrierewegen** (Starting Paths) eingeführt. Dies ist eine Kombination aus flexibler Config-Steuerung und narrativen Elementen.

Jeder Karriereweg definiert ein vollständiges Start-Setup und kann von Game Designern leicht angepasst oder erweitert werden.

#### Ziele des Systems
- Mehrere unterschiedliche Start-Erfahrungen ermöglichen
- Hohe Flexibilität für Game Designer durch Config
- Gute Unterstützung des **Senior Modus**
- Narrative Einbettung durch Beschreibungen der Wege

#### Config-Struktur

Die Karrierewege werden in der Datei `config/starting_paths.json` definiert.

**Beispiel:**

```json
{
  "paths": [
    {
      "id": "fast_climber",
      "name": "Der Schnelle Aufsteiger",
      "description": "Frisch befordert und hungrig nach schnellen Ergebnissen. Egal wie diese aussehen.",
      "starting_capital": 920000,
      "starting_ships": ["rusty_freighter"],
      "starting_routes": [],
      "faction_relations": {},
      "unlocked_features": [],
      "blackmarket_access": false
    },
    {
      "id": "old_hand",
      "name": "Der Alte Hase",
      "description": "Man hat schon einiges gesehen – und noch mehr übersehen. Bessere Kontakte, aber auch mehr Skepsis.",
      "starting_capital": 620000,
      "starting_ships": ["rusty_freighter", "rusty_freighter"],
      "starting_routes": [],
      "faction_relations": {
        "yakuza_neo_tokyo": 50
      },
      "unlocked_features": ["black_market"],
      "blackmarket_access": true,
      "initial_story_tags": ["old_contacts_yakuza", "past_rumor_affair"]   // NEU in v2.1 – narrative Starting Points (werden als Story Tags gesetzt)
    }
  ]
}
```

#### Senior Modus Integration

**Empfohlene konkrete Beispiel-Karrierewege (v1.6)**

Für den ersten Release empfehlen wir folgende drei Karrierewege (können vom Kunden angepasst werden):

| Karriereweg              | Startkapital | Schiffe                  | Fraktions-Beziehung     | Besonderheit                     | Schwierigkeit |
|--------------------------|--------------|--------------------------|-------------------------|----------------------------------|---------------|
| **Der Schnelle Aufsteiger** | 920.000     | 1× Rusty Freighter      | Neutral                 | Hohes Startkapital, hoher Druck | Mittel        |
| **Der Alte Hase**        | 620.000     | 2× Rusty Freighter      | +50 zu einer Fraktion   | Früher Black Market Zugang      | Leicht-Mittel |
| **Der Risikofreudige**   | 480.000     | 1× Rusty Freighter      | Neutral                 | Früher Zugang zu riskanten Deals | Schwer        |

Diese drei Wege decken unterschiedliche Spielstile ab und sind gut balancierbar.

#### Senior Modus Integration

Jeder Karriereweg kann optional einen `senior_mode_override` Block enthalten:

```json
"senior_mode_override": {
  "starting_capital": 1450000,
  "starting_ships": ["rusty_freighter", "corporate_hauler"],
  "unlocked_features": ["black_market", "multi_ship_routes"]
}
```

Wenn der Senior Modus aktiv ist, werden diese Werte anstelle der normalen Werte des gewählten Weges verwendet.

#### Technische Anforderungen an die Implementierung

- Beim Spielstart wird der gewählte Karriereweg aus der Config geladen.
- Die Werte werden in `GameState` geschrieben (`ownedShips`, `factionRelations`, `unlockedFeatures`, `blackmarket_access` etc.).
- Der `OnboardingManager` prüft beim Start, welche Features bereits freigeschaltet sind und markiert entsprechende Training Modules als abgeschlossen.
- Es muss eine klare, gut dokumentierte Schnittstelle geben, über die neue Karrierewege hinzugefügt werden können (vorzugsweise nur über Config, ohne Code-Änderungen).
- Der Code sollte robust gegen fehlende oder ungültige Werte in der Config sein (mit sinnvollen Defaults).

#### Dokumentations-Empfehlung für Game Designer

Da der Kunde ein Team von Game Designern ist, sollte die Config-Datei `config/starting_paths.json` gut kommentiert sein. Zusätzlich wird empfohlen, eine kurze interne Dokumentation zu erstellen, die erklärt:
- Welche Felder verfügbar sind
- Wie sich der Senior Modus verhält
- Wie neue Wege hinzugefügt werden

Dies stellt sicher, dass Game Designer eigenständig neue Karrierewege erstellen und balancieren können.

#### Zukünftige Erweiterungsmöglichkeiten

- Karrierewege könnten später auch unterschiedliche Start-Events oder spezielle Starting Quests haben.
- Es wäre möglich, Karrierewege an bestimmte Achievements oder vorherige Spielstände zu koppeln (für zukünftige Features).

---

## Anhang D: Implementation Notes für Programming & Game Design Teams (NEU in v2.0)

**Für das Programming-Team (Vanilla JS Fokus):**
- **State-Management:** Halte `UIManager` und Sub-Komponenten strikt stateless bezüglich persistenter Daten. Alle Render-Methoden erhalten vollständige Snapshots (`Phase1State` etc.). Lokaler temporärer State nur innerhalb offener Modals (z.B. aktuelle Waypoint-Auswahl).
- **EventBus Nutzung:** Alle UI → Game Kommunikation läuft **ausschließlich** über `ui:*` Events. Keine direkten Methodenaufrufe. Das macht Testing und Entkopplung einfach.
- **Performance Hotspots:** StarMap Rendering-Loop und HUD-Updates bei jeder Runde. Nutze `requestAnimationFrame` + Dirty-Checking (nur rendern wenn sich relevante Daten geändert haben).
- **Testing:** 
  - Unit-Tests für Sub-Komponenten mit @testing-library/dom + user-event (simuliere Klicks, Slider, etc.).
  - Integration-Tests für kritische Flows (Route Planning End-to-End, Event Modal + Option Chosen).
  - Manuelle Tests auf echten Devices (iPhone, iPad, Android Tablet, Desktop Chrome/Firefox) für Touch + Performance.
- **Ordnerstruktur Empfehlung für src/ui/:**
  ```
  src/ui/
  ├── UIManager.js
  ├── components/
  │   ├── StarMapComponent.js
  │   ├── RouteFormComponent.js
  │   ├── NPCPanelComponent.js
  │   ├── ModalManager.js
  │   ├── ToastManager.js
  │   └── ContextualHelpManager.js
  ├── styles/
  │   ├── base.css
  │   ├── components.css
  │   ├── layout.css
  │   └── starmap.css
  └── utils/
      ├── domHelpers.js
      └── accessibility.js
  ```
- **Vanilla JS Patterns:** Verwende Klassen für Komponenten mit `constructor`, `render()`, `destroy()` (für sauberes Cleanup). Event-Listener immer mit `addEventListener` und sauberem `removeEventListener` in `destroy()`.

**Für das Game Design Team:**
- **Balancing Support durch UI:** Die Live-Vorschau im Route Planner (Profit vs. Risk) ist das wichtigste Tool für euch. Testet intensiv, ob Spieler die Konsequenzen ihrer Embezzlement-Entscheidungen sofort verstehen. Passt die Texte in `flavor_text.json` und die Preview-Labels an, bis das Risiko-Reward-Gefühl stimmt.
- **Narrative Integration:** Jeder Toast, jede Bestätigung und jedes Training Module muss den zynischen Ton halten. Schreibt die Texte so, als wären sie echte interne ACME-Dokumente. Das ist ein großer Teil des Spielspaßes.
- **Onboarding & Senior Modus:** Testet beide Spielertypen. Der Senior Modus darf nicht "zu leicht" wirken – die höheren Startwerte müssen durch anspruchsvollere spätere Events ausgeglichen werden.
- **Mobile Playability:** Plant die Experience so, dass kurze Sessions auf dem Handy Spaß machen (z.B. eine Runde in 5-10 Minuten). Vermeidet zu viele Klicks für häufige Aktionen auf Mobile.
- **Delight vs. Frust:** Die "Delightful Feedback Patterns" (Count-up, Color Flashes, zynische Toasts) sind bewusst eingebaut, um den oft frustrierenden Management-Sim-Aspekt (hohes Risiko, mögliche Game Overs) auszugleichen. Nutzt das bei der Balancing-Iteration.

**Offene Punkte / Entscheidungen, die noch diskutiert werden sollten (Stand v2.0 Draft):**
- Sound Design (minimale SFX für Klicks, Erfolge, Warnungen)? → Späterer Scope.
- Ob die StarMap Canvas oder eine Hybrid-Lösung (Canvas + DOM-Overlays für Labels) wird – je nach Prototyping-Ergebnis.
- Exakte Anzahl und genaue Texte der Demo-Events + Training Modules (Game Design Aufgabe).
- Ob ein globaler Embezzlement-Slider im HUD sinnvoll ist oder nur pro-Route.

**Status v2.4 (Final):** 
Das Pflichtenheft ist nun **vollständig konsolidiert und bereit zur Implementierung**. Alle offenen Punkte aus dem Programming-Review sind mit klaren, formel- und eventbasierten Entscheidungen gelöst. Das Dokument bleibt treu zur Vision eines dunklen, zynischen Corporate-Satire-Spiels mit erotischen und persönlichen Mechaniken.

Nächster Schritt: Übergabe an Programming & UI Design zur finalen technischen Review und Start der Implementierung. Danach kann Game Design mit dem Ausarbeiten der konkreten Config-Inhalte (Planeten, Events, Flavor-Texte, Euphemismen etc.) beginnen.

