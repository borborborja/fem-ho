# 02 · UI web

El prototip `Fem-ho Web.dc.html` ja resol bona part d'això. **Quan aquest document i el prototip coincideixin, mana el prototip**: mesures, jerarquia, textos catalans. Quan aquest document afegeixi una pantalla que el prototip no té, és perquè el brief la demana i el prototip es va quedar curt.

Per extreure el prototip: `unzip -o "Fem-ho app webmobile.zip"`.

---

## 1 · Estructura general

Arrel amb `data-theme` i `data-accent`, `min-height:100vh`, fons `var(--page-bg)`, tipografia `var(--font-sans)`.

Tres pantalles de primer nivell: **login**, **app** i **compartit públic**. Dins d'app: **tauler**, **dashboard global** i **ajustos**.

### Multiàmbit i monoàmbit

Fem-ho posa els **àmbits** a la barra com el primer eix de navegació. Qui fa servir l'eina
per a **una sola cosa** —la seva feina, la seva empresa petita— hi té una barra amb un sol
xip que no fa res, i el que li caldria a dalt són els **projectes**.

El mode ho canvia, i **és una lent i no un model de dades diferent**: tota tasca segueix
vivint dins d'un àmbit, i els àmbits col·lectius, el CalDAV per àmbit i els tokens d'abast
segueixen igual per sota.

| | Multiàmbit (per defecte) | Monoàmbit |
| --- | --- | --- |
| A l'esquerra del switch | res | **selector d'àmbit**, només si n'hi ha més d'un |
| Després del switch | xips d'**àmbit**, amb el botonet de projectes | xips de **projecte** de l'àmbit on ets |
| `?scopes=` | llista; buit vol dir tots | **un de sol** |
| `#Àmbit` a l'afegida ràpida | es demana amb més d'un àmbit actiu | no cal mai |

Qui el tria: **cada persona**, amb el wizard el primer cop (§13) i a Ajustos ▸ General
sempre. Qui l'acota: **l'operador**, amb `FEMHO_SCOPE_MODE`; llavors el commutador
d'Ajustos surt **desactivat amb el motiu**, i els àmbits que ja hi hagi no es toquen.

Amplada màxima del contingut `1360px` (`--content-max`), centrada, amb 28px de padding lateral.

---

## 2 · Login

Targeta centrada de `380px` màxim, `var(--card-bg)`, vora hairline, `var(--card-shadow)`, radi `var(--radius-card)`, padding `40px 36px`.

De dalt a baix: el wordmark "Fem-ho" a 30px pes 900 amb `var(--gradient-brand-text)` retallat al text; el subtítol "El gestor de tasques per a tu i la família" a 13,5px en `var(--ink-soft)`; els camps "Correu" i "Contrasenya" (`TextField` amb `tone="surface"`); el botó "Entrar" a amplada completa; i l'enllaç "Has oblidat la contrasenya?".

**A la web no hi ha camp de servidor.** El servidor és el que serveix la pàgina. Això és una diferència deliberada amb Android.

**Errors**: missatge sota els camps, `var(--danger-text)` a 12px. Mai es diu si el correu existeix o no — sempre "Correu o contrasenya incorrectes".

---

## 3 · La barra superior

Enganxada a dalt, `z-index:30`, fons `var(--sidebar-bg)`, `backdrop-filter: blur(14px)`, vora inferior hairline. Dins, una fila amb 22px de separació que embolica.

D'esquerra a dreta:

**1. Wordmark "Fem-ho"** — 24px, pes 900, gradient retallat al text. **És un botó**: clicar-lo obre el dashboard global. El prototip no ho té i el brief ho demana (línia 38). Ha de tenir `cursor:pointer` i `aria-label`.

**2. Switch Calendari / Tasques / Informes** — Informes és configurable a Ajustos → General.
Si s’oculta de la barra, queda només al menú del perfil; si es mostra, no es duplica al menú.
Informes agrupa Resum (tasques i dedicació) i Registre de temps; el resum és disponible sense activar el
cronometratge. Definicions, filtres, permisos i exportació a [reporting.md](reporting.md).

