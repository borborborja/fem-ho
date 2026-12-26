# 10 · Compartits i seguretat

Dues parts: els enllaços públics que demana el brief (línia 60), i el model de seguretat de tota l'app.

---

## 1 · Què es comparteix

Una **tasca amb les seves subtasques i llistes**, o una **llista senzilla** sola.

El cas del brief és exacte: la tasca "Fer la maleta" amb la llista "Maleta Borja" a dins, compartida amb algú de fora perquè pugui anar marcant.

**Per aquesta via** no es comparteixen projectes ni àmbits sencers: un enllaç públic és per
a una cosa concreta i acotada, i qui l'obre és algú sense compte de qui no en sabem res.

Un àmbit sencer sí que es comparteix, però **per una altra via i amb una altra gent**: amb
persones que tenen compte, que hi entren com a membres i que es poden expulsar. Veure
`docs/14` P5, que explica per què la diferència no és de mida sinó de qui hi ha a l'altra
banda.

---

## 2 · Crear l'enllaç

A la web es crea des de la fitxa de la tasca o des de la llista. A Android
es tria la destinació dins la fitxa.

| Opció | Valors |
| --- | --- |
| Destinació | La tasca sencera o una llista concreta |
| Permís de tasca | Només mirar, marcar ítems o marcar i comentar |
| Permís de llista | Només mirar o marcar ítems |
| Caducitat | Sense límit o fins al final del dia escollit en el fus del perfil |
| Contrasenya | Opcional, amb un mínim de sis caràcters |
| Demanar nom | Sí o no |
| Límit de visites | Sense límit o un enter entre 1 i 2.147.483.647 |

La persona convidada només pot actuar sobre la destinació compartida.
Compartir una llista no dona accés a les altres llistes de la tasca ni a
la seva conversa. El permís de comentar no permet editar la tasca (D10).

L'enllaç generat:

```
https://femho.example.com/s/<token>
```

El token és aleatori, prou llarg per no ser endevinable, i amb un alfabet segur per a URL.

---

## 3 · Com es guarda

Tres coses que no són opcionals:

**El token no es guarda mai en clar.** A la base de dades hi ha `token_hmac`, calculat amb un pebre del servidor. Si algú es queda una còpia de la base, no en pot treure cap enllaç funcional. `secret_version` permet rotar el pebre sense invalidar-ho tot de cop.

**No hi ha cap columna d'IP enlloc.** És una decisió de privadesa deliberada. Els accessos es registren amb un identificador pseudònim (`guest_ref`), no amb dades de xarxa.

**De la contrasenya del compartit se'n desa un resum Argon2id**, igual que de les dels usuaris.

---

## 4 · Entrar-hi

1. `GET /s/<token>` carrega la pàgina pública. Obrir una previsualització de l'URL sense executar l'aplicació no consumeix cap visita.
2. La pàgina demana accés amb `POST /s/<token>`. Si cal, recull la contrasenya i el nom. Només una entrada correcta incrementa el comptador.
3. Amb el contingut es lliura un comprovant de visita signat. Es manté en memòria a la pàgina oberta i té una durada màxima de 24 hores. Tornar a carregar la pàgina inicia una visita nova.
4. Per marcar un ítem o enviar un comentari, la pàgina presenta el comprovant de la mateixa visita. El servidor torna a comprovar la destinació, els permisos, la caducitat i la revocació. Fins i tot una visita única permet fer més d'una acció autoritzada.
5. Revocar l'enllaç talla l'accés. Canviar la contrasenya, el permís o el requisit de nom obliga a tornar a entrar.

La pàgina pública no utilitza la sessió personal del navegador. Un enllaç
inventat, revocat, caducat o amb les visites esgotades dona la mateixa
resposta en demanar una visita nova.

**Bloqueig d'intents**. Després de cinc contrasenyes errònies s'aplica una
espera creixent d'un minut fins a una hora. El recompte es fa per enllaç.
Un accés correcte posa a zero el comptador d'errors.

