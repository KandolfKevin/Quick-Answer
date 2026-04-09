# Quick Answer Overlay

Lokale Chrome-Erweiterung fuer schnelle, unauffaellige Antwort-Hilfe direkt im Browser.

Die Erweiterung macht per Shortcut einen Screenshot des sichtbaren Inhalts des aktiven Tabs, schickt ihn an einen konfigurierten KI-Anbieter und speichert eine kurze Antwort. Mit einem zweiten Shortcut kannst du diese Antwort klein in einer Ecke ein- oder ausblenden.

Unterstuetzt werden aktuell:

- OpenAI
- Google Gemini
- Anthropic Claude

## Funktionen

- Screenshot des sichtbaren Browser-Tabs per Shortcut
- Analyse mit Vision-Modellen von OpenAI, Google Gemini oder Anthropic Claude
- Kleine, diskrete Antwort-Einblendung direkt auf der Webseite
- Anbieterwechsel in den Einstellungen
- Eigene API-Keys pro Anbieter
- Modellauswahl pro Anbieter
- Antworten werden nur lokal pro Tab zwischengespeichert

## Projektstruktur

- `manifest.json`: Chrome Extension Manifest (Manifest V3)
- `background.js`: Shortcuts, Screenshot-Aufnahme, API-Aufrufe, Statuslogik
- `content.js`: kleines Overlay und Mini-Fehlermeldungen direkt auf der Seite
- `options.html`, `options.css`, `options.js`: Einstellungsseite fuer Anbieter, API-Key und Modell

## Voraussetzungen

- Google Chrome
- Ein API-Key fuer mindestens einen unterstuetzten Anbieter
  - OpenAI API-Key
  - oder Google Gemini API-Key
  - oder Anthropic API-Key

## Lokale Installation in Chrome

1. Diesen Ordner lokal auf deinem Rechner bereithalten.
2. In Chrome `chrome://extensions` oeffnen.
3. Oben rechts `Developer mode` aktivieren.
4. Auf `Load unpacked` klicken.
5. Diesen Projektordner auswaehlen.
6. Nach Codeaenderungen in `chrome://extensions` auf `Reload` fuer die Erweiterung klicken.

## Erweiterung konfigurieren

1. In `chrome://extensions` bei der Erweiterung auf `Details` klicken.
2. `Extension options` bzw. `Erweiterungsoptionen` oeffnen.
3. Unter `KI-Anbieter` den gewuenschten Anbieter waehlen.
4. Den passenden API-Key eintragen.
5. Das passende Modell auswaehlen.
6. Auf `Speichern` klicken.

## Verfuegbare Anbieter und Modelle

### OpenAI

- API-Key Feld: `OpenAI API-Key`
- Modell-Auswahl:
  - `gpt-4.1-mini`
  - `gpt-4.1`
  - `gpt-4o-mini`
  - `gpt-4o`

### Google Gemini

- API-Key Feld: `Google API-Key`
- Modell-Auswahl:
  - `gemini-2.5-flash`
  - `gemini-2.5-pro`
  - `gemini-2.0-flash`

### Anthropic Claude

- API-Key Feld: `Anthropic API-Key`
- Modell-Auswahl:
  - `claude-sonnet-4-20250514`
  - `claude-opus-4-1-20250805`
  - `claude-3-7-sonnet-20250219`
  - `claude-3-5-haiku-20241022`

## Shortcuts einstellen

Standardmaessig sind diese Shortcuts im Manifest vorgeschlagen:

- `Ctrl+Shift+Y`: aktuellen sichtbaren Tab analysieren
- `Ctrl+Shift+U`: letzte Antwort ein- oder ausblenden

Chrome uebernimmt vorgeschlagene Shortcuts nicht immer exakt. Deshalb solltest du sie manuell pruefen:

1. `chrome://extensions/shortcuts` oeffnen
2. Bei `Quick Answer Overlay` die Shortcuts setzen oder anpassen

## So funktioniert die Nutzung

1. Eine normale `http`- oder `https`-Seite mit einer Frage oeffnen.
2. `Ctrl+Shift+Y` druecken.
3. Die Erweiterung macht einen Screenshot des sichtbaren Seiteninhalts.
4. Der Screenshot wird an den konfigurierten Anbieter gesendet.
5. Die Antwort wird tabbezogen lokal gespeichert.
6. Mit `Ctrl+Shift+U` wird die letzte Antwort auf dieser Seite klein eingeblendet oder wieder ausgeblendet.

## Was genau analysiert wird

- Erfasst wird der sichtbare Inhalt des aktiven Tabs
- Nicht erfasst wird die komplette Chrome-Oberflaeche mit Adressleiste und Tabs
- Die Erweiterung ist fuer normale Webseiten gedacht
- `chrome://`-Seiten und andere interne Browserseiten werden nicht unterstuetzt

## Wie die Antwort dargestellt wird

- klein
- unauffaellig
- unten rechts
- nur der reine Antworttext
- grau
- ohne Hintergrundbox

## Speicherung und Datenschutz

- API-Keys werden lokal in `chrome.storage.local` gespeichert
- Die letzte Antwort wird pro Tab in der laufenden Sitzung gespeichert
- Es gibt kein eigenes Backend in diesem Projekt
- Screenshots werden direkt vom Browser an den gewaehlten KI-Anbieter gesendet

## Fehlerbehebung

### Es erscheint keine Antwort

- Pruefen, ob die Seite eine normale `http`- oder `https`-Seite ist
- Pruefen, ob in den Optionen ein API-Key gespeichert ist
- Pruefen, ob das richtige Modell ausgewaehlt ist
- Nach Aenderungen die Erweiterung in `chrome://extensions` neu laden
- Sicherstellen, dass die Shortcuts in `chrome://extensions/shortcuts` wirklich gesetzt sind

### Die Antwort passt nicht mehr zur Seite

Die letzte Antwort ist an die URL des aktuellen Tabs gebunden. Wenn du auf eine andere Seite navigierst, wird die alte Antwort absichtlich verworfen.

### Der Shortcut loest nichts aus

- In `chrome://extensions/shortcuts` pruefen, ob der Shortcut gesetzt ist
- Pruefen, ob der Shortcut nicht von einem anderen Programm oder Browser-Feature belegt ist
- Erweiterung in `chrome://extensions` neu laden

### API-Fehler

Typische Ursachen:

- API-Key falsch oder abgelaufen
- Modellname nicht gueltig
- Rate Limit erreicht
- Anbieter momentan nicht erreichbar

## Entwicklung

Es ist kein Build-Schritt notwendig.

Dateien direkt aendern, dann die Erweiterung in Chrome neu laden:

1. Code aendern
2. `chrome://extensions` oeffnen
3. `Reload` bei der Erweiterung klicken
4. Funktion auf einer normalen Webseite testen

## Technische Hinweise

- Manifest V3
- Screenshot ueber `chrome.tabs.captureVisibleTab()`
- Overlay ueber Content Script
- Shortcut-Handling ueber `chrome.commands`
- OpenAI ueber die Responses API
- Google Gemini ueber `generateContent`
- Anthropic ueber die Messages API

## Haftung und Verantwortung

Das Projekt ist ein lokales Hilfswerkzeug. Du bist selbst dafuer verantwortlich, wie und wo du es einsetzt und welche Inhalte du an externe KI-Anbieter sendest.
