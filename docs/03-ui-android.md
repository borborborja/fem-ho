# 03 · UI Android

App **nativa**: Kotlin + Jetpack Compose. Offline-first, sempre aparellada a un servidor.

Aquest document diu **què és diferent** de la web. Tot el que no hi surti es comporta igual que a [`02-ui-web.md`](02-ui-web.md), i el contracte de dades és el mateix.

La referència visual és `Fem-ho Mobile.dc.html`, dissenyat sobre un llenç de 412×844.

---

## 1 · La paritat és el requisit

El brief (línia 4): *"la UI web ha de ser responsive i la versió web mòbil ha de ser gairebé igual o igual a la mobile app"*.

La web mòbil i Android comparteixen el model, els patrons d'interacció i el llenguatge visual. Les seccions 3 i 4 descriuen les adaptacions natives de la capçalera, la navegació i el tauler.

Tres mecanismes ho sostenen:

1. **Tokens compartits.** Els tokens de Plou s'exporten a un objecte de Compose des del CSS (D7). Cap valor de color, radi o espaiat s'escriu a mà en Kotlin.
2. **Textos compartits.** Les cadenes catalanes surten del mateix catàleg, exportat a `strings.xml`. Cap literal al codi.
3. **Fixtures compartits.** El parser d'afegida ràpida té els mateixos casos de prova en TypeScript i en Kotlin, verificats a CI. Sense això, les dues implementacions divergeixen i ningú se n'adona fins que un usuari escriu `#Feina/Client Salt` amb un espai.

---

## 2 · Login — amb servidor

**Aquesta és la diferència més important amb la web**, i el prototip mòbil no la té. Brief línia 4: *"la app mòbil a la pantalla de login ha de deixar escriure el servidor"*.

Tres camps: **Servidor**, **Correu**, **Contrasenya**.

El camp de servidor:

- Accepta `femho.example.com`, `https://femho.example.com` i `https://example.com/femho`.
- Sense esquema, **es prova primer `https://`**. Si falla i l'amfitrió és d'una xarxa privada, s'ofereix `http://` amb un avís clar, mai en silenci.
- Es valida contra un endpoint públic d'informació abans de demanar credencials, i es mostra el nom i la versió de la instància. Així l'usuari sap que ha encertat abans d'escriure la contrasenya.
- La URL validada es recorda i es proposa el següent cop.

**TLS.** Molta gent l'autoallotja amb una CA pròpia o un certificat autofirmat. S'accepta afegir un certificat de confiança **explícitament**, amb una pantalla que ensenyi l'empremta i obligui a confirmar-la. Mai un `TrustManager` permissiu compilat a l'app.

**Emmagatzematge.** La sessió xifrada amb el Keystore vincula el servidor, el compte i els tokens. En arrencar, el tauler del compte desat es pot obrir sense xarxa. Si queden tokens d'una versió que encara no vinculava el compte, l'app mostra el servidor desat i permet recuperar la sessió. Cal confirmar aquest servidor i tenir connexió per verificar-hi el compte abans d'obrir-ne el tauler.

---

## 3 · Estructura

Una sola `Activity` amb Compose i una pila de navegació desada.

La capçalera s'organitza en files compactes.

1. El wordmark obre el Tauler general. La mateixa fila conté la cerca, l'accés a Ajustos i, quan pertoquen, el commutador d'IA i el recompte d'operacions pendents.
2. Dues pestanyes a amplada completa permeten passar de Tasques a Calendari.
3. Els xips dels àmbits visibles es desplacen horitzontalment. Al tauler i al calendari, el filtre de projectes o clients queda ancorat a la dreta quan algun àmbit actiu té projectes. Obre un selector opac, ancorat al botó, amb caselles agrupades per àmbit. Si un àmbit queda sense cap projecte seleccionat, s'hi veuen totes les tasques ([decisió P7](14-decisions.md)).
4. Les llistes pinejades apareixen sota els xips quan n'hi ha. El menú mostra la tasca, el nom de la llista i el progrés. La drecera obre la fitxa a l'altura de la llista. Es pot pinejar o despinejar des de la targeta i des de la fitxa.

La cerca es pot buidar, repetir si falla i ampliar amb les pàgines següents.
Quan canvia la consulta es descarten els resultats antics.

El Registre i les Estadístiques de dedicació es consulten a la web. Els canvis de tasca fets des d'Android continuen alimentant el seguiment de dedicació. En actualitzar, la navegació recupera els destins vàlids de la pila i els antics intents dels informes obren el tauler.

