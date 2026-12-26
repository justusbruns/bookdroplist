import type { Metadata } from 'next'
import LegalPage, { type LegalSection } from '@/components/LegalPage'
import { getLocale } from '@/lib/locale'

const EMAIL = 'contact@convinceagency.com'

const nl: { title: string; updated: string; sections: LegalSection[] } = {
  title: 'Privacybeleid',
  updated: 'Laatst bijgewerkt: 12 december 2026',
  sections: [
    {
      h: 'Wie we zijn',
      body: [
        `Rangeur wordt beheerd door Convince BV, Krugerplein 4-1, 1091 KX Amsterdam, Nederland. Convince BV is de verwerkingsverantwoordelijke voor de persoonsgegevens in dit beleid. Vragen of verzoeken: ${EMAIL}.`,
      ],
    },
    {
      h: 'Wat we verzamelen',
      body: [
        [
          'Account: je e-mailadres, waarmee je inlogt via een link, en als je die invult je naam, je profielfoto en het adres van je eigen pagina. Stel je een wachtwoord in, dan bewaart Supabase daarvan alleen een versleutelde afdruk, nooit het wachtwoord zelf. Je profielfoto is openbaar te zien op je pagina.',
          'Je lijsten: de boeken erop, de naam, beschrijving en het soort lijst, wie er meedoet en, als je die kiest, een plek. Voor een privélijst bewaren we die plek afgerond op zo’n 500 meter, met de naam van de buurt; voor een openbare plek zoals een minibieb het precieze punt en het adres.',
          'Foto’s: een foto van je boeken wordt verkleind en naar een AI-dienst gestuurd om de boeken te lezen. We houden de foto alleen vast zolang dat lezen duurt en slaan hem niet op.',
          'Covers: een foto die je zelf als cover van een boek kiest, bewaren we en is openbaar te zien, net als het boek.',
          'Links en tekst die je plakt: we halen de pagina op en laten de tekst door een AI-dienst lezen om er boeken in te vinden. De link van de pagina kan als bron bij een boek op je lijst komen te staan.',
          'Cookies: een inlogcookie zodat je ingelogd blijft en, als je een taal kiest, een cookie met die taal. Je keuze voor licht of donker staat alleen in je browser. We gebruiken geen advertentie- of analysecookies en volgen je niet over andere sites.',
        ],
      ],
    },
    {
      h: 'Dienstverleners die we gebruiken',
      body: [
        'We delen gegevens alleen met de verwerkers die nodig zijn om Rangeur te laten werken:',
        [
          'Supabase: database, inloggen, profielfoto’s en zelfgekozen covers.',
          'Resend: verstuurt de inloglink naar je e-mailadres.',
          'Vercel: hosting van de website.',
          'Google (Gemini): leest de foto’s en teksten die je aanlevert, alleen om er boeken in te herkennen.',
          'OpenStreetMap (Nominatim): zet een plek die je kiest om in een buurt- of adresnaam; daarvoor gaan alleen de coördinaten mee.',
          'Open Library, Google Books, Wikipedia, Wikidata en Inventaire: hier zoeken we boeken op. Daarvoor gaan alleen titels, schrijvers en ISBN’s mee, geen gegevens over jou.',
          'FxTwitter: haalt de tekst en foto’s op van een openbare post op X waarvan je de link deelt. Daarvoor gaat alleen het nummer van de post mee.',
        ],
      ],
    },
    {
      h: 'Waarom we je gegevens verwerken',
      body: [
        'Om de dienst te leveren (lijsten maken, bewaren, tonen en delen; je account), om je de inloglink te sturen, om de dienst te beveiligen en om te voldoen aan wettelijke verplichtingen. De grondslagen onder de AVG zijn de uitvoering van de overeenkomst met jou (de dienst) en ons gerechtvaardigd belang bij het beveiligen en verbeteren ervan.',
      ],
    },
    {
      h: 'Wie wat kan zien',
      body: [
        'Een lijst is privé tot je hem deelt. Een openbare lijst en je eigen pagina zijn te zien voor iedereen met de link; je naam staat erbij als eigenaar. Wie meedoet aan een lijst ziet de namen van de andere deelnemers. Je e-mailadres tonen we aan niemand.',
      ],
    },
    {
      h: 'Bewaren en verwijderen',
      body: [
        `We bewaren je gegevens zolang je account bestaat. Lijsten en boeken kun je zelf verwijderen. Om je account en de bijbehorende persoonsgegevens te laten verwijderen mail je ${EMAIL}; we verwerken je verzoek binnen 30 dagen.`,
      ],
    },
    {
      h: 'Jouw rechten',
      body: [
        'Onder de AVG heb je recht op inzage, correctie, verwijdering en overdraagbaarheid van je persoonsgegevens, en op beperking van of bezwaar tegen de verwerking. Je kunt ook een klacht indienen bij de Autoriteit Persoonsgegevens.',
      ],
    },
    {
      h: 'Wijzigingen',
      body: [
        'We kunnen dit beleid bijwerken als de dienst verandert. Belangrijke wijzigingen kondigen we aan op de site; de datum bovenaan geeft de actuele versie aan.',
      ],
    },
  ],
}