**Fuita per referent**: la pàgina compartida va amb `Referrer-Policy: no-referrer`. Sense això, si el convidat clica un enllaç extern, el token viatja a la capçalera de referent d'un servidor de tercers.

El token **no ha d'aparèixer als registres del servidor**. Les rutes `/s/*` es registren amb el token anonimitzat.

---

## 5 · Qui és el convidat

Això és el que demana el brief: *"si l'usuari ha posat nom s'identifica com extern i el nom, si no s'ha activat el nom doncs s'identifica com a extern i amb algun identificador unic"*.

- Amb nom demanat → l'historial diu **"Extern · Marta"**.
- Sense nom → **"Extern · a4f2"**, amb un identificador pseudònim estable per sessió.

`guest_ref` es genera aleatòriament per sessió de convidat. **No es deriva de dades personals** ni de l'agent d'usuari ni de res que identifiqui la persona.

Marcar un ítem des d'un enllaç compartit **escriu a les dades reals** i deixa la seva entrada a `activity_log` amb `actor_type='guest'` i `source='share'`. La cascada amunt s'aplica igual.

---

## 6 · Ajustos → Compartits

La web i Android mostren la destinació, el permís, la protecció amb
contrasenya, la caducitat i les visites. S'hi pot consultar l'historial
d'accessos i revocar un enllaç amb confirmació. Si una petició falla,
es pot tornar a provar.

El títol només es mostra mentre el compte conserva l'accés a la destinació.
L'URL completa es pot copiar quan es crea l'enllaç. Si s'ha perdut, cal
crear-ne un altre. L'historial no conté ni el token ni la contrasenya.

---

## 7 · SSRF: la vulnerabilitat més seriosa del projecte

**L'usuari dona una URL i el servidor hi va.** És la funció de calendari d'origen ([`07-caldav.md`](07-caldav.md) §9), i és una falsificació de peticions del costat servidor de manual.

Un atacant amb un compte pot fer que el servidor faci peticions a la xarxa interna de la casa: el router, altres contenidors, serveis d'administració sense autenticar.

Les mitigacions, i cap és opcional:

1. **Només `http` i `https`.** Res de `file://`, `gopher://`, `ftp://`.
2. **Resoldre el DNS primer i comprovar la IP resolta**, no la cadena de l'amfitrió.
3. **Bloquejar rangs privats i especials**: loopback, enllaç local (incloent-hi el `169.254.169.254` dels serveis de metadades), privats de la RFC 1918, multicast, i els equivalents d'IPv6.
4. **Protegir-se de la reassignació de DNS**: resoldre, validar, i **connectar a la IP validada**, no tornar a resoldre el nom. Si el client HTTP no ho permet, cal un agent de connexió que ho faci.
5. **Validar també les redireccions.** Cada salt es torna a validar. Màxim 3.
6. **Temps màxim i mida màxima** de resposta.
7. **Llista blanca opcional** per a qui vulgui apretar més, configurable per variable d'entorn.

**Un servidor que s'autoallotja a casa és exactament el cas on això fa mal**, perquè la xarxa interna sol tenir serveis sense autenticar.

---

## 8 · Seguretat general

### Contrasenyes i sessions

El canvi de contrasenya del compte demana l'actual i com a mínim deu
caràcters per a la nova. Conserva la sessió que ha confirmat el canvi i
revoca les altres sessions del compte. El servidor identifica la sessió
a partir de la credencial autenticada.

argon2id amb paràmetres fixats en fer l'scaffold. Mínim 10 caràcters, sense regles d'estil absurdes, i comprovació contra una llista de contrasenyes filtrades si es pot fer localment.

Tokens de refresc rotatius; reutilitzar-ne un de gastat revoca tota la família de sessions. Galetes `HttpOnly`, `Secure`, `SameSite=Lax` a la web; `Bearer` a Android.