**3. Chips d'àmbit** — un per àmbit, multiselecció. Actiu: fons del color de l'àmbit, text blanc, pes 700. Inactiu: `var(--ghost-bg)`, `var(--ink-soft)`, pes 500. Píndola de 100px, padding `9px 16px`.

**No es poden desactivar tots.** Si l'usuari desmarca l'últim, es rebutja el canvi (el prototip ja ho fa: comprova que quedi almenys un actiu). Canviar la selecció d'àmbits **buida els projectes triats**, perquè un projecte d'un àmbit desactivat filtraria el tauler sense que es vegi per què.

**4. Filtre de projectes — a cada xip d'àmbit.** Els àmbits que tenen projectes porten un botonet enganxat al xip, amb un `▾` i el recompte dels triats si n'hi ha cap. Obre un menú amb "Tots els projectes" i després els projectes **d'aquell àmbit**, cadascun amb marca de selecció; se'n poden marcar diversos i el menú **no es tanca** en marcar-ne un. Màxim 260px d'alçada, amb scroll.

**Aquí hi havia una píndola de 170px a la dreta de tots els xips**, que triava un sol projecte i sortia encara que no n'hi hagués cap enlloc. Es va treure per tres coses: filtrava lluny d'allò que filtra, obligava a triar-ne un de sol, i un desplegable buit és una promesa que no es compleix. Veure `docs/14` P7.

**Un àmbit sense projectes no porta botonet.** I un àmbit del qual no s'ha triat res vol dir *tots els seus*: no hi ha manera de dir "cap projecte", que no voldria dir res.

**5. Botó `+`**. Nou projecte o Nou client obre la pestanya corresponent
d'Ajustos amb el focus al camp de l'àmbit triat. La pestanya es conserva a
l'URL. Esborrar un projecte requereix confirmació i conserva les tasques.

**Nova llista** permet triar una tasca existent o crear la tasca i la llista
en una sola operació. En el segon cas comparteixen el nom i es pot indicar
el projecte i la tipologia. Des de la fitxa d'una tasca ja es coneix la
destinació. En acabar s'obre la llista.

**6. Botó de llistes pinejades** — *no és al prototip; el brief el demana (línia 45).* A la dreta del switch. Cercle de 38px amb icona de xinxeta i una pastilla amb el recompte si n'hi ha. Obre un desplegable amb les llistes pinejades de l'usuari, cadascuna amb el nom i **com va** ("3 de 7 fets").

**El botó hi és sempre**, també sense cap llista pinejada: llavors el desplegable diu on es pinegen. Aquí deia el contrari —"si no n'hi ha cap, el botó no es mostra"— i el problema d'amagar-lo és que **pinejar no es descobreix enlloc**: qui no n'ha pinejat mai cap no sap que es pot fer, i el control que ho ensenyaria només apareixia quan ja ho sabies. Veure `docs/14` P8.

**7. Espaiador flexible.**

**8. Botó de perfil** — cercle de 38px amb la foto centrada o les inicials sobre `var(--tag-bg)`. Menú amb nom i correu, "Ajustos" i "Tancar sessió" (aquest en `var(--danger-text)`).

Només un menú obert alhora: obrir-ne un tanca els altres. Es tanquen amb `Escape` i amb clic fora.

---

## 4 · Vista de tasques — el kanban

Graella de 4 columnes iguals, 16px de separació, `align-items:start`.

### La columna

Radi 20px, vora hairline, padding 14px, alçada mínima 520px.

> **Bug del prototip a corregir.** El fons de la columna és `rgba(20,22,30,0.02)` literal, que en tema fosc queda invisible. S'ha de tokenitzar: cal un token nou `--column-bg` definit als dos temes.

Capçalera: nom a 14,5px pes 800, i el recompte en una pastilla `var(--tag-bg)` a 11,5px.

