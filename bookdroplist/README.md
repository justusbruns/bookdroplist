# Leesplank

Fotografeer je boekenplank, vink aan wat klopt, deel één link. Buren zien wat ze bij jou kunnen lenen, kopen of meenemen, met de fietstijd erbij.

## Wat het doet

- **Foto → checklist → lijst**: Gemini leest de ruggen, Open Library koppelt elk boek aan een *werk* (editie-onafhankelijk). Onzekere herkenningen staan uitgevinkt. De foto wordt alleen gelezen, nooit bewaard.
- **Status per lijst, per boek aan te passen**: Heb ik · Te leen · Te koop (met prijs) · Weg te geven · Gezocht.
- **Publieke lijstpagina** `/l/{slug}` met 3D-omslagen en een OG-afbeelding voor het delen.
- **Heb ik / Wil ik** op andermans lijst zet het boek in je eigen automatische lijst.
- **Vraag aan**: een korte vraag aan de eigenaar, zichtbaar onder *Mijn lijsten*.
- **Iedereen met de link mag aanvullen**: voor een minibieb of gedeelde kast; een nieuwe foto markeert bestaande boeken als *weer gezien*.
- **Barcodes scannen**: ISBN-barcodes met de camera, via de BarcodeDetector van de browser of ZXing (WebAssembly, ook op iPhone).
- **Zoeken in de buurt** `/zoek`: op titel of schrijver, met fietsminuten en een OpenStreetMap-kaart. Openbare plekken staan als pin, thuislocaties als cirkel en zijn afgerond op ongeveer 500 m.

## Techniek

- Next.js 16 (App Router), React 19, Tailwind CSS v4, lucide-react, Leaflet en OSM
- Supabase: Postgres, Auth met een magic link, Row Level Security. Geen service-role key: alle toegang loopt via de anon key plus de sessie van de gebruiker.
- Google Gemini voor de herkenning, Open Library voor de boekdata, Nominatim voor geocoding

## Lokaal draaien

```bash
cp .env.example .env.local   # NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, GEMINI_API_KEY
npm install
npm run dev
```

Optioneel: `GEMINI_MODEL` (standaard `gemini-flash-latest`), `NEXT_PUBLIC_SITE_URL` (domein voor de inloglinks) en `GOOGLE_BOOKS_API_KEY` (betere dekking van Nederlandse ISBN's).

## Database

De migraties staan in `supabase/migrations`. `20261211000100_drop_open_policies.sql` (fase B) haalt de oude open policies en de `exact_*`-kolommen weg; die is al gedraaid.

## Code

- `src/app`: pagina's en API-routes. Elke JSON-route gebruikt `handle()` uit `src/lib/api.ts`: een `HttpError` wordt een JSON-fout, de rest een 500.
- `src/lib`: server-logica (`lists`, `works`, `wikidata`, `recognize`, `geo`, `api`) en gedeelde helpers (`types`, `text`, `status`, `isbn`). `client.ts` bevat de aanroepen vanuit de browser.
- `src/components`: de UI. `flow/` is het maken van een lijst (foto, barcodes, checklist), `list/` de lijstpagina en de editor, `search/` zoeken met de kaart.
