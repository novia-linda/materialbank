# Veckovyn med privat Inbox

Huvudsidan startar i den nya Veckovyn. Växeln kan fortfarande öppna den tidigare versionen. Nya Veckovyn laddas som en separat sida. Varje vy ansluts separat till samma privata datalager. Ingen nyckel skickas mellan vyerna. Koppla från i båda eller ladda om hela sidan för att avsluta båda anslutningarna. Vid visningsbyte läses aktuell vy om när den är ansluten. Använd aldrig testlagret med privata användaruppgifter.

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


## Inbox

- core/material.js validerar version 1 med items, stabilt id, created och updated i ISO-format. folder anger inbox, all, later eller archive. deleted har företräde. Efter 30 dagar döljs posten och tas bort ur registret vid nästa skrivning. Original och fristående uppgifter berörs inte.
- core/register.js läser samma version för material och uppgifter. En överföring skriver båda i samma commit. Ett taskId följer materialet och materialLinks följer uppgiften. Uppgiftens text och datum ägs därefter av Guldstigen.
- inbox.js visar posterna, material-dialog.js hanterar formulär och material-icons.js sköter länkar, tillgängliga namn och hjälptexter.

Registret ligger i det privata datalagret i veckoplanering/inbox/material.json. Uppgifter använder befintliga guldstigen/uppgifter.json. Nya poster får eget ID och ISO-tider. Håll registerfilen under 980 000 byte. Planera uppdelning i årsfiler innan den gränsen nås. Lagring av kasserade poster omfattar även versionshistoriken hos GitHub.

## C3 · Menyer

- Mobil och dator använder samma åtgärder. Anropa funktionerna direkt, inte via klick på dolda knappar.
- week-menu.js samordnar veckoval, synlighet och låsning. navigation.js, month.js och timelog.js äger respektive åtgärd.
- calendar.js och grading.js meddelar de kompakta menyerna vid omritning. Ändra filterregler och exportvillkor där, inte i mobilknapparna.
- Guldstigens app.js skickar funktioner och visningsläge till mobile-gold.js. Fristående läge behöver inte mobilmenyn.
- Före publicering: kontrollera mobil och dator i webbläsare med testdata. Prova veckobyte, tidslogg, bokning, filter, export, kart-/listbyte, periodpilar, I dag och ljud. Node-testerna använder simulerade element och verifierar inte layout eller Safari.

## C4 · Guldstigen

- guldstigen/app.js samordnar vy, val och sparande. Koppla in funktioner här; undvik import från app.js tillbaka in i en delmodul.
- calendar.js beräknar perioder och arbetsdagar. move.js äger flyttdialogen. capture.js äger Fånga upp, utkast och ångring.
- tasks.js visar listan och redigerar rubriker. Kartan och stopplaceringarna finns i map.js. Regler för själva datat ligger kvar i veckoplanering/core/tasks.js.
- bridge.js sköter meddelanden, svar och höjdanpassning för inbäddning. storage.js hanterar enbart lokal demodata och ljudval. GitHub-anrop går fortfarande via core/github.js.
- rewards.js visar Noomis hopp, mynt och glitter. audio.js ansvarar för ljud. Veckovyns animations.js samlar tassar, blomning, veckoblad och glitter. Startsidans Noomi finns kvar i welcome.js.
- Testa både fristående och inbäddat läge. Utöver Node-tester: kontrollera i Safari att höjd, skroll, fokus, animationer och ljud fungerar efter vybyte och flytt. Simulerade DOM-element ersätter inte detta.

## C5 · Stilmallar och releaser

| Fil | Ansvar |
|---|---|
| styles.css | Grundlayout, veckoplan, tabell och rättning |
| material-shared.css | Ikoner, länkar och hjälptexter som båda apparna använder |
| material.css | Körsbärsdalens rosa tema och materialdialog |
| navigation.css | Huvudmenyn och variant 23 på mobil |
| welcome.css | Ingångssidan inklusive Noomi |
| compact.css | Kompakta verktygsrader på mobil |
| animations.css | Visuella effekter som används av båda apparna |
| guldstigen/styles.css, mobile-gold.css | Stigen och dess egna verktyg och kalender |

Ladda grundstilen först och mer specifika komponentstilar därefter. Behåll befintliga brytpunkter och kaskad; gamla grundregler som skrivs över har inte tagits bort på måfå. Inga avsiktliga visuella förändringar i C5. Undvik nya omfattande inline-stilar och samla nya komponentregler i rätt fil.

### Versionshantering

- Använd en enda kanonisk relativ import per modul, utan individuella versionsparametrar. Annars kan webbläsaren skapa dubbla instanser av samma modul.
- Publicera en komplett sammanhållen kopia av båda apparna i en ny, versionsnamngiven katalog för varje release. Byt därefter huvudsidan till den nya katalogen, inklusive CSP-kontroll. Återanvänd inte en tidigare publicerad versionskatalog som cache-strategi.
- Projekt C publiceras först under en separat testadress. Testversionen använder tre fiktiva veckor och demouppgifter i minnet och får inte begära riktiga nycklar, anropa det privata datalagret eller dela lokal lagring med ordinarie Guldstigen.
- Behåll ordinarie version och återställningsgren tills visuella kontroller och användarens provning har godkänts. En framtida release till ordinarie app är en separat ändring.

## Kontroller

Kör node --test veckoplanering/tests/*.test.mjs från v1 med Node 24. Använd isolerade data i tester. Webbläsartester för den tidigare demon hör till utvecklingsgrenen. Kontrollera alltid växeln och exakt startfil för produktionsmiljön. Återställ den tidigare växeln med en riktad ändring av huvudsidan om en ny version behöver tas ur drift. Ändra inga privata data vid återställning.