Cos: llista amb scroll vertical sense barra visible (classe `femho-scroll`), 9px entre targetes.

Peu: el camp d'afegida ràpida.

### L'Inbox ha de semblar una altra cosa

El brief ho demana explícitament (línia 39): *"Visualment ha de ser diferent l'inbox que les tres llistes kanban"*.

La solució: **l'Inbox és una targeta sòlida, les altres tres són contenidors buits.** L'Inbox porta `var(--card-bg)`, vora completa i `var(--card-shadow)`; les altres tres només tenen el fons tènue i la vora hairline. A més, l'Inbox se separa de les altres tres amb 24px en comptes de 16px, i les tres restants queden visualment agrupades.

L'Inbox també té controls propis a la capçalera que les altres no tenen: navegador de dia (`‹ 5 d'agost ›`) i un commutador per ensenyar les endarrerides.

### La targeta de tasca

`var(--card-bg)`, vora hairline, radi 16px, `var(--card-shadow)`, padding 12px. Flex amb 9px de separació.

**Barra de moure**, 28px d'ample i tota l'alçada, a la **dreta**. A les dues primeres columnes és una fletxa `›` sobre `var(--ghost-bg)` que mou la targeta una columna endavant; a les dues últimes és la casella d'estat: cercle buit sobre `var(--ghost-bg)`, o `var(--gradient-brand-2stop)` amb una marca blanca quan està feta.

> Fins a l'agost del 2026 això eren tres controls: un cercle d'estat de 22px a dalt a l'esquerra i dos botons "→ Per fer" i "→ Fent" sota el títol, només a l'Inbox. El disseny validat els ha ajuntat en un de sol, **perquè els tres feien el mateix gest**: fer avançar la targeta. Amb dues destinacions a cada targeta, l'usuari havia de triar trenta vegades seguides una cosa que gairebé sempre és la següent.

**Cos**: títol a 13,5px pes 600, interlineat 1.3. Sota, una fila de metadades que embolica: pastilla de projecte (10,5px, `var(--tag-bg)`), inicial de la persona assignada (cercle de 18px), hora si en té, i **el distintiu de mode IA** si no és `manual` (veure [`09-mode-ia.md`](09-mode-ia.md)).

**Accions de la targeta**. Els botons d'editar, afegir i esborrar apareixen
amb el ratolí o el focus del teclat. Comparteixen la fila de les llistes o la
de metadades i deixen tota l'amplada del cos per al títol. La icona discreta
d'origen MCP obre el detall de la procedència.

A les tasques obertes d'un àmbit amb Tasques amb IA activat, **IA** apareix al
peu de la barra dreta. El clic dret, la pulsació llarga tàctil i **Maj+F10** amb
el botó enfocat copien el context. La fitxa de la tasca oberta ofereix la còpia
al menú d'IA.

**Afegir des de la targeta**: un sol camp. `#Llista element` posa l'ítem a aquella llista; sense sigil, és una subtasca. Mateix sigil que l'afegida ràpida.

**Indicador de llista**: si la tasca té llistes senzilles, una pastilla amb `3/7`. A sota, el commutador `▸ Llistes (2)` —que compta **blocs**, no ítems— desplega les subtasques (nues) i les llistes (en caixa, amb el seu nom i una xinxeta).

En plegar **Llistes**, el camp d'afegida queda amagat i conserva l'esborrany.
A la targeta i a la fitxa, mantenir premut el títol d'una subtasca i deixar-lo
anar obre l'editor. Amb teclat es pot prémer **F2** sobre el títol. Les accions
d'editar i esborrar surten amb el punter o el focus a la fila, i en un menú amb
pantalla tàctil. L'esborrat demana confirmació i conserva les llistes ancorades.

**Clic** obre el modal d'edició completa. **Clic al cercle** només commuta l'estat i no obre res.

### Agrupació per àmbit

Quan hi ha més d'un àmbit actiu **i** no hi ha cap projecte triat, cada columna agrupa per àmbit amb un epígraf plegable: punt de 7px del color de l'àmbit, nom en majúscules a 11,5px pes 700 amb `letter-spacing:0.04em`, i un `▾`/`▸`.

