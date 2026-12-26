import type { Locale } from './i18n'

/**
 * Instructions for an AI agent that works with Rangeur through the
 * command line: the full guide, served at /agent.md and linked from the profile.
 */
export function agentInstructions(locale: Locale, site: string): string {
  const s = site.replace(/\/+$/, '')
  return locale === 'en' ? english(s) : dutch(s)
}

function dutch(site: string) {
  return `# Rangeur

Rangeur (${site}) is een app voor boekenlijsten: lijsten maken, boeken erop zetten, ze delen of samen bijhouden. Met de command line tool \`rangeur\` kun je alles wat de site kan.

## Installeren (eenmalig)

\`\`\`sh
mkdir -p ~/.local/bin
curl -fsSL ${site}/rangeur.mjs -o ~/.local/bin/rangeur && chmod +x ~/.local/bin/rangeur
rangeur status
\`\`\`

Je hebt Node 18 of nieuwer nodig. Staat \`~/.local/bin\` niet in je PATH, gebruik dan \`node ~/.local/bin/rangeur\`.

## Inloggen

Met een API-token (het makkelijkst). De gebruiker maakt het op ${site}/profiel, onder "API & CLI".

\`\`\`sh
export RANGEUR_TOKEN=rg_…        # of eenmalig: rangeur login --token -   (leest het token van stdin)
rangeur whoami                  # controleren of het werkt
\`\`\`

Behandel het token als een wachtwoord. Laat het nooit zien, zet het niet in logs, en sla het niet op in bestanden die je deelt. Exitcode 2 betekent dat het token ontbreekt of is ingetrokken: vraag de gebruiker dan om een nieuw token.

Zonder token kan het ook met een magic link:

1. Run \`rangeur login <email> --no-wait\`. Dat stuurt een inloglink naar dat adres.
2. Vraag de gebruiker om de link in de mail te openen, op welk apparaat dan ook.
3. Run \`rangeur login --wait\`. Dat haalt de sessie op.

## Werken met de CLI

- **Uitvoer:** als stdout geen terminal is, is de uitvoer JSON. Voortgang staat op stderr.
- **Fouten:** \`{"error": "…"}\`, met exitcode 1. Exitcode 2 betekent niet ingelogd: vraag de gebruiker om een (nieuw) token. Opnieuw proberen helpt dan niet.
- **Een lijst:** gebruik zijn code. Je vindt die als \`slug\` in \`rangeur lists\`. Een link of de exacte naam werkt ook.
- **Een boek op een lijst:** gebruik zijn nummer uit \`rangeur show <lijst>\`, of zijn \`entryId\`.
- **Een nieuw boek:** \`"Titel"\`, \`"Titel door Auteur"\` of een ISBN. Elk boek wordt opgezocht in Open Library en Google Books.
- **Alle commando's:** \`rangeur help\`, of \`rangeur help <commando>\`.

| Wat | Commando |
| --- | --- |
| Mijn lijsten | \`rangeur lists\` |
| Een lijst met boeken | \`rangeur show <lijst>\` |
| Lijst maken | \`rangeur create "Naam" [--book "Titel door Auteur"]… [--description …] [--public] [--tips]\` |
| Boeken toevoegen | \`rangeur add <lijst> "Titel door Auteur" 9780141036144\` |
| Boek weghalen | \`rangeur remove <lijst> <nummer>\` |
| Notitie bij een boek | \`rangeur note <lijst> <nummer> "tekst"\` |
| Link bij een boek | \`rangeur link <lijst> <nummer> https://… [--title "…"]\` (boekhandel, recensie, interview; zonder link weghalen) |
| Ook op een andere lijst | \`rangeur copy <lijst> <nummer>…\\|all --to <lijst>\` of \`--new --name "Naam"\` |
| Verplaatsen | \`rangeur move <lijst> <nummer>… --to <lijst>\` |
| Sorteren | \`rangeur order <lijst> --by title\\|author\\|newest\\|oldest\` |
| Wijzigen | \`rangeur update <lijst> [--title …] [--description …] [--public\\|--private] [--tips\\|--no-tips]\` |
| Waar liggen de boeken | \`rangeur location <lijst> --postcode 1091AB [--kind home\\|public]\` |
| Samen bijhouden | \`rangeur invite <lijst>\`, \`join <link>\`, \`leave <lijst>\`, \`kick <lijst> <naam>\` |
| Foto van boekenkast | \`rangeur scan foto.jpg [--to <lijst> \\| --new --name "Naam"]\` |
| Importeren | \`rangeur import <link\\|bestand\\|-> [--titles] [--to <lijst> \\| --new --name "Naam"]\` |
| Boek zoeken | \`rangeur search "woorden"\`, \`rangeur isbn <isbn>\` |
| Waar gaat het over | \`rangeur about <lijst> <nummer>\` |
| Openbare lijsten | \`rangeur discover [woorden]\`, \`rangeur user <handle>\` |

## Afspraken

- **Weggooien:** \`rangeur delete <lijst> --yes\` is definitief. Vraag de gebruiker eerst of het echt weg mag.
- **Openbaar maken:** \`--public\` zet een lijst op de openbare profielpagina van de gebruiker. Doe dat alleen als de gebruiker daarom vraagt.
- **Uitnodigingslink:** wie de link heeft, kan boeken toevoegen en weghalen. Deel hem alleen met wie de gebruiker noemt.
- **Scan en import:** die tonen eerst wat er gevonden is. Laat de gebruiker die lijst zien voor je opslaat met \`--to\` of \`--new\`, tenzij ze al zeiden dat het mag.
- **Na een wijziging:** geef de link naar de lijst (\`url\` in de uitvoer), zodat de gebruiker hem kan bekijken.
`
}

