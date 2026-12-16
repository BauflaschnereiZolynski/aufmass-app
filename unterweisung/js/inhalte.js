// Inhalte der Unterweisung: je Modul die wichtigsten Punkte aus der Gefährdungsbeurteilung
// und die Verständnisfragen. Grundlage: Gefährdungsbeurteilung Zolynski Bauflaschnerei GmbH, Rev. 2 (17.11.2026).
//
// Pflege:
// - Ändert sich die Gefährdungsbeurteilung, STAND anpassen. Alle Module mit neuem Stand werden
//   für jeden Mitarbeiter sofort fällig (Unterweisung bei Änderungen).
// - Ein einzelnes Modul lässt sich mit eigenem "stand" neu fällig machen (z. B. neue Maschine).
// - Fragen: r = Nummer der richtigen Antwort, gezählt ab 0. e = Erklärung bei falscher Antwort.
// - persoenlich: Was der Unterweisende (Stefan) zusätzlich mündlich oder praktisch erledigen und
//   am Ende bestätigen muss (Gefahrstoffe nach § 14 GefStoffV mündlich, PSA gegen Absturz mit Übung,
//   Fahrzeuge nur mit schriftlicher Beauftragung).

export const STAND = 'GB Rev. 2';

export const GRUPPEN = ['Für alle', 'Baustelle', 'Werkstatt', 'Fahrzeuge und Hebezeuge'];

