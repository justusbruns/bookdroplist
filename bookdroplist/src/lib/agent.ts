import type { Locale } from './i18n'

/**
 * Instructions for an AI agent that works with Leesplank through the
 * command line: the full guide, served at /agent.md (linked from the profile), and
 * downloadable as a skill (SKILL.md, with the frontmatter agents read).
 */
export function agentInstructions(locale: Locale, site: string): string {
  const s = site.replace(/\/+$/, '')
  return locale === 'en' ? english(s) : dutch(s)
}

function dutch(site: string) {
  return `---
name: leesplank
description: Boekenlijsten bijhouden op Leesplank (${site}) met de leesplank-CLI. Gebruik dit als de gebruiker boeken op een lijst wil zetten, een lijst wil maken, bekijken, delen of samen bijhouden, een foto van een boekenkast of een Goodreads-export wil inlezen, of wil weten welke boeken er op een lijst staan.
---

# Leesplank

Leesplank (${site}) is een app voor boekenlijsten: lijsten maken, boeken erop zetten, ze delen of samen bijhouden. Met de command line tool \`leesplank\` kun je alles wat de site kan.

## Installeren (eenmalig)

\`\`\`sh
mkdir -p ~/.local/bin
curl -fsSL ${site}/leesplank.mjs -o ~/.local/bin/leesplank && chmod +x ~/.local/bin/leesplank
leesplank status
\`\`\`

Je hebt Node 18 of nieuwer nodig. Staat \`~/.local/bin\` niet in je PATH, gebruik dan \`node ~/.local/bin/leesplank\`.

## Inloggen

Met een API-token (het makkelijkst). De gebruiker maakt het op ${site}/profiel, onder "API & CLI".

\`\`\`sh
export LEESPLANK_TOKEN=lp_…        # of eenmalig: leesplank login --token -   (leest het token van stdin)
leesplank whoami                  # controleren of het werkt
\`\`\`

Behandel het token als een wachtwoord. Laat het nooit zien, zet het niet in logs, en sla het niet op in bestanden die je deelt. Exitcode 2 betekent dat het token ontbreekt of is ingetrokken: vraag de gebruiker dan om een nieuw token.

Zonder token kan het ook met een magic link:

1. Run \`leesplank login <email> --no-wait\`. Dat stuurt een inloglink naar dat adres.
2. Vraag de gebruiker om de link in de mail te openen, op welk apparaat dan ook.
3. Run \`leesplank login --wait\`. Dat haalt de sessie op.

## Werken met de CLI

- **Uitvoer:** als stdout geen terminal is, is de uitvoer JSON. Voortgang staat op stderr.
- **Fouten:** \`{"error": "…"}\`, met exitcode 1. Exitcode 2 betekent niet ingelogd: vraag de gebruiker om een (nieuw) token. Opnieuw proberen helpt dan niet.
- **Een lijst:** gebruik zijn code. Je vindt die als \`slug\` in \`leesplank lists\`. Een link of de exacte naam werkt ook.
- **Een boek op een lijst:** gebruik zijn nummer uit \`leesplank show <lijst>\`, of zijn \`entryId\`.
- **Een nieuw boek:** \`"Titel"\`, \`"Titel door Auteur"\` of een ISBN. Elk boek wordt opgezocht in Open Library en Google Books.
- **Alle commando's:** \`leesplank help\`, of \`leesplank help <commando>\`.

| Wat | Commando |
| --- | --- |
| Mijn lijsten | \`leesplank lists\` |
| Een lijst met boeken | \`leesplank show <lijst>\` |
| Lijst maken | \`leesplank create "Naam" [--book "Titel door Auteur"]… [--description …] [--public] [--tips]\` |
| Boeken toevoegen | \`leesplank add <lijst> "Titel door Auteur" 9780141036144\` |
| Boek weghalen | \`leesplank remove <lijst> <nummer>\` |
| Notitie bij een boek | \`leesplank note <lijst> <nummer> "tekst"\` |
| Ook op een andere lijst | \`leesplank copy <lijst> <nummer>…\\|all --to <lijst>\` of \`--new --name "Naam"\` |
| Verplaatsen | \`leesplank move <lijst> <nummer>… --to <lijst>\` |
| Sorteren | \`leesplank order <lijst> --by title\\|author\\|newest\\|oldest\` |
| Wijzigen | \`leesplank update <lijst> [--title …] [--description …] [--public\\|--private] [--tips\\|--no-tips]\` |
| Waar liggen de boeken | \`leesplank location <lijst> --postcode 1091AB [--kind home\\|public]\` |
| Samen bijhouden | \`leesplank invite <lijst>\`, \`join <link>\`, \`leave <lijst>\`, \`kick <lijst> <naam>\` |
| Foto van boekenkast | \`leesplank scan foto.jpg [--to <lijst> \\| --new --name "Naam"]\` |
| Importeren | \`leesplank import <link\\|bestand\\|-> [--titles] [--to <lijst> \\| --new --name "Naam"]\` |
| Boek zoeken | \`leesplank search "woorden"\`, \`leesplank isbn <isbn>\` |
| Waar gaat het over | \`leesplank about <lijst> <nummer>\` |
| Openbare lijsten | \`leesplank discover [woorden]\`, \`leesplank user <handle>\` |

## Afspraken

- **Weggooien:** \`leesplank delete <lijst> --yes\` is definitief. Vraag de gebruiker eerst of het echt weg mag.
- **Openbaar maken:** \`--public\` zet een lijst op de openbare profielpagina van de gebruiker. Doe dat alleen als de gebruiker daarom vraagt.
- **Uitnodigingslink:** wie de link heeft, kan boeken toevoegen en weghalen. Deel hem alleen met wie de gebruiker noemt.
- **Scan en import:** die tonen eerst wat er gevonden is. Laat de gebruiker die lijst zien voor je opslaat met \`--to\` of \`--new\`, tenzij ze al zeiden dat het mag.
- **Na een wijziging:** geef de link naar de lijst (\`url\` in de uitvoer), zodat de gebruiker hem kan bekijken.
`
}

