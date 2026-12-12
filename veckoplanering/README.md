# Projekt A · Veckovyn och Guldstigen

Utvecklingsgren `projekt-a-veckovyn`. Utgångspunkt och återställningspunkt är [6269bfa](https://github.com/novia-linda/materialbank/commit/6269bfaf2f5f2c87682ffa9b6d4207fcd2c1db56). Ordinarie webbplatser använder fortfarande sin tidigare kod. Inget databyte behövs.

## Testmiljö

Servera repots rot med en lokal HTTP-server, exempelvis `python -m http.server 8765 --bind 127.0.0.1`. Öppna /veckoplanering/ och välj Testdata och Öppna testvecka. Fiktiv vecka 2026-W51 innehåller en examination vars rättningsuppgift har flyttats till Utan datum. Välj Alla datum vid behov. Ändra rättningsdatum till 15 december. Kontrollera att uppgiften nu finns en gång på den dagen och försvunnit från frågetecknet.

Veckovyn använder exempel i minnet. Ladda om för att återställa dem. Den fristående Guldstigen har egen lokal demodata. Båda sidorna blockerar externa anslutningar med connect-src 'none'. Ingen riktig nyckel ska anges. Testlagret efterliknar endast anrop för exempelveckan.

## Struktur

| Del | Ansvar |
|---|---|
| app.js, state.js, view.js, navigation.js | Start, sessionsdata, visning och byte av flik. Startkoden kopplar ihop funktioner som annars skulle behöva importera varandra. |
| core/dates.js, core/tasks.js | Gemensamma datumregler, validering och ändring av uppgifter. Används även av fristående Guldstigen. |
| core/github.js, storage.js | Nätverk, kontroll av datalager, teckenkodning, versionskontroll och gemensam uppdatering av flera filer respektive veckospecifik lagring. |
| core/grading.js, grading.js | Rättningsregler respektive gränssnitt och sparflöde. |
| week.js, month.js, calendar.js | Vecka, månadsväljare och kalenderregister. |
| placement.js, gestures.js, editor.js | Tidskontroller, dra och flytta samt redigering. |
| timelog.js, courses.js, moodle.js | Tidslogg och möten, kursval samt Moodle-export. |
| gold.js, ../guldstigen/app.js | Veckovyn hanterar inbäddade ändringar via meddelanden. Fristående Guldstigen använder samma uppgiftsregler. |
| ui.js och respektive styles.css | Gemensamma visningsfunktioner i Veckovyn och separata stilmallar för apparna. |

Veckofilerna följer schemaVersion 1 i veckoplanering/veckor. Guldstigens uppgifter.json version 1 har tasks för dagar och plannedTasks för vecka, månad och utan datum. Ett ID får förekomma en gång totalt. Omplanering från rättningsfliken slår nu upp planTaskId i båda listorna, återanvänder ID och bevarar status samt extra fält. Ingen automatisk rensning av äldre dubbletter görs.

## Kontroller inför driftsättning

1. Kör `node --test veckoplanering/tests/*.test.mjs` från roten med Node 24. Tester omfattar logik, samtidiga ändringar, modulberoenden och simulerade gränssnittsflöden.
2. Kör `node veckoplanering/tests/browser.cjs` med Playwright och Chromium. Testet läser filer lokalt och blockerar andra adresser. Kontrollera även Safari på telefon, dra och flytta, dialogsituationer och Guldstigen som egen sida och inbäddad.
3. Gör en separat releaseändring. Ta bort teststarten och testmarkeringarna, återställ anslutningsformuläret och Guldstigens ordinarie demonycklar från basversionen. Granska CSP för externa moduler och stilmallar före återaktivering av GitHub. Behåll spärr mot övriga nätverksmål. Testa först mot isolerade data.
4. Jämför med då aktuell main. Publicera båda mapparna tillsammans först efter godkända kontroller. Återställ vid behov med en ny revert av releaseändringen utan att skriva om historiken. Lämna det privata datalagret i fred.

## Projekt B · materialregistret i testläget

Välj Inbox i den nya Veckovyn. Fem fiktiva poster finns i tests/fixture.mjs. Testversionen har ingen åtkomst till GitHub. Allt försvinner vid omladdning. Exempellänkarna går till tjänsternas startsidor.

- core/material.js validerar version 1 med items, stabilt id, created och updated i ISO-format. folder anger inbox, all, later eller archive. deleted har företräde. Efter 30 dagar döljs posten och tas bort ur registret vid nästa skrivning. Original och fristående uppgifter berörs inte.
- core/register.js läser samma version för material och uppgifter. En överföring skriver båda i samma commit. Ett taskId följer materialet och materialLinks följer uppgiften. Uppgiftens text och datum ägs därefter av Guldstigen.
- inbox.js visar posterna, material-dialog.js hanterar formulär och material-icons.js sköter länkar, tillgängliga namn och hjälptexter.
- Referens för en framtida privat driftsättning är veckoplanering/inbox/material.json i datalagret. Låt registret vara frikopplat under provningen. Koppla inte testtransporten eller exempelposterna till riktiga data. Innan privat driftsättning behöver lagring, kapacitet, inloggning och registrering från andra chattar verifieras separat.