L'estat de plegat és per columna i àmbit, i persisteix a les preferències de l'usuari.

### Afegida ràpida

Camp de text al peu de cada columna: `+ Afegir a {columna}… #Àmbit @Persona`.

`Enter` crea la tasca **sense obrir cap modal**. El camp es buida i manté el focus, per poder-ne encadenar.

El parser compartit amb Android reconeix aquests elements.

- `#Àmbit` tria l'àmbit i `#Àmbit/Projecte` també el projecte.
- `@Persona` assigna la tasca. Una adreça de correu o un URL es conserva al títol.
- `$Tipus` tria una tipologia de l'àmbit. Si és obligatòria i falta, es pot triar sense perdre el text.
- `!ia` i `!ia:delegada` demanen delegació. `!ia:ajuda` demana ajuda. Una variant desconeguda es conserva al títol.

Si hi ha exactament un projecte seleccionat dins de l'àmbit de destinació,
es proposa per a la tasca nova. Un projecte explícit té prioritat. Cap
selecció en un àmbit deixa visibles totes les seves tasques, també les que
no tenen projecte.

Amb `#`, `@` o `$`, les fletxes recorren els suggeriments. `Enter` o `Tab`
accepten el ressaltat i `Escape` tanca la llista sense canviar el text.
Els xips reconeguts es poden tornar a editar. Si una creació falla quan ja
s'està escrivint la següent, es conserven els dos esborranys.

**Si hi ha més d'un àmbit actiu i no s'ha escrit `#`**, no es crea res: es mostra "Indica l'àmbit amb #Personal, #Feina o #Família" en `var(--danger-text)` a 11px. Amb un sol àmbit actiu, s'agafa aquell.

A un àmbit `individual`, la tasca s'assigna sola al propietari.

### Drag & drop

El brief ho demana per a la web (línia 40).

- Arrossegar entre columnes canvia `status`. Dins d'una columna canvia `position`.
- La posició es calcula **al client** amb índex fraccional a partir dels veïns (D3).
- Actualització optimista, amb reversió si el servidor rebutja.
- Indicador d'inserció: una línia de 2px amb `var(--gradient-brand-2stop)`.
- Mentre s'arrossega, la targeta original queda a `opacity:0.4`.

**Amb teclat també.** `Espai` agafa, fletxes mouen, `Espai` deixa anar, `Escape` cancel·la. S'anuncia per regió `aria-live`. Un tauler que només funciona amb ratolí no és accessible.

Amb `prefers-reduced-motion`, sense animació de transició; el canvi és instantani.

### La columna "Fet"

Capçalera pròpia (P2):

- Botó de **calendari** que obre un mini-calendari per navegar a qualsevol dia passat.
- Botó de **netejar** que posa `user_settings.done_cleared_at` a ara. No esborra res.
- Quan hi ha `done_cleared_at` d'avui, apareix **"Tot avui"**, que treu el llindar.

Per defecte es veuen les tasques acabades avui, segons el fus del perfil. El
selector permet consultar un dia anterior i **"Tornar a avui"** recupera la vista d'avui.

---

## 5 · Vista de calendari

Graella de dues columnes: calendari flexible i rail de 340px. **La posició del rail és configurable** a Ajustos → General: esquerra, dreta o a sota (brief línia 17). Per defecte, dreta.

### Capçalera

El selector de mes, setmana o dia canvia el pas de les fletxes de navegació.
En passar a un mes més curt s'ajusta el dia al darrer que existeix. El botó
Avui recupera la data actual. El dia i la vista es conserven a l'URL.

Les tasques obren la fitxa. En obrir una cita o un correu se'n poden llegir
els detalls, convertir-lo en tasca i canviar-ne la presència a la bústia.
En convertir-lo es conserva el dia i es respecten la tipologia obligatòria i
el projecte triat dins del seu àmbit.