function english(site: string) {
  return `---
name: leesplank
description: Keep book lists on Leesplank (${site}) with the leesplank CLI. Use this when the user wants to put books on a list, make, view, share or keep a list together, read in a photo of a bookcase or a Goodreads export, or know which books are on a list.
---

# Leesplank

Leesplank (${site}) is an app for book lists: make lists, put books on them, share them or keep them together. The command line tool \`leesplank\` can do everything the site can.

## Install (once)

\`\`\`sh
mkdir -p ~/.local/bin
curl -fsSL ${site}/leesplank.mjs -o ~/.local/bin/leesplank && chmod +x ~/.local/bin/leesplank
leesplank status
\`\`\`

It needs Node 18 or newer. If \`~/.local/bin\` is not on your PATH, use \`node ~/.local/bin/leesplank\`.

## Logging in

With an API token (easiest). The user makes one on ${site}/profiel, under "API & CLI".

\`\`\`sh
export LEESPLANK_TOKEN=lp_…        # or once: leesplank login --token -   (reads the token from stdin)
leesplank whoami                  # check that it works
\`\`\`

Treat the token as a password. Never show it, never log it, and never put it in files you share. Exit code 2 means the token is missing or was revoked: then ask the user for a new token.

Without a token you can also use a magic link:

1. Run \`leesplank login <email> --no-wait\`. This sends a login link to that address.
2. Ask the user to open the link in the email, on any device.
3. Run \`leesplank login --wait\`. This fetches the session.

## Working with the CLI

- **Output:** when stdout is not a terminal, output is JSON. Progress goes to stderr. Add \`--lang en\` for English messages.
- **Errors:** \`{"error": "…"}\`, with exit code 1. Exit code 2 means not logged in: ask the user for a (new) token. Retrying does not help then.
- **A list:** use its code. You find it as \`slug\` in \`leesplank lists\`. A link or the exact name works too.
- **A book on a list:** use its number from \`leesplank show <list>\`, or its \`entryId\`.
- **A new book:** \`"Title"\`, \`"Title by Author"\` or an ISBN. Each book is looked up in Open Library and Google Books.
- **All commands:** \`leesplank help\`, or \`leesplank help <command>\`.

| What | Command |
| --- | --- |
| My lists | \`leesplank lists\` |
| One list with its books | \`leesplank show <list>\` |
| Make a list | \`leesplank create "Name" [--book "Title by Author"]… [--description …] [--public] [--tips]\` |
| Add books | \`leesplank add <list> "Title by Author" 9780141036144\` |
| Remove a book | \`leesplank remove <list> <number>\` |
| Note on a book | \`leesplank note <list> <number> "text"\` |
| Also on another list | \`leesplank copy <list> <number>…\\|all --to <list>\` or \`--new --name "Name"\` |
| Move | \`leesplank move <list> <number>… --to <list>\` |
| Sort | \`leesplank order <list> --by title\\|author\\|newest\\|oldest\` |
| Change | \`leesplank update <list> [--title …] [--description …] [--public\\|--private] [--tips\\|--no-tips]\` |
| Where the books are | \`leesplank location <list> --postcode 1091AB [--kind home\\|public]\` |
| Keep together | \`leesplank invite <list>\`, \`join <link>\`, \`leave <list>\`, \`kick <list> <name>\` |
| Photo of a bookcase | \`leesplank scan photo.jpg [--to <list> \\| --new --name "Name"]\` |
| Import | \`leesplank import <link\\|file\\|-> [--titles] [--to <list> \\| --new --name "Name"]\` |
| Find a book | \`leesplank search "words"\`, \`leesplank isbn <isbn>\` |
| What it is about | \`leesplank about <list> <number>\` |
| Public lists | \`leesplank discover [words]\`, \`leesplank user <handle>\` |

## Ground rules

- **Deleting:** \`leesplank delete <list> --yes\` is final. Ask the user first whether it may really go.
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
    ? `You can use Leesplank (${s}) to keep my book lists: make lists, add books, read in photos of bookcases and share lists.
Setup (Node.js 18+):
  curl -fsSL ${s}/leesplank.mjs -o leesplank.mjs
  export LEESPLANK_TOKEN=<my Leesplank API token>
Then run "node leesplank.mjs help" and read ${s}/agent.md?lang=en before you start.
Examples:
  node leesplank.mjs lists --json
  node leesplank.mjs add <list> "Title by Author" --json
  node leesplank.mjs scan bookcase.jpg --new --name "My bookcase" --json
Never show or store the token. Do not delete lists or make anything public unless I ask.`
    : `Je kunt Leesplank (${s}) gebruiken om mijn boekenlijsten bij te houden: lijsten maken, boeken toevoegen, foto's van boekenkasten inlezen en lijsten delen.
Installeren (Node.js 18+):
  curl -fsSL ${s}/leesplank.mjs -o leesplank.mjs
  export LEESPLANK_TOKEN=<mijn Leesplank API-token>
Run daarna "node leesplank.mjs help" en lees ${s}/agent.md?lang=nl voor je begint.
Voorbeelden:
  node leesplank.mjs lists --json
  node leesplank.mjs add <lijst> "Titel door Auteur" --json
  node leesplank.mjs scan kast.jpg --new --name "Mijn boekenkast" --json
Laat het token nooit zien en bewaar het niet. Gooi geen lijsten weg en maak niets openbaar tenzij ik erom vraag.`
}