### CSRF

Amb galetes, cal protecció CSRF a totes les mutacions. `SameSite=Lax` cobreix molt, però no els `POST` de formularis d'altres orígens: cal token de doble enviament o comprovació d'origen.

L'API amb `Bearer` no la necessita, i és una raó més per no barrejar els dos mecanismes al mateix camí.

### CORS

L'API l'han de poder cridar l'app Android i clients d'IA de tercers. **Els orígens permesos es configuren**; no s'obre a `*` amb credencials, que a més els navegadors no permeten.

### CSP i el problema dels estils en línia

**El design system Plou fa servir estils en línia a tots els components.** Això xoca de cara amb una CSP estricta.

Les opcions, en ordre de preferència:

1. **Nonce per petició**, amb els estils recollits en un `<style>` amb nonce. Requereix HTML generat pel servidor per a l'esquelet.
2. Extreure els estils a classes en temps de compilació.
3. `'unsafe-inline'` només a `style-src`, mantenint `script-src` estricte.

**L'opció 3 és acceptable com a punt de partida** — el risc real d'injecció d'estil és molt menor que el de script — però s'ha d'escriure com a decisió conscient, no deixar-la per descuit.

`script-src` **mai** porta `'unsafe-inline'` ni `'unsafe-eval'`.

### Adjunts

Fora de l'arrel web, servits per un handler que comprova permisos. Mai per ruta endevinable.

`Content-Disposition: attachment` per defecte i `X-Content-Type-Options: nosniff`. El tipus s'infereix del contingut, no de l'extensió ni del que digui el client. Límit de mida configurable.

### Secrets en repòs

Les credencials dels calendaris externs es xifren amb una clau derivada d'un secret de la instància.

Aquest secret **es genera al primer arrencament i es persisteix al volum**. Si es regenera, es perden totes les credencials guardades. Ha d'estar documentat a la guia de còpia de seguretat.

### Capçaleres

```
Strict-Transport-Security: max-age=31536000; includeSubDomains
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), camera=(), microphone=()
```

A les pàgines de compartits, `Referrer-Policy: no-referrer`.

---

## 9 · Dades personals

**Exportació.** `GET /api/v1/export` retorna tot el que és de l'usuari en JSON, més els adjunts. Sense demanar-ho a ningú.

**Esborrar un compte.** L'admin pot esborrar un usuari. Les tasques dels àmbits col·lectius es conserven amb l'autor anonimitzat; les dels àmbits individuals s'esborren. Cal preguntar-ho explícitament, no decidir-ho pel seu compte.

**Netejar instància** (brief línia 43). A Ajustos → Admin. Esborra tots els usuaris menys el que ho executa, tots els àmbits, tasques, esdeveniments, adjunts, compartits, tokens i historial. Conserva la configuració de la instància i el secret de xifratge.

Confirmació escrivint el nom de la instància. **Còpia de seguretat automàtica de la base de dades abans d'executar-ho**, amb la ruta a la pantalla.

És irreversible i s'ha de dir amb aquestes paraules.

---

## 10 · Proves de seguretat

Les que han d'estar a CI:

1. **SSRF**: intentar afegir un calendari amb URL a loopback, a un rang privat i a l'adreça de metadades. Els tres han de fallar. I una amb redirecció cap a un rang privat.
2. **Enumeració de compartits**: un token inexistent i un de revocat donen la mateixa resposta.
3. **Força bruta**: 6 intents de contrasenya fan saltar el bloqueig.
4. **Abast de token**: un token d'un sol àmbit no veu ni toca res d'un altre, per API i per MCP.
5. **Escalada de convidat**: una sessió de convidat no serveix per a cap altre enllaç ni per a cap ruta de l'API.
6. **CSRF**: una mutació amb galeta i origen extern es rebutja.
7. **Pujada**: un fitxer amb extensió enganyosa no es serveix amb el tipus que diu l'extensió.