### Mensual

Targeta amb padding 22px. Capçalera amb `‹`, el mes i l'any, i `›`. Fila de dies `dl dt dc dj dv ds dg` a 11,5px `var(--ink-faint)`.

Graella de 7 columnes, 6px de separació, cel·les de radi 14px i **alçada mínima de 78px**. Cada cel·la: el número a dalt a l'esquerra i, sota, **fins a 3 ítems escrits** —hora i títol, amb el punt del color de l'àmbit— i un `+N` per als que no hi caben. Els que no són a la bústia van difuminats, com a la llista.

Dia seleccionat: `var(--ghost-bg)` amb un anell de `var(--day-hover-ring)`. Avui: `var(--ghost-bg)`. Dies d'altres mesos: `opacity:0`.

> **Fins a l'agost del 2026 aquí hi deia «cel·les quadrades» i «fins a 3 punts de 5px», i el dia seleccionat s'omplia amb el gradient de marca.** Es va canviar mirant-ho: veure P13 a `docs/14`. En resum, `aspect-ratio: 1` lliga l'alçada a l'amplada i en una pantalla ampla donava cel·les de 137px —182 amb el rail a sota— per ensenyar-hi un punt; el mes ocupava 926px i a un portàtil les dues últimes setmanes queien sota la línia de flotació. I un punt diu que el dia té alguna cosa sense dir quina, que és l'única pregunta que la vista de mes ha de respondre.
>
> Els **selectors de dia dins d'un desplegable** —el de la columna Fet i el de la bústia— es queden quadrats i amb punts: allà dins només hi ha un número i el que es vol és compacitat.

### Setmanal

7 columnes, alçada mínima 160px. Cada dia: dia de la setmana en majúscules a 10,5px, número a 15px pes 700, i fins a 3 pastilles amb els títols. "Sense res" si és buit.

### Diari

Targeta única amb la llista del dia. Cada element: punt del color de l'àmbit, títol a 14px pes 600, hora a la dreta si en té.

**Els esdeveniments amb hora es col·loquen en una graella horària**; les tasques sense hora van a una franja de "tot el dia" a dalt.

### El rail

Dues seccions, cadascuna en una targeta:

**Dia seleccionat** — epígraf en majúscules amb la data. Llista d'esdeveniments i tasques. Camp d'afegida ràpida `+ Afegir el {dia}… #Àmbit @Persona`.

**Sense dia** — epígraf "SENSE DIA". Tasques amb `due_date IS NULL`. Camp propi.

**Aquest rail és el mateix component que la columna Inbox del kanban** (P4). Mateixa font de dades, mateixes accions, mateix aspecte de targeta. Si divergeixen, es nota.

### Arrossegar al calendari

Arrossegar una tasca de "Sense dia" a un dia li posa `due_date`. Arrossegar-la a una hora de la vista diària li posa també `due_time`.

---

## 6 · Vista de llista senzilla

Una llista pinejada s'obre **des del menú de la xinxeta** de la barra superior, i llavors el kanban desapareix i es mostra la llista simple (brief línia 45). Al menú, cada llista porta el nom i **com va** —"3 de 7 fets"—: amb quatre pinejades, els noms sols obliguen a entrar a cadascuna per saber quina té feina pendent.

La capçalera permet tornar a la tasca d'origen, canviar el nom de la llista,
pinejar-la, despinejar-la i compartir-la per separat. Els ítems es poden
afegir, reanomenar, marcar i esborrar amb confirmació.

Cada ítem: casella rodona de 22px i el text. Sense pastilles, sense assignats, sense dates — els ítems no en tenen (P1).

Commutador a la capçalera: **completats en línia** (ratllats al seu lloc) o **en una secció "Completats"** al final, plegada amb el recompte.

Camp d'afegida al peu: `+ Afegir ítem…`. `Enter` afegeix i manté el focus.

Quan es completa l'últim ítem, apareix una confirmació discreta: "Llista completada. Vols despinejar-la?" amb "Despinejar" i "Mantenir". La cascada amunt ja s'ha aplicat.