El Pomodoro es pot activar a Ajustos → General. La tomata de la capçalera obre
el temporitzador compartit i la cua personal. Es poden consultar i canviar en
mode avió després que el compte hagi sincronitzat. Els avisos en segon pla fan
servir una notificació local. Els permisos i l'estalvi de bateria del sistema
en poden endarrerir o silenciar el so.

---

## 4 · Kanban

El tauler és un pager horitzontal amb ajust en acabar el gest. La pàgina veïna treu el cap amb 32 dp per indicar que es pot lliscar.

Cada columna té la seva llista mandrosa amb l'estat de scroll preservat.

Les quatre pestanyes del tauler obren la columna corresponent i mostren el títol i el recompte de tasques visibles. La pestanya seleccionada segueix la pàgina activa quan es llisca. La pestanya fa també de capçalera de la seva columna.

**L'Inbox continua sent visualment diferent** (targeta sòlida contra contenidor buit), igual que a la web.

### La columna «Fet»

La llista i el recompte mostren les tasques acabades el dia seleccionat, segons
el fus horari del perfil. El calendari permet consultar dies anteriors i
«Tornar a avui» recupera la vista d'avui.

«Netejar» amaga les que ja s'havien acabat avui. Les que es completen després
continuen entrant a la columna. «Tot avui» recupera la llista sencera. La
preferència és compartida amb la web i cal connexió per canviar-la. La consulta
del tauler i de l'històric fa servir les dades locals quan no hi ha connexió.

### Moure targetes

El drag & drop lliure en un pager horitzontal és hostil en tàctil: el gest de moure competeix amb el de canviar de columna. A Android:

- **Botons ràpids** a la targeta ("→ Per fer", "→ Fent"), com ja fa el prototip.
- **Pulsació llarga** obre les accions de la tasca. Permet editar-la, triar una altra columna amb «Mou a…» o esborrar-la després de confirmar-ho.
- **Arrossegar per reordenar dins d'una columna**, un cop iniciat amb pulsació llarga, amb resposta hàptica.
- **Lliscar** una targeta cap a la dreta la completa; cap a l'esquerra obre accions.

La barra dreta té **IA** al peu quan l'àmbit ho té activat. Mantenir premut
aquest botó copia el context. La icona d'origen MCP obre la procedència i les
accions de la targeta comparteixen fila amb les metadades o amb **Llistes**.

### Afegida ràpida

Els xips reversibles permeten revisar l'àmbit i el projecte (`#`), la
persona (`@`) i la tipologia (`$`). El parser de Kotlin comparteix els casos
de prova amb la web, inclosos els modes d'IA. Una tipologia obligatòria es
pot triar al formulari sense haver d'escriure el títol de nou.

A la fitxa, els selectors de data i hora respecten el fus del perfil. Els
terminis sense hora es desen al final del dia escollit, fins i tot en un
canvi d'horari d'estiu.

### Subtasques

A la targeta i a la fitxa, una pulsació llarga sobre el títol d'una subtasca
obre l'editor. El menú de la fila permet editar-la o esborrar-la amb confirmació.
En plegar **Llistes**, el camp d'afegida queda amagat i conserva l'esborrany.
Les accions de subtasques passen per la cua local i es sincronitzen en reconnectar.

---

## 5 · Calendari

Scroll vertical, sense rail lateral (no hi cap).

`SegmentedControl` amb Mensual/Setmanal/Diari, mida `mobile`, i els cercles de persones a la dreta.

**Mensual**: graella compacta, separació 3px, radi 12px, números a 11,5px, punts de 4px.

**Setmanal**: al mòbil és una **llista vertical de dies**, no 7 columnes. Cada fila: bloc de 36px amb dia i número a l'esquerra, i les pastilles a la dreta. Així ho fa el prototip i és el correcte.

**Diari**: llista d'esdeveniments i tasques.

Les cites i els correus tenen una fitxa de detall. Des del calendari o des
de la bústia es poden convertir en tasca, treure de la bústia i recuperar.
El filtre de projectes funciona per àmbit i comparteix la selecció amb el
tauler. La conversió conserva el dia i demana la tipologia si és obligatòria.

---

## 6 · Ajustos

Capçalera pròpia: `‹` i "Ajustos". **Res de switch ni de chips d'àmbit** (brief línia 41).

La fila de pestanyes manté visible la pestanya seleccionada. Cada pestanya
s'obre al principi del contingut.

