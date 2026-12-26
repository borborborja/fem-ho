# Estat del producte

Què hi ha, què s'ha verificat i **què encara no hi és**. Es manté al dia amb el codi:
una llista d'estat que exagera és pitjor que no tenir-ne cap.

Darrera verificació dels fluxos següents el **26 de desembre de 2026**.

---

## Cerca, calendari, llistes i configuració · canvis pendents de publicar

La cerca descarta resultats desfasats, permet recuperar-se d'un error i
carrega més resultats a petició. Al tauler i al calendari, triar projectes
d'un àmbit manté visibles les tasques dels altres àmbits sense filtre. Les
dates sense hora respecten el final del dia al fus del perfil. Els casos de
prova del filtre, les dates i l'afegida ràpida són comuns a la web i Android.

A la web, el menú **+** permet crear una llista en una tasca nova o existent.
La fitxa conserva els canvis si el desament falla i avisa abans de descartar-los.
Si el Pomodoro se sincronitza mentre se n'edita la durada, el camp manté
el focus i la xifra escrita.
Es pot passar de la cita o del correu a la tasca amb el dia, el projecte i
la tipologia corresponents. A Android es pot obrir una llista pinejada a
l'altura del primer element i comprovar-ne el progrés des del menú.

Els enllaços públics poden donar accés a una tasca o a una sola llista.
El navegador presenta el comprovant de la visita per a les accions següents.
Marcar ítems o comentar dins de la mateixa visita no esgota el límit d'entrades.
El compte propietari pot consultar els accessos i revocar l'enllaç.

A Android, els canvis de projecte o client arriben als selectors a través
de Room. El perfil desa el nom i recupera la preferència de Gravatar.
El canvi de contrasenya del compte manté oberta la sessió que l'ha confirmat
i tanca les altres. Els comptes sense permisos d'administració poden triar
persones dels àmbits compartits sense consultar el directori d'administració.

La base local d'Android migra de Room 8 a 9 per recordar si l'àmbit
exigeix tipologia. Si una tasca creada sense connexió no en té i el servidor
la rebutja, es pot completar la tipologia a l'avís del tauler. S'ha comprovat
l'actualització des de la versió 0.30.2 amb una tasca pendent d'enviar.
No cal migrar la base del servidor.
Les noves accions dels convidats requereixen el servidor actualitzat.

En l'entorn local han passat les 18 comprovacions del projecte i 1.504
proves amb SQLite i PostgreSQL. Només a SQLite es comproven els índexs
dels adjunts després de reconstruir la taula.
També han passat 333 proves de Chromium, 169 de Kotlin i 24 proves
instrumentades a cadascun dels emuladors d'Android 14 i 16.
La instal·lació en un volum buit amb Podman ha superat les 13 comprovacions.
Han passat també les 24 comprovacions amb nginx i Caddy en HTTP local.
Queden pendents les proves en un telèfon físic
i la publicació d'aquesta versió.

## Foto de perfil i botó IA a Fet · 0.30.2

La foto de perfil queda centrada dins del botó de la capçalera web. A web i
Android, el botó **IA** s'amaga a la targeta i a la fitxa quan la tasca està
feta. L'historial d'execucions continua accessible.

Chromium ha verificat l'avatar a 390 i 1.440 píxels i el retorn del botó en
reobrir una tasca. La prova instrumentada d'Android 14 ha comprovat l'absència
del botó a la targeta feta. Aquesta versió no requereix migracions.

---

## Google Calendar al selector de fonts · 0.30.1

Quan la instància té Google activat, el selector **Fonts de dades** de cada
àmbit propi ofereix Google Calendar al costat de CalDAV, iCal i RSS. Al web i
a Android s'hi pot fer servir un compte connectat o autoritzar-ne un altre.
L'àmbit del formulari queda seleccionat i es poden afegir altres destinacions.
El reintent conserva les vinculacions que encara estan pendents.

Chromium i l'APK de publicació amb R8 a Android 14 han verificat el retorn al
mateix àmbit després d'OAuth, les vinculacions en més d'un àmbit i les altes
parcials. A les proves es va simular Google. El canvi no requereix migracions.

---

## Gmail API i Google Calendar · 0.30.0

**Ajustos → Admin → Integració amb Google** permet desar el client OAuth. Una
parella configurada per entorn té prioritat i el formulari queda bloquejat.
L'administrador registra els dos retorns OAuth i activa les API al projecte de
Google Cloud. [Guia de configuració](google-calendar.md)

Al web i a Android, es poden connectar diversos comptes de Gmail i assignar
etiquetes a àmbits. La conversió d'un compte existent conserva les regles i el
correu importat. Si una carpeta no té una etiqueta equivalent, la regla queda
pendent de selecció i activació.

Es pot vincular un calendari de Google a diversos àmbits propis. Les cites
recurrents s'importen amb la identitat de l'ocurrència original. Qui ha autoritzat
el compte pot crear, editar i esborrar cites en calendaris amb permís d'escriptura.
La cua conserva els canvis fets fora de línia i els que entren en conflicte amb
una edició feta a Google.

Amb SQLite i PostgreSQL s'han comprovat l'aïllament dels comptes, la caducitat
dels cursors, la visibilitat dels calendaris compartits i el reintent d'una alta
amb resposta perduda. Chromium ha comprovat la vinculació a dos àmbits, les
regles de dos comptes Gmail i la represa d'una alta fora de línia. Els proveïdors
de Google eren simulats. Amb l'APK de publicació amb R8 a Android 14 s'han comprovat
la migració de Room, la vinculació a dos àmbits i la represa d'una cita pendent
després de tancar l'app en mode avió. També s'ha editat i esborrat la cita
des d'Android, amb el canvi visible a totes dues vinculacions. Queda pendent el
consentiment i la sincronització amb un compte real de Google.

Les migracions 033–035 són additives. Actualitza primer el servidor i després
els clients per accedir als nous controls.

---

## Temes d'alt contrast i de tinta electrònica · 0.29.0

Ajustos → General → Tema ofereix Alt contrast i Tinta electrònica al web i a
Android. La tria es desa al dispositiu. Alt contrast parteix de l'últim tema
habitual. Tinta electrònica fa servir superfícies monocromes planes i
comptadors per minuts, amb segons durant el darrer minut del Pomodoro.

La comprovació de contrast cobreix 24 combinacions de tema i accent. Chromium
ha comprovat la persistència local, el focus, els noms dels àmbits al calendari
i el darrer minut del Pomodoro. Amb l'APK amb R8 s'han verificat els ginys als
llançadors d'Android 11 i 14, el canvi clar/fosc i la represa sense connexió.
Queda pendent comprovar el refresc i les imatges residuals en una pantalla
física de tinta electrònica.

---

## Aturada automàtica de tasques a «Fent» · 0.29.0

Ajustos → General permet fixar al web i a Android quant de temps poden estar
a «Fent» les tasques que hi ha posat el compte. El límit és opcional i es
compta des de l'entrada a «Fent», també quan es canvia amb tasques en curs.
El servidor torna les tasques a «Per fer» al següent tic que les pot moure.
Si l'àmbit té el Registre de dedicació actiu, el tram es tanca quan es mou
la tasca. L'historial atribueix el moviment al sistema.

La migració 031 afegeix la preferència de compte, inicialment desactivada.
En publicar, actualitza el servidor abans dels clients.

Les proves amb SQLite i PostgreSQL cobreixen el llindar, l'aïllament entre
comptes, les reserves d'IA i els moviments concurrents. Chromium ha comprovat
el refresc del tauler i la reconnexió després d'un moviment fora de línia.
Amb l'APK amb R8 a Android 14 s'ha verificat el moviment amb l'app oberta i
tancada, la desactivació fora de línia i el desament compartit amb el web.

---

## Propostes del calendari als ginys d'Android · 0.28.0

«Avui», «Tasques» i «Tauler» permeten demanar una sincronització des del
llançador. Si les propostes del calendari són actives, «Tasques» i «Tauler»
mostren les cites pendents a «Per fer» i les suggereixen a «Fent» amb un
rivet discontinu durant l'horari previst. En obrir la proposta es pot triar
l'hora d'inici amb el mateix flux que al tauler de l'app.

