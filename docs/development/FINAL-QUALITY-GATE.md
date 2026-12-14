# HANNES Hardening R4 · Final Quality Gate

14. Dezember 2026 · Private Prüffassung · 1.5.1 Stable als Basis · Build 42.1.0.35 · Projektformat 3

**Ergebnis.** Alle 145 benannten Tests sind lokal bestanden. Der QuickJS-Neubau ist bytegleich. Die Entwicklerfassung ist für die Abnahme vorbereitet. Anwendungscode, Runtime, Oberfläche, Projektformat, Deployment-Workflow und bisheriges Anwenderarchiv bleiben unverändert. Kein Push, kein Remote-CI-Start, kein Upload, kein Release.

## Prüfgrundlage

- R4 Developer, SHA-256 e9e619992e9095de0fe024305aad4b1889b1736b7096b8d50c7c8668cf022236
- Unverändertes R3-Anwenderarchiv, SHA-256 c3e7e980dc0d2547a741ad04f88a5dde66e8b776bd4823768dc771b62bda29dd
- Linux, Node 22.16.0, Python 3.12.16, Playwright 1.51.0 mit Chromium Headless Shell 134.0.6998.35 wie in der CI-Konfiguration. Der erste Browser-Downloadserver antwortete mit HTTP 403. Der automatische Ausweichdownload war erfolgreich.

## CI und lokaler Teststart

| Teilprüfung | Lokal bestanden | Push und Pull Request | Manueller CI-Start |
| --- | ---: | --- | --- |
| Engine und Naming in Node | 90 + 7 | ja | ja |
| Deployment in Python mit lokalen Attrappen | 8 | ja | ja |
| Isolation im Browser | 9 | ja | ja |
| Freigaben und Graph-Worker | 12 | ja | ja |
| Migration | 2 | ja | ja |
| Editor-Smoke-Tests | 17 | nein | ja |
| Summe | 145 | 128 | 145 |

Die im Audit genannten 126 Fälle sind 97 Node-Tests und 29 Python-Tests. Der reguläre Workflow umfasst zusätzlich beide Migrationstests und den Integritätsnachweis. Die Angaben für GitHub beschreiben die lokal geprüfte Workflow-Datei. Beide YAML-Workflows bestanden actionlint 1.7.7. Es fand kein Lauf auf einem GitHub-Runner statt. Branchschutz und verpflichtende Statusprüfungen im Repository wurden weder geprüft noch geändert.

tests/test-engine.bat startet alle vier Gruppen über tests/quality_gate.py. Gruppen wurden unter Linux mit denselben Befehlen wie in der CI einzeln ausgeführt. tests/required-tests.json hält die exakten Namen fest. Fehlende, zusätzliche oder übersprungene Tests, Fehler und unvollständige Summen stoppen die betreffende Gruppe mit Fehlercode. Unabhängige parallele CI-Jobs können weiterlaufen. Geplante Teständerungen benötigen eine überprüfte Änderung der Liste. Für Windows sind Python, Node, npm, Playwright und für die Linux-Deploymenttests WSL erforderlich. Die BAT-Datei und die WSL-Übergabe wurden hier nicht nativ unter Windows ausgeführt.

Neun Negativkontrollen an einer temporären Kopie endeten jeweils mit Fehlercode 1. Geprüft wurden eine fehlende Datei, eine entfernte Deployment-Testmethode, ein übersprungener und ein fehlerhafter Deploymenttest, eine entfernte Browser-Testmethode, ein übersprungener Node-Test sowie Veränderungen an Runtime, Lizenz und Lockfile. Diese Kontrollen zählen nicht zu den 145 Tests.

**Offene Entscheidung zu Pull Requests.** Die 17 Smoke-Tests liefen in 132,9 Sekunden. Die übrigen Browsergruppen brauchten zusammen 67,0 Sekunden. Rund 200 Sekunden reine Laufzeit lassen lokal Spielraum im Zehn-Minuten-Limit. Download, Installation und Auslastung auf GitHub kommen hinzu. Da der Auftrag eine Evaluation vorsieht, bleibt die vollständige Smoke-Suite manuell. Empfehlung nach einem erfolgreichen manuellen Remote-Lauf ist die zusätzliche automatische Ausführung bei Pull Requests, zunächst mit Beobachtung der Laufzeiten. Der bestehende Zeitrahmen wurde nicht erhöht.

## QuickJS

Der 445 Byte große Einstieg in docs/development/quickjs/runtime.js und das 724.945 Byte große Browsermodul in vendor/quickjs/runtime.js erfüllen verschiedene Aufgaben. Der Einstieg benötigt npm-Importe und die temporäre WASM-Datei. Das fertige Modul enthält die WebAssembly-Daten und benötigt zur Laufzeit keine npm-Installation. Beide Dateien bleiben erhalten. Die historische R2-Anleitung gilt nur für den damaligen Stand.

