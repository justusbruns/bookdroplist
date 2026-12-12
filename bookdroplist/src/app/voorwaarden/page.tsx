import type { Metadata } from 'next'
import LegalPage, { type LegalSection } from '@/components/LegalPage'
import { getLocale } from '@/lib/locale'

const EMAIL = 'contact@convinceagency.com'

const nl: { title: string; updated: string; sections: LegalSection[] } = {
  title: 'Gebruiksvoorwaarden',
  updated: 'Laatst bijgewerkt: 12 december 2026',
  sections: [
    {
      h: 'De dienst',
      body: [
        'Leesplank wordt beheerd door Convince BV, Krugerplein 4-1, 1091 KX Amsterdam, Nederland. Met Leesplank maak je lijsten van boeken, van een foto van je boekenkast, een link, een stukje tekst of door te zoeken, en deel je die lijsten met anderen, op je eigen pagina of met wie in de buurt woont. Door de dienst te gebruiken ga je akkoord met deze voorwaarden.',
      ],
    },
    {
      h: 'Boeken herkend door AI: kijk ze even na',
      body: [
        'Boeken op foto’s en in teksten worden door AI gelezen en daarna opgezocht in openbare boekbronnen. Dat gaat meestal goed, maar niet altijd: een titel kan verkeerd gelezen zijn, een boek kan aan de verkeerde uitgave of schrijver gekoppeld zijn, of een boek kan ontbreken. Kijk je lijst na voordat je hem deelt.',
      ],
    },
    {
      h: 'Je account en je lijsten',
      body: [
        'Je logt in met een link die we naar je e-mailadres sturen. Je bent verantwoordelijk voor wat er met je account gebeurt; deel je inloglinks niet met anderen.',
        'Je lijsten zijn van jou. Maak je een lijst openbaar, zet je hem op je eigen pagina of deel je de link, dan geef je Leesplank een niet-exclusieve licentie om die lijst op het platform te tonen aan wie hem mag zien. Nodig je anderen uit om mee te doen of zet je een lijst open voor iedereen met de link, dan kunnen zij er boeken aan toevoegen; jij blijft de eigenaar.',
      ],
    },
    {
      h: 'Verantwoordelijkheid voor wat je instuurt',
      body: [
        'Je bent zelf verantwoordelijk voor alles wat je bij Leesplank instuurt of publiceert: foto’s, links, teksten, lijstnamen, beschrijvingen en locaties. Je staat ervoor in dat je dat mag, dat het geen inbreuk maakt op rechten van anderen en dat er zonder grondslag geen persoonsgegevens van anderen in staan. Fotografeer dus je boeken, geen mensen.',
        'Leesplank is een technische dienst: we verwerken je content in jouw opdracht en controleren die niet vooraf. Voor wat gebruikers publiceren treden we op als hostingdienst in de zin van de Europese Digital Services Act. Je vrijwaart Convince BV voor aanspraken van derden die voortkomen uit content die jij hebt ingestuurd of gepubliceerd, of uit jouw schending van deze voorwaarden of de wet.',
      ],
    },
    {
      h: 'Boekgegevens van anderen',
      body: [
        'Titels, schrijvers, beschrijvingen en omslagen komen uit openbare bronnen zoals Open Library, Google Books, Wikipedia, Wikidata en Inventaire. Die gegevens blijven van hun makers; we tonen ze ter informatie, met een verwijzing waar dat kan, en staan niet in voor hun juistheid.',
      ],
    },
    {
      h: 'Boeken lenen, weggeven of verkopen',
      body: [
        'Leesplank helpt je boeken te delen met anderen. Spreek je met iemand af om een boek te lenen, weg te geven of te verkopen, dan is dat een afspraak tussen jullie: Convince BV is daar geen partij bij en is niet verantwoordelijk voor de staat van boeken, het terugbrengen ervan of de afhandeling. Spreek af op een plek waar je je prettig voelt.',
      ],
    },
    {
      h: 'Content melden',
      body: [
        `Vind je dat iets op Leesplank inbreuk maakt op je rechten of onrechtmatig is? Mail dan naar ${EMAIL} met de link naar de content, welk recht geschonden wordt, je contactgegevens en een verklaring dat je melding naar beste weten juist is. We beoordelen meldingen snel en verwijderen of verbergen content die evident onrechtmatig is, doorgaans binnen enkele werkdagen. We kunnen degene die de content plaatste hierover informeren; herhaalde inbreuk kan leiden tot schorsing van het account.`,
      ],
    },
    {
      h: 'Redelijk gebruik',
      body: [
        'Misbruik de dienst niet: geen grootschalige scraping, geen pogingen de dienst te verstoren of te overbelasten, geen doorverkoop en geen gebruik van de herkenning voor iets anders dan boeken. We kunnen gebruikslimieten toepassen om de dienst voor iedereen beschikbaar te houden.',
      ],
    },
    {
      h: 'Beschikbaarheid en aansprakelijkheid',
      body: [
        'De dienst wordt geleverd zoals hij is, zonder garanties over beschikbaarheid of geschiktheid voor een bepaald doel. Voor zover de wet dat toestaat is Convince BV niet aansprakelijk voor indirecte schade of gevolgschade door het gebruik van de dienst, voor gegevensverlies, voor content die gebruikers insturen of publiceren of voor afspraken tussen gebruikers. Niets in deze voorwaarden beperkt aansprakelijkheid bij opzet of grove nalatigheid.',
      ],
    },
    {
      h: 'Wijzigingen en opzeggen',
      body: [
        `We kunnen (delen van) de dienst wijzigen of stopzetten en deze voorwaarden bijwerken; belangrijke wijzigingen kondigen we aan op de site. Je kunt op elk moment stoppen. Je lijsten kun je zelf verwijderen; wil je je account laten verwijderen, mail dan naar ${EMAIL}.`,
      ],
    },
    {
      h: 'Toepasselijk recht en contact',
      body: [
        `Op deze voorwaarden is Nederlands recht van toepassing; geschillen worden voorgelegd aan de bevoegde rechter in Amsterdam. Vragen: ${EMAIL}.`,
      ],
    },
  ],
}