function english(site: string) {
  return `# Rangeur

Rangeur (${site}) is an app for book lists: make lists, put books on them, share them or keep them together. The command line tool \`rangeur\` can do everything the site can.

## Install (once)

\`\`\`sh
mkdir -p ~/.local/bin
curl -fsSL ${site}/rangeur.mjs -o ~/.local/bin/rangeur && chmod +x ~/.local/bin/rangeur
rangeur status
\`\`\`

It needs Node 18 or newer. If \`~/.local/bin\` is not on your PATH, use \`node ~/.local/bin/rangeur\`.

## Logging in

With an API token (easiest). The user makes one on ${site}/profiel, under "API & CLI".

\`\`\`sh
export RANGEUR_TOKEN=rg_…        # or once: rangeur login --token -   (reads the token from stdin)
rangeur whoami                  # check that it works
\`\`\`

Treat the token as a password. Never show it, never log it, and never put it in files you share. Exit code 2 means the token is missing or was revoked: then ask the user for a new token.

Without a token you can also use a magic link:

1. Run \`rangeur login <email> --no-wait\`. This sends a login link to that address.
2. Ask the user to open the link in the email, on any device.
3. Run \`rangeur login --wait\`. This fetches the session.

## Working with the CLI

- **Output:** when stdout is not a terminal, output is JSON. Progress goes to stderr. Add \`--lang en\` for English messages.
- **Errors:** \`{"error": "…"}\`, with exit code 1. Exit code 2 means not logged in: ask the user for a (new) token. Retrying does not help then.
- **A list:** use its code. You find it as \`slug\` in \`rangeur lists\`. A link or the exact name works too.
- **A book on a list:** use its number from \`rangeur show <list>\`, or its \`entryId\`.
- **A new book:** \`"Title"\`, \`"Title by Author"\` or an ISBN. Each book is looked up in Open Library and Google Books.
- **All commands:** \`rangeur help\`, or \`rangeur help <command>\`.

| What | Command |
| --- | --- |
| My lists | \`rangeur lists\` |
| One list with its books | \`rangeur show <list>\` |
| Make a list | \`rangeur create "Name" [--book "Title by Author"]… [--description …] [--public] [--tips]\` |
| Add books | \`rangeur add <list> "Title by Author" 9780141036144\` |
| Remove a book | \`rangeur remove <list> <number>\` |
| Note on a book | \`rangeur note <list> <number> "text"\` |
| Link on a book | \`rangeur link <list> <number> https://… [--title "…"]\` (bookshop, review, interview; without a link to remove it) |
| Also on another list | \`rangeur copy <list> <number>…\\|all --to <list>\` or \`--new --name "Name"\` |
| Move | \`rangeur move <list> <number>… --to <list>\` |
| Sort | \`rangeur order <list> --by title\\|author\\|newest\\|oldest\` |
| Change | \`rangeur update <list> [--title …] [--description …] [--public\\|--private] [--tips\\|--no-tips]\` |
| Where the books are | \`rangeur location <list> --postcode 1091AB [--kind home\\|public]\` |
| Keep together | \`rangeur invite <list>\`, \`join <link>\`, \`leave <list>\`, \`kick <list> <name>\` |
| Photo of a bookcase | \`rangeur scan photo.jpg [--to <list> \\| --new --name "Name"]\` |
| Import | \`rangeur import <link\\|file\\|-> [--titles] [--to <list> \\| --new --name "Name"]\` |
| Find a book | \`rangeur search "words"\`, \`rangeur isbn <isbn>\` |
| What it is about | \`rangeur about <list> <number>\` |
| Public lists | \`rangeur discover [words]\`, \`rangeur user <handle>\` |

## Ground rules

- **Deleting:** \`rangeur delete <list> --yes\` is final. Ask the user first whether it may really go.
- **Making a list public:** \`--public\` puts a list on the user's public profile page. Only do that when the user asks for it.
- **Invitation link:** whoever has the link can add and remove books. Only share it with the people the user names.
- **Scan and import:** these first show what was found. Show the user that list before you save with \`--to\` or \`--new\`, unless they already said you may.
- **After a change:** give the link to the list (\`url\` in the output), so the user can look at it.
`
}