Die Prüfung kontrolliert die SHA-256-Werte der ausgelieferten Dateien, der Build-Eingaben und des upstream bereitgestellten WASM-Binaries. npm ci arbeitet im temporären Verzeichnis mit Lockfile und deaktivierten Installationsskripten. esbuild 0.25.12 bündelt QuickJS über quickjs-emscripten 0.32.0. Der SHA-256-Wert des frisch erzeugten und des ausgelieferten Browserbundles ist 832c30b9a9ccf413975905a395185a0bfa5b9ff5ba032faecc849e1082795f46. Die Byteprüfung war erfolgreich. Beide MIT-Lizenzhinweise bleiben enthalten.

Das Verfahren reproduziert das Bundle ab dem vorgefertigten WASM-Artefakt. Es umfasst keinen unabhängigen Neubau aus den C-Quellen, keine Signaturprüfung des Herstellers und keine automatische Integritätsprüfung im Browser. Änderungen an Prüfcode, Pins, Lockfile und Workflow müssen gemeinsam geprüft werden. Die Laufzeitumgebung der CI ist nicht vollständig eingefroren. Details stehen in quickjs/README.md.

## Deployment und Kompatibilität

| Ziel | Bestätigt | Grenze |
| --- | --- | --- |
| Lokal | Entpacktes Anwenderpaket über HTTP auf Loopback. Zwei Berechnungen mit einer Freigabe, korrekte Rampenwerte 0 und 1. | Kein nativer Windows- oder Firefox-Test. |
| CSP | Separater Test mit restriktiver Worker-Policy und erlaubter WASM-Kompilierung. Blockierte Kompilierung wurde auch nach einem erfolgreichen Aufruf abgewiesen. | Keine Aussage über beliebige zusätzliche Hostrichtlinien. |
| Cloudflare | Lokales Workers-Static-Assets-Modell mit Wrangler 4.173.1 und dem echten Paket. Modul, Graph-Worker und isolierter Worker liefen zweimal erfolgreich. | Keine Veröffentlichung. Wrangler benötigte eine auf Loopback beschränkte Testhilfe für die in dieser Umgebung gesperrte Netzwerkschnittstellenabfrage. Live-Metadaten des Emulators waren nicht erreichbar. |
| itch.io | Tatsächlicher lokaler Paketierungsschritt, ZIP-Prüfung, 983 Einträge einschließlich Verzeichnissen und 748 Dateien. Im sichtbaren iframe auf einem zweiten Loopback-Origin funktionierten zwei Berechnungen mit einer Freigabe. | Kein echter R4-Upload, kein öffentlicher Vollbildtest. Das frühere Verhalten eines nicht sichtbaren Frames bleibt offen. |

Die gezielten Hostingtests importierten den echten Dispatcher in einem leeren Testkontext der ausgelieferten Datenschutzseite. Die vollständige Editorbedienung wurde separat durch die 17 lokalen Smoke-Tests geprüft. Die Hostingtests ersetzen keine Endabnahme auf den jeweiligen Zielplattformen.

Lesende HTTP-Abfragen der Cloudflare-Demo und der in der itch.io-Projektseite verlinkten HTML5-Dateien zeigten jeweils 1.5.1 Build 42.1.0.35. Die beiden öffentlich ausgelieferten Worker entsprachen bytegenau der ursprünglichen 1.5.1. Der neue QuickJS-Pfad antwortete jeweils mit HTTP 404. Das ist bei diesem älteren Stand erwartbar. Es bestätigt zugleich, dass ein positiver Test der öffentlichen R4-Integration derzeit nicht möglich ist. Vor der Veröffentlichung bleibt ein autorisierter Vorschautest auf beiden Zielplattformen sinnvoll.

## Sicherheitsgrenzen

Skriptcode läuft in einer pro Aufruf getrennten QuickJS-Instanz ohne bereitgestellte Browser-APIs. Nur der kompilierte Modulcode wird wiederverwendet. Eine Zustimmung ist keine Herkunftsgarantie. CSP beschränkt bestimmte Browseroperationen und ersetzt keine Speicherisolation. Sicherheitsfehler in Browser, Interpreter oder Lieferkette, Ressourcenverbrauch über mehrere Aufträge und Zeitüberschreitungen bei sehr komplexen Skripten bleiben mögliche Risiken. Die Regressionstests sind kein vollständiger Sicherheitsnachweis.

Weitere Anleitungen stehen in SCRIPT-DEPLOYMENT.md, quickjs/README.md und tests/README.md im Entwicklerpaket.