const en: typeof nl = {
  title: 'Terms of use',
  updated: 'Last updated: 12 December 2026',
  sections: [
    {
      h: 'The service',
      body: [
        'Leesplank is operated by Convince BV, Krugerplein 4-1, 1091 KX Amsterdam, the Netherlands. With Leesplank you make lists of books, from a photo of your bookcase, a link, a piece of text or by searching, and share those lists with others, on your own page or with people nearby. By using the service you agree to these terms.',
      ],
    },
    {
      h: 'Books recognised by AI: check them',
      body: [
        'Books in photos and texts are read by AI and then looked up in public book sources. That usually works, but not always: a title can be misread, a book can be linked to the wrong edition or author, or a book can be missing. Check your list before you share it.',
      ],
    },
    {
      h: 'Your account and your lists',
      body: [
        'You log in with a link we send to your email address. You are responsible for what happens with your account; do not share your login links with others.',
        'Your lists are yours. When you make a list public, put it on your own page or share its link, you give Leesplank a non-exclusive licence to show that list on the platform to whoever may see it. When you invite others to join or open a list to anyone with the link, they can add books to it; you remain the owner.',
      ],
    },
    {
      h: 'Responsibility for what you submit',
      body: [
        'You alone are responsible for everything you submit to or publish on Leesplank: photos, links, texts, list names, descriptions and locations. You warrant that you are allowed to, that it does not infringe the rights of others and that it contains no personal data of others without a legal basis. So photograph your books, not people.',
        'Leesplank is a technical service: we process your content on your instructions and do not check it beforehand. For what users publish we act as a hosting service within the meaning of the European Digital Services Act. You indemnify Convince BV against third-party claims arising from content you submitted or published, or from your breach of these terms or the law.',
      ],
    },
    {
      h: 'Book data from others',
      body: [
        'Titles, authors, descriptions and covers come from public sources such as Open Library, Google Books, Wikipedia, Wikidata and Inventaire. That data remains its creators’; we show it for information, with a reference where possible, and do not vouch for its accuracy.',
      ],
    },
    {
      h: 'Lending, giving away or selling books',
      body: [
        'Leesplank helps you share books with others. When you agree with someone to lend, give away or sell a book, that is an agreement between the two of you: Convince BV is not a party to it and is not responsible for the condition of books, their return or how the exchange is handled. Meet somewhere you feel comfortable.',
      ],
    },
    {
      h: 'Reporting content',
      body: [
        `Do you think something on Leesplank infringes your rights or is unlawful? Email ${EMAIL} with the link to the content, which right is infringed, your contact details and a statement that your report is accurate to the best of your knowledge. We review reports quickly and remove or hide content that is evidently unlawful, usually within a few working days. We may inform the person who posted the content; repeated infringement can lead to suspension of the account.`,
      ],
    },
    {
      h: 'Fair use',
      body: [
        'Do not misuse the service: no large-scale scraping, no attempts to disrupt or overload the service, no reselling and no use of the recognition for anything other than books. We may apply usage limits to keep the service available to everyone.',
      ],
    },
    {
      h: 'Availability and liability',
      body: [
        'The service is provided as is, without warranties of availability or fitness for a particular purpose. To the extent permitted by law, Convince BV is not liable for indirect or consequential damage from using the service, for data loss, for content users submit or publish or for agreements between users. Nothing in these terms limits liability for intent or gross negligence.',
      ],
    },
    {
      h: 'Changes and ending',
      body: [
        `We may change or discontinue (parts of) the service and update these terms; we announce important changes on the site. You can stop at any time. You can delete your lists yourself; to have your account deleted, email ${EMAIL}.`,
      ],
    },
    {
      h: 'Governing law and contact',
      body: [
        `These terms are governed by Dutch law; disputes are submitted to the competent court in Amsterdam. Questions: ${EMAIL}.`,
      ],
    },
  ],
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getLocale()) === 'en' ? 'Terms' : 'Voorwaarden' }
}

export default async function TermsPage() {
  const t = (await getLocale()) === 'en' ? en : nl
  return <LegalPage {...t} />
}