- **Àmbits** permet crear projectes o clients. L'esborrat requereix confirmació i deixa les tasques sense projecte. Els selectors llegeixen els canvis des de Room.
- **Perfil** permet desar el nom, triar si es vol utilitzar Gravatar i canviar la contrasenya. Les contrasenyes queden emmascarades i fora de l'estat que es desa en girar el dispositiu.
- **Compartits** mostra el títol de la destinació i les visites. Permet revocar l'enllaç amb confirmació. Des de la fitxa es pot compartir la tasca sencera o una sola llista.
- **MCP i API** permet crear, restringir i revocar credencials. El secret només es mostra en crear-lo.

El selector de tema de General inclou **Alt contrast** i **Tinta electrònica**. La tria
es desa al dispositiu i la comparteixen l'app i els ginys. Alt contrast segueix el tema
clar o fosc que s'havia triat. Tinta electrònica fa servir fons clars i redueix la
freqüència de refresc visual dels comptadors.

**Aturada a Fent** — General comparteix amb el web el límit de temps del compte.
Una tasca que hi ha posat el compte torna a «Per fer» quan el servidor la pot
moure un cop vençut el límit. Els canvis fets sense connexió es desen a la cua.

---

## 7 · Offline

Aquesta és la raó de ser de l'app nativa.

**El tauler llegeix les tasques de la base de dades local.** Amb el compte
ja sincronitzat es poden crear, editar, moure i completar tasques i afegir
ítems sense connexió. Les operacions que consulten el servidor, com crear
un enllaç públic, necessiten connexió.

Els canvis de les tasques entren a la **cua de sortida** i s'apliquen
localment. El client genera els identificadors i les posicions (D3, D4).

La sincronització la fa el gestor de treball en segon pla, amb restricció de xarxa i espera exponencial. Es dispara quan es recupera la connexió, quan l'app passa a primer pla, periòdicament, i quan arriba una notificació.

El contracte està a [`06-sync.md`](06-sync.md) i és el mateix que fa servir la web.

La capçalera indica quants canvis hi ha pendents. Si el servidor en rebutja
algun, l'avís del tauler obre la revisió. Si falta la tipologia obligatòria
d'una tasca nova, es pot triar una de les de l'àmbit i tornar a enviar la tasca
amb el mateix identificador. El descart d'una alta rebutjada demana confirmació
perquè també elimina els canvis locals que en depenen.

---

## 8 · Notificacions

Sense dependre de Google: **UnifiedPush** com a via principal, amb el servidor de distribució que l'usuari triï, i consulta periòdica com a alternativa si no n'hi ha cap.

Això és més senzill del que sembla: UnifiedPush fa servir les mateixes RFC que el Web Push del navegador, o sigui que **una sola taula de subscripcions i una sola crida d'enviament serveixen per a la PWA i per a Android**. El detall és a [`11-notificacions.md`](11-notificacions.md).

Cal demanar el permís de notificacions a Android 13+, i demanar-lo **quan l'usuari desa el seu primer recordatori**, no en obrir l'app.

---

## 9 · Extres de plataforma

- **Widget** amb les tasques d'avui i un accés a afegida ràpida.
- **Accessos directes** a l'app: "Nova tasca", "Avui".
- **Full de compartir**: rebre text des d'una altra app el converteix en tasca a l'Inbox.
- **Accions a la notificació**: "Fet" i "Ajorna", que escriuen a la cua de sortida sense obrir l'app.

---

## 10 · Convivència amb DAVx⁵

Si l'usuari ja sincronitza els CalDAV de Fem-ho al telèfon amb DAVx⁵ **i** té l'app instal·lada, veurà les mateixes tasques dues vegades: una al calendari del sistema i una a Fem-ho.

**La postura és no amagar-ho.** A Ajustos → Calendaris, si es detecta que el compte també està a DAVx⁵, es mostra una nota que explica que l'app ja sincronitza sola i que la connexió CalDAV és per a altres clients. No s'intenta desactivar res: és el telèfon de l'usuari.

---

## 11 · Estructura de mòduls

```
:app              navegació, pantalles, injecció
:core-designsystem tokens exportats de Plou + components de Fem-ho
:core-data        base de dades local, repositoris, cua de sortida, motor de sync
:core-network     client generat d'OpenAPI, autenticació, refresc
:core-model       models de domini compartits
:feature-tasks    kanban i modal de tasca
:feature-calendar calendari i Inbox
:feature-settings ajustos
```

Els repositoris exposen fluxos des de la base de dades local. Cap pantalla crida la xarxa directament.

---

## 12 · Distribució

APK signat a les publicacions de GitHub, i compatible amb F-Droid. Play Store és opcional: una app que demana la URL d'un servidor propi no encaixa bé amb la seva revisió.

L'app comprova la versió de la instància en connectar-se i avisa si el servidor és més nou que ella, amb enllaç a la descàrrega. **No s'actualitza sola.**
