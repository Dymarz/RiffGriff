// German about pages: guide, imprint and privacy policy. Same content as the English pages in Info.tsx;
// change both together. Screenshots stay English.
import { LicenseTable, Mail, Shot, Support } from './InfoParts';

export function GuideDe() {
  return (
    <article class="info">
      <h2 class="info-title">Anleitung</h2>
      <nav class="info-toc">
        <a href="#guide-setup">1 · Ordner einrichten</a>
        <a href="#guide-tracked">2 · Was erfasst wird</a>
        <a href="#guide-practice">3 · So übst du</a>
      </nav>
      <p>
        <strong>Erst mal nur schauen?</strong> „Demo ausprobieren“ auf der Startseite öffnet Beispielsongs mit einem
        ausgedachten Übungsverlauf, ohne Einrichtung. Was du dort änderst, bleibt in diesem Browser; „Neu anfangen“
        holt die Beispieldaten zurück. Deinen eigenen Ordner öffnest du, wann immer du so weit bist.
      </p>

      <section id="guide-setup">
        <h3>1 · Ordner einrichten</h3>
        <p>
          Riff ’n’ Griff liest einen Ordner mit allen Unterordnern. Es zeigt Guitar-Pro-Dateien (<code>.gp3</code>,{' '}
          <code>.gp4</code>, <code>.gp5</code>, <code>.gpx</code>, <code>.gp</code>), PDFs und Fotos (<code>.jpg</code>,{' '}
          <code>.png</code>). Ein Aufbau, der sich bewährt:
        </p>
        <pre class="tree">{`Gitarre/
├─ Klassik/
│  ├─ Romance.gp5
│  └─ Tarrega/
│     └─ Lagrima.pdf
├─ Folk/
│  └─ Greensleeves.gp
├─ Metal/
│  └─ Iron Gallop.gp
├─ Etüden/
│  └─ Carcassi Op. 60 Nr. 7/     ← nur Fotos: ein Stück
│     ├─ 1.jpg
│     └─ 2.jpg
└─ library.json                  ← schreibt Riff ’n’ Griff`}</pre>
        <ul>
          <li>
            <strong>Ordnernamen werden zu Tags.</strong> <code>Klassik/Tarrega/Lagrima.pdf</code> bekommt die Tags
            Klassik und Tarrega. Du kannst sie später ändern.
          </li>
          <li>
            <strong>Ein Ordner nur mit Fotos ist ein Stück.</strong> Seine Seiten sind die Fotos, sortiert nach
            Dateiname (2 vor 10).
          </li>
          <li>
            <strong>Dateien werden über ihren Pfad erkannt.</strong> Verschiebst oder benennst du eine Datei um,
            erscheint ihr Eintrag in der Bibliothek als verwaist.
          </li>
          <li>
            <strong>Chrome oder Edge:</strong> Erlaube Lesen und Schreiben. Deine Daten landen in der library.json in
            deinem Ordner, und beim nächsten Mal öffnet ihn ein Klick wieder.
          </li>
          <li>
            <strong>Firefox</strong> und andere Browser können den Ordner nur lesen: Wähle ihn bei jedem Besuch neu.
            Deine Tabs bleiben auf der Festplatte, deine Übungsdaten aber nur im Browser. Löschst du seine
            Website-Daten (von Hand oder automatisch beim Schließen von Firefox), sind sie weg; sichere sie deshalb ab
            und zu mit „library.json herunterladen“ unten in der Bibliothek.
          </li>
          <li>
            <strong>Mehrere Computer:</strong> Leg deinen Tab-Ordner in einen Cloud-Ordner (OneDrive, Dropbox,
            Nextcloud…); mit Chrome oder Edge wandert die library.json mit. Mit Firefox nimmst du sie per
            „library.json herunterladen“ und „library.json einlesen“ mit.
          </li>
        </ul>
        <Shot
          name="library"
          alt="Bibliothek mit Tags, Status und geübten Minuten"
          caption="Die Bibliothek: Suche, Filter nach Typ, Status und Tag. Unter „Tags“ zeigt ✓ nur Songs mit einem Tag, ✕ lässt sie weg (oder Alt+Klick auf einen Tag). Ganz unten räumst du alte Tags und verwaiste Einträge in einem Rutsch auf."
        />
      </section>

      <section id="guide-tracked">
        <h3>2 · Was erfasst wird</h3>
        <p>
          Mit Chrome oder Edge landet alles in der <code>library.json</code> in deinem Ordner, mit Firefox im Browser
          (sichern mit „library.json herunterladen“). Nichts verlässt deinen Computer.
        </p>
        <table class="compare">
          <tbody>
            <tr>
              <th>Sessions</th>
              <td>
                Spielzeit pro Stück, gezählt solange die Wiedergabe oder der Übungstimer läuft (starte den Timer von
                Hand, damit auch Mitspielen ohne Wiedergabe zählt). Gespeichert ab 1 Minute.
              </td>
            </tr>
            <tr>
              <th>Tempo</th>
              <td>
                Das höchste abgespielte Tempo jeder Session und die Tempi, die du mit „✓ Sauber“ bestätigt hast, pro
                Session und pro Abschnitt.
              </td>
            </tr>
            <tr>
              <th>Plan</th>
              <td>Tagesziel, deine Routine, Wochenziele, die heutige Checkliste und wie jeder Tag lief (mit deiner Notiz).</td>
            </tr>
            <tr>
              <th>Status</th>
              <td>„Merkliste“, „In Arbeit“, „Sitzt“ oder „Auffrischen“, mit dem Datum jeder Änderung.</td>
            </tr>
            <tr>
              <th>Abschnitte</th>
              <td>Name, Takte, Status und dein schnellstes sauberes Tempo.</td>
            </tr>
            <tr>
              <th>Wo du aufgehört hast</th>
              <td>Spur, Loop und Tempo bei Tabs; die Seite bei Noten.</td>
            </tr>
            <tr>
              <th>Angaben</th>
              <td>Titel, Interpret, Tags, Quelle und deine Notizen.</td>
            </tr>
          </tbody>
        </table>
        <p class="muted small">
          Außerdem merkt sich der Browser dein Design, deine Sprache, die Pause zwischen Loop-Wiederholungen und
          welchen Ordner du zuletzt geöffnet hast.
        </p>
      </section>

      <section id="guide-practice">
        <h3>3 · So übst du</h3>
        <ul>
          <li>
            <strong>Heute</strong> ist dein Plan: ein Tagesziel in Minuten, Wochenziele wie „Klassik: 2 Songs“ (sie
            zählen von selbst, oder du hakst sie ab) und eine Checkliste für heute. Starte mit deiner eigenen Routine
            oder lass dir Songs vorschlagen, die du gerade lernst oder auffrischst: zuerst die, die einem offenen
            Wochenziel helfen, dann die am längsten liegengebliebenen. Ein Klick
            öffnet ein Stück beim nächsten Abschnitt. Gib einem Eintrag eine Zeit, dann erinnert dich der Player, wenn
            sie um ist. Hast du dein Ziel erreicht, bewerte den Tag: zäh, okay oder super.
          </li>
          <li>
            <strong>Loop:</strong> über Takte ziehen oder einen Takt anklicken und einen anderen mit Shift-Klick.{' '}
            <kbd>L</kbd> schaltet den Loop an und aus; mit <strong>▾</strong> daneben tippst du die Takte ein und stellst
            eine Pause zwischen den Wiederholungen ein. Der kleine Knopf neben Play (<kbd>Esc</kbd>) springt zurück an
            den Anfang des Loops. <kbd>?</kbd> zeigt alle Tasten.
          </li>
          <li>
            <strong>Tempo:</strong> 25 bis 150 % mit <kbd>+</kbd> und <kbd>−</kbd>, mit Metronom und Einzählen. Mit{' '}
            <strong>▾</strong> neben „Metronom“ wählst du Einzählen sowie Klang, Akzente und Lautstärke des Klicks. Der{' '}
            <strong>Tempo-Trainer</strong> fängt langsam an und wird nach einer festen Zahl von Wiederholungen pro
            Tempo schneller.
          </li>
          <li>
            <strong>Capo:</strong> Unter <strong>Klang</strong> neben dem Titel (mit Spur und Mix) stellst du mit <strong>Capo</strong> ein, wie die Wiedergabe
            klingt: ohne Capo oder mit Capo in einem anderen Bund, egal wie der Tab notiert ist. Spielst du ein
            Stück mit Capo 2, klingt es zwei Halbtöne höher; der Tab selbst bleibt unverändert.
          </li>
          <li>
            <strong>Gitarrenklang:</strong> Ebenfalls dort spielt <strong>Gitarre</strong> die Gitarrenspuren als Akustik,
            Nylon, Clean, Crunch oder Verzerrt statt mit dem Instrument aus der Datei.
          </li>
          <li>
            <strong>Noten oder Tabs:</strong> Daneben wählst du mit <strong>Noten + Tabs · Noten · Tabs</strong>, was die
            Gitarrenspuren zeigen (am Handy: <strong>Ansicht</strong> im Fach ⋯). Bei Tabs allein bleibt der Rhythmus
            sichtbar: Hälse und Balken unter den Bundzahlen. Die Wahl gilt auf diesem Gerät für alle Songs.
          </li>
          <li>
            <strong>Abschnitte:</strong> Speichere einen Loop als Abschnitt oder übernimm die Marker des Songs. Klick
            auf einen Abschnitt loopt ihn, Shift-Klick verkettet mehrere. Den Loop sauber gespielt? Drück das{' '}
            <strong>✓</strong> an seinem Chip (<kbd>C</kbd>): Nur Tempi, die du bestätigst, zählen als deine Bestmarke.
          </li>
          <li>
            <strong>Fokusmodus:</strong> Der Knopf unten rechts im Tab (<kbd>F</kbd>) blendet alles aus außer den Noten
            und einer kleinen Leiste unten mit Play, Tempo, Abschnittswahl und <strong>✓ Sauber</strong>.
          </li>
          <li>
            <strong>Notengröße:</strong> Mit <strong>− 100 % +</strong> neben diesem Knopf (und in der Fokus-Leiste) machst
            du die Noten kleiner oder größer, von 70 bis 175 %. Das bleibt auf diesem Gerät für alle Songs so.
          </li>
          <li>
            <strong>Noten:</strong> zwei Seiten nebeneinander wie auf dem Notenständer oder eine scrollende Spalte.
            Umblättern mit den Pfeiltasten oder Bild auf/ab, das senden die meisten Fußschalter. Das{' '}
            <strong>Metronom</strong> dort kennt Taktarten wie 6/8 oder 7/8 (Tempo immer in Vierteln); unter{' '}
            <strong>Klang &amp; Akzente</strong> betonst oder stummst du einzelne Schläge, ergänzt Unterteilungen und
            wählst den Klang.
          </li>
          <li>
            <strong>Tasten:</strong> <kbd>Leertaste</kbd> Play/Pause, <kbd>Esc</kbd> Stopp, <kbd>T</kbd> Übungstimer,{' '}
            <kbd>C</kbd> sauber, <kbd>M</kbd> Metronom bei Noten.
          </li>
        </ul>
        <Shot
          name="song-sections"
          alt="Song mit den Abschnitten Intro, Strophe und Refrain und ihren Tempi"
          caption="Abschnitte mit Status und dem Tempo, das du als sauber bestätigt hast."
        />
        <Shot
          name="history-songs"
          alt="Zeitleiste pro Song mit Status-Phasen und Sessions"
          caption="Verlauf pro Song: Status-Phasen, Sessions und Tempo."
        />
      </section>
    </article>
  );
}