const en: typeof nl = {
  title: 'Privacy policy',
  updated: 'Last updated: 12 December 2026',
  sections: [
    {
      h: 'Who we are',
      body: [
        `Rangeur is operated by Convince BV, Krugerplein 4-1, 1091 KX Amsterdam, the Netherlands. Convince BV is the controller of the personal data in this policy. Questions or requests: ${EMAIL}.`,
      ],
    },
    {
      h: 'What we collect',
      body: [
        [
          'Account: your email address, which you log in with via a link, and, if you fill them in, your name, your profile photo and the address of your own page. If you set a password, Supabase stores only a hashed form of it, never the password itself. Your profile photo is public on your page.',
          'Your lists: the books on them, the name, description and kind of list, who takes part and, if you choose one, a place. For a private list we store that place rounded to about 500 metres, with the name of the neighbourhood; for a public spot such as a little free library, the exact point and its address.',
          'Photos: a photo of your books is scaled down and sent to an AI service to read the books. We hold the photo only while it is being read and do not store it.',
          'Covers: a photo you choose yourself as a book’s cover is stored and is public, like the book.',
          'Links and text you paste: we fetch the page and have the text read by an AI service to find books in it. The page’s link may appear as the source of a book on your list.',
          'Cookies: a login cookie so you stay logged in and, if you choose a language, a cookie with that language. Your choice of light or dark is kept only in your browser. We use no advertising or analytics cookies and do not track you across other sites.',
        ],
      ],
    },
    {
      h: 'Service providers we use',
      body: [
        'We share data only with the processors needed to run Rangeur:',
        [
          'Supabase: database, login, profile photos and covers you choose yourself.',
          'Resend: sends the login link to your email address.',
          'Vercel: website hosting.',
          'Google (Gemini): reads the photos and texts you provide, only to recognise books in them.',
          'OpenStreetMap (Nominatim): turns a place you choose into a neighbourhood or address name; only the coordinates are sent.',
          'Open Library, Google Books, Wikipedia, Wikidata and Inventaire: where we look books up. Only titles, authors and ISBNs are sent, nothing about you.',
          'FxTwitter: fetches the text and photos of a public post on X whose link you share. Only the number of the post is sent.',
        ],
      ],
    },
    {
      h: 'Why we process your data',
      body: [
        'To provide the service (making, keeping, showing and sharing lists; your account), to send you the login link, to secure the service and to meet legal obligations. The legal bases under the GDPR are the performance of our agreement with you (the service) and our legitimate interest in securing and improving it.',
      ],
    },
    {
      h: 'Who can see what',
      body: [
        'A list is private until you share it. A public list and your own page can be seen by anyone with the link; your name is shown as the owner. People who take part in a list see the names of the other members. We show your email address to no one.',
      ],
    },
    {
      h: 'Keeping and deleting',
      body: [
        `We keep your data as long as your account exists. You can delete lists and books yourself. To have your account and its personal data deleted, email ${EMAIL}; we handle your request within 30 days.`,
      ],
    },
    {
      h: 'Your rights',
      body: [
        'Under the GDPR you have the right to access, correct, delete and port your personal data, and to restrict or object to its processing. You can also lodge a complaint with the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).',
      ],
    },
    {
      h: 'Changes',
      body: [
        'We may update this policy as the service changes. We announce important changes on the site; the date at the top shows the current version.',
      ],
    },
  ],
}

export const metadata: Metadata = { title: 'Privacy' }

export default async function PrivacyPage() {
  const t = (await getLocale()) === 'en' ? en : nl
  return <LegalPage {...t} />
}