Amb l'APK amb R8 a Android 14 s'han verificat els tres botons de refresc, les
dues opcions d'inici i el retorn automàtic a «Per fer» sense connexió. També
s'ha revisat el tauler en tema fosc amb lletra al 140 %. Vegeu
[els ginys d'Android](widget-tauler-android.md).

---

## Propostes del calendari al tauler · 0.27.0

Ajustos → General activa les propostes del calendari al web i a Android. Els
esdeveniments visibles d'avui apareixen a «Per fer» agrupats per àmbit, amb un
rivet de color i el control habitual per passar a «Fent». Durant la cita, una
proposta pendent apareix a «Fent» amb un contorn neutre discontinu, un fons
translúcid i les dues opcions d'inici.
Quan acaba la cita, torna a «Per fer». També s'hi pot tornar arrossegant-la al
web o amb el menú de moviment d'Android. L'historial conserva l'inici triat i
el Registre el compta quan està activat a l'àmbit.

Les proves amb SQLite i PostgreSQL cobreixen els reintents, les confirmacions
concurrents i les cites privades. Chromium ha verificat l'arrossegament amb
ratolí i teclat, el retorn automàtic i la reconnexió fora de línia. Amb l'APK
amb R8 a Android 14 s'ha revisat el contorn discontinu en tema fosc i amb
lletra al 140 %. El tram desat comença a l'hora prevista.

La migració 030 afegeix la preferència de compte i les marques de rebuig per
ocurrència. En publicar, actualitza el servidor abans que els clients.

---

## Pomodoro · 0.26.0

Ajustos → General activa el Pomodoro, desactivat per defecte. El web i Android
comparteixen les opcions, la cua personal i el temporitzador. Es poden canviar
fora de línia i els canvis se sincronitzen en recuperar la connexió. Iniciar un bloc amb
una tasca de «Per fer» la mou a «Fent». Els modes Divertit i Seriós comparteixen
els controls.

Les proves de servidor cobreixen la privadesa, els reintents i els inicis
concurrents a SQLite i PostgreSQL. Chromium comprova el flux offline i el
panell a 320 px. Han passat 18 proves instrumentades a Android 14, amb la
migració de Room, la cua offline i la represa del temporitzador.

En publicar, actualitza el servidor abans de l'APK. La migració 029 afegeix
l'estat del Pomodoro per compte.

---

## Columna «Fet» a Android · 0.25.1

La pestanya «Fet» compta i mostra les tasques acabades el dia seleccionat,
segons el fus del perfil. El calendari obre l'històric i els controls «Netejar»
i «Tot avui» comparteixen la preferència amb la web.

Amb un servidor de proves, el mateix compte passa de 62 tasques a la versió
anterior a 12 d'avui i 50 d'ahir. S'ha comprovat la neteja des de Chromium i
la recuperació de la llista des de l'APK amb R8, així com la consulta sense
connexió. Han passat 18 proves instrumentades a Android 14 i 9 de Chromium.
S'ha revisat l'APK amb R8 a Android 16 amb lletra al 140 %.

---

## Avisos d'activitat de connexions externes · 0.25.0

El web i Android permeten triar els avisos per dispositiu i àmbit. Els canvis
de connexions MCP i REST que generen avisos són les creacions, els canvis
d'estat, l'activitat de la fitxa i les entrades a Inbox. Tots els tipus
comencen desactivats. Android té quatre canals del sistema i recull avisos
en sincronitzar si el dispositiu no té cap distribuïdor UnifiedPush.

La migració 028 conserva les subscripcions existents. Les proves amb SQLite i
PostgreSQL cobreixen les escriptures MCP i REST, la privadesa de cada
dispositiu, la pèrdua d'accés, la baixa i la recuperació d'un enviament
interromput. Amb el web construït i Google Chrome s'ha verificat una
subscripció Web Push real, el lliurament amb la web en segon pla i
l'obertura de la fitxa des de l'avís. La prova, contra un servidor aïllat,
també ha confirmat que una tasca creada a Inbox amb l'avís desactivat no
genera cap notificació.

La prova instrumentada d'Android 16 ha exercitat els canals del sistema,
la recepció per sincronització i la deduplicació contra un servidor de proves.
Amb l'APK de publicació en Android 16 també s'ha rebut un avís xifrat de
UnifiedPush a través de ntfy, amb Fem-ho en segon pla. L'app ha mostrat un
sol avís i n'ha confirmat la recepció al servidor.

En publicar, actualitza primer el servidor i després l'APK. Consulta la
[guia de configuració](11-notificacions.md#12--avisos-dactivitat-de-connexions-externes).

---

## Targetes de tasca compactes · 0.24.0

Al web i a Android, l'acció IA apareix al peu de la barra dreta de les
targetes. L'origen MCP es consulta amb una icona a les metadades i els
títols aprofiten tota l'amplada del cos de la targeta. La còpia de context
continua disponible amb el clic dret al web i la pulsació llarga en
pantalles tàctils.

Han passat les 280 proves de Chromium i les deu proves instrumentades
de tasques a Android 14. S'ha instal·lat l'APK amb R8 a l'emulador i
s'ha comprovat el tauler contra un servidor de proves.

---

## Actualització de la PWA · 0.23.1

L'HTML i el service worker es revaliden a la xarxa. Els fitxers amb hash
conserven la memòria cau d'un any. El registre del service worker usa una URL
amb la versió per recuperar els navegadors que encara reben el fitxer antic
d'un proxy. L'actualització preserva la sessió i la cua de canvis pendents.

---

## Edició de subtasques i catàleg MCP · 0.23.0

El web i Android permeten editar el títol amb una pulsació llarga a la targeta i
a la fitxa. Les accions d'edició i esborrat són a la fila. Plegar les llistes
amaga el camp d'afegida i conserva l'esborrany. Els canvis de subtasques es
desen a la cua local.

MCP ofereix `list_subtasks`, `create_subtask` i `update_subtask`. S'ha
comprovat amb SQLite i PostgreSQL que una credencial OAuth existent rep les
eines noves en refrescar el catàleg segons els seus permisos. Les proves de
Chromium cobreixen el ratolí, el teclat, el toc i la sincronització després
de reobrir el tauler sense connexió.

Amb l'APK de publicació en Android 14 s'han comprovat la pulsació llarga al
tauler i a la fitxa, la recuperació de l'esborrany en desplegar i l'edició i
l'esborrat fora de línia després de tancar i reobrir l'app. Els canvis s'han
sincronitzat en reconnectar al servidor de proves.

Queda pendent verificar el refresc amb connectors reals de Claude i ChatGPT
contra una instància HTTPS amb aquests canvis i comptes compatibles.
[Guia de refresc](mcp-access.md#refrescar-les-eines-duna-connexió-existent).

---

## Tasques amb IA des del tauler i la fitxa · 0.22.0

La migració 027 afegeix ajustos privats per usuari i àmbit. L'acció IA copia el
context, lliura un esdeveniment a un xat de Work subscrit o inicia una rutina de
Claude Code. L'historial registra cada enviament. El resultat es pot retornar
com a comentari amb la connexió OAuth que va rebre l'execució.

S'ha exercitat la migració i el flux d'enviament amb SQLite i PostgreSQL i amb
receptors simulats. Han passat les 276 proves de Chromium. En Android 14 s'ha
instal·lat l'APK amb R8 i s'hi han comprovat la còpia de context, el clic a la
targeta i els dos estats de lliurament amb respostes simulades.

Queda pendent provar una subscripció real de ChatGPT Work i una rutina real de
Claude Code. Calen una instància accessible per HTTPS i connexions autoritzades
en aquests comptes.
[Guia de configuració](mcp-access.md#enviar-una-tasca-a-una-ia-des-de-fem-ho).

---

## Origen i historial de tasques MCP · 0.21.0

Les eines MCP que modifiquen tasques accepten l'etiqueta opcional `origin`. El
distintiu MCP del tauler i del detall mostra la font de la creació i de l'últim
canvi MCP. A l'historial, cada entrada conserva el canal i, si el client l'ha
indicada, la font del canvi. La migració 026 preserva l'activitat que ja hi havia.
[Exemples per a clients MCP](mcp-access.md#indicar-la-font-duna-acció-mcp).

## Accions de tasca i recuperació de sessió · 0.20.3

Una pulsació llarga sobre una targeta d'Android obre les accions d'editar,
moure-la a una altra columna i esborrar-la amb confirmació. El tauler es pot
obrir fora de línia amb el compte desat. Per recuperar una sessió antiga, cal
confirmar l'adreça del servidor i tenir connexió per verificar-hi el compte.

S'ha verificat la recuperació des de 0.19.0 i l'esborrat amb un servidor de proves
en Android 14. Han passat les tretze proves instrumentades en Android 16 i
s'ha comprovat el tauler fora de línia amb l'APK R8.

## Interfície compacta d'Android · 0.20.2

La capçalera passa de Tasques a Calendari. Els informes de dedicació es consulten
a la web. Les pestanyes del tauler mostren el recompte i la columna següent treu
el cap 32 dp. Els àmbits continuen a la vista i el selector de projectes té un fons
opac. Es poden marcar diversos projectes abans de tancar-lo i la tria es desa per
compte i servidor.

Han passat onze proves instrumentades a cadascun dels emuladors API 34 i 36.
S'ha comparat l'APK amb R8 amb la versió 0.20.1, en clar i fosc i amb la lletra al
100 % i al 140 %. [Interfície d'Android](03-ui-android.md#3--estructura).

## Fiabilitat d'Android · 0.20.1

Android desa les tasques i les accions habituals de llistes en local i permet
revisar els conflictes de la cua. La migració de Room v3 a v4 conserva les
operacions pendents. El tauler manté la captura a mà i el detall conserva
l'esborrany quan gira la pantalla.

El calendari inclou tasques datades i aplica els àmbits i el fus del perfil.
Ajustos gestiona tokens manuals i connexions MCP per OAuth. S'han comprovat els
tres ginys al llançador d'Android 14.

Han passat 133 proves JVM i set proves instrumentades a cadascun dels emuladors
API 34 i 36. La prova amb l'APK R8 conserva una tasca pendent de v0.20.0 i la
sincronitza una sola vegada després de reconnectar. [Auditoria i proves d'Android](auditoria-android-2026-09-10.md#reparació-del-flux-diari--19-de-novembre-de-2026).

## Lliurament de tasques i connexions MCP · 0.20.0

L'API i MCP permeten crear tasques a qualsevol columna, inclosa la bústia, i
moure-les. Es poden enviar subtasques, llistes, comentaris i adjunts. Els clients
poden consultar els àmbits i les dades necessàries per emplenar una tasca.

El consentiment OAuth de Fem-ho marca les operacions de tasques demanades pel
client. La persona inicia sessió quan cal i tria els àmbits que vol compartir.
Ajustos mostra l'estat de les connexions, permet restringir o revocar l'accés OAuth
i conserva l'edició dels tokens manuals. El canvi s'aplica a la petició següent.

Verificat amb l'SDK oficial de MCP, 273 proves de Chromium i les suites de SQLite i
PostgreSQL. Consulta la [guia de connexió](mcp-access.md) per configurar un client.

## Integritat, sincronització i treball fora de línia · 0.19.1

La sincronització comprova els permisos vigents de cada operació i del seu àmbit.
Les còpies abans de migrar SQLite incorporen les transaccions confirmades del WAL.
La migració 025 afegeix la procedència dels canvis federats i el receptor desa els
canvis i el cursor junts. L'edició web conserva els camps que la persona no ha modificat.

El tauler web desa esborranys, captures ràpides i moviments sense connexió. En recuperar
la xarxa, reenvia les operacions amb el mateix identificador. El calendari respecta el fus
del perfil, i el tauler permet reordenar targetes amb el teclat i el ratolí.

Android separa la base local i la cua per compte i servidor, i torna a sincronitzar quan
recupera la xarxa. Les sessions antigues demanen tornar a entrar. El fitxer `femho.db`
anterior es conserva. Les seves operacions queden fora de la sincronització automàtica
perquè el fitxer no identifica el compte ni el servidor que les va crear.

Verificat amb 271 proves de Chromium, 1.308 de SQLite i PostgreSQL amb Radicale i Xandikos,
i 126 d'Android. L'APK amb R8 ha arrencat en un emulador Android 14. La imatge `amd64` ha
arrencat i la còpia restaurable de SQLite ha superat la comprovació d'integritat.

## MCP i API per usuari amb OAuth · 2026-09-15

Implementats interruptors independents d'API i MCP, tokens amb canals, àmbits
explícits, lectura/escriptura, caducitat, edició i revocació. Els tokens personals
veuen Inbox i les altres tasques dels àmbits concedits; els d'agent conserven la
política IA i poden restringir-la encara més. Les sessions web/Android segueixen
funcionant amb tots dos canals externs apagats.

OAuth propi amb descobriment, registre dinàmic, consentiment a la web, PKCE S256,
recurs canònic, codis d'un sol ús, refresc rotatori i revocació. Secrets emmagatzemats
com a hash i canvis d'autorització auditats. Guies i configuració per a ChatGPT,
Claude i Hermes dins l'app i a [mcp-access.md](mcp-access.md).

Verificat amb client oficial de l'SDK MCP, HTTP OAuth real i les suites de SQLite i
PostgreSQL. Les 24 proves de navegador de l'app, agents i accés extern passen; les
noves cobreixen creació de token, lectura MCP, consentiment i bescanvi del codi, en
clar i fosc. Captures d'escriptori i mòbil revisades. No s'ha provat amb sessions
reals de ChatGPT, Claude o Hermes ni s'ha actualitzat la instància de producció.

La suite final amb PostgreSQL passa 1.265 proves (6 omeses); les 18 comprovacions
permanents i el format passen en una còpia neta dels fonts. Imatge 0.19.0 construïda
i arrencada en un contenidor aïllat: el client oficial de l'SDK completa descobriment,
registre dinàmic, consentiment, PKCE, lectura MCP i renovació OAuth contra la imatge.

La gestió nova és a la web; no s'ha afegit una pantalla equivalent a Android.
La migració 024 conserva els comptes existents actius, congela l'abast dels tokens
personals antics i crea els comptes nous amb l'accés extern apagat.

## Netejar la columna Fet · 2026-09-14

«Netejar» ara aplica el llindar `done_cleared_at` a la vista d'avui: amaga les
tasques que ja s'havien acabat, però no n'esborra cap ni amaga les que es completin
després. «Tot avui» el treu i recupera la llista sencera. La preferència es desa per
usuari i continua aplicada després de recarregar.

La prova de navegador cobreix netejar, estat buit, persistència en recarregar i
recuperar totes les tasques amb «Tot avui».

## Capçaleres del tauler alineades · 2026-09-14

El contenidor de «Per fer», «Fent» i «Fet» repetia el marge superior que ja
posa el grup de tres columnes. Ara les quatre capçaleres comencen a la mateixa
alçada. El navegador del dia de l'Inbox (calendari, fletxes i «Avui») viu a la
mateixa fila que «Inbox»; el filtre del calaix queda sota la capçalera.

La prova de navegador mesura les coordenades verticals de les quatre capçaleres
i del botó de calendari, a més dels sis recorreguts ja existents del navegador
de dia.

## Edició del títol al tauler web · 2026-09-14

Mantenir premut el títol durant almenys 550 ms i deixar anar obre un camp a la
mateixa targeta. F2 també l'obre amb teclat. Enter o sortir del camp desa; Escape
cancel·la. El camp ocupa l'amplada de la targeta i conserva el text si falla la
petició. Un títol buit no es desa. El clic curt obre la fitxa i moure el punter
cancel·la l'edició llarga per permetre l'arrossegament habitual.

Verificat amb la web construïda i servidor real: cinc proves noves de navegador
(persistència, teclat/validació, errors/reintent, clic/arrossegament i gest tàctil)
i les quatre de paperera. Tipus web, format, lint dels fitxers TypeScript i les
18 comprovacions permanents passen; aquestes últimes sobre una còpia neta dels
fonts per evitar l'enllaç local inaccessible `.codegraph`. Captura del camp revisada.
El gest tàctil s'ha provat amb Chromium emulat; aquesta funcionalitat és de la
web, no s'ha afegit a l'app Android nativa.

La [proposta de millora del cronograma](cronograma-proposta.md) queda documentada
i pendent d'implementació.

## Consulta IMAP per compte i adjunts · 2026-09-14

IMAP consulta cada 300 segons per defecte, sense IDLE. Web i Android exposen ara
l'interval de cada compte als ajustos de correu (1, 2, 5, 10, 15, 30 o 60 minuts,
o el valor per defecte). L'API valida entre 60 i 86400 segons; el planificador
comprova cada 30 segons i manté la retirada progressiva quan hi ha errors.

Corregida la conversió manual de correu: la consulta ometia `m.attachments`, tot
i que el planificador ja havia desat els fitxers. Les respostes de fils existents
també adjunten ara els fitxers a la tasca, amb el seu àmbit i auditoria. Les proves
cobreixen adjunts en convertir, reintents sense duplicats, respostes del fil i
persistència/validació de l'interval. La correcció actua en les conversions i
respostes processades després d'actualitzar; no recupera retroactivament fitxers
a tasques ja convertides ni fitxers que no es van descarregar.

Verificació específica: 44 proves de correu i les 18 comprovacions permanents,
TypeScript, ESLint i construcció web. La prova de regressió dels adjunts falla
amb la consulta antiga i passa amb la correcció. Al navegador, s'ha desat un
interval d'un minut, comprovat després de recarregar i restaurat el defecte.
APK debug i release compilats; la validació visual Android continua pendent
pel límit d'espai de l'emulador descrit a l'apartat OAuth.

---

## Correu amb Google OAuth · 2026-09-14

Connexió i reconnexió Gmail/Workspace a la web i Android, mantenint IMAP amb
contrasenya. Convertir un compte existent conserva identificador, regles,
cursors i correus. El navegador obté el consentiment i el client Fem-ho
autenticat confirma l'adreça abans d'activar-la. Els tokens es xifren al servidor,
es renoven amb exclusió entre processos i s'esborren quan es desconnecta el compte.
Els permisos revocats demanen reconnectar. Migracions SQLite/PostgreSQL i Room 3.

Verificat: **1.221 proves de servidor/web correctes i 5 omeses**, les **18
comprovacions permanents**, TypeScript, ESLint i construcció web. Proves del flux
OAuth també sobre PostgreSQL 17, incloent renovació concurrent, permisos entre
usuaris, cancel·lació, caducitat, conservació de cursors i desconnexió durant una
renovació. **120 proves Android correctes i 1 omesa**; APK debug i release amb R8
compilats. La generació dels tipus SQL també posa al dia camps de migracions
anteriors que encara no apareixien al fitxer generat.

Navegador real amb API i base aïllades, Google simulat: autorització, retorn,
confirmació recuperada després de recarregar i desconnexió; revisió visual a
1360 px i 390 px. Sense errors JavaScript. Els tests criptogràfics validen signatura,
emissor, audiència, nonce, caducitat i correu verificat.

**Límits:** no s'ha autoritzat cap compte real de Google ni provat la política
Workspace de producció. Cal configurar el client OAuth de la instància i fer la
prova descrita a la [guia de desplegament](mail-oauth.md). La instal·lació a
l'emulador existent ha fallat per incompatibilitat de signatura; no s'han esborrat
les seves dades. No hi havia prou espai de disc per crear un emulador net, de
manera que **la pantalla Android no té validació visual ni de retorn del navegador**.
Les proves locals no han modificat la configuració ni les dades de producció.

El login de l'aplicació amb OIDC només s'ha estudiat: [proposta per instància i
comptes existents vinculats](login-oidc-proposta.md). No està activat en aquesta entrega.

---

## Widget Tauler amb tres columnes · 2026-09-10

Nou widget independent «Fem-ho · Tauler»: Inbox, Per fer i Fent de costat,
desplaçament independent, recompte complet i fins a 25 tasques per columna.
«Veure totes» obre la columna corresponent dins l’app. Tocar una targeta l’avança
amb la cua i el registre de trams existents. Mida inicial 4 × 4, redimensionable
fins a 300 × 180 dp; tema Plou i textos en els tres idiomes.

La lectura del tauler és transaccional. Els tres widgets ara observen les
invalidacions mentre la composició Glance és viva: això evita dades antigues
després d’un moviment, una reconfiguració o un tancament de sessió.

Verificat: 120 proves Kotlin (inclosa la integració real amb un servidor aïllat
que registra dos trams), 30 proves de sincronització del servidor i les 18
comprovacions permanents. APK release compilat i signat amb clau de proves;
provider, receiver i callback preservats per R8. Lint Android sense errors:
431 avisos i 2 notes, inclosos sis avisos nous de la previsualització XML.

**Pendent de validació al llançador:** aspecte clar/fosc, fonts ampliades,
redimensionament, desplaçament, toc i coexistència dels widgets. No hi ha cap
dispositiu connectat i aquesta sessió no té accés a KVM; no s’ha instal·lat l’APK.
Vegeu [comportament, arquitectura i comprovacions manuals](widget-tauler-android.md).

**Correcció del 2026-09-14 després de la prova en un llançador real:** el tint de
Glance sobre els drawables translúcids feia aparèixer les targetes negres en mode
clar. Ara les superfícies resolen directament els recursos `values/values-night` i
una comprovació permanent impedeix recuperar aquell patró. S’ha eliminat la fila
«Tauler / Obre»: l’accés és una icona a la capçalera de Fent, el recompte comparteix
fila amb el nom de columna i les targetes baixen de 72 a 64 dp. Les 18 comprovacions,
l’APK release amb R8 i el lint Android passen; falta instal·lar aquest APK per validar
visualment la correcció al mateix llançador.

---

## Auditoria d’Android i widget configurable · 2026-09-10

El widget de tasques permet triar Inbox, Per fer o Fent per instància i avançar les
tasques amb un toc. Els moviments Android conserven cada tram i l’hora offline; el
servidor aplica les mateixes regles que als moviments de la web. S’han corregit
la càrrega de l’accés al registre, filtres i hores del cronograma natiu, controls
d’ajustos i el desbordament mòbil del registre web.

Provat amb la cua i el client HTTP reals d’Android a la JVM contra un servidor aïllat,
proves del servidor i captures del registre web amb dos trams de 23 i 19 minuts.
El nou APK encara no té validació visual al llançador: l’emulador no disposa de KVM
en aquesta sessió. Hi ha pendents d’aïllament entre comptes, política de sync d’altres
entitats i presa de control de tasques delegades. Vegeu el [resultat detallat,
les proves i els límits](auditoria-android-2026-09-10.md).

---

## Dedicació per trams al tauler · 2026-09-10

Entrar a Fent obre una sessió (també si la tasca es crea en aquest estat); sortir-ne
la tanca i tornar-hi n'obre una altra. Es conserven els trams de menys d'un minut,
que abans es descartaven; el registre els mostra en segons. A la web, completar
directament des de Per fer o Inbox demana minuts si l'àmbit té el registre activat.
La durada exacta i la compleció es desen juntes, amb reintents idempotents i versió
contra canvis concurrents. Cancel·lar deixa la tasca intacta.

Ajustos → General incorpora el comptador personal de dedicació a Fent i Fet:
actualització cada segon, total acumulat i nombre de trams al text accessible.
Migració 022, contracte OpenAPI i tres idiomes. Els agregats respecten els permisos
existents dels informes. Vegeu [detall i límits](reporting.md#temps-des-del-tauler--10-de-setembre).

Verificat en la còpia temporal dels mateixos fonts: 1.195 proves unitàries superades
(5 omeses; el cas de temps s'ha repetit després de corregir una asserció d'historial),
16 escenaris de navegador coberts entre les execucions, construcció de producció
web/servidor, tipus, lint, format i les 18 comprovacions permanents. Inclou arrossegament,
cancel·lació, durades de 23 i 19 minuts, reobertura, trams curts, permisos, conflictes,
reintents de xarxa i persistència/recuperació d'error dels ajustos. Captures d'escriptori
i formulari mòbil revisades. PostgreSQL i l'APK Android no s'han executat; els controls
nous són web i Android només rep els textos generats. Sense publicació ni desplegament.

---

## Informes simplificats · 2026-09-10

Resum i dedicació unificats; Registre de temps amb capçalera compacta, filtres plegats,
exportació explícita i accés a les tasques fetes. Ajustos → General permet triar si Informes
apareix a la barra principal o només al menú de perfil. Preferència personal persistent,
amb migració 021, contracte i traduccions en català, anglès i castellà.

Verificat en una còpia dels mateixos fonts: 1.190 proves unitàries superades (5 omeses),
14 escenaris de navegador, construcció de producció web/servidor, tipus, lint, format i
18 comprovacions permanents. Inclou sis tasques fetes amb només dues sessions, persistència
i recuperació d'error de l'ajust, compatibilitat d'URL, exportació, impressió, cronograma,
vuit temes i tres idiomes. Captures revisades d'escriptori i mòbil fosc. Les migracions
SQLite passen la prova d'anada/tornada; PostgreSQL i Android no s'han executat en aquest canvi.
No s'ha consultat la base de dades de la instància de l'usuari ni s'ha publicat aquest canvi.

---

## Cronograma editable · 2026-09-09

A Informes → Registre → Cronograma: desplaçament i dues vores, sessions en curs editables,
dibuixar dedicació per a tasques noves fetes o existents, canvi de projecte amb confirmació,
files buides, zoom, solapaments i formulari accessible. El servidor aplica permisos compartits,
versions contra sobreescriptures i creació idempotent, amb historial dins de la transacció.
Vegeu [comportament i límits](reporting.md#edició-del-cronograma).

Verificació: 1.190 proves unitàries superades i 5 omeses; construcció de producció web/servidor,
tipus, lint, format i les 18 comprovacions permanents. 12 escenaris de navegador superats amb servidor real:
zoom, temps afegit sense canviar l’estat de la tasca, minuts exactes de les dues vores i el desplaçament, Escape, creació dibuixada, canvi de projecte,
sessió oberta, recuperació d'error de xarxa i conflicte, taula, exportació i informes. Revisió
visual en escriptori i mòbil, inclòs el formulari i el tema fosc. Les proves de temps cobreixen
els dos canvis d'horari d'estiu, solapaments i la conservació dels segons automàtics.

Verificat en la mateixa còpia temporal descrita a l'apartat següent. PostgreSQL i l'APK Android
no s'han executat per a aquest canvi; Android només rep les traduccions regenerades. Sense
migració de dades, publicació a GitHub ni desplegament.

---

## Informes web · 2026-09-09

Nova entrada visible **Informes**, resum de tasques, dedicació i registre amb filtres a la
URL, detall de tasques, CSV complet i impressió/PDF. Compatibilitat amb les adreces antigues.
Recompte de sessions sense el tall de 2.000 i evolució sense el tall de 800 dies.
Vegeu [definicions i límits](reporting.md).

Verificació d'aquest canvi: construcció web/servidor, tipus, lint i format; 1.181 proves
unitàries superades (5 omeses). 21 proves de navegador amb servidor real: accés sense registre,
filtres persistents, detall, CSV, impressió, mòbil fosc, tres idiomes, vuit temes i cronograma editable. Les 18 comprovacions
permanents passen. La verificació
s'ha fet en una còpia temporal dels mateixos fonts perquè hi ha memòries cau de compilació
i `.codegraph` amb permisos d'un altre usuari al directori de treball. Android no incorpora
pantalles noves; només es regeneren les traduccions compartides. No s'ha desplegat aquest canvi.

---

## Com es verifica

```bash
npm run build            # contracts → server → web, en ordre de dependència
npm run typecheck        # 0 errors
npm run lint             # 0 errors
npm test                 # unitàries, SQLite
npm run test:postgres    # unitàries, Postgres (cal FEMHO_TEST_POSTGRES_URL)
npm run check            # les 18 comprovacions permanents
npm run e2e              # navegador, contra un servidor real
npm run test:android     # Kotlin pur, sense emulador
npm run android:build    # APK de depuració
npm run test:fresh-install   # docker compose des d'un volum buit
npm run test:proxy-matrix    # CalDAV i SSE darrere de nginx i Caddy
```

| Comprovació | Resultat |
| --- | --- |
| Construcció des de zero | contracts → server → web |
| Tipus · estil | 0 · 0 |
| Proves unitàries · SQLite | 661 |
| Proves unitàries · Postgres | 682 |
| Comprovacions permanents | 12 de 12 |
| Proves de navegador | 97, de les quals 45 contra el servidor real |
| Proves de Kotlin | 44 |
| APK de depuració | es construeix |
| Primer arrencament amb Compose | 13 comprovacions |
| Matriu de proxies | 24 comprovacions, nginx i Caddy |
| Referències CalDAV | 6, contra Radicale i Xandikos |
| Restauració de còpia | 501 files, `integrity_check = ok` |

---

## El disseny validat

El projecte s'ha ajustat al disseny validat (importat del llenç el 2026-08-06, i
reimportat el mateix dia perquè n'havia sortit una versió nova). El que en va sortir:

| Canvi | On |
| --- | --- |
| Afegida ràpida **al peu de cada columna**, amb el botó rodó d'edició completa | web i Android |
| El commutador del **tauler de la IA** a la barra, amb el gir | web i Android |
| Subtasques i llistes **a la targeta**, sota "▸ Llistes (2)", amb formulari per afegir-n'hi | web i Android |
| Botó d'edició completa al tauler general | web |
| Persones **només a la bústia d'un àmbit col·lectiu** | web |
| Les tasques d'altres, darrere el commutador de l'epígraf i atenuades | web |
| El tauler omple la pantalla i cada columna es desplaça per dins | web |
| Per sota de 860px, columnes desplaçables al 78% amb ajust (`docs/02` §10) | web |
| **Accions a la cantonada de la targeta**: llapis d'editar i afegir subtasca/llista | web i Android |
| A la web surten **en passar-hi per sobre** i amb el focus del teclat; al mòbil, sempre | web i Android |
| Afegir amb **un sol camp**: `#Llista element`, o sense sigil una subtasca | web i Android |
| Les subtasques van **nues**; les llistes amb nom, en caixa amb xinxeta | web i Android |
| L'entrada de 200ms en desplegar (`femho-list-in`) | web |
| **Barra de moure de 28px a la dreta**: fletxa a les dues primeres columnes, casella a les dues últimes | web i Android |
| Fora el cercle d'estat de dalt a l'esquerra i els botons "→ Per fer" / "→ Fent" | web i Android |

`docs/02` §4 descrivia la targeta antiga —cercle a l'esquerra, dos botons de destinació—
i **s'ha actualitzat**: un document que descriu una pantalla que ja no existeix és pitjor
que no tenir-ne cap.

**On no s'ha seguit el disseny, i per què:**

- **La pastilla `3/7`.** El disseny la treu i deixa només el commutador de llistes;
  `docs/02` §4 la demana explícitament ("una pastilla amb `3/7`"), i és l'únic que diu
  quant en falta amb la targeta plegada. Hi són les dues: la pastilla informa, el
  commutador desplega.
- **El camp de persones en crear una tasca.** El disseny l'ensenya; aquí l'assignació és
  una crida a part sobre una tasca que ja existeix, o sigui que surt en obrir-la. Abans
  d'aquest canvi, en crear, escrivia a `/tasks/undefined/assignees`.
- **La tercera icona de la targeta: "Pinejar la tasca".** Al disseny pineja el bloc de
  subtasques, que allà és una llista sense nom. Aquí les subtasques **no són una llista**:
  són una taula pròpia, i `pinned_by` viu a `checklists` (P1). Fer-ho voldria dir decidir
  què vol dir pinejar una cosa que no és una llista, i això és producte, no disseny. Les
  altres dues icones —llapis i afegir— sí que hi són.
- **La pantalla "Vista general" i els dos interruptors d'Ajustos.** La versió nova del
  disseny els treu. `docs/02` §8 descriu el tauler general amb nom i cognoms i el brief
  el demana a la línia 38, i els interruptors són els que la mateixa secció fa servir per
  amagar les endarrerides. Esborrar una pantalla documentada perquè una iteració del
  llenç no la porta seria perdre una funcionalitat sense que ningú ho hagi decidit.

---

## Servidor

Complet respecte de `docs/05` §4: **més de 120 rutes**. Autenticació amb refresc rotatiu,
capa de política única, `activity_log` dins de la mateixa transacció que el canvi,
sincronització amb cursor, CalDAV en port propi, MCP amb 20 eines, compartits,
notificacions i administració.

Els dos motors es proven: la suite `dual-engine` recorre els camins d'escriptura a
SQLite **i** a Postgres, i `concurrency` hi busca curses.

---

## Web

Les dotze seccions de `docs/02`:

| Secció | Estat |
| --- | --- |
| §1 Estructura general | fet |
| §2 Login | fet |
| §3 Barra superior | fet, les vuit peces; en monoàmbit hi ha el selector d'àmbit i els xips de projecte (P24), i el nom/logo surten de la instància |
| §4 Kanban | fet, amb arrossegament de ratolí i de teclat; **la columna Fet no ensenyava res** fins que `move` va segellar `completed_at` (P14) |
| §5 Calendari | fet: mes, setmana, dia i rail configurable; les URL de CalDAV ja tenen el botó de copiar. **No ensenyava cap tasca** fins a P18 |
| §6 Vista de llista senzilla | fet |
| §7 Modal d'edició completa | fet menys el commutador de context per a la IA; **les etiquetes eren un epígraf buit** fins a P15, i l'estat no s'hi podia canviar |
| §8 Tauler general | fet; el mini calendari no tenia els punts que `docs/02` §8 demana (P18) |
| §9 Ajustos | fet, les vuit pestanyes; l'Admin i el camp de netejar la instància es van arreglar a P23 |
| §10 Responsive | fet; el kanban del mòbil es va **arreglar** en ajustar-se al disseny, i a P19 la pàgina va deixar de moure's de costat i Ajustos va passar a ser usable al telèfon |
| §11 Dreceres de teclat | fet, amb la paleta d'ordres |
| §13 La primera pregunta | fet: surt un cop a qui no ho ha dit mai, i no si `FEMHO_SCOPE_MODE` ja ho decideix |
| §12 Estats buits, càrrega i error | fet. El tauler web desa les captures ràpides i els moviments en una cua IndexedDB separada per compte, conserva els esborranys i reenvia les operacions quan torna la connexió. Les vistes del tauler visitades es poden reobrir sense xarxa. L'edició completa i el registre manual de temps continuen fent servir l'API en línia. |

### Els adjunts (§7), que abans hi faltaven

Van quedar fora molt de temps perquè `docs/12` no deia on es guarden els fitxers, i
inventar-ho voldria dir triar per l'operador coses que després no es desfan sense migrar
dades. Amb els àmbits compartits ja no eren ajornables —el receptor ha de veure els
adjunts dels esdeveniments compartits— i es va decidir així:

- **Al volum**, a `<FEMHO_DATA_DIR>/attachments/<aaaa>/<mm>/<uuid>`, sense extensió al
  disc i amb `storage_path` **relatiu**. Una còpia del volum segueix sent una còpia de
  seguretat completa, que és el que `docs/12` §3 promet.
- **`FEMHO_MAX_UPLOAD_MB`**, 25 per defecte, comprovat a la capa d'HTTP i al servei.
- **El tipus surt del contingut** i no de l'extensió, i mai és `text/html`.
- **Els `ATTACH` d'un calendari subscrit** entren: els que porten bytes en base64 es
  desen; els que són una URI **no es baixen mai**, només se'n guarda l'enllaç.

### Els projectes i les pinejades, per superfície

| | Web | Android |
| --- | --- | --- |
| Crear projectes a Ajustos, per àmbit | sí | no |
| Filtre de projectes de l'àmbit | sí, al xip | sí, en una fila plegable sota els xips |
| `#Àmbit/Projecte` a l'afegida ràpida | sí | sí (parser compartit) |
| Menú de llistes pinejades amb progrés | sí | sí |

**La forma canvia i el criteri no.** A la web el botonet va enganxat al xip; a Android els
xips emboliquen i fan scroll horitzontal, i un desplegable per sobre d'aquella fila
quedaria tallat. Per això allà és una fila plegable a sota, amb un epígraf per àmbit. El
que és igual a les dues: **un àmbit sense res triat vol dir tots els seus**, i una tasca
sense projecte d'un àmbit amb tria no es veu.

El que **no** s'ha pogut comprovar engegat: després del reinici del 10 d'agost de 2026,
l'usuari d'aquesta màquina ha perdut l'accés a `/dev/kvm` i l'emulador no arrenca. Hi ha
compilació i proves de Kotlin, però ningú ha vist aquestes dues pantalles funcionant.

### El que dels adjunts encara NO hi és

El servidor els té sencers —pujar, baixar, el tall dels calendaris compartits, el sync i
els `ATTACH` de l'iCal— i la interfície només en cobreix una part:

- **El commutador de context per a la IA.** `docs/02` §7 el demana amb aquestes paraules,
  i la columna (`attachments.is_ai_context`) i el paràmetre de l'API hi són des del primer
  dia. El que falta és la casella.
- **Els adjunts d'un esdeveniment, a la web.** El component ja accepta `parent="events"` i
  no el crida ningú: **no hi ha cap vista de detall d'un esdeveniment**. Al calendari es
  poden veure, i clicar-ne un no obre res. Fins que hi hagi aquella pantalla, la promesa
  que el receptor d'un àmbit compartit veu els adjunts dels esdeveniments **només es
  compleix per l'API**.
- **Android**: no en té res.
- **El MCP** no els dona com a enllaços a recurs, que és el que `docs/09` §5 descriu.

La repetició, la data límit i el canvi de projecte **també hi són**.

### Sobre el constructor de repetició

Quatre opcions —cada dia, setmana, mes i any— més el commutador de "comptar des que es
completa". No hi ha editor de regles arbitràries: `BYDAY`, `BYSETPOS` i `WKST` són molta
pantalla per a un cas que gairebé ningú té. Una regla més complicada que arribi per
CalDAV **es conserva i s'ensenya tal com és**; sobreescriure-la seria perdre el que algú
va escriure en una altra app.

---

## Android

Els vuit mòduls de `docs/03` §11 existeixen i l'APK es construeix.

| Peça | Estat |
| --- | --- |
| Login amb camp de servidor, validat amb `GET /info` | fet |
| `https://` primer, `http://` amb avís i restringit a xarxa privada | fet |
| Tokens de Plou exportats a Compose | fet, generats i comprovats |
| Català des del mateix catàleg que la web | fet, generat i comprovat |
| Paritat de l'índex fraccional i del parser | fet, mateixos fixtures |
| Regles de la cua de sortida | fet, en Kotlin pur i provades |
| Tauler en pager horitzontal al 80% | fet |
| Calendari mensual i diari | fet |
| Ajustos amb tema i accent | fet |
| Base local amb Room i cua de sortida | fet |
| Detall de tasca, com a full des de baix | fet |
| Afegida ràpida amb xips reversibles | fet, amb el parser compartit |
| UnifiedPush, amb consulta periòdica com a alternativa | fet, **sense provar amb un distribuïdor real** |
| Vista setmanal | fet |
| Subtasques i llistes a la targeta | fet, amb el formulari d'afegir |
| Tauler de la IA | fet, amb el commutador a la barra |

El detall té menys camps que el modal de la web, i és deliberat (`docs/03` §6): al mòbil
s'edita el que es toca sovint —títol, estat, mode d'IA i les llistes— i la resta es fa
des de la web. Un formulari de disset camps en una pantalla de 5,5 polzades no s'omple;
s'abandona.

---

## El que necessita un dispositiu o una persona

No es pot verificar en aquesta màquina i **no s'ha verificat**:

- `androidTest: airplane-mode-reconciliation` — cal un emulador o un telèfon.
- **Recordatoris amb un distribuïdor real**. Els avisos d'activitat ja s'han
  verificat amb UnifiedPush i ntfy a Android 16. La consulta periòdica dels avisos
  d'activitat també s'ha comprovat sense distribuïdor.
- La comparació de captures entre la web mòbil i l'app — el mateix.
- **L'app d'Android en execució.** Compila, empaqueta i les proves de Kotlin passen, però
  aquí no hi ha ni emulador ni telèfon: el que s'ha vist funcionar de veritat és la web.

  **La bústia amb fonts d'Android entra sencera en aquest sac.** `InboxRail`, el botó de
  fer-ne una tasca i el de treure-la de la bústia compilen, passen R8 i tenen proves de
  model —la deserialització, els valors per defecte contra un servidor vell i la clau per
  identitat externa—, **però no s'han vist a la pantalla**. El que sí que es va poder
  verificar llegint el codi és el defecte que hi havia: `LaunchedEffect(selected.month,
  selected.year)` no reaccionava a canviar de dia dins del mes, o sigui que la bústia que
  es carregava era la del dia en què s'havia obert el mes. Ningú ho havia vist perquè el
  resultat no es pintava enlloc.

  El bloqueig és concret i té solució coneguda: aquesta màquina no té accés a `/dev/kvm`
  des de la reengegada del 10 d'agost del 2026. `sudo usermod -aG kvm $USER` i tornar a
  entrar el desbloqueja.
- Les proves amb clients CalDAV reals: DAVx⁵, Apple Recordatoris, Thunderbird,
  Evolution, Nextcloud Tasks. Veure [`CALDAV-CLIENTS.md`](CALDAV-CLIENTS.md).
- La preservació de les propietats `X-FEMHO-*` en servidors de tercers. `docs/07` §7
  ja diu que és una suposició.

## Fonts de dades del calendari

Un àmbit pot tenir les fonts externes següents, que s'afegeixen a **Ajustos ▸
Calendaris** i es veuen al calendari:

| Mena | Què és | Escriptura |
| --- | --- | --- |
| `caldav` | Una col·lecció CalDAV | Pendent, veure sota |
| `ical` | Un `.ics` publicat | Només lectura |
| `rss` | Un canal RSS o Atom | Només lectura |
| Google Calendar | Un calendari d'un compte vinculat per OAuth | Lectura i edició segons els permisos del compte |

De l'RSS, **cada element és un instant i no una durada**: un titular publicat a les 14:32
no dura res, i donar-li mitja hora perquè es vegi millor seria inventar-se una dada. Els
elements sense data llegible no arriben al calendari.

A la vista de calendari, cada font es pot apagar i encendre. **S'amaga, no s'esborra**: la
font és de l'àmbit i la comparteix tothom qui hi és. Es guarda el que s'amaga i no el que
es veu, perquè una font nova ha de sortir sola.

L'estat de l'últim refresc surt a Ajustos amb el motiu si va fallar: una font caiguda es
veu exactament igual que una que no té esdeveniments, i sense dir-ho ningú se n'assabenta.

### L'escriptura cap a CalDAV

`calendars.writable` existeix i el servei ja hi confia —una font marcada com a
bidireccional deixa d'estar bloquejada a la capa de repositori— **però l'empenta cap a
l'origen no està feta**: `docs/07` §9 la descriu (PUT amb `If-Match`, comparació d'etag,
etiquetatge `source='caldav'` per no rebotar), i el lloc correcte és una feina del
planificador i no una crida de xarxa dins d'una transacció.

Per això **el commutador no surt a la interfície**. Oferir-lo ara voldria dir deixar
editar una cosa que no arribaria mai a l'altre costat, i una edició que es perd en
silenci és pitjor que una que no es deixa fer.

---

## El correu com a font d'entrada

Cada persona pot donar d'alta comptes IMAP a **Ajustos ▸ Correu** i mapar carpetes cap a un
àmbit i un projecte. **Un compte és d'una persona i no de la casa**: ningú més el veu, ni
l'administrador, i demanar-lo per identificador dona el mateix que si no existís.

| Què | Estat |
| --- | --- |
| Comptes i regles, amb les carpetes triables de la llista del servidor | Fet, provat amb la pantalla oberta |
| «Prova la connexió», que no desa res | Fet |
| Lectura periòdica amb cursor i retirada exponencial | Fet, provat contra un client fals injectat |
| Bústia i calendari, amb la icona de provinença | Fet |
| Conversió a tasca, amb plantilla de títol i cos a la descripció | Fet, **sempre la demana una persona** |
| Adjunts del correu com a adjunts de la tasca | Fet |
| Resposta a un fil que ja té tasca → comentari | Fet |
| Retenció del cos dels correus ingerits | Fet, `0` (per sempre) per defecte |
| **Contra un servidor IMAP de veritat** | **NO provat encara** |

**Aquesta última línia és la que compta.** Tot el que hi ha a sobre passa contra un
`MailClient` fals i contra la base de dades real, i això prova el cicle i les decisions —no
prova que `imapflow` parli bé amb un Dovecot o amb Gmail. En aquest projecte ja sabem què
vol dir «compila».

### Què es veu i on

**Tot el que arriba d'una font va a la bústia**, i l'única pregunta és si es veu:

| | Pestanya Tasques | Pestanya Calendari |
| --- | --- | --- |
| Visible | Sí, a la columna Inbox | Sí |
| No visible | No | **Sí, difuminat**, amb el botó per pujar-lo |

Val igual per a un correu, una cita d'un CalDAV, un `.ics` i un titular d'RSS. **Res es
converteix en tasca sol**: el que arriba és un element que pots convertir, i qui ho decideix
ets tu. Els defectes per mena:

| | Entra a l'inbox de Tasques |
| --- | --- |
| Calendari d'aquesta casa | Sí |
| CalDAV i `.ics` subscrits | Sí |
| RSS | No |
| Correu | No |

I es pot dir el contrari **per font** —a Ajustos— o **per ítem** —des del calendari—, en
tots dos sentits i sempre reversible.

Al costat de cada targeta hi ha **un ull**: obert vol dir que això surt a l'inbox de
Tasques, tatxat que no. És el mateix control per a les quatre menes, i el mateix a la
bústia i al calendari.

Tres coses que val la pena saber abans de fer-lo servir:

- **La primera lectura d'una carpeta no ingereix res.** El cursor comença al final: mapar
  una etiqueta amb dotze anys de correu crearia desenes de milers de tasques i no hi ha
  desfer massiu. La importació d'històric no existeix.
- **Res marca els teus correus com a llegits.** Les carpetes s'obren amb `EXAMINE`, que en
  IMAP vol dir que el servidor **no pot** posar `\Seen`.
- **Una carpeta sense regla no es llegeix**: ni es baixa ni es desa res.

### El terreny d'IA, que no és la funció

`docs/09` diu que Fem-ho **no té motor d'IA propi**, i segueix sent literalment cert: **cap
camí de codi truca a cap model**. El que existeix és el terreny —les variables `FEMHO_AI_*`
validades entre elles, i `GET /api/v1/ai/status`—, i la frase que dona la pantalla és la
honesta: *configurada vol dir que hi ha credencials, no que res les faci servir encara*.

Amb el proveïdor posat i el model o la clau a faltar, **el servidor no arrenca**: una
instància que sembla preparada i no ho està no dona cap símptoma fins al dia que algú
espera que funcioni.

**I el terreny ja té porta.** Fins ara la delegació era un terreny al qual no s'hi podia
arribar: `createToken` no escrivia mai `ai_agent_id`, o sigui que cap token es resolia com a
agent i `next_task` era inabastable. Ara la credencial es crea a Ajustos ▸ Usuari IA, un
àmbit té **un sol agent** (`UNIQUE (scope_id)`), i un agent pot dir «no puc seguir sense tu»
amb `ask_user`, que es veu al commutador d'IA i a la targeta sense obrir res.

Comprovat amb una sessió d'MCP de debò contra el servidor: `whoami` diu l'agent i els seus
àmbits, `next_task` reserva, `move_task` la porta a Fent, `ask_user` aixeca la marca, una
resposta la baixa i `complete_task` la tanca — i l'historial ho llegeix tot barrejat, amb
«IA · Hermes» i la persona a la mateixa columna. El que segueix sent cert és la frase de
sobre: **el model és sempre de fora**; Fem-ho posa la porta, no la intel·ligència.

**I el que passa quan les dues bandes es toquen alhora.** La reserva, que existia per
repartir feina, ara també és un pany: mentre l'agent hi treballi la persona no pot moure ni
reclamar la tasca, i preguntar el deixa anar perquè qui espera no treballa. Reclamar-la
(«Ho agafo jo») la porta al tauler humà **amb tota la conversa i l'historial**, i l'agent ho
sap per tres camins: la seva següent escriptura falla amb el motiu escrit, `get_briefing`
porta `taken_over`, i l'historial ho diu.

La targeta del kanban d'IA diu **quan va passar l'última cosa** —«fa 5 min» dins del dia, la
data passat el dia— i la fitxa **quan la va llegir l'agent**, que és la pregunta que
l'historial no responia. I un àmbit sense agent es diu dues vegades: quan hi deixes la tasca
i mentre duri.

El que encara no hi ha: el contenidor que ho automatitzi tot sol, i el pany i el botó de
reclamar a Android.

---

## El Registre i les Estadístiques

Fem-ho **no havia guardat mai temps treballat**. Ara sí, i s'anota sol: moure una targeta a
Fent obre un bloc i treure-la'n el tanca; anar de Fet a Fent en fa **dos**, que és el que fa
possible el cronograma. No hi ha cap cronòmetre a prémer.

S'activa **per àmbit** i la fila de configuració absent vol dir «apagat»: qui fa servir
Fem-ho per a casa no en veu res. En activar-lo, el passat es reconstrueix de l'historial —que
guarda cada entrada i sortida de Fent des del primer dia—, i es diu quants blocs s'han
recuperat.

| Pantalla | Què hi ha |
| --- | --- |
| **Registre ▸ Taula** | Files agrupades per dia amb el total del dia, pastilles per persona i per projecte, filtres de període, projecte, persona i cerca, i exportació CSV amb BOM |
| **Registre ▸ Cronograma** | Un dia, una fila per projecte, blocs arrossegables amb ajust a 5 min i zoom |
| **Estadístiques** | Quatre targetes, evolució amb cubetes de setmana passats 70 dies, i desglossaments per tipologia, projecte i persona |

Les **hores extres** surten de creuar cada bloc amb l'horari laboral de l'àmbit, i es diuen
**per projecte**. No es desen enlloc: canviar l'horari no ha de deixar el passat dient una
cosa que ja no és certa.

**Qui veu què**: cadascú els seus blocs; el propietari i l'**administrador** de l'àmbit —un
rol que torna, ara amb poders propis— els de tothom.

El que encara no hi ha: la migració de les dades de l'eina que això substitueix, i el
Registre a Android.

---

## Idiomes

Català, anglès i castellà. **Automàtic amb opció de canviar**: el navegador o el
dispositiu decideixen la primera vegada, i a partir d'aquí mana `users.locale` del
perfil, que es canvia a Ajustos ▸ General ▸ Idioma i val per a tots els dispositius.

Els tres catàlegs són a `packages/contracts/i18n/{ca,en,es}.json`. **`ca.json` és la font
de veritat de les claus**: cap altre fitxer en pot tenir de noves, i `i18n-parity` ho fa
complir. Una traducció que falti cau al català —que es llegeix—; una clau que falti a tot
arreu s'ensenya crua, que és un error de programa i s'ha de veure.

Afegir un quart idioma és: un fitxer a `i18n/`, una entrada a `LOCALES`
(`packages/contracts/src/i18n.ts`), una a `locales_config.xml` i una al selector
d'Ajustos. Res més: el `strings.xml` d'Android i les comprovacions surten dels fitxers
que hi ha.

**Tres comprovacions noves** en fan de xarxa:

| Comprovació | Què impedeix |
| --- | --- |
| `i18n-parity` | Una clau o un marcador `{x}` que falti en un idioma. Cap de les dues falla avui: la primera fa sortir una frase en un altre idioma, la segona fa desaparèixer un número |
| `i18n-keys-exist` | Una errata a `t('...')`, que compila i passa tots els altres linters |
| `i18n-lint` | Ampliada amb `ñ`, `¿` i `¡`: sense, el castellà escrit a mà tornaria a colar-se fora del catàleg |

### Dates i hores

Segueixen l'idioma. Els noms dels mesos i dels dies **ja no són al catàleg**: els dona
CLDR, per `Intl` a la web i `java.time` a Android, que porten la mateixa base. Eren dues
claus amb els dotze mesos separats per comes i indexats per posició — es trencaven amb
qualsevol llengua que porti una coma dins d'un nom de mes, i ningú en validava la
llargada.

| | ca | es | en |
| --- | --- | --- | --- |
| Comença la setmana | dilluns | dilluns | diumenge |
| Hora | 24 h | 24 h | 12 h |
| Un dia sencer | 6 d'agost | 6 de agosto | August 6 |

El dia sencer era la plantilla `"{day} de {month}"`, que no podia expressar ni l'elisió
catalana ni l'ordre anglès. `Intl` les resol i, de propina, hi posa l'apòstrof tipogràfic
bo.

**El primer dia de la setmana es pot canviar a mà**, a Ajustos ▸ General sota l'idioma:
no és només una convenció lingüística, i qui treballa el cap de setmana el vol d'una
manera i qui no, d'una altra, amb la mateixa llengua. La taula per idioma viu a
`packages/contracts/src/dates.ts` i **està escrita, no derivada d'`Intl.Locale#weekInfo`**:
Firefox no la porta, i el valor ha de ser idèntic a les dues apps. El port de Kotlin fixa
la mateixa taula amb els mateixos casos.

### Els errors

**Qui llegeix un error no és qui el pateix.** El reben tres públics molt diferents: una
persona davant de l'app, un agent per MCP, i un client CalDAV com DAVx⁵ o Thunderbird.
Els dos últims no tenen ni catàleg ni idioma. Per això l'error viatja en dues peces:

- `type`, `title` i `detail` **en anglès**, estables, per programar-hi.
- `params`, les **dades**. Les apps hi posen el text del seu catàleg amb `error.<slug>`.

**Si l'app no té la clau, ensenya el `detail`.** És el que permet desplegar el servidor
abans que les apps sense que ningú es quedi mirant un forat: es veu el text anglès, que
és lleig però es llegeix.

Són 53 tipus d'error, tots amb clau als tres idiomes. `notFound()` rebia la paraula ja
traduïda i barrejada —`notFound('tasca')` tretze cops i `notFound('task')` sis— i ara rep
el nom canònic en anglès.

### Les notificacions i les dades sembrades

Una notificació push **la pinta el sistema operatiu**: quan arriba al telèfon ja és text i
el client no la pot traduir després. Per això el planificador llegeix `users.locale` del
destinatari i el text surt del catàleg compartit. És l'única cosa per la qual el servidor
importa `@fem-ho/contracts`, i és justificada.

Els tres àmbits inicials es creen **en l'idioma de qui crea el compte**: trobar-se "Feina"
i "Família" en obrir una app que has demanat en anglès és la primera cosa que veus, i diu
que el producte no és teu.

### Les superfícies de màquina, a l'anglès

Els llegeixen agents d'MCP, DAVx⁵, Thunderbird i qui programi contra l'API — cap d'ells té
catàleg ni idioma:

- Les 20 eines d'MCP: títols, descripcions i tots els `.describe()`. Traduir-les per
  idioma d'usuari no tindria on mirar-se —un token no és una persona— i faria que el
  mateix servidor descrivís les seves eines diferent segons qui preguntés.
- Els ~20 missatges `text/plain` del camí DAV.
- El `PRODID` (`-//Fem-ho//CalDAV//EN`) i el sufix de la col·lecció de tasques.

Els errors d'arrencada i els que llança `assertCatalogue` es queden en català: els llegeix
qui manté la instància, no cap client.

### El que encara és en català

Res de cara a l'usuari. Queden els registres del servidor i els missatges d'arrencada, que
`i18n-lint` ja deixa fora de l'abast a posta.

### Els límits coneguts

- **Android per sota de 13** segueix l'idioma del dispositiu i ignora el del perfil:
  l'API d'idioma per app no existeix abans, i un embolcall de context per a un cas de
  vuit anys enrere seria molt codi per molt poca gent.
- **Els comptes que ja existeixen** es queden en català fins que algú els canviï a
  Ajustos. L'idioma del navegador només s'escriu **en crear el compte**, que és l'únic
  moment en què "automàtic" és inequívoc: després, `users.locale` ja porta una tria i
  endevinar-la seria sobreescriure-la.

---

## Decisions obertes

- **El formulari de tasca nova a Android.** El disseny mòbil posa un botó rodó al costat
  de cada afegida ràpida que obre l'edició completa. A Android el detall de tasca només
  edita una que ja existeix, i el botó necessitaria un formulari de creació que ara no hi
  és; s'ha deixat fora en comptes de posar un botó que no porta enlloc.
- **La contrasenya dels enllaços compartits** té un mínim de 6 caràcters i no de 10 com
  els comptes, justificat pel bloqueig als 5 intents. Una línia a `services/shares.ts`
  si no hi estàs d'acord.