export function ImprintDe() {
  return (
    <article class="info">
      <h2 class="info-title">Impressum</h2>
      <p>
        Riff ’n’ Griff ist ein privates, nicht-kommerzielles Open-Source-Projekt von{' '}
        <a href="https://github.com/Dymarz" target="_blank" rel="noopener">
          Dymi
        </a>
        .
      </p>
      <p>
        Kontakt: <Mail />
        <br />
        Fehler und Ideen:{' '}
        <a href="https://github.com/Dymarz/RiffGriff/issues" target="_blank" rel="noopener">
          GitHub Issues
        </a>
      </p>
      <Support />

      <h3>Lizenzen</h3>
      <p>
        Riff ’n’ Griff © 2026 Dymi ist freie Software unter der{' '}
        <a href="https://www.gnu.org/licenses/agpl-3.0.html" target="_blank" rel="noopener">
          GNU Affero General Public License v3.0
        </a>{' '}
        oder später. Quellcode:{' '}
        <a href="https://github.com/Dymarz/RiffGriff" target="_blank" rel="noopener">
          github.com/Dymarz/RiffGriff
        </a>
        .
      </p>
      <p>Es baut auf diesen Open-Source-Projekten und Schriften auf:</p>
      <LicenseTable />
      <p>
        Die vollständigen Lizenztexte stehen in{' '}
        <a href="licenses.txt" target="_blank" rel="noopener">
          licenses.txt
        </a>
        . Der Quellcode von alphaTab, dem einzigen Fremdbestandteil unter einer Copyleft-Lizenz (MPL-2.0), ist unter{' '}
        <a href="https://github.com/CoderLine/alphaTab/tree/v1.9.0" target="_blank" rel="noopener">
          github.com/CoderLine/alphaTab (Version 1.9.0)
        </a>{' '}
        verfügbar.
      </p>

      <h3>Datenschutz</h3>
      <p>
        Kein Konto, keine Cookies, kein Tracking. Deine Dateien verlassen nie deinen Computer. Details:{' '}
        <a href="#/privacy">Datenschutzerklärung</a>.
      </p>
    </article>
  );
}

