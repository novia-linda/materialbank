# Ändringslogg

## v0.13a · 2026-12-27 · testfix

- Verklig iPhone-publicering av en bild, logg och manifest bekräftades i GitHub.
- Rättat felaktig variabel i framgångsmeddelandet. Skiljer bekräftad publicering från efterföljande exportfel.
- Regressionstest kontrollerar även framgångsmeddelandet och fel efter bekräftad commit.
- Ny cacheversion för testappen. Produktionsversionen v0.12 är oförändrad.

## v0.13 · 2026-12-27 · utvecklingsversion (ej publicerad)

- AI-LAB Delivery Format 1.0 och bildmanifest -04.
- Gemensamt leveransobjekt, batchbaserat DeliveryID, ISO-tid, serie-ID, namn och frivilligt förväntat stegantal.
- Frivillig kurs/kurstillfälle och dokumenterad integritetsbekräftelse.
- Kopiera till AI med commit-SHA och versionslåsta RAW-länkar efter bekräftad grenändring, utan en andra commit.
- Separat RAW-, HTML-, Markdown- och JSON-export samt nedladdningsbar logg och manifest.
- PWA-cache v0.13 med delivery.js; tidigare bildprojekt och mappstruktur bevaras.
- 10 automatiserade tester godkända med simulerad publicering. Verklig publicering, mobil och visuella regressionstester återstår.


## v0.12 · 2026-11-25

- Nytt verktyg **+ Nästa steg** i Bildsamling för att duplicera skärmbild och behålla, tona ned eller rensa tidigare markeringar.
- Stegnumrerade bilder kan redigeras var för sig; tidigare steg bevaras, säkerhetsmaskeringar förblir täckande.
- Redigerbart projektformat v4 sparar och läser en hel bildserie med delad bildkälla. Äldre v3-projekt stöds fortsatt.
- Stegnummer och valfri stegbeskrivning medföljer publik GitHub-logg och manifest.
- PWA-cache v0.12.


## v0.11 · 2026-11-25

- Korrigerat träffområdet för textrutor: musen kan nu markera och dra i hela den synliga textrutan, inte enbart nära dess övre vänstra punkt.
- Textetiketter går automatiskt till Flytta-läge och markeras när de skapas.
- Valt lager prioriteras vid klick på överlappande objekt, och muspekaren visar när objekt kan flyttas.
- Förbättrad träffmarginal vid visningszoom samt klickyta för numrerade steg. Export och bildprojektformat oförändrade.
- PWA-cache v0.11.


## v0.10 · 2026-11-25

- Visningszoom ligger nu bakom en liten ikon uppe till höger i bildens förhandsvisning.
- Zoomreglage, plus/minus, Anpassa, 100 % och Flytta vy öppnas i en kompakt panel utan att ta vertikalt utrymme.
- Panelen stängs med samma ikon, kryss, Escape eller genom att klicka utanför. Aktivering av Flytta vy stänger panelen automatiskt.
- Originalbild, markeringar och export påverkas inte. PWA-cache uppdaterad till v0.10.


## v0.9 · 2026-11-25

- Visningszoom med ut/in, reglage, Anpassa och 100 % originalstorlek.
- Flytta vy för panoreringsdrag och Ctrl + mushjul för zoom kring pekaren.
- Ny zoom gäller endast arbetsytans CSS-storlek och påverkar varken export, källbild, objektkoordinater eller befintlig förstorningslins.
- PWA-cache v0.9.


## v0.8 · 2026-11-25

- Novias officiella färger och kompletterande gråtoner tillagda i färgpaletten; tidigare designpaletter behålls.
- Novia Design använder `#FF1325` som standard för nya markeringar vid val av läge.
- Markering av ett äldre objekt påverkar inte ritverktygets standardfärg. Vald färg markeras i paletten.
- PWA-cache uppdaterad till v0.8.


## v0.7 · 2026-11-25

- Nytt verktyg **⌨ Genväg** med två lägen: samtidigt (`Ctrl + Shift + S`) eller stegvis (`Alt → H → V`).
- Dialog för tangentval, tangentfångning, sekvenssteg och storlek.
- Kortkommandot är ett flyttbart och redigerbart lager och kommer med i export och bildprojekt.
- PWA-cache uppdaterad till v0.7.


## v0.6 · 2026-11-20

- Två designlägen: **Novia Design** och **Kursmaterial**, med sparat val och separata standardfärger för nya objekt.
- Zoom: separat flyttbar lins och redigerbart källområde. Grå redigeringsram med åtta handtag, utan hjälpram och automatisk kopplingslinje vid export.
- Proportioner i källutsnittet bevaras. Klick skapar standardzoom 2×, drag kan välja anpassat utsnitt.
- Knapp för Visa/dölj zoomområde och Återställ 2×.
- PWA-cache uppdaterad till v0.6. Tidigare lager och markeringar bevaras.

## v0.5 · 2026-11-20

- Förstoringslins, objektlager och färgpaletter från Notion.
