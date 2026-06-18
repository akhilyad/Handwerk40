import type { Metadata } from 'next';
import { LegalShell, LegalSection, LegalNote } from '@/components/legal';

export const metadata: Metadata = {
  title: 'Datenschutzerklärung — Handwerk40',
  description: 'Informationen zur Verarbeitung personenbezogener Daten gemäß DSGVO.',
};

export default function DatenschutzPage() {
  return (
    <LegalShell
      title="Datenschutzerklärung"
      updated="18. Juni 2026"
      intro={
        <LegalNote>
          Mustervorlage. Die konkreten Angaben (Verantwortlicher, Datenschutzbeauftragter, eingesetzte
          Sub-Auftragsverarbeiter) sind vor Inbetriebnahme durch den Betreiber zu vervollständigen und juristisch zu
          prüfen.
        </LegalNote>
      }
    >
      <LegalSection heading="1. Verantwortlicher">
        <p>
          Verantwortlicher im Sinne der Datenschutz-Grundverordnung (DSGVO) ist:
          <br />
          [Handwerk40 GmbH], [Musterstraße 1, 10115 Berlin], E-Mail: [datenschutz@handwerk40.de].
        </p>
      </LegalSection>

      <LegalSection heading="2. Grundsätze & Datenhaltung in Deutschland">
        <p>
          Wir verarbeiten personenbezogene Daten ausschließlich auf Servern innerhalb der Bundesrepublik Deutschland.
          Sämtliche Daten werden im Ruhezustand (Verschlüsselung „at rest“) sowie bei der Übertragung (TLS) verschlüsselt.
          Eine Übermittlung in Drittländer findet nicht statt.
        </p>
      </LegalSection>

      <LegalSection heading="3. Welche Daten wir verarbeiten">
        <p>Im Rahmen des KI-gestützten Telefonempfangs verarbeiten wir insbesondere:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Bestands- und Vertragsdaten des Betriebs (Name, Anschrift, Kontaktdaten, Tarif, Zahlungsdaten);</li>
          <li>
            Anrufdaten der Anruferinnen und Anrufer (Rufnummer, Zeitpunkt und Dauer des Gesprächs, Gesprächsinhalt,
            Transkript sowie — sofern aktiviert — die Tonaufzeichnung);
          </li>
          <li>im Gespräch genannte Angaben wie Name, Adresse, Art des Anliegens und Dringlichkeit;</li>
          <li>Nutzungsdaten der Weboberfläche (Login-Zeitpunkte, technische Protokolldaten).</li>
        </ul>
      </LegalSection>

      <LegalSection heading="4. Zwecke und Rechtsgrundlagen">
        <p>
          Die Verarbeitung erfolgt zur Erbringung des Empfangs- und Termindienstes (Art. 6 Abs. 1 lit. b DSGVO), zur
          Erfüllung rechtlicher Pflichten (Art. 6 Abs. 1 lit. c DSGVO) sowie auf Grundlage unserer berechtigten
          Interessen an einem sicheren und funktionsfähigen Dienst (Art. 6 Abs. 1 lit. f DSGVO). Tonaufzeichnungen werden
          nur auf Grundlage einer Einwilligung verarbeitet, die zu Gesprächsbeginn eingeholt wird (Art. 6 Abs. 1 lit. a
          DSGVO).
        </p>
      </LegalSection>

      <LegalSection heading="5. KI-gestützte Anrufbearbeitung & Hinweispflicht">
        <p>
          Eingehende Anrufe werden von einem KI-Sprachsystem entgegengenommen. Zu Beginn jedes Gesprächs werden die
          Anruferinnen und Anrufer darüber informiert, dass sie mit einem automatisierten System sprechen und dass das
          Gespräch zu Dokumentationszwecken aufgezeichnet bzw. transkribiert wird (Hinweispflichten nach DDG/TDDDG sowie
          den fernmelderechtlichen Vorgaben). Eine ausschließlich automatisierte Entscheidung mit rechtlicher Wirkung im
          Sinne des Art. 22 DSGVO findet nicht statt.
        </p>
      </LegalSection>

      <LegalSection heading="6. Auftragsverarbeitung & Sub-Auftragsverarbeiter">
        <p>
          Zur Leistungserbringung setzen wir sorgfältig ausgewählte Dienstleister ein, mit denen Verträge zur
          Auftragsverarbeitung gemäß Art. 28 DSGVO bestehen. Hierzu zählen typischerweise Anbieter für Telefonie,
          Sprach-zu-Text-Verarbeitung, Hosting, E-Mail-/SMS-Versand sowie Zahlungsabwicklung (Stripe). Eine stets aktuelle
          Übersicht der eingesetzten Sub-Auftragsverarbeiter stellen wir unseren Kunden in der Anwendung unter
          „Einstellungen → Datenschutz“ bereit.
        </p>
      </LegalSection>

      <LegalSection heading="7. Speicherdauer und Löschung">
        <p>
          Anrufdaten und Aufzeichnungen werden nur so lange gespeichert, wie es für die genannten Zwecke erforderlich
          ist. Der Betrieb kann die Aufbewahrungsdauer in der Anwendung konfigurieren (standardmäßig 30 Tage,
          Tonaufzeichnungen maximal 90 Tage). Nach Ablauf der Frist werden die Daten automatisch und unwiderruflich
          gelöscht. Gesetzliche Aufbewahrungspflichten (z. B. handels- und steuerrechtlich) bleiben unberührt.
        </p>
      </LegalSection>

      <LegalSection heading="8. Ihre Rechte">
        <p>Sie haben im Rahmen der gesetzlichen Voraussetzungen jederzeit das Recht auf:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Auskunft über die zu Ihrer Person verarbeiteten Daten (Art. 15 DSGVO);</li>
          <li>Berichtigung unrichtiger Daten (Art. 16 DSGVO);</li>
          <li>Löschung (Art. 17 DSGVO) und Einschränkung der Verarbeitung (Art. 18 DSGVO);</li>
          <li>Datenübertragbarkeit (Art. 20 DSGVO);</li>
          <li>Widerspruch gegen die Verarbeitung (Art. 21 DSGVO);</li>
          <li>Widerruf erteilter Einwilligungen mit Wirkung für die Zukunft (Art. 7 Abs. 3 DSGVO).</li>
        </ul>
        <p>
          Zudem besteht ein Beschwerderecht bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO). Anträge auf Auskunft,
          Export oder Löschung können auch über die Anwendung gestellt werden.
        </p>
      </LegalSection>

      <LegalSection heading="9. Cookies und lokale Speicherung">
        <p>
          Die Weboberfläche verwendet ausschließlich technisch notwendige Mechanismen. Zur Aufrechterhaltung der
          angemeldeten Sitzung speichern wir ein Zugriffstoken im lokalen Speicher (localStorage) Ihres Browsers sowie ein
          technisch notwendiges Sitzungs-Cookie für die Token-Erneuerung. Tracking- oder Marketing-Cookies setzen wir
          nicht ein.
        </p>
      </LegalSection>

      <LegalSection heading="10. Kontakt zum Datenschutz">
        <p>
          Bei Fragen zum Datenschutz oder zur Ausübung Ihrer Rechte wenden Sie sich an: [datenschutz@handwerk40.de].
        </p>
      </LegalSection>
    </LegalShell>
  );
}