---

## 7 · Modal d'edició completa

Brief línia 56. `Dialog` de 560px al desktop.

- **Títol** — camp gran, 19px pes 700, editable en línia.
- **Descripció** — àrea de text amb Markdown bàsic.
- **Àmbit i projecte** — dos desplegables encadenats. Canviar d'àmbit reinicia el projecte.
- **Persones** — multiselecció amb cerca.
- **Estat** — `SegmentedControl` amb les quatre columnes.
- **Data i hora** — selector de data, i un commutador "Té hora" que revela el d'hora.
- **Deadline** — separat de la data de venciment.
- **Repetició** — desactivada, o RRULE amb un constructor simple, més el commutador **"Comptar des que es completa"** (`recurrence_mode`).
- **Mode IA** — tres opcions, i si és `assisted` o `delegated`, un camp d'instruccions i el selector d'agent.
- **Etiquetes**.
- **Subtasques** — llista reordenable amb casella i text.
- **Llistes senzilles** — cadascuna plegable, amb els seus ítems, i botó de pinejar.
- **Adjunts** — amb un commutador per marcar-los com a context per a la IA.
- **Comentaris**.
- **Historial** — línia de temps de `activity_log` (veure [`09-mode-ia.md`](09-mode-ia.md)).
- **Compartir** — obre el diàleg de [`10-compartits-i-seguretat.md`](10-compartits-i-seguretat.md).

Peu: "Cancel·lar" fantasma i "Desar" primari. `Escape` tanca amb confirmació si hi ha canvis. `Cmd/Ctrl+Enter` desa.

---

## 8 · Dashboard global

S'hi arriba clicant el wordmark. **No és al prototip.** Brief línia 38: *"una vista global de totes les tasques i esdeveniments, així com un camp per afegir tasques"*.

Ignora la selecció d'àmbits i de projecte: ho ensenya tot.

De dalt a baix:

1. **Camp d'afegida ràpida** ample, amb el mateix parseig. Aquí `#Àmbit` és obligatori sempre.
2. **Fila de resum**: una targeta per àmbit amb el recompte de pendents i de vençudes, amb la vora del color de l'àmbit. Clicar-la va al tauler amb només aquell àmbit.
3. **"Avui"** — tasques amb venciment avui i esdeveniments d'avui, de tots els àmbits, amb pastilla d'àmbit a cada línia.
4. **"Endarrerides"** — vençudes i no fetes. Es pot amagar a Ajustos.
5. **Calendari en miniatura** — mes en curs amb punts. Es pot amagar a Ajustos (el prototip ja té el commutador).
6. **"Fent ara"** — el que hi ha a `doing` de tots els àmbits.

---

## 8b · Registre i Estadístiques

Dues pantalles pròpies (`/registre`, `/estadistiques`) que **surten al menú només si algun
àmbit anota la dedicació**. Són de nínxol —qui factura hores— i ensenyar-les a qui no les ha
demanades serien dues entrades que no porten enlloc.

**Registre ▸ Taula.** Files agrupades per dia amb el total del dia, i a dalt les pastilles de
totals: primer per persona, després per projecte. Filtres de període —avui, aquesta setmana,
aquest mes, 30, 90, tot—, projecte, persona i cerca. El botó d'exportar dona el CSV del que
hi ha filtrat.

**Registre ▸ Cronograma.** Un sol dia, una fila per projecte i els blocs a l'hora que van
passar. **Existeix per veure els forats**: la taula diu quantes hores hi ha, això diu on són
i on no n'hi ha. S'edita arrossegant —moure el bloc el canvia d'hora, les vores l'allarguen—
amb ajust a cinc minuts, i el desat és una sola petició en deixar anar. Els blocs fora
d'horari van destacats.

**Estadístiques.** Quatre targetes, l'evolució —amb els dies buits inclosos, i per setmanes
quan el rang passa dels 70 dies— i els desglossaments per tipologia, per projecte i per
persona, més les hores extres per projecte quan n'hi ha.