export const MODULE = [
  // ---------------------------------------------------------------- Für alle
  {
    id: 'grund', gruppe: 'Für alle', titel: 'Grundregeln, Erste Hilfe, Alleinarbeit', gb: '6.10 bis 6.15, 4.19', fuerAlle: true,
    punkte: [
      'Notruf 112. Verbandkasten in der Werkstatt und in jedem Fahrzeug. Jeden Unfall und jede Verletzung sofort Stefan melden und ins Verbandbuch eintragen.',
      'Keine Alleinarbeit auf Dächern und an Maschinen mit hohem Risiko. Ist Alleinarbeit sonst nötig: vorher absprechen und in festen Abständen telefonisch melden.',
      'Verkehrswege in Werkstatt und Lager frei halten, Ordnung am Arbeitsplatz. Feuerlöscher kennen und frei zugänglich halten.',
      'Propanflaschen nur im Tagesbedarf in der Halle, der Rest gehört ins Flaschenlager im Freien.',
      'Arbeitsmedizinische Vorsorge (Lärm, Absturz, Haut) bietet der Betrieb über den AMD der BG BAU an.',
      'Wer etwas nicht verstanden hat oder eine Gefahr sieht: sofort Stefan fragen. Arbeit bei Gefahr einstellen.',
    ],
    fragen: [
      { f: 'Welche Notrufnummer wählst du bei einem schweren Unfall?', a: ['110', '112', '116 117'], r: 1, e: 'Rettungsdienst und Feuerwehr erreichst du unter 112.' },
      { f: 'Darfst du allein auf einem Dach arbeiten?', a: ['Ja, wenn es schnell geht', 'Nein, Alleinarbeit auf Dächern ist bei uns nicht erlaubt', 'Ja, wenn das Handy dabei ist'], r: 1, e: 'Auf Dächern und an Maschinen mit hohem Risiko gibt es keine Alleinarbeit. Bei einem Absturz muss sofort jemand helfen können.' },
      { f: 'Du hast dich leicht an einer Blechkante geschnitten. Was tust du?', a: ['Nichts, ist ja klein', 'Versorgen, Stefan melden und ins Verbandbuch eintragen', 'Erst nach Feierabend erzählen'], r: 1, e: 'Auch kleine Verletzungen gehören ins Verbandbuch. Nur so ist später der Versicherungsschutz bei der BG BAU nachweisbar.' },
      { f: 'Wo werden Propanflaschen gelagert, die heute nicht gebraucht werden?', a: ['Neben den Coil-Abwicklern', 'Im Flaschenlager im Freien', 'Im Fahrzeug'], r: 1, e: 'In der Halle steht nur der Tagesbedarf. Alles andere gehört ins Flaschenlager im Freien.' },
    ],
  },
  {
    id: 'psa', gruppe: 'Für alle', titel: 'Schutzausrüstung, Haut, Lärm, Heben', gb: '3.5, 6.6 bis 6.9, 10', fuerAlle: true,
    stand: 'GB Rev. 3', // Hautschutz neu gefasst (Rev. 3, 16.12.2026): nur dieses Thema wird wieder fällig
    punkte: [
      'Sicherheitsschuhe S3 bei jeder Arbeit in Werkstatt und auf der Baustelle. Schnittschutzhandschuhe beim Umgang mit Blech.',
      'Schutzbrille beim Schneiden, Bohren, Schleifen und beim Öffnen von Coil-Bandagen.',
      'Gehörschutz liegt ab 80 dB(A) bereit, ab 85 dB(A) (Stanze, Trennschleifer) ist er Pflicht.',
      'Auf der Baustelle Blechschere statt Trennschleifer, wo es geht.',
      'Der Hautschutzplan hängt am Waschplatz. Vor der Arbeit Hautschutzcreme: Sie macht die Haut widerstandsfähiger gegen Schmutz, Öl und Feuchtigkeit und lässt sich danach leichter reinigen. Sie ersetzt keine Handschuhe. Nach der Arbeit milde Reinigung, dann Pflegecreme. Draußen Sonnencreme LSF 50 und Kopfbedeckung.',
      'Lange Bleche und schwere Teile zu zweit tragen, Stapler oder Transportwagen nutzen.',
      'Defekte oder fehlende Schutzausrüstung sofort Stefan melden. PSA gegen Absturz wird jährlich geprüft.',
    ],
    fragen: [
      { f: 'Ab welchem Lärmpegel musst du Gehörschutz tragen?', a: ['Ab 70 dB(A)', 'Ab 85 dB(A)', 'Nur wenn es weh tut'], r: 1, e: 'Ab 85 dB(A) ist Gehörschutz Pflicht. An der Stanze steht dafür das Gebotszeichen.' },
      { f: 'Welche Schuhe sind bei uns vorgeschrieben?', a: ['Feste Turnschuhe', 'Sicherheitsschuhe S3', 'Egal, Hauptsache geschlossen'], r: 1, e: 'Sicherheitsschuhe S3 schützen vor herabfallenden Blechen und Durchtritt.' },
      { f: 'Ein 6 m langes Blech muss getragen werden. Wie?', a: ['Allein, wenn es nicht schwer ist', 'Zu zweit oder mit Stapler/Transportwagen', 'Schleifen lassen'], r: 1, e: 'Lange Teile schwingen und schneiden. Teile über 3 m tragt ihr zu zweit.' },
      { f: 'Ersetzt die Hautschutzcreme Schutzhandschuhe?', a: ['Ja, Creme reicht', 'Nein, bei Abdichtung, Lösemitteln und Flussmitteln gelten Nitrilhandschuhe', 'Nur im Sommer'], r: 1, e: 'Die Creme schützt die Haut nur zusätzlich und erleichtert das Reinigen. Gegen Gefahrstoffe helfen nur passende Handschuhe.' },
      { f: 'Wann trägst du Schutzbrille?', a: ['Beim Schneiden, Bohren, Schleifen und Bandagen öffnen', 'Nur beim Schweißen', 'Nie, sie beschlägt'], r: 0, e: 'Späne, Funken und aufspringende Bandagen treffen sonst die Augen.' },
    ],
  },
  {
    id: 'leiter_fahrzeug', gruppe: 'Für alle', titel: 'Leitern, Fahrzeuge, Ladung, Elektrowerkzeuge', gb: '3.10, 6.1, 6.2, 6.4', fuerAlle: true,
    punkte: [
      'Leitern nur für kurze Arbeiten. Vor Gebrauch Sichtprüfung (Holme, Sprossen, Füße). Wo möglich Gerüst oder Bühne statt Leiter.',
      'Ladung immer mit Gurten sichern. Fahrzeug vor der Fahrt prüfen. Der Führerschein wird halbjährlich kontrolliert.',
      'Elektrowerkzeuge auf der Baustelle nur am Baustromverteiler mit FI-Schutz. Geräte mit Prüfplakette nach DGUV Vorschrift 3 verwenden.',
      'Beschädigte Kabel, Stecker oder Geräte nicht benutzen, aussortieren und melden.',
    ],
    fragen: [
      { f: 'Ein Verlängerungskabel hat eine aufgeplatzte Isolierung. Was tust du?', a: ['Mit Isolierband flicken und weiter', 'Nicht benutzen, aussortieren und melden', 'Nur noch im Trockenen nutzen'], r: 1, e: 'Beschädigte elektrische Betriebsmittel werden sofort aus dem Verkehr gezogen.' },
      { f: 'Wo schließt du Elektrowerkzeuge auf der Baustelle an?', a: ['An jeder Steckdose im Haus', 'Am Baustromverteiler mit FI-Schutz', 'Am Hausanschluss direkt'], r: 1, e: 'Nur der Baustromverteiler mit FI schützt dich auf der Baustelle zuverlässig.' },
      { f: 'Was gehört vor jede Fahrt mit Material?', a: ['Ladung mit Gurten sichern', 'Ladung liegt durch das Gewicht fest', 'Nur bei Autobahnfahrt sichern'], r: 0, e: 'Ungesicherte Bleche rutschen schon bei einer Vollbremsung in der Stadt.' },
    ],
  },

  // ---------------------------------------------------------------- Baustelle
  {
    id: 'absturz', gruppe: 'Baustelle', titel: 'Absturz: Dach, Flachdach, Fassade', gb: '3.1 bis 3.4, 3.11, 3.12',
    persoenlich: 'PSA gegen Absturz praktisch geübt (Anlegen, Anschlagen, Rettung)',
    punkte: [
      'Ab 3 m Absturzhöhe am geneigten Dach: Fanggerüst oder Dachfanggerüst. Die Sicherung legt Stefan vor Arbeitsbeginn fest.',
      'Flachdach: Seitenschutz oder Absperrung 2 m vor der Kante. Lichtkuppeln abdecken oder mit Gitter sichern, nie darauf treten.',
      'Fassade: Fassadengerüst mit Seitenschutz oder Hubarbeitsbühne. Bereich unten absperren.',
      'Anseilschutz nur, wenn kollektiver Schutz nicht geht, an geprüften Anschlagpunkten und mit Rettungskonzept.',
      'Dachrinnen und Fallrohre: Gerüst oder Bühne statt Leiter.',
      'Bei Sturm und Gewitter Arbeit einstellen. Bei Hitze trinken, Pausen im Schatten.',
      'Material aufs Dach mit Bauaufzug, Kran oder Stapler. Bereich darunter absperren.',
    ],
    fragen: [
      { f: 'Ab welcher Absturzhöhe braucht es am geneigten Dach eine Absturzsicherung?', a: ['Ab 3 m', 'Ab 5 m', 'Erst ab 10 m'], r: 0, e: 'Ab 3 m Absturzhöhe ist ein Fanggerüst oder Dachfanggerüst nötig.' },
      { f: 'Wie weit von der Flachdachkante muss abgesperrt sein, wenn kein Seitenschutz da ist?', a: ['50 cm', '2 m', 'Gar nicht, man passt auf'], r: 1, e: 'Ohne Seitenschutz gilt eine Absperrung 2 m vor der Kante.' },
      { f: 'Darfst du auf eine Lichtkuppel treten?', a: ['Ja, wenn sie neu ist', 'Nein, Lichtkuppeln sind nicht durchtrittsicher', 'Ja, mit Brett darunter'], r: 1, e: 'Lichtkuppeln und nicht tragfähige Flächen werden abgedeckt oder mit Gitter gesichert.' },
      { f: 'Wann ist Anseilschutz die richtige Wahl?', a: ['Immer, er ist am schnellsten', 'Nur wenn Gerüst oder Seitenschutz nicht möglich ist, mit Rettungskonzept', 'Nie'], r: 1, e: 'Erst technische Sicherung (Gerüst, Seitenschutz), Anseilschutz nur als letzte Stufe.' },
      { f: 'Ein Gewitter zieht auf. Was tust du auf dem Dach?', a: ['Schnell fertig machen', 'Arbeit einstellen und das Dach verlassen', 'Weiter, solange es nicht regnet'], r: 1, e: 'Bei Sturm und Gewitter wird die Arbeit eingestellt.' },
    ],
  },
  {
    id: 'geruest', gruppe: 'Baustelle', titel: 'Gerüst (Layher Blitz und Fremdgerüste)', gb: '5.1 bis 5.6',
    punkte: [
      'Unser Gerüst ist Layher Blitz. Auf-, Um- und Abbau nur nach Aufbau- und Verwendungsanleitung, unter Aufsicht von Stefan, mit Montagesicherungsgeländer.',
      'Verankerung nach Raster der Anleitung. Keine Systeme mischen.',
      'Ein Gerüst wird erst benutzt, wenn es geprüft und am Zugang gekennzeichnet ist. Nach Unwetter neu prüfen.',
      'Fremdgerüste nur mit Kennzeichnung und nach eigener Sichtprüfung betreten.',
      'Nie eigenmächtig Beläge, Geländer oder Anker entfernen.',
    ],
    fragen: [
      { f: 'Wann darfst du ein Gerüst betreten?', a: ['Sobald es steht', 'Wenn es geprüft und am Zugang gekennzeichnet ist', 'Wenn der Gerüstbauer weg ist'], r: 1, e: 'Erst Prüfung und Kennzeichnung, dann Nutzung.' },
      { f: 'Ein Geländer stört dich beim Arbeiten. Was tust du?', a: ['Kurz abbauen und danach wieder dran', 'Nicht anfassen, Stefan fragen', 'Abbauen, wenn keiner unten ist'], r: 1, e: 'Eigenmächtige Änderungen am Gerüst sind verboten.' },
      { f: 'Was gilt nach einem Sturm?', a: ['Gerüst vor der Nutzung erneut prüfen lassen', 'Nichts, Gerüst ist verankert', 'Nur die Beläge abkehren'], r: 0, e: 'Nach Unwetter prüft die befähigte Person das Gerüst neu.' },
    ],
  },
  {
    id: 'heiss', gruppe: 'Baustelle', titel: 'Heißarbeiten: Löten und Schweißbahnen mit Propan', gb: '3.6, 3.7',
    persoenlich: 'Propan und Flüssiggas mündlich anhand der Betriebsanweisung besprochen (§ 14 GefStoffV)',
    punkte: [
      'Vor dem Löten oder Schweißen brennbare Stoffe aus der Nähe entfernen. Feuerlöscher griffbereit, beim Schweißbahnen zwei Stück.',
      'Brandwache während der Arbeit. Nach Schweißarbeiten am Flachdach Nachkontrolle 2 Stunden lang.',
      'Propanflaschen aufrecht und gegen Umfallen gesichert. Schlauchbruchsicherung verwenden.',
      'Handschuhe und feste, nicht leicht brennbare Kleidung tragen. Lötdämpfe nicht einatmen.',
    ],
    fragen: [
      { f: 'Wie lange wird nach Schweißbahnarbeiten am Flachdach nachkontrolliert?', a: ['10 Minuten', '2 Stunden', 'Gar nicht, wenn nichts brennt'], r: 1, e: 'Glutnester im Dachaufbau zeigen sich oft erst spät. Deshalb 2 Stunden Nachkontrolle.' },
      { f: 'Wie steht die Propanflasche?', a: ['Liegend, damit sie nicht umfällt', 'Aufrecht und gesichert', 'Egal'], r: 1, e: 'Liegend kann flüssiges Gas austreten. Flaschen stehen aufrecht und gesichert.' },
      { f: 'Wie viele Feuerlöscher gehören zu Schweißbahnarbeiten?', a: ['Einer im Auto reicht', 'Zwei Stück griffbereit', 'Keiner, Wasser reicht'], r: 1, e: 'Laut Gefährdungsbeurteilung zwei Feuerlöscher griffbereit.' },
    ],
  },
  {
    id: 'gefahrstoffe', gruppe: 'Baustelle', titel: 'Gefahrstoffe: Flüssigabdichtung, Flussmittel, Asbest', gb: '3.8, 3.9, 6.5',
    persoenlich: 'Gefahrstoffe mündlich anhand der Betriebsanweisungen besprochen (§ 14 GefStoffV)',
    punkte: [
      'Für jeden Gefahrstoff (Enke Flüssigabdichtung, Lösungsmittel, Flussmittel, Propan) gibt es Sicherheitsdatenblatt und Betriebsanweisung. Vor dem ersten Einsatz lesen.',
      'Bei Flüssigabdichtung Nitrilhandschuhe und Schutzbrille. Für Lüftung sorgen.',
      'Asbest (alte Wellplatten, Fassadenplatten): Wir sanieren keinen Asbest. Bei Verdacht Arbeit sofort stoppen und Stefan informieren.',
    ],
    fragen: [
      { f: 'Du findest beim Rückbau alte graue Wellplatten. Was tust du?', a: ['Vorsichtig abbauen', 'Arbeit stoppen und Stefan informieren, Verdacht auf Asbest', 'Zerkleinern und in den Container'], r: 1, e: 'Wir haben keine Asbestsachkunde. Bei Verdacht wird gestoppt, eine Fachfirma übernimmt.' },
      { f: 'Welche Handschuhe bei Flüssigabdichtung?', a: ['Baumwollhandschuhe', 'Nitrilhandschuhe', 'Keine, die Masse wäscht sich ab'], r: 1, e: 'Nitril schützt vor den Inhaltsstoffen. Baumwolle saugt sich voll.' },
      { f: 'Wo findest du, wie ein Gefahrstoff sicher verarbeitet wird?', a: ['In der Betriebsanweisung und im Sicherheitsdatenblatt', 'Auf der Rechnung', 'Im Internet'], r: 0, e: 'Betriebsanweisung und Sicherheitsdatenblatt stehen für jeden Gefahrstoff bereit.' },
    ],
  },

  // ---------------------------------------------------------------- Werkstatt
  {
    id: 'werkstatt', gruppe: 'Werkstatt', titel: 'Werkstatt allgemein: Lager, Druckluft, Hubwagen', gb: '4.17 bis 4.19, 4.21',
    punkte: [
      'Maschinen nur bedienen, wenn du dafür unterwiesen bist. Werkzeugwechsel und Störungsbeseitigung nur im Stillstand.',
      'Regale nicht überladen (Lastschilder), Anfahrschäden sofort melden.',
      'Kompressor: Kondensat wöchentlich ablassen, Schlauchkupplungen mit Sicherung. Druckluft nie auf Menschen richten.',
      'Handgabelhubwagen: Last und Weg prüfen, Füße weg von den Gabeln.',
      'Eng anliegende Kleidung, kein Schmuck, lange Haare zusammen.',
    ],
    fragen: [
      { f: 'Wann darfst du ein Werkzeug an einer Maschine wechseln?', a: ['Im Stillstand', 'Im Einrichtbetrieb bei langsamem Lauf', 'Wenn es schnell geht auch im Lauf'], r: 0, e: 'Werkzeugwechsel nur im Stillstand.' },
      { f: 'Darfst du dir mit Druckluft die Kleidung abblasen?', a: ['Ja', 'Nein, Druckluft nie auf Menschen richten', 'Nur die Hose'], r: 1, e: 'Druckluft kann Haut verletzen und Späne in die Augen treiben.' },
      { f: 'Du hast mit dem Stapler ein Regal angefahren. Was tust du?', a: ['Nichts, hält schon', 'Sofort Stefan melden, Regal nicht weiter belasten', 'Selbst geradebiegen'], r: 1, e: 'Ein beschädigtes Regal kann einstürzen. Es wird geprüft, bevor es weiter belastet wird.' },
    ],
  },
  {
    id: 'm01', gruppe: 'Werkstatt', titel: 'Variobend Doppelbieger (M01)', gb: '4.1',
    punkte: [
      'Gefahr: Quetschen und Scheren zwischen den Wangen, Einzug beim Zudrücken, Schnitt an langen Teilen.',
      'Lichtschranke, Fußschalter und Not-Aus täglich vor Arbeitsbeginn prüfen.',
      'Werkzeugwechsel nur im Stillstand. Teile über 3 m zu zweit.',
      'Schnittschutzhandschuhe, Sicherheitsschuhe, eng anliegende Kleidung, kein Schmuck.',
    ],
    fragen: [
      { f: 'Was prüfst du täglich vor dem ersten Biegen am Variobend?', a: ['Lichtschranke, Fußschalter und Not-Aus', 'Nur den Ölstand', 'Nichts, das macht der Service'], r: 0, e: 'Die Schutzeinrichtungen werden täglich auf Funktion geprüft.' },
      { f: 'Ab welcher Länge tragt ihr Teile zu zweit?', a: ['Ab 1 m', 'Ab 3 m', 'Ab 6 m'], r: 1, e: 'Teile über 3 m werden zu zweit gehandhabt.' },
    ],
  },
  {
    id: 'm02', gruppe: 'Werkstatt', titel: 'Schröder PowerBend Schwenkbiegemaschine (M02)', gb: '4.2',
    punkte: [
      'Gefahr: Quetschen an Ober-, Unter- und Biegewange, bewegter CNC-Hinteranschlag, Druckluft 6 bar.',
      'Schutzeinrichtungen und Fußschalter prüfen. Vor Wartung Druckluft ablassen.',
      'Betriebsanweisung beachten, Werkzeugwechsel nur im Stillstand.',
      'Schnittschutzhandschuhe, Sicherheitsschuhe, eng anliegende Kleidung.',
    ],
    fragen: [
      { f: 'Was tust du vor Wartungsarbeiten an der PowerBend?', a: ['Druckluft ablassen und Maschine stillsetzen', 'Nur den Fußschalter wegschieben', 'Nichts weiter'], r: 0, e: 'Auch abgeschaltet kann Druckluft Bauteile bewegen.' },
      { f: 'Wo besteht an der Schwenkbiegemaschine Quetschgefahr?', a: ['Nur am Hinteranschlag', 'An Ober-, Unter- und Biegewange und am Hinteranschlag', 'Nirgends, es gibt Schutzeinrichtungen'], r: 1, e: 'Alle bewegten Wangen und der CNC-Hinteranschlag können quetschen.' },
    ],
  },
  {
    id: 'm03', gruppe: 'Werkstatt', titel: 'Boschert Profi 28 Abkantpresse (M03)', gb: '4.3',
    punkte: [
      'Gefahr: Quetschen zwischen Ober- und Unterwerkzeug, hochschlagendes Blech, Hydraulik unter Hochdruck.',
      'Seitliche Schutzgitter geschlossen halten. Nur mit Fußschalter arbeiten.',
      'Undichte Hydraulik sofort melden, nie mit der Hand nach Lecks tasten.',
      'Schnittschutzhandschuhe, Sicherheitsschuhe, Schutzbrille.',
    ],
    fragen: [
      { f: 'Was gilt für die seitlichen Schutzgitter?', a: ['Bei kleinen Teilen offen lassen', 'Immer geschlossen', 'Nur beim Einrichten schließen'], r: 1, e: 'Die Gitter verhindern, dass Hände seitlich in den Werkzeugraum kommen.' },
      { f: 'Beim Abkanten schlägt das Blech hoch. Wie schützt du dich?', a: ['Blech fest nach unten drücken', 'Hände und Körper aus dem Schwenkbereich, Blech nur locker führen', 'Gar nicht'], r: 1, e: 'Das Blech schwenkt beim Kanten nach oben. Wer es festhält, wird getroffen.' },
    ],
  },
  {
    id: 'm10', gruppe: 'Werkstatt', titel: 'Schröder Tafelschere CNC (M10)', gb: '4.4',
    punkte: [
      'Gefahr: Schneiden und Quetschen an Messer und Niederhalter, Hinteranschlag, fallende Abschnitte.',
      'Fingerschutz am Niederhalter nicht entfernen.',
      'Nie hinter oder unter die Maschine greifen. Abschnitte erst bei Stillstand entnehmen.',
      'Schnittschutzhandschuhe, Sicherheitsschuhe.',
    ],
    fragen: [
      { f: 'Ein Abschnitt hängt hinten in der Tafelschere. Was tust du?', a: ['Schnell hinten reingreifen', 'Maschine stillsetzen, dann entnehmen', 'Mit dem nächsten Schnitt rausdrücken'], r: 1, e: 'Hinter und unter die Maschine wird nie gegriffen, solange sie laufen kann.' },
      { f: 'Wofür ist der Fingerschutz am Niederhalter?', a: ['Er verhindert, dass Finger unter Niederhalter und Messer kommen', 'Er ist nur Zierde', 'Er hält das Blech fest'], r: 0, e: 'Der Fingerschutz bleibt immer dran.' },
    ],
  },
  {
    id: 'm11', gruppe: 'Werkstatt', titel: 'Boschert Stanze und Werkzeugschleifmaschine (M11, M12)', gb: '4.5, 4.6',
    punkte: [
      'Gefahr: Quetschen im Werkzeugbereich und an den Pratzen, Lärm, Stanzbutzen, schwere Werkzeuge.',
      'Schutzhaube und Lichtschranke am Tisch nicht überbrücken. Werkzeugwechsel nur im Stillstand.',
      'Gehörschutz an der Stanze ist Pflicht (Gebotszeichen). Schutzbrille, Handschuhe beim Blechhandling. Butzen regelmäßig leeren.',
      'Werkzeugschleifmaschine: Schutzhaube geschlossen, Scheibe vor Einbau prüfen, Höchstdrehzahl beachten, Schutzbrille.',
    ],
    fragen: [
      { f: 'Was ist an der Stanze Pflicht?', a: ['Gehörschutz', 'Atemschutz', 'Helm'], r: 0, e: 'Die Stanze ist laut. Am Gebotszeichen erkennst du die Pflicht zum Gehörschutz.' },
      { f: 'Was prüfst du vor dem Einbau einer Schleifscheibe?', a: ['Die Farbe', 'Unbeschädigt und Höchstdrehzahl passend', 'Nichts'], r: 1, e: 'Eine beschädigte oder zu langsame Scheibe kann bersten.' },
    ],
  },
  {
    id: 'm13', gruppe: 'Werkstatt', titel: 'Längs- und Querteilanlage mit Coil-Abwicklern (M13, M07, M16, M17)', gb: '4.7, 4.12',
    punkte: [
      'Gefahr: Einzug an den Walzen, Schnitt am Rollmesser, aufspringendes Bandende, wegrollende Coilwagen.',
      'Coils nur mit Stapler oder Hebezeug bewegen. Bremsen und Feststeller an den Coilwagen benutzen.',
      'Bandende vor dem Lösen der Bandage sichern. Schutzbrille beim Öffnen der Bandage.',
      'Nie in laufende Walzen greifen. Not-Aus kennen.',
      'Schnittschutzhandschuhe.',
    ],
    fragen: [
      { f: 'Was tust du, bevor du die Bandage eines Coils öffnest?', a: ['Bandende sichern und Schutzbrille aufsetzen', 'Schnell durchschneiden', 'Coil anheben'], r: 0, e: 'Das Bandende springt beim Lösen auf und kann schwer verletzen.' },
      { f: 'Wie wird ein Coil umgesetzt?', a: ['Rollen lassen', 'Mit Stapler oder Hebezeug', 'Zu dritt tragen'], r: 1, e: 'Coils sind schwer und rollen weg. Sie werden nur mit Stapler oder Hebezeug bewegt.' },
    ],
  },
  {
    id: 'm14', gruppe: 'Werkstatt', titel: 'Schlebach Mini-Prof Profiliermaschine (M14)', gb: '4.8',
    punkte: [
      'Gefahr: Einzug an den Profilierrollen, Schnitt an Blechkanten.',
      'Abdeckungen geschlossen halten, Not-Aus kennen.',
      'Handschuhe, eng anliegende Kleidung. Nie in die laufenden Rollen greifen.',
    ],
    fragen: [
      { f: 'Was ist an der Profiliermaschine die größte Gefahr?', a: ['Einzug an den Profilierrollen', 'Lärm', 'Stromschlag'], r: 0, e: 'Hände, Handschuhe und Kleidung werden von den Rollen eingezogen.' },
      { f: 'Darfst du Handschuhe tragen, wenn du nahe an die laufenden Rollen kommst?', a: ['Ja, immer', 'Hände bleiben weg von laufenden Rollen; Handschuhe nur beim Blechhandling', 'Nur Lederhandschuhe'], r: 1, e: 'Handschuhe schützen beim Handling, an laufenden Rollen ziehen sie die Hand mit ein.' },
    ],
  },
  {
    id: 'hand', gruppe: 'Werkstatt', titel: 'Handmaschinen: Schwenkbieger, Rund-, Sicken-, Handtafelschere (M04, M05, M06, M15)', gb: '4.9 bis 4.11',
    punkte: [
      'Schechtl UKV 200: Quetschgefahr beim Schließen der Oberwange, Biegewange kann zurückschlagen. Klemmung und Gegengewicht prüfen.',
      'Zipperle Rund- und Sickenmaschine: Finger weg vom Walzenspalt, Kurbel festhalten.',
      'Baykal Handtafelschere: Fingerschutz am Niederhalter, Schnittschutzhandschuhe, Sicherheitsschuhe.',
    ],
    fragen: [
      { f: 'Was kann an der Handschwenkbiegemaschine passieren?', a: ['Die Biegewange schlägt zurück', 'Nichts, sie ist handbetrieben', 'Sie überhitzt'], r: 0, e: 'Auch handbetriebene Maschinen quetschen und schlagen zurück.' },
      { f: 'Wo bleiben die Finger an der Rundbiegemaschine?', a: ['Am Blech nahe am Walzenspalt', 'Weg vom Walzenspalt', 'Egal'], r: 1, e: 'Der Walzenspalt zieht Finger ein.' },
    ],
  },
  {
    id: 'bohr', gruppe: 'Werkstatt', titel: 'Tischbohrmaschine und Schleifbock (M20, M21)', gb: '4.13, 4.14',
    punkte: [
      'Bohrmaschine: Werkstück im Schraubstock spannen, nie mit der Hand halten. Keine Handschuhe an der laufenden Spindel. Lange Haare zusammen. Schutzbrille.',
      'Schleifbock: Werkstückauflage höchstens 3 mm, oberer Funkenschutz höchstens 5 mm von der Scheibe. Schutzbrille.',
    ],
    fragen: [
      { f: 'Darfst du an der laufenden Bohrmaschine Handschuhe tragen?', a: ['Ja', 'Nein', 'Nur Schnittschutzhandschuhe'], r: 1, e: 'Der Handschuh wird von Spindel und Bohrer erfasst und zieht die Hand mit.' },
      { f: 'Wie groß darf der Abstand zwischen Werkstückauflage und Scheibe am Schleifbock sein?', a: ['Höchstens 3 mm', 'Bis 1 cm', 'Egal'], r: 0, e: 'Bei größerem Spalt wird das Werkstück eingezogen, die Scheibe kann brechen.' },
    ],
  },
  {
    id: 'saege', gruppe: 'Werkstatt', titel: 'Tischkreissäge Holz (M22)', gb: '4.15',
    punkte: [
      'Gefahr: Schnitt, Rückschlag, Holzstaub.',
      'Spaltkeil und Schutzhaube montiert, Absaugung an. Schiebestock für schmale Teile.',
      'Nur unterwiesene Personen. Schutzbrille, Gehörschutz.',
    ],
    fragen: [
      { f: 'Womit schiebst du schmale Teile durch die Kreissäge?', a: ['Mit den Fingern', 'Mit dem Schiebestock', 'Mit einem zweiten Brett, frei gehalten'], r: 1, e: 'Der Schiebestock hält die Hand vom Sägeblatt fern.' },
      { f: 'Was verhindert den Rückschlag des Werkstücks?', a: ['Der Spaltkeil', 'Die Absaugung', 'Schnelles Schieben'], r: 0, e: 'Der Spaltkeil verhindert, dass das Holz das Blatt einklemmt und zurückschlägt.' },
    ],
  },
  {
    id: 'schweissen', gruppe: 'Werkstatt', titel: 'Schutzgasschweißen Lorch M 6060 (M24)', gb: '4.22',
    persoenlich: 'Schweißrauch und Schutzgas mündlich besprochen (§ 14 GefStoffV)',
    punkte: [
      'Gefahr: Schweißrauch, UV-Strahlung, Verbrennung, Brand, Stromschlag, umfallende Gasflasche.',
      'Absaugung oder gute Lüftung. Gasflasche mit Kette gesichert.',
      'Brennbares aus dem Umkreis entfernen, Brandwache außerhalb des Schweißplatzes.',
      'Schweißhelm mit Automatikfilter, Schweißhandschuhe, schwer entflammbare Kleidung. Andere vor dem Lichtbogen schützen.',
    ],
    fragen: [
      { f: 'Was gehört vor dem Schweißen an den Arbeitsplatz?', a: ['Brennbares entfernen, Absaugung an, Flasche gesichert', 'Nur der Helm', 'Ein Eimer Wasser reicht'], r: 0, e: 'Funken fliegen weit, Schweißrauch ist ein Gefahrstoff, die Flasche darf nicht umfallen.' },
      { f: 'Warum darf man nicht ungeschützt in den Lichtbogen sehen?', a: ['Die UV-Strahlung verblitzt die Augen', 'Es blendet nur kurz', 'Kein Grund'], r: 0, e: 'UV-Strahlung verletzt Augen und Haut schon nach Sekunden.' },
    ],
  },

  // ---------------------------------------------------------------- Fahrzeuge und Hebezeuge
  {
    id: 'stapler', gruppe: 'Fahrzeuge und Hebezeuge', titel: 'Elektrostapler Linde E16C (M30)', gb: '4.16',
    persoenlich: 'Fahrausweis vorhanden und schriftliche Beauftragung erteilt',
    punkte: [
      'Fahren nur mit Ausbildung und schriftlicher Beauftragung durch Stefan.',
      'Tägliche Einsatzprüfung vor der ersten Fahrt. Tragfähigkeit 1.600 kg beachten.',
      'Rückhaltesystem anlegen. Keine Personen mitnehmen oder anheben.',
      'Batterie nur am belüfteten Ladeplatz laden. Beim Wasser nachfüllen Schutzbrille und Handschuhe.',
    ],
    fragen: [
      { f: 'Wer darf den Stapler fahren?', a: ['Jeder mit Autoführerschein', 'Nur ausgebildete und schriftlich beauftragte Fahrer', 'Jeder, der es sich zutraut'], r: 1, e: 'Staplerfahren erfordert Ausbildung und eine schriftliche Beauftragung.' },
      { f: 'Was tust du vor der ersten Fahrt des Tages?', a: ['Einsatzprüfung (Bremsen, Lenkung, Hupe, Gabeln, Ketten)', 'Nichts', 'Nur tanken'], r: 0, e: 'Die tägliche Einsatzprüfung ist Pflicht.' },
      { f: 'Darf ein Kollege auf der Gabel mitfahren, um oben etwas zu holen?', a: ['Ja, kurz', 'Nein, nie', 'Ja, auf einer Palette'], r: 1, e: 'Personen werden mit dem Stapler nie befördert oder angehoben.' },
    ],
  },
  {
    id: 'manitou', gruppe: 'Fahrzeuge und Hebezeuge', titel: 'Manitou Teleskopstapler mit Personenkorb (M32)', gb: '4.23, 6.3',
    persoenlich: 'Bedienerausbildung vorhanden und schriftliche Beauftragung erteilt',
    punkte: [
      'Fahren und Korbbetrieb nur mit Ausbildung und schriftlicher Beauftragung.',
      'Tägliche Einsatzprüfung. Lastmomentbegrenzung nie überbrücken. Abstützungen nutzen.',
      'Korbbetrieb nur bis Windgeschwindigkeit 12,5 m/s (45 km/h) und Neigung höchstens ±3°. Korb höchstens 3 Personen, 1.000 kg.',
      'Im Korb Anseilschutz und Helm. Schwenkbereich absperren. Abstand zu Freileitungen.',
      'Außerhalb der Kabine Gehörschutz.',
    ],
    fragen: [
      { f: 'Bis zu welcher Windgeschwindigkeit darf der Personenkorb benutzt werden?', a: ['12,5 m/s (45 km/h)', '25 m/s', 'Egal, der Korb ist schwer'], r: 0, e: 'Grenze laut Typenschild des Korbs: 12,5 m/s.' },
      { f: 'Was trägst du im Personenkorb?', a: ['Anseilschutz und Helm', 'Nichts besonderes', 'Nur Warnweste'], r: 0, e: 'Aus dem Korb kann man herausgeschleudert werden.' },
      { f: 'Wie viele Personen dürfen höchstens in den Korb?', a: ['2', '3', '5'], r: 1, e: 'Der Korb ist für 3 Personen und 1.000 kg zugelassen.' },
    ],
  },
  {
    id: 'lift', gruppe: 'Fahrzeuge und Hebezeuge', titel: 'Genie Materiallift SLC-12 (M33)', gb: '4.24',
    punkte: [
      'Nur Material, nie Personen.',
      'Vor dem Heben Standsicherheit prüfen. Nicht unter der Last aufhalten.',
      'Helm und Sicherheitsschuhe.',
    ],
    fragen: [
      { f: 'Darfst du mit dem Materiallift kurz mitfahren?', a: ['Ja, wenn er leer ist', 'Nein, er ist nur für Material', 'Ja, bis 2 m'], r: 1, e: 'Der Materiallift ist nicht für Personen zugelassen.' },
      { f: 'Wo hältst du dich auf, wenn Last oben ist?', a: ['Darunter, um aufzufangen', 'Nie unter der Last', 'Egal'], r: 1, e: 'Fällt die Last, trifft sie jeden darunter.' },
    ],
  },
];

export const modulNach = (id) => MODULE.find(m => m.id === id);
export const standVon = (m) => m.stand || STAND;
