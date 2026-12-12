// German about pages: imprint and privacy policy. Same content as the English pages in Info.tsx; change both
// together. (The guide's texts are in i18n, `guide`.)
import { LicenseTable, Mail, Support } from './InfoParts';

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
        <li>welchen Ordner du zuletzt geöffnet hast, damit ein Klick ihn wieder öffnet, und die Namen der Dateien darin, damit das schnell geht (in Firefox nur der Name des Ordners) (IndexedDB),</li>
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
      <p class="muted small">Stand: 12. Dezember 2026.</p>
    </article>
  );
}
