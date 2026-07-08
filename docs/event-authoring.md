# ACME Interstellar Logistics – Event Authoring Guide für Designer & Narrative Autoren

**Version:** 1.1  
**Zielgruppe:** Game Designer, Narrative Autoren, Content-Ersteller (keine Programmierkenntnisse nötig).

Dieses Dokument ergänzt `CONFIG_GUIDE.md` und `GUIDELINES_FOR_NARRATIVE_AUTHOR.md`. Es zeigt **konkret**, wie du neue Events selbstständig erstellst.

---

## 1. Wo Events leben

Alle Events liegen in `config/events/core/global_events.json` (und Templates in `templates.json`).

**Struktur** (vereinfacht):
```json
{
  "entries": [
    {
      "id": "unique_event_id",
      "title": "Kurzer, prägnanter Titel",
      "flavor_text": "Flavor-Text (corporate doublespeak!)",
      "trigger_conditions": { ... },
      "options": [ ... ]
    }
  ]
}
```

---

## 2. Wichtige Konzepte erklärt

### trigger_conditions
Bedingungen, wann das Event erscheint. Kombinierbar (AND).

**Häufige Beispiele**:
- `"corruption_score_min": 30`
- `"blackmarket_deals_with_faction_min": {"faction_id": "yakuza", "value": 50}`
- `"story_tag_exists": "affair_with_yakuza_boss"`
- `"round_min": 5`
- Neue für Tutorial: `"round_max": 3`, `"story_tag_not_exists": "tutorial_completed"`, `"has_unlocked_feature": "embezzlement_slider"` (erweiterbar im EventEngine)

### options[]
Jede Option hat:
- `text` / `label`: Player-sichtbarer Button-Text
- `costs`: z.B. `{"capital": -2000}`
- `effects`: z.B. `{"corruption_score": 15, "story_tags": ["new_tag"]}`  (Hinweis: Im Code oft `set_story_tag` oder Array)
- Optional: `risk_roll` mit `success_chance`, `success_effects`, `failure_effects`
- Optional: `requirements` für Sichtbarkeit der Option

### Story Tags
Dein mächtigstes Tool für fortlaufende Geschichten und **Tutorial-Progression**. Setze/checke sie frei. Beispiel für Tutorial: `tutorial_step_01_done`, `first_blackmarket_experience`.

---

## 3. Copy-Paste-Templates

**Einfaches Standard-Event**:
```json
{
  "id": "example_standard_deal",
      "title": "Verlockendes Black-Market-Angebot",
  "flavor_text": "Ein diskreter Kontakt bietet Ressourcenoptimierung an...",
  "trigger_conditions": {
    "corruption_score_min": 20,
    "round_min": 3
  },
  "options": [
    {
      "id": "decline",
      "label": "Ablehnen – Compliance zuerst",
      "costs": {},
      "effects": {"board_confidence": 5}
    },
    {
      "id": "accept",
      "label": "Zusagen – Effizienzsteigerung",
      "costs": {"company_capital": -2000},
      "effects": {"corruption_score": 15, "set_story_tag": "blackmarket_high_risk_deal"},
      "risk_roll": {
        "success_chance": 70,
        "success_effects": {"company_capital": 10000},
        "failure_effects": {"audit_risk": 20}
      }
    }
  ]
}
```

**Komplexeres Event mit Risk & Story Tags**:
```json
{
  "id": "yakuza_affair_escalation",
  "title": "Diskrete Synergie mit dem Kontakt",
  "flavor_text": "Die persönliche Abstimmung mit dem Yakuza-Repräsentanten wird intensiver...",
  "trigger_conditions": {
    "story_tag_exists": "affair_with_yakuza_boss",
    "loyalty_to_npc_min": 40
  },
  "options": [
    {
      "id": "end_professional",
      "label": "Professionell beenden",
      "effects": {"set_story_tag": "yakuza_warning_ignored"}
    }
  ]
}
```

---

## 4. Tutorial-Events & Onboarding-Integration (NEU in v1.1)

Das Event-System ist perfekt für **Tutorial-Design** geeignet, weil es narrative Führung, Erklärungen und Mechanik-Lernen nahtlos mit der Spielwelt verbindet.

### Events OHNE spezielle Tutorial-Eigenschaften
- Normale Events wie oben.
- Werden über `trigger_conditions` (round_min/max, story_tags, thresholds) gesteuert.
- Ideal für organische Einführung: Ein Event triggert natürlich in Runde 1-2 und lehrt durch Konsequenzen.

### Events MIT Tutorial-Eigenschaften (empfohlene Erweiterung)
Füge optionale Felder hinzu, um Events für das Onboarding zu optimieren. Der `EventEngine` und `OnboardingManager` können diese later leicht auswerten (oder per `category: "tutorial"` filtern).

