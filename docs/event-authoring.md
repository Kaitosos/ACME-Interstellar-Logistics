# ACME Interstellar Logistics – Event Authoring Guide für Designer & Narrative Autoren

**Version:** 1.0  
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
      "description": "Flavor-Text (corporate doublespeak!)",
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

### options[]
Jede Option hat:
- `text`: Player-sichtbarer Button-Text
- `costs`: z.B. `{"capital": -2000}`
- `effects`: z.B. `{"corruption_score": 15, "story_tags": ["new_tag"]}`
- Optional: `risk_roll` mit `success_chance`, `success_effects`, `failure_effects`

### Story Tags
Dein mächtigstes Tool für fortlaufende Geschichten. Setze/checke sie frei.

---

## 3. Copy-Paste-Templates

**Einfaches Standard-Event**:
```json
{
  "id": "example_standard_deal",
  "title": "Verlockendes Black-Market-Angebot",
  "description": "Ein diskreter Kontakt bietet Ressourcenoptimierung an...",
  "trigger_conditions": {
    "corruption_score_min": 20,
    "round_min": 3
  },
  "options": [
    {
      "text": "Ablehnen – Compliance zuerst",
      "costs": {},
      "effects": {"board_confidence": 5}
    },
    {
      "text": "Zusagen – Effizienzsteigerung",
      "costs": {"capital": -2000},
      "effects": {"corruption_score": 15, "story_tags": ["blackmarket_high_risk_deal"]},
      "risk_roll": {
        "success_chance": 70,
        "success_effects": {"profit_bonus": 10000},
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
  "description": "Die persönliche Abstimmung mit dem Yakuza-Repräsentanten wird intensiver...",
  "trigger_conditions": {
    "story_tag_exists": "affair_with_yakuza_boss",
    "loyalty_to_npc_min": 40
  },
  "options": [
    {
      "text": "Professionell beenden",
      "effects": {"story_tags": ["yakuza_warning_ignored"]}
    }
  ]
}
```

---

## 4. Best Practices
- Immer **2–4 Optionen** mit klarem Risk/Reward-Profil.
- **Corporate Euphemisms** konsequent nutzen (siehe `flavor_text.json`).
- Events **modular** halten – Story Tags für Vernetzung nutzen.
- Nach Hinzufügen: Spiel im **Senior-Modus** (`?senior=true`) testen.
- Trigger-Conditions sparsam, aber präzise einsetzen, um Balance nicht zu stören.

## 5. Neue Templates hinzufügen
Erweitere `config/events/core/templates.json` analog zu bestehenden Einträgen. Der `EventRegistry` lädt sie automatisch.

## 6. Häufige Use-Cases
- **Black Market Deals**: Hoher Profit, Audit-Risiko.
- **Personal Scandal**: Affären mit Risk-Rolls.
- **Faction Escalation**: Story-Tag-Ketten.

**Fertig!** Du kannst jetzt ohne Entwickler-Hilfe neue Events erstellen und das Spiel narrative bereichern.

*Update dieses Docs bei neuen Features (z.B. neue Condition-Typen).*
