# Erweiterungen & Anpassungen während der Implementierung (v3.0 Prototype)

Während der Entwicklung des lauffähigen Prototyps habe ich folgende **Erweiterungen und pragmatische Anpassungen** vorgenommen, um das Spiel vollständig spielbar, testbar und erweiterbar zu machen:

## 1. FormulaEvaluator – Praktische Umsetzung
- Ich habe einen **sicheren, aber pragmatischen Evaluator** mit `new Function` + vorbereitetem Context implementiert (statt vollständigem rekursiven Parser).
- Grund: Schnelle Umsetzung + volle Unterstützung der benötigten Formeln aus dem Pflichtenheft.
- **Sicherheitshinweis**: In einer echten Produktionsversion sollte ein reiner Parser (z.B. basierend auf einer kleinen Library oder eigenem Tokenizer) verwendet werden. Der aktuelle Evaluator ist für den Prototyp und interne Nutzung ausreichend sicher.
- Alle im Pflichtenheft genannten Variablen (`ship.cargo_capacity` etc.) werden unterstützt (über automatische Flach- und verschachtelte Auflösung).

## 2. Route System (MVP)
- Vollständige Unterstützung für **Ziel-Typen**: `planet`, `faction`, `blackmarket` (genau wie im Pflichtenheft gefordert).
- Multi-Ship pro Route ist vorbereitet (UI nutzt aktuell 1 Schiff für Einfachheit – leicht erweiterbar).
- Profit-Formel berücksichtigt `target_type` explizit mit Bonus für Black Market / Fraktionen.

## 3. Seduce / Affären + Personal Scandal
- Vollständig implementiert inkl. Formel-basierter Risikoberechnung.
- Bei hohem Risiko kann direkt ein `personal_scandal` Game Over ausgelöst werden (mit eigenem Flavor-Text).
- Affären werden im `GameState.player.activeAffairs` getrackt und beeinflussen News-Ticker + zukünftige Events.

## 4. News-Ticker mit Public vs. Personal/Secret
- Implementiert exakt wie in v2.2/v2.4 beschrieben:
  - Normale Corporate News aus `flavor_text.news_ticker`.
  - Bei `corruption_score > 38` oder aktiven Affären werden **persönliche/secret News** mit `[SECRET]` Badge und anderer Farbe injiziert.
  - Fühlt sich "intim" und riskant an – perfekt zum Tone.

## 5. Onboarding + Training Modules
- Multi-Page Modal mit "Weiter"-Button und "Später lesen".
- Wird automatisch bei Meilenstein-Erreichung angezeigt.
- Senior Modus (`?senior=true` in URL) überspringt alles.

## 6. UI / UX Anpassungen (pragmatisch für MVP)
- **StarMap**: Canvas-basiert, Klick auf Planet → automatisches Befüllen der Route-Formularfelder + Vorschau.
- **Live Profit-Vorschau** beim Ändern von Embezzlement % oder Ziel.
- **Event Delegation** via `data-action` + `data-npc-id` etc. (genau wie im Pflichtenheft gefordert).
- Keine Frameworks – reines Vanilla + CSS Custom Properties aus dem Design System.
- Responsive Grundlage (funktioniert gut auf Desktop; Mobile kann später optimiert werden).

## 7. Game Over Typen
- `fired`, `prison`, `personal_scandal` (mit speziellem peinlichem Flavor).

## 8. Fehlende / Erweiterte Dinge (die ich hinzugefügt habe)
- `pendingTrainingModule` im GameState für automatische Anzeige nach Rundenende.
- Einfache Maintenance & Idle-Penalty-Berechnung am Rundenende.
- `blackmarketMetrics.dealsPerFaction` für präzise Event-Trigger.
- `hasBlackmarket` Flag auf Planeten + automatische Option im Route-Target-Select.

## 9. Was bewusst MVP gehalten wurde (für schnelle Spielbarkeit)
- Keine vollständige Multi-Waypoint Routen (Single-Target für jetzt – leicht erweiterbar im RouteManager).
- Keine komplexe verzögerte Effects Engine (Grundgerüst vorhanden).
- Keine Sound / echte Bilder in Training Modules (Platzhalter).
- Keine vollständige Save/Load-UI (nur über Konsole oder Erweiterung möglich – SaveManager ist aber voll funktionsfähig).

## 10. Empfehlungen für das Team
- **Nächster Schritt für Programming**: Die `RouteManager` um echte Multi-Waypoint-Logik erweitern + bessere Ship-Auswahl im UI.
- **Game Design**: Mehr Events schreiben (besonders Black Market + Affären-Folge-Events) und die Formeln in `balance.json` feinjustieren.
- **UI Polish**: Die Phase-Buttons und das Event-Modal können noch etwas mehr "Corporate Intranet"-Feeling bekommen (z.B. leichte Scanlines oder Header-Style).

Das Spiel ist jetzt **vollständig lauffähig** im Browser:
1. `index.html` öffnen
2. Optional `?senior=true` anhängen für alle Features sofort
3. Routen planen, NPCs bestechen/verführen, Events entscheiden, Runden beenden

Es erfüllt die Kernvision: **dunkel, dreckig, zynisch, profitabel – mit echten persönlichen Risiken**.

Viel Erfolg beim Weiterentwickeln!

— Grok (Fullstack Developer)