Els números els fa el servidor i arriben fets. Els gràfics són SVG amb els tokens del design
system: cap llibreria de charting per dibuixar una línia i unes barres.

---

## 9 · Ajustos

Graella de 220px + contingut, màxim 1100px.

> **Dins d'Ajustos no hi ha ni switch de vista ni chips d'àmbit.** El brief hi insisteix (línia 41): *"no es intuitiu que desde ajustos tinguis els switch de calendari... els àmbits. s'hauria de substituir tot per el tornar"*. El prototip encara els deixa. La barra superior en Ajustos porta **només** el wordmark i el botó "‹ Tornar al tauler".

Pestanyes: General · Àmbits · Calendaris · MCP i API · Usuari IA · Compartits · Perfil · Admin.

**General** — tema (Sistema, Clar, Fosc, Alt contrast i Tinta electrònica), accent, elements del dashboard, posició del rail d'Inbox i visibilitat de les endarrerides. L'elecció d'Alt contrast o Tinta electrònica es desa al navegador. Alt contrast segueix l'últim tema habitual. Tinta electrònica fa servir una paleta monocroma clara.

**Aturada a Fent** — a General, cada persona pot fixar un límit en minuts o hores
per a les tasques que posa a «Fent», també en àmbits compartits. En desar-lo
s'aplica a les estades en curs. El servidor fa el moviment fins i tot amb
la PWA tancada. Fora de línia, la preferència s'envia en reconnectar.

**Pomodoro** — es pot activar a General. La tomata de la capçalera obre el
temporitzador i la cua personal. Es poden afegir i ordenar tasques de «Per fer»
amb controls de teclat i tàctils. Iniciar un bloc amb una tasca la mou a «Fent».
El mode Divertit mostra la tomata dins l'anell del temporitzador. El mode Seriós
posa el temps al centre. Tant la vista com els controls es recuperen després de
reobrir la PWA. L'avís sonor depèn de si el navegador manté la pàgina activa.

**Àmbits** — *no és al prototip; brief línia 44.* Llista d'àmbits amb color i tipus. Crear-ne: nom, color, individual o col·lectiu. Si és col·lectiu, gestió de membres, que poden ser usuaris de l'eina, externs per CalDAV, o tots dos.

**Calendaris** — per àmbit, el CalDAV d'origen, i botó per afegir-ne un per projecte. I la secció "Els teus CalDAV Fem-ho" amb les URL bidireccionals i botó de copiar. Cada àmbit en publica **dues** (D9): esdeveniments i tasques. Han d'estar etiquetades perquè s'entengui.

**MCP i API** — activar MCP, permisos, àmbits accessibles, i les instruccions de connexió per a Claude i ChatGPT. Gestió de tokens: crear-ne amb nom, capacitats, àmbits i caducitat; **es mostra un sol cop**; llista amb prefix, últim ús i botó de revocar.

**Usuari IA** — només si està activat. Agents, instruccions genèriques, i el commutador de "pot crear tasques" (brief línia 48).

**Compartits** — *no és al prototip; brief línia 60.* Enllaços creats, a què apunten, permís, caducitat, accessos i últim accés. Editar configuració i revocar.

**Perfil** — el teu perfil i prou. El brief és explícit (línia 42): aquí no s'editen els altres.

**Admin** — només administradors. Llista de membres de la llar amb el seu rol, i **"+ Convidar membre"**, que crea l'usuari i genera un enllaç d'invitació d'un sol ús perquè la persona s'hi posi la contrasenya. Amb `FEMHO_REGISTRATION=invite` aquest és l'únic camí d'alta ([`12-desplegament.md`](12-desplegament.md) §3). També: editar i eliminar usuaris, i "Netejar instància" amb confirmació escrivint el nom de la instància.

---

## 10 · Responsive

Un sol codi per a desktop i mòbil. Per sota de 860px, la web ha de ser **gairebé idèntica a l'app Android** (brief línia 4):

