# ACME Interstellar Logistics – Guidelines for Narrative & Content Authors

**Version:** 1.0  
**Purpose:** These guidelines ensure consistent tone, quality, and design philosophy across all narrative content (Events, Training Modules, Flavor Text, Faction Arcs, Storylines).

---

## 1. Core Vision (Non-Negotiable)

**ACME Interstellar Logistics** is a **darkly comedic corporate satire management sim** set in space.

The player is a mid-to-senior executive at a soul-crushing megacorporation. Success (especially *personal* success) usually requires moral compromise: embezzlement, bribery, black market deals, internal sabotage, and sometimes seduction/affairs.

**The core emotional loop:**
- The systems reward ruthless efficiency and personal greed.
- The writing constantly reminds the player how fucked up everything is — in the most polite, HR-approved, corporate doublespeak possible.
- Winning often means becoming the most successful crook who retires before getting caught.

**Key Pillars:**
- **Systemic Satire**: Mechanics and narrative reinforce each other (embezzlement has real math, affairs have real personal + professional risk).
- **Text is King**: 70-80% of the game’s personality lives in the writing.
- **Moral Ambiguity without Moralizing**: Never tell the player they are "bad". Let the consequences and the tone do the work.
- **"Secret Knowledge Thrill"**: The player should sometimes feel like they know something dirty that the company doesn’t — yet.

---

## 2. Tone & Writing Rules

### 2.1 Mandatory: Corporate Euphemism Dictionary
You **must** use the `corporate_euphemisms` section in `flavor_text.json` heavily.

Examples of good usage:
- Embezzlement → "Ressourcenoptimierung", "Effizienzsteigerung", "kreative Buchhaltung"
- Affair/Seduction → "Team-Building-Maßnahme", "persönliche Synergie", "vertrauliche Abstimmung"
- Audit → "Synergie-Review", "Compliance-Check"
- Getting caught → "persönliche Herausforderung", "Führungskräfte-Entgleisung"

**Rule:** When in doubt, make it sound like an internal memo from hell.

### 2.2 Cynicism Level
- Allowed and encouraged: Dark, dry, ironic, gallows humor, schadenfreude, corporate doublespeak.
- Allowed (with taste): Light eroticism, seduction, affairs, power dynamics (as long as it fits the corporate satire).
- **Not allowed**: Edgy-for-the-sake-of-edgy shock humor, gratuitous cruelty without satirical point, modern internet meme language.

**Good example:**
> "Ihre Affäre mit dem Yakuza-Kontakt wurde diskret zur Kenntnis genommen. Der Vorstand ist schockiert – nicht über die Affäre, sondern darüber, dass Sie erwischt wurden."

**Bad example:**
> "Du hast gefickt und wurdest erwischt, lol."

### 2.3 Character Voice
- The **company** always speaks in polished, soulless corporate language.
- **Events and NPCs** can be more direct, threatening, or sleazy — but still within the universe’s logic.
- Never break the fourth wall unless it’s extremely subtle and fits the satire.

---

## 3. Event Design Guidelines

### 3.1 Event Structure (Recommended)
Every event should have:
1. **Strong flavor text** (sets tone + stakes)
2. **2–4 meaningful options** with different risk/reward profiles
3. At least one option that feels "smart but risky"
4. Clear short-term + potential long-term consequences (via effects, Story Tags, or future events)

### 3.2 Risk & Reward Philosophy
- **Clean option** → Low reward, low risk, sometimes boring
- **Greedy option** → High personal reward, high risk (audit, scandal, reputation loss)
- **Clever/risky option** → Interesting middle path that can backfire in interesting ways
- **Nuclear option** → High reward + very high chance of spectacular failure (personal scandal, prison, etc.)

### 3.3 Story Tags (Use Liberally)
Story Tags are your most powerful tool for **branching narratives**.

Good tags to use/create:
- `yakuza_warning_ignored`
- `affair_with_yakuza_boss`
- `rumor_weaponized`
- `eliminated_investigator`
- `blackmarket_high_risk_deal`
- `rival_demoted_by_player`
- `personal_scandal_public`

**Rule:** If an event has lasting narrative consequences, it should probably set or check a Story Tag.

### 3.4 Personal Scandals & Affairs
This is one of the unique selling points of the game.

When writing affair-related content:
- Focus on **power dynamics**, **risk of exposure**, and **how it affects the player’s position**.
- Use the `personal_scandals` formula in `balance.json` for risk calculation.
- Good consequences: Board Confidence loss, Personal Reputation loss, new blackmail opportunities, rival leverage, Story Tags that trigger later events.
- Avoid: Purely positive "you got laid, congrats" outcomes without downside.

---

## 4. Faction & Planet Story Arcs

### 4.1 Faction Personality
Each faction should feel distinct:

- **Yakuza (Neo-Tokyo)**: Professional, cold, business-casual crime. They respect competence and discretion. Betrayal is punished elegantly.
- **Triads (Freihafen-7)**: More chaotic and violent. More "honor among thieves" but also more unpredictable.
- **Corporate Lobby (Elysium Prime)**: Polished, legalistic, hypocritical. They love plausible deniability.
- **Military Command (Kessel Rim)**: Brutal, direct, transactional. They respect strength and hate weakness.

### 4.2 Arc Structure Recommendation
For each major faction, aim for:
- 1–2 **entry events** (how you first interact)
- 1 **escalation path** (deeper involvement / higher rewards + risks)
- 1 **betrayal / scandal path**
- 1 **loyalty / alliance path** (harder to achieve)

Use Story Tags heavily to track player reputation with each faction.

---

## 5. Technical Rules

- All new content goes into the existing JSON files (`events.json`, `flavor_text.json`, `training_modules.json`, etc.).
- Use the **FormulaEvaluator** where possible instead of hardcoding numbers (especially for profit, risk, and scandal chances).
- Every Event should be **self-contained** but can reference Story Tags and metrics for continuity.
- Training Modules should feel like **real internal corporate training** — condescending, bureaucratic, and slightly threatening.

---

## 6. Do’s and Don’ts

**Do:**
- Use corporate euphemisms constantly.
- Make failure interesting (a spectacular failure is often more fun than a boring success).
- Create situations where the "correct" choice is morally disgusting but mechanically good.
- Let the player feel clever when they get away with something.
- Write events that can be triggered in multiple ways (not just one specific path).

**Don’t:**
- Write events that feel like modern social commentary without the corporate satire filter.
- Make the player feel like a hero for doing the right thing.
- Create content that breaks the corporate voice without good reason.
- Make seduction/affairs purely mechanical without narrative weight.

---

## 7. Final Reminder

The player should regularly think:

> "This is completely fucked up… but the numbers are really good."

If your content regularly creates that feeling, you’re doing it right.

---

*Document maintained by Game Design. Update when tone or mechanics evolve.*