/** The short text a user gives their own agent: how to start, with the token as an environment variable */
export function agentPrompt(locale: Locale, site: string): string {
  const s = site.replace(/\/+$/, '')
  return locale === 'en'
    ? `You can use Rangeur (${s}) to keep my book lists: make lists, add books, read in photos of bookcases and share lists.
Setup (Node.js 18+):
  curl -fsSL ${s}/rangeur.mjs -o rangeur.mjs
  export RANGEUR_TOKEN=<my Rangeur API token>
Then run "node rangeur.mjs help" and read ${s}/agent.md?lang=en before you start.
Examples:
  node rangeur.mjs lists --json
  node rangeur.mjs add <list> "Title by Author" --json
  node rangeur.mjs scan bookcase.jpg --new --name "My bookcase" --json
Never show or store the token. Do not delete lists or make anything public unless I ask.`
    : `Je kunt Rangeur (${s}) gebruiken om mijn boekenlijsten bij te houden: lijsten maken, boeken toevoegen, foto's van boekenkasten inlezen en lijsten delen.
Installeren (Node.js 18+):
  curl -fsSL ${s}/rangeur.mjs -o rangeur.mjs
  export RANGEUR_TOKEN=<mijn Rangeur API-token>
Run daarna "node rangeur.mjs help" en lees ${s}/agent.md?lang=nl voor je begint.
Voorbeelden:
  node rangeur.mjs lists --json
  node rangeur.mjs add <lijst> "Titel door Auteur" --json
  node rangeur.mjs scan kast.jpg --new --name "Mijn boekenkast" --json
Laat het token nooit zien en bewaar het niet. Gooi geen lijsten weg en maak niets openbaar tenzij ik erom vraag.`
}