- La barra superior es reorganitza en dues files: wordmark i perfil a dalt; switch, chips i projecte a sota.
- El kanban passa a **columnes desplaçables horitzontalment**, cadascuna al 80% de l'amplada, amb desplaçament amb ajust.
- El calendari perd el rail lateral: passa a sota, en scroll vertical.
- Els modals passen a fulls des de baix.
- Àrees tàctils de 44px mínim.

Es fan servir **container queries** on el component ho permeti, i breakpoints només per al canvi de disposició global.

Cal respectar `env(safe-area-inset-*)`.

---

## 11 · Dreceres de teclat

| Tecla | Acció |
| --- | --- |
| `c` | Focus a l'afegida ràpida de l'Inbox |
| `t` / `k` | Tasques / Calendari |
| `1`–`9` | Commuta l'àmbit N |
| `g` llavors `d` | Dashboard global |
| `g` llavors `s` | Ajustos |
| `/` | Cerca |
| `Cmd/Ctrl+K` | Paleta d'ordres |
| `Escape` | Tanca menú, modal o cancel·la arrossegament |
| `?` | Ajuda de dreceres |

Les dreceres de lletra sola s'ignoren mentre s'escriu. `Cmd/Ctrl+K` també
funciona dins d'un camp. A la fitxa de tasca, `Cmd/Ctrl+Enter` desa els
canvis. Si se surt amb canvis sense desar, es demana confirmació.

La cerca i la paleta descarten les respostes de consultes anteriors. La
cerca permet carregar més pàgines i tornar a provar la petició si falla.

---

## 12 · Estats buits, càrrega i error

**Buits**: frase sencera, mai un guió. "Cap tasca a Per fer." "Res per aquest dia." "Encara no has creat cap enllaç compartit."

**Càrrega**: res d'esquelets brillants — el design system prohibeix el shimmer. Es fa servir el contingut de la memòria cau amb `opacity:0.6` mentre es revalida.

**Error**: banda discreta a dalt amb `var(--danger-bg)` i botó de reintentar. Els errors de xarxa amb mutacions pendents no bloquegen: la cua es reintenta sola.

**Avisos puntuals**: toasts a la cantonada inferior dreta, fora del flux del contingut. Informació durant 5 segons; advertiments i errors d’un gest durant 8. Es poden tancar, es dedupliquen i se’n mostren com a màxim tres. El temps es pausa amb el ratolí, el focus o la pestanya oculta, i els missatges s’anuncien als lectors de pantalla.

Hi encaixen el rebuig de desactivar l’últim àmbit, la informació de dreceres, un moviment de tasca rebutjat i l’avís de delegació sense agent. L’avís de l’últim àmbit es retira en fer una selecció vàlida. Els errors de formulari o càrrega, l’estat sense connexió, la manca d’agents al tauler d’IA i les confirmacions amb decisions continuen visibles al seu context. La confirmació de còpia ja apareix al botó i no necessita un segon avís.

**Offline**: pastilla persistent "Sense connexió · N canvis pendents". En recuperar-la, "Sincronitzat" 2 segons i desapareix.


---

## 13 · La primera pregunta

Un compte nou —i qualsevol que no ho hagi dit mai— es troba **una pantalla i prou** abans de
veure res: *com reparteixes la feina?* Dues targetes grosses, cadascuna amb **un dibuix de
la barra que tindrà**, i una línia petita: «ho pots canviar sempre que vulguis a Ajustos».

Tres coses que la defineixen:

- **Va abans de la barra**, i sense barra al darrere: la barra és justament el que s'està
  triant, i ensenyar-ne una de provisional faria que la tria semblés un filtre més.
- **No es pot saltar.** No triar és el cas que això elimina. El que fa que triar no faci por
  és que es desfà, i això ho diu la mateixa pantalla.
- **No surt si no hi ha res a triar.** Amb `FEMHO_SCOPE_MODE` acotat, preguntar-ho seria
  teatre.
