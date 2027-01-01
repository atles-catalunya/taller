# Atles · Taller 0.3

Aplicació editorial independent. Interfície exclusivament fosca. No hi ha un catàleg de fitxes al Taller. Cada sessió obre una sola obra a partir del seu identificador permanent de vint xifres.

## Repositoris GitHub Pages

Mantén els dos repositoris separats.

- Catàleg públic: contingut del paquet Atles_Cataleg_Public_0.3.zip; domini actual atles.es.
- Taller: contingut d'aquest paquet, en un repositori diferent, per exemple atles-taller. A GitHub Pages selecciona GitHub Actions. La compilació automàtica publica la carpeta dist. El Taller no necessita CNAME si utilitzes l'adreça github.io.

Configura una vegada `assets/taller-config.js` al repositori públic amb l'adreça HTTPS real de GitHub Pages del Taller (amb barra final). El valor provisional https://taller.atles.es/ pressuposa que s'ha configurat aquest subdomini; no es crea automàticament. Al Taller, `config.js` indica l'adreça del catàleg públic, actualment https://atles.es/. Si canvies aquesta configuració, torna a compilar.

El botó «Edita» de la fitxa pública obre el Taller amb `?record=CODI`. El Taller sol·licita `data/taller/CODI.json` al catàleg públic. Haurà d'estar accessible per HTTPS des de l'origen del Taller (CORS). No s'envia la totalitat del catàleg. El retorn «Catàleg» arriba a la fitxa mateixa. Si no hi ha un codi, el Taller convida a seleccionar una obra al catàleg. No hi ha canviador d'imatges al Taller.

## Edició

La fitxa s'obre automàticament en edició. Clica directament els camps a l'inspector. A Edificis, fes doble clic sobre un polígon de la imatge o selecciona un edifici de la fitxa a l'inspector per ajustar el contorn. Arrossega els punts, fes doble clic sobre un punt per eliminar-lo, o prem Nou contorn i marca els vèrtexs. Els rectangles inicials amb geometria existent s'han convertit en polígons provisionals; no s'han comprovat novament les identificacions. Desa el contorn. No s'obren llistes d'altres obres. El mode Superposició permet ajustar les cantonades i l'opacitat. Indret permet canviar la posició amb un clic o arrossegant el marcador. Text permet editar transcripció i traducció.

Ctrl+Z i Cmd+Z desfan. Ctrl+Maj+Z, Cmd+Maj+Z o Ctrl+Y refan. L'historial de desfer/refèr és de la sessió i els esborranys locals es desen al navegador. Les modificacions de camp successives molt properes en el temps es poden agrupar en una operació.

Exporta els canvis en JSON amb el codi estable, valor original, valor proposat i font. Les modificacions de geometria es comparen com a camp complet. Per revisar un JSON exportat al catàleg, executa `python3 validar_proposta.py proposta.json` des del paquet del catàleg. Això comprova identitat, valors previs, fonts i geometries bàsiques. No modifica automàticament les fitxes publicades, els índexs o els manifests IIIF. La incorporació i regeneració definitiva encara requereixen revisió.

## Proves

Les dues demostracions autònomes de la carpeta demos obren una sola obra cadascuna i tenen la digitalització inclosa. No formen part del desplegament de dist.

Executa python3 build.py per regenerar el web i copia dist/index.html i dist/config.js a l’arrel abans de publicar. El servidor local opcional python3 server.py permet provar el sistema de reserves a /shared?record=CODI quan el catàleg configurat és accessible. Les reserves actives es renoven cada 45 segons, caduquen al cap de 3 minuts sense renovació, i duren 15 minuts després d'exportar. Són locals a la instància del servidor i es perden en reiniciar. GitHub Pages no executa el servidor Python. Encara no hi ha reserves distribuïdes ni autenticació de producció. No exposis el servidor de proves a internet.

## Crèdits

Atles, dades de la versió anterior. Digitalitzacions de mostra ICGC: https://cartotecadigital.icgc.cat/digital/collection/vistes/id/1086 i https://cartotecadigital.icgc.cat/digital/collection/catalunya/id/2018, marca de domini públic segons les fitxes importades. Cartografia de la Carta Històrica de Barcelona, MUHBA, Ajuntament de Barcelona https://www.barcelona.cat/museuhistoria/cartahistorica/ (adaptació cromàtica i retall, CC BY-NC-SA 4.0). OpenStreetMap i col·laboradors https://www.openstreetmap.org/copyright. Leaflet BSD-2-Clause, llicència a src/leaflet-LICENSE.txt. Les imatges externes mantenen les llicències individuals. No s'ha aplicat una llicència nova a tot el projecte. L'editor IIIF avançat anterior queda preservat al paquet 0.2; aquesta versió s'ha centrat en l'obertura i edició individual.