export function PrivacyDe() {
  return (
    <article class="info">
      <h2 class="info-title">Datenschutzerklärung</h2>
      <p class="info-lead">
        Riff ’n’ Griff hat kein Konto, keine Cookies, keine Analyse und keine Werbung. Deine Tabs, Noten und die{' '}
        <code>library.json</code> werden in deinem Browser gelesen und nie hochgeladen.
      </p>

      <h3>Verantwortlich</h3>
      <p>
        Dymi, Kontakt: <Mail />. Riff ’n’ Griff ist ein privates, nicht-kommerzielles Projekt.
      </p>

      <h3>Hosting</h3>
      <p>
        Die App wird über Cloudflare Pages ausgeliefert, einen Dienst der Cloudflare, Inc., 101 Townsend St, San
        Francisco, CA 94107, USA. Um die Seite auszuliefern und vor Angriffen zu schützen, verarbeitet Cloudflare die
        technischen Daten, die dein Browser bei jeder Anfrage sendet: IP-Adresse, Datum und Uhrzeit, die angefragte
        Datei, Browser und Betriebssystem sowie die Seite, von der du kommst. Das ist nötig, um die Seite überhaupt
        anzuzeigen; Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren und zuverlässigen Auslieferung
        (Art. 6 Abs. 1 lit. f DSGVO). Aus diesen Anfragen zeigt uns Cloudflare nur zusammengefasste Zahlen (Anfragen,
        Besucher, Länder); ein Tracking-Skript gibt es auf der Seite nicht. Cloudflare verarbeitet die Daten in unserem
        Auftrag nach seinem Data Processing Addendum; Übermittlungen in die USA sind durch das EU-U.S. Data Privacy
        Framework abgedeckt, unter dem Cloudflare zertifiziert ist. Wir selbst speichern keine Logs; Cloudflare
        bewahrt die Anfragedaten nur so lange auf, wie es seine eigene Datenschutzerklärung angibt. Siehe{' '}
        <a href="https://www.cloudflare.com/privacypolicy/" target="_blank" rel="noopener">
          Datenschutzerklärung von Cloudflare
        </a>
        .
      </p>

      <h3>In deinem Browser gespeichert</h3>
      <p>Die App legt diese Dinge auf deinem eigenen Gerät ab und sendet keines davon irgendwohin:</p>
      <ul>
        <li>dein Design, deine Sprache und die Pause zwischen Loop-Wiederholungen (Local Storage),</li>
        <li>welchen Ordner du zuletzt geöffnet hast, damit ein Klick ihn wieder öffnet (in Firefox nur sein Name) (IndexedDB),</li>
        <li>
          in Browsern, die nicht in deinen Ordner schreiben können (etwa Firefox): deine Bibliotheksdaten, also Tags,
          Status, Notizen und Übungsprotokoll (IndexedDB),
        </li>
        <li>eine Offline-Kopie der App selbst (Service-Worker-Cache).</li>
      </ul>
      <p>
        Sie sind für Funktionen nötig, die du nutzt (§ 25 Abs. 2 Nr. 2 TDDDG). Du kannst sie jederzeit in den
        Website-Einstellungen deines Browsers löschen. In Firefox löschst du damit auch deine Bibliotheksdaten: Lade
        vorher unten in der Bibliothek die library.json herunter.
      </p>

      <h3>Deine Dateien</h3>
      <p>
        Wenn du in Chrome oder Edge einen Ordner öffnest, erlaubt der Browser der App, darin Dateien zu lesen und zu
        schreiben. Alles bleibt
        auf deinem Computer: Tags, Status, Abschnitte und dein Übungsprotokoll werden in die <code>library.json</code> in
        diesem Ordner geschrieben. Wir sehen weder deine Dateien noch deine Übungsdaten.
      </p>
      <p>
        Browser, die den Ordner nur lesen können (etwa Firefox), fragen, ob du die Dateien „hochladen“ willst. Gesendet
        wird nichts: Die App liest sie auf deinem Computer und speichert deine Bibliotheksdaten stattdessen im Browser.
      </p>

      <h3>E-Mail</h3>
      <p>
        Wenn du an <Mail /> schreibst, leitet Cloudflare Email Routing die Nachricht an unser Postfach weiter. Wir
        nutzen deine Adresse und Nachricht nur, um dir zu antworten, und löschen sie, wenn sie nicht mehr gebraucht
        werden (Art. 6 Abs. 1 lit. f DSGVO).
      </p>

      <h3>Links zu anderen Seiten</h3>
      <p>
        Links, zum Beispiel zu GitHub, öffnen andere Seiten. Erst wenn du einen anklickst, erhält diese Seite Daten von
        deinem Browser; dort gilt deren eigene Datenschutzerklärung.
      </p>

      <h3>Spenden</h3>
      <p>
        Die „Unterstützen“-Links führen zu unserer Seite auf Ko-fi. Die Seite lädt nichts von Ko-fi, bevor du klickst.
        Wenn du spendest, verarbeiten Ko-fi und der von dir gewählte Zahlungsanbieter (PayPal oder ein Kartendienst)
        deine Zahlung nach ihren eigenen Datenschutzerklärungen; wir erhalten den Betrag und, falls du sie angibst,
        deinen Namen und deine Nachricht. Siehe{' '}
        <a href="https://more.ko-fi.com/privacy" target="_blank" rel="noopener">
          Datenschutzerklärung von Ko-fi
        </a>
        .
      </p>

      <h3>Deine Rechte</h3>
      <p>
        Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung, Datenübertragbarkeit und
        Widerspruch (Art. 15–18, 20, 21 DSGVO). Schreib an <Mail />. Außerdem kannst du dich bei einer
        Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO).
      </p>
      <p class="muted small">Stand: 7. Dezember 2026.</p>
    </article>
  );
}