**Vorgeschlagene Struktur für Tutorial-Events:**
```json
{
  "id": "tutorial_01_welcome_to_acme",
  "title": "Willkommen bei ACME Interstellar Logistics, Executive",
  "category": "tutorial",
  "severity": "low",
  "flavor_text": "Sehr geehrter neuer Executive...",
  "trigger_conditions": {
    "round_min": 1,
    "round_max": 1,
    "story_tag_not_exists": "tutorial_completed"
  },
  "tutorial_properties": {
    "priority": 100,
    "forced": true,
    "shows_training_module": "module_embezzlement_basics",
    "unlocks_feature": "embezzlement_slider",
    "completion_tag": "tutorial_step_01_done",
    "skip_in_senior_mode": true
  },
  "options": [
    {
      "id": "understand",
      "label": "Ich verstehe die 'Effizienzsteigerung' (weiter)",
      "effects": {
        "set_story_tag": "tutorial_step_01_done",
        "board_confidence": 5
      },
      "flavor_result": "Ausgezeichnet. Der Vorstand erwartet Initiative."
    },
    {
      "id": "ask_more",
      "label": "Mehr über die Risiken erfahren",
      "effects": {
        "set_story_tag": "tutorial_step_01_done"
      },
      "flavor_result": "Klug. Wissen ist Macht – und manchmal ein gutes Alibi."
    }
  ]
}
```

**Bedeutung der tutorial_properties:**
- `priority`: Höher = wird vor normalen Events priorisiert (UI zeigt es zuerst).
- `forced`: Event erscheint garantiert, auch wenn normalerweise nicht triggert.
- `shows_training_module`: ID aus training_modules.json – wird automatisch nach Event gezeigt.
- `unlocks_feature`: Feature wird freigeschaltet (wie in onboarding.json).
- `completion_tag`: Setzt Story-Tag bei Abschluss einer Tutorial-Phase.
- `skip_in_senior_mode`: Wird bei `?senior=true` oder senior_path ignoriert.

**Wie man solche Events erstellt:**
1. Event in `global_events.json` unter `entries` hinzufügen (am besten am Anfang für early-game).
2. `category: "tutorial"` oder `tutorial_properties` Objekt verwenden.
3. Trigger so eng wie möglich halten (round_min/max + story_tag_not_exists "tutorial_completed").
4. Optionen sollten **erklärend** sein und immer einen positiven oder lehrreichen Effekt haben.
5. Am Ende der Kette ein Event mit `set_story_tag: "tutorial_completed"` und `effects` die normale Spielbalance wiederherstellt.
6. Testen mit normalem Start und `?senior=true`.

**Integration mit bestehendem Onboarding:**
- Kombiniere mit `onboarding.json` Milestones (z.B. unlock_after_round + training_module_id).
- Ein Tutorial-Event kann `immediate_effects` oder Option-Effects haben, die `pendingTrainingModule` triggern.
- Der `OnboardingManager` feuert bereits `onboarding:featureUnlocked` Events – du kannst in der UI darauf hören und Events priorisieren.

**Best Practice für Tutorial-Events:**
- Maximal 1-2 pro Runde in den ersten 4 Runden.
- Jede Option sollte **eine klare Lektion** vermitteln (Risiko vs. Reward, Company vs. Personal Gain).
- Nutze den zynischen Corporate-Ton konsequent – das ist der USP des Spiels.
- Nach Tutorial-Kette: Normale Events übernehmen nahtlos.

---

## 5. Best Practices
- Immer **2–4 Optionen** mit klarem Risk/Reward-Profil.
- **Corporate Euphemisms** konsequent nutzen (siehe `flavor_text.json`).
- Events **modular** halten – Story Tags für Vernetzung nutzen.
- Nach Hinzufügen: Spiel im **Senior-Modus** (`?senior=true`) testen.
- Trigger-Conditions sparsam, aber präzise einsetzen, um Balance nicht zu stören.

## 6. Neue Templates hinzufügen
Erweitere `config/events/core/templates.json` analog zu bestehenden Einträgen. Der `EventRegistry` lädt sie automatisch.

## 7. Häufige Use-Cases
- **Black Market Deals**: Hoher Profit, Audit-Risiko.
- **Personal Scandal**: Affären mit Risk-Rolls.
- **Faction Escalation**: Story-Tag-Ketten.
- **Tutorial / Onboarding**: Geführte erste Entscheidungen mit Erklärungen.

**Fertig!** Du kannst jetzt ohne Entwickler-Hilfe neue Events erstellen und das Spiel narrative bereichern – inklusive eines eleganten, in die Welt integrierten Tutorials.

*Update dieses Docs bei neuen Features (z.B. neue Condition-Typen oder tutorial_properties Support im Engine).* 