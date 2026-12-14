# leesplank: de Leesplank-app vanaf de command line

Alles wat je op https://bookdroplist.vercel.app doet, kan ook vanaf de terminal: lijsten maken en bijhouden, boeken toevoegen, foto's van je boekenkast inlezen, lijsten samen bijhouden, en anderen hun lijsten bekijken. De CLI is gemaakt om een agent ermee te laten werken. Uitvoer is JSON, foutcodes zijn vast, en er is geen interactieve vraag.

Je hebt alleen Node 18 of nieuwer nodig. Er zijn geen dependencies.

## Instructies voor je agent

Op de site staan kant-en-klare instructies voor een AI-agent: **Profiel → Agents** (https://bookdroplist.vercel.app/profiel/agents). Je kunt ze kopiëren, als `SKILL.md` downloaden, of de agent ze zelf laten lezen op https://bookdroplist.vercel.app/agent.md (`?lang=en` voor Engels).

## Installeren

```sh
curl -fsSL https://bookdroplist.vercel.app/leesplank.mjs -o ~/.local/bin/leesplank
chmod +x ~/.local/bin/leesplank
leesplank status
```

Of zonder installeren: `node leesplank.mjs <command>`. Vanuit deze repo: `node cli/leesplank.mjs <command>`.

## Inloggen

Inloggen gaat met een magic link, net als op de site:

```sh
leesplank login jij@voorbeeld.nl        # stuurt de mail en wacht (max. 15 min) tot de link is geopend
```

Open de link uit de mail op welk apparaat dan ook. De terminal is daarna ingelogd en de browser ziet "Ingelogd in de terminal".

Voor een agent die niet 15 minuten kan blijven wachten:

```sh
leesplank login jij@voorbeeld.nl --no-wait   # stuurt alleen de mail
# ... de mens opent de link ...
leesplank login --wait                       # haalt de sessie op
```

Logt de link toch de browser in, in plaats van de terminal? Kopieer dan de link uit de mail en geef hem mee: `leesplank login --link "<link>"`.

De sessie staat in `~/.config/leesplank/session.json` (rechten 0600) en wordt vanzelf ververst. Andere plek: `LEESPLANK_HOME=/pad`. Heb je al een access token, dan kun je ook `LEESPLANK_ACCESS_TOKEN=<jwt>` zetten. `leesplank logout` logt uit.

## Commando's

`leesplank help` toont alles, en `leesplank help <command>` toont één commando.

| Wat | Commando |
| --- | --- |
| Wie ben ik | `whoami`, `profile [--name <naam>] [--handle <adres>]` |
| Mijn lijsten | `lists` |
| Lijst bekijken | `show <lijst>` (werkt voor elke lijst waarvan je de link hebt) |
| Ontdekken | `discover [zoekwoorden]`, `user <handle>` |
| Lijst maken | `create <naam> [--description <tekst>] [--book <boek>]… [--public] [--tips]` |
| Lijst wijzigen | `update <lijst> [--title] [--description] [--public\|--private] [--tips\|--no-tips]` |
| Lijst weggooien | `delete <lijst> --yes` |
| Waar liggen de boeken | `location <lijst> --postcode 1091AB [--kind home\|public]`, `--lat/--lng`, `--clear` |
| Boeken | `add <lijst> <boek>…`, `remove <lijst> <boek>`, `note <lijst> <boek> [tekst]` |
| Naar andere lijst | `copy <lijst> <boek>…\|all --to <lijst>` of `--new [--name <naam>]`, `move …` (zelfde vorm) |
| Volgorde | `order <lijst> --by title\|author\|newest\|oldest`, of `order <lijst> <boek>…` (die eerst) |
| Samen bijhouden | `invite <lijst> [--new\|--off]`, `join <uitnodigingslink>`, `leave <lijst>`, `kick <lijst> <naam>` |
| Boeken zoeken | `search <woorden>`, `isbn <isbn>`, `about <lijst> <boek>`, `where <lijst> <boek>` |
| Inlezen | `import <link\|bestand\|->`, `import <bestand> --titles`, `scan <foto>…` |
| Overig | `geocode <postcode>`, `status` |

**Een `<lijst>`** mag zijn:
- de code (`xje8w98wn2`);
- een link (`https://bookdroplist.vercel.app/l/xje8w98wn2` of `https://bookdroplist.vercel.app/justus/favorieten`);
- de naam van een van je eigen lijsten.

**Een `<boek>` op een lijst** is zijn nummer uit `show` (1, 2, …), zijn `entryId`, of een stuk van de titel.

**Een boek om toe te voegen** mag zijn:
- een titel: `"De avonden"`;
- titel en auteur: `"De avonden door Gerard Reve"`, `"Tirza by Arnon Grunberg"` of `"Het diner - Herman Koch"`;
- een ISBN: `9780141036144`.

Elk boek wordt opgezocht in Open Library en Google Books. Wat niet gevonden wordt, komt erop zoals je het typte.

**Import en scan** tonen eerst wat er gevonden is. Ze bewaren pas iets met `--to <lijst>` of `--new [--name <naam>]`. Er komen alleen boeken op die met genoeg zekerheid gelezen zijn (`--min-confidence 0.6`, net als de vinkjes op de site). `--unmatched` neemt alles mee. Wat je kunt importeren:
- een webpagina;
- geplakte tekst (`-` leest stdin);
- een export uit Goodreads of StoryGraph (CSV);
- een bestand met één titel per regel (`--titles`).

Scan neemt tot 4 foto's van elk maximaal 10 MB.

## Uitvoer voor agents

- **Uitvoer:** JSON als stdout geen terminal is, of met `--json`. Met `--pretty` krijg je leesbare tekst.
- **Voortgang en tips:** die gaan naar stderr, zodat stdout altijd geldige JSON is.
- **Fouten:** `{"error": "…"}` op stdout (in JSON-modus), met de exitcodes hieronder.

| Exitcode | Betekenis |
| --- | --- |
| 0 | gelukt |
| 1 | fout (zie `error`) |
| 2 | niet (meer) ingelogd: laat de mens `leesplank login` doen |

Foutmeldingen van de site volgen de taal: `--lang en` of `LEESPLANK_LANG=en`. Standaard is Nederlands.

`show <lijst> --json` geeft:
- `slug`, `title`, `description` en `url`;
- `isPublic` en `tipsWelcome`;
- `isOwner` en `canManage`;
- `location` en `team`;
- `inviteUrl` (alleen voor de eigenaar);
- `books[]`. Elk boek heeft `entryId`, `bookId`, `title`, `author`, `year`, `coverUrl`, `note`, `addedBy` en `mine`.

Voorbeelden:

```sh
leesplank create "Te lezen" --book "Tirza by Arnon Grunberg" --book 9780141036144
leesplank add "Te lezen" "De avonden door Gerard Reve"
leesplank show "Te lezen" --json | jq '.books[] | .title'
leesplank copy https://bookdroplist.vercel.app/l/xje8w98wn2 all --new --name "Tips van Justus"
leesplank scan kast1.jpg kast2.jpg --new --name "Mijn boekenkast"
leesplank import goodreads_library_export.csv --to "Gelezen"
leesplank order "Te lezen" --by author
leesplank delete "Te lezen" --yes
```

## Tips voor agents

- Doe `leesplank lists --json` eerst. Gebruik daarna de `slug` van een lijst in plaats van de naam: dat is eenduidig.
- Gebruik bij `remove`, `note`, `copy` en `move` het nummer of de `entryId` uit `show`. Een stuk van de titel kan op meer boeken passen.
- `delete` doet niets zonder `--yes`. Vraag de mens eerst of het echt weg mag: een weggegooide lijst komt niet terug.
- Bij exitcode 2 helpt opnieuw proberen niet. Vraag de mens om in te loggen.
- `--site http://localhost:3000` (of `LEESPLANK_SITE`) werkt tegen een lokale ontwikkelserver.
