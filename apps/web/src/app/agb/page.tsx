import type { Metadata } from 'next';
import { LegalShell, LegalSection, LegalNote } from '@/components/legal';

export const metadata: Metadata = {
  title: 'AGB — Handwerk40',
  description: 'Allgemeine Geschäftsbedingungen für die Nutzung von Handwerk40.',
};

export default function AgbPage() {
  return (
    <LegalShell
      title="Allgemeine Geschäftsbedingungen"
      updated="18. Juni 2026"
      intro={
        <LegalNote>
          Mustervorlage für die Nutzung im B2B-Bereich. Vor Inbetriebnahme durch eine Rechtsberatung zu prüfen und an die
          tatsächlichen Verhältnisse des Betreibers anzupassen.
        </LegalNote>
      }
    >
      <LegalSection heading="§ 1 Geltungsbereich">
        <p>
          Diese Allgemeinen Geschäftsbedingungen (AGB) gelten für alle Verträge über die Nutzung der
          Software-as-a-Service-Lösung „Handwerk40“ (nachfolgend „Dienst“) zwischen der [Handwerk40 GmbH] (nachfolgend
          „Anbieter“) und ihren Kunden. Das Angebot richtet sich ausschließlich an Unternehmer im Sinne des § 14 BGB.
          Abweichende Bedingungen des Kunden finden keine Anwendung, sofern ihrer Geltung nicht ausdrücklich zugestimmt
          wurde.
        </p>
      </LegalSection>

      <LegalSection heading="§ 2 Vertragsgegenstand">
        <p>
          Der Anbieter stellt einen KI-gestützten Telefonempfang bereit, der eingehende Anrufe entgegennimmt, Anliegen
          qualifiziert, den Kunden benachrichtigt und — je nach gebuchtem Tarif — Termine bucht sowie Angebote erstellt.
          Der konkrete Funktionsumfang ergibt sich aus der jeweiligen Tarifbeschreibung zum Zeitpunkt des
          Vertragsschlusses.
        </p>
      </LegalSection>

      <LegalSection heading="§ 3 Vertragsschluss und Testphase">
        <p>
          Der Vertrag kommt mit der Freischaltung des Kontos zustande. Der Anbieter bietet eine kostenlose Testphase von
          14 Tagen an. Wird das Abonnement nicht vor Ablauf der Testphase aktiv beendet, geht es in das gewählte
          kostenpflichtige Tarifmodell über.
        </p>
      </LegalSection>

      <LegalSection heading="§ 4 Preise und Zahlungsbedingungen">
        <p>
          Es gelten die zum Zeitpunkt der Buchung ausgewiesenen Preise. Alle Preise verstehen sich zuzüglich der
          gesetzlichen Umsatzsteuer. Jeder Tarif enthält ein monatliches Kontingent an Inklusivminuten; darüber
          hinausgehende Nutzung wird gemäß dem ausgewiesenen Minutenpreis abgerechnet. Die Abrechnung und der Einzug
          erfolgen über den Zahlungsdienstleister Stripe. Bei fehlgeschlagener Zahlung ist der Anbieter berechtigt, den
          Dienst nach angemessener Frist auszusetzen.
        </p>
      </LegalSection>

      <LegalSection heading="§ 5 Laufzeit und Kündigung">
        <p>
          Der Vertrag wird je nach Wahl mit monatlicher oder jährlicher Abrechnungsperiode geschlossen und verlängert sich
          automatisch um die jeweilige Periode, sofern er nicht zum Ende der laufenden Periode gekündigt wird. Die
          Kündigung kann jederzeit über die Anwendung erklärt werden. Das Recht zur außerordentlichen Kündigung aus
          wichtigem Grund bleibt unberührt.
        </p>
      </LegalSection>

      <LegalSection heading="§ 6 Pflichten des Kunden">
        <p>
          Der Kunde ist dafür verantwortlich, die Rufumleitung auf die ihm zugewiesene Nummer einzurichten. Er stellt
          sicher, dass die Nutzung des Dienstes im Einklang mit den gesetzlichen Vorgaben erfolgt, und unterlässt jede
          rechtswidrige Nutzung. Der Kunde hält Zugangsdaten geheim und informiert den Anbieter unverzüglich über einen
          etwaigen Missbrauch.
        </p>
      </LegalSection>

      <LegalSection heading="§ 7 Verfügbarkeit">
        <p>
          Der Anbieter bemüht sich um eine hohe Verfügbarkeit des Dienstes. Hiervon ausgenommen sind Zeiten, in denen der
          Dienst aufgrund von Wartungsarbeiten, höherer Gewalt oder aus anderen, nicht vom Anbieter zu vertretenden
          Gründen nicht erreichbar ist. Wartungsarbeiten werden, soweit möglich, vorab angekündigt.
        </p>
      </LegalSection>

      <LegalSection heading="§ 8 Datenschutz und Auftragsverarbeitung">
        <p>
          Soweit der Anbieter im Auftrag des Kunden personenbezogene Daten verarbeitet, schließen die Parteien einen
          Vertrag zur Auftragsverarbeitung gemäß Art. 28 DSGVO. Einzelheiten zur Verarbeitung ergeben sich aus der
          Datenschutzerklärung und dem Auftragsverarbeitungsvertrag.
        </p>
      </LegalSection>

      <LegalSection heading="§ 9 Haftung">
        <p>
          Der Anbieter haftet unbeschränkt für Vorsatz und grobe Fahrlässigkeit sowie für Schäden aus der Verletzung des
          Lebens, des Körpers oder der Gesundheit. Bei einfacher Fahrlässigkeit haftet der Anbieter nur bei Verletzung
          einer wesentlichen Vertragspflicht (Kardinalpflicht) und der Höhe nach begrenzt auf den vertragstypischen,
          vorhersehbaren Schaden. Im Übrigen ist die Haftung ausgeschlossen. Die Haftung nach dem Produkthaftungsgesetz
          bleibt unberührt.
        </p>
      </LegalSection>

      <LegalSection heading="§ 10 Schlussbestimmungen">
        <p>
          Es gilt das Recht der Bundesrepublik Deutschland unter Ausschluss des UN-Kaufrechts. Sofern der Kunde Kaufmann
          ist, ist Gerichtsstand der Sitz des Anbieters. Sollten einzelne Bestimmungen dieser AGB unwirksam sein, bleibt
          die Wirksamkeit der übrigen Bestimmungen unberührt.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
