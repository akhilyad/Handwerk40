import type { Metadata } from 'next';
import { LegalShell, LegalSection, LegalNote } from '@/components/legal';

export const metadata: Metadata = {
  title: 'Impressum — Handwerk40',
  description: 'Anbieterkennzeichnung gemäß § 5 DDG.',
};

export default function ImpressumPage() {
  return (
    <LegalShell
      title="Impressum"
      updated="18. Juni 2026"
      intro={
        <LegalNote>
          Mustervorlage. Vor Inbetriebnahme sind die mit eckigen Klammern markierten Platzhalter durch die echten
          Angaben des Betreibers zu ersetzen und durch eine Rechtsberatung zu prüfen.
        </LegalNote>
      }
    >
      <LegalSection heading="Angaben gemäß § 5 DDG">
        <p>
          [Handwerk40 GmbH]
          <br />
          [Musterstraße 1]
          <br />
          [10115 Berlin]
          <br />
          Deutschland
        </p>
      </LegalSection>

      <LegalSection heading="Vertreten durch">
        <p>[Geschäftsführer: Max Mustermann]</p>
      </LegalSection>

      <LegalSection heading="Kontakt">
        <p>
          Telefon: [+49 30 1234567]
          <br />
          E-Mail: [kontakt@handwerk40.de]
        </p>
      </LegalSection>

      <LegalSection heading="Registereintrag">
        <p>
          Eintragung im Handelsregister.
          <br />
          Registergericht: [Amtsgericht Berlin-Charlottenburg]
          <br />
          Registernummer: [HRB 123456 B]
        </p>
      </LegalSection>

      <LegalSection heading="Umsatzsteuer-Identifikationsnummer">
        <p>Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz: [DE123456789]</p>
      </LegalSection>

      <LegalSection heading="Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV">
        <p>
          [Max Mustermann]
          <br />
          [Musterstraße 1, 10115 Berlin]
        </p>
      </LegalSection>

      <LegalSection heading="Verbraucherstreitbeilegung">
        <p>
          Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer
          Verbraucherschlichtungsstelle teilzunehmen (§ 36 Verbraucherstreitbeilegungsgesetz). Handwerk40 richtet sich
          ausschließlich an Unternehmer im Sinne des § 14 BGB.
        </p>
      </LegalSection>

      <LegalSection heading="Haftung für Inhalte">
        <p>
          Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den allgemeinen
          Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet,
          übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf
          eine rechtswidrige Tätigkeit hinweisen.
        </p>
      </LegalSection>
    </LegalShell>
  );
}
