# Atles · Taller 0.6

Atles 0.6 · Taller
Base de GitHub · atles-catalunya/taller · fb277c5adb5456ac3d28ca2feb53d7e04d23c460

Publica primer el catàleg 0.6. El Taller continua en un repositori independent. Comprova que config.js apunta a https://atles.es/.

Modalitat estàtica

Descomprimeix i copia els fitxers a l’arrel del clon taller, amb el seu CNAME taller.atles.es. Revisa els canvis en una branca i fusiona-la a main. Mantén l’origen de Pages del Taller. Prova l’accés des d’Edita, o bé obre /?record=30801915500000101001. Les demos C10001 i C10225 es poden obrir des de demos/ amb les làmines incloses. Per regenerar, executa python3 build.py i copia dist/index.html i dist/config.js a l’arrel.

Els esborranys d’aquesta modalitat es desen al navegador. La interfície estàtica és pública. Qualsevol persona amb l’enllaç pot fer una proposta local. Per publicar cal tenir accés d’escriptura al catàleg. Revisa cada JSON abans d’incorporar-lo a propostes/ de la branca main, ja que les propostes vàlides d’aquesta carpeta es processen automàticament.

Dreceres

1–7 seleccionen una eina disponible. P obre la vista prèvia. Retrocés treu l’últim vèrtex actiu. Els punts intermedis permeten inserir vèrtexs. Doble clic sobre un vèrtex per eliminar-lo. Imant ajusta els vèrtexs als d’altres contorns. A Text, marca dues cantonades i completa la llengua, l’original i la traducció. Per exportar, desa els contorns oberts i justifica els camps modificats.

Modalitat d’equip

team.py és un servei opcional que ha de funcionar en un servidor Python amb HTTPS i volum persistent. Utilitza el mateix domini per al web i l’API. El servei substitueix l’allotjament estàtic del Taller si cal limitar l’accés. El catàleg roman independent. No publiquis secrets ni la base de dades al repositori.

1. Instal·la Python 3.12, crea un entorn virtual i executa pip install -r requirements.txt. Crea cada hash amb python team.py hash. El secret de sessió ha de ser únic i aleatori. Configura les variables privades al servidor.
   ATLES_SECRET    secret de sessió
   ATLES_DB        ruta absoluta escrivible fora del web per a la base SQLite
   ATLES_ORIGIN    https://taller.atles.es
   ATLES_USERS     {"editor":{"hash":"HASH1","reviewer":false},"revisor":{"hash":"HASH2","reviewer":true}}
   ATLES_REPO      atles-catalunya/atles
   ATLES_TOKEN     credencial de servidor limitada al repositori del catàleg amb permís d’escriptura de continguts
2. Inicia gunicorn -w 1 --threads 4 -b 127.0.0.1:8765 team:app darrere del servidor HTTPS. Preserva el camp Origin. Utilitza una única instància amb volum persistent. Configura el límit de peticions al servidor frontal. Les dades de sessió i la cua requereixen còpies de seguretat.
3. Prova amb un repositori de proves i dos usuaris diferents abans d’activar l’escriptura real. Una reserva dura 180 segons i es renova cada 45. En enviar una proposta queda bloquejada durant 15 minuts. Els esborranys encara són locals. Obre /revisio per consultar la cua, retornar una proposta o aprovar-la. L’autor no pot aprovar la pròpia proposta. El botó d’aprovació escriu a main i activa la validació de GitHub Actions. Comprova el resultat a Publicar Atles. Enviada a validació no significa publicada.
4. Per passar al servei, apunta taller.atles.es al servidor amb HTTPS i retira la publicació estàtica d’aquest domini. Si cal revertir el canvi, recupera l’allotjament i el DNS anteriors. Guarda la cua i els esborranys abans de migrar.

La modalitat d’equip s’ha provat amb clients locals i una escriptura simulada. No hi ha credencials, comptes inicials ni cap connexió de producció inclosos.

## Crèdits


Atles, dades de la versió anterior. Digitalitzacions de mostra ICGC: https://cartotecadigital.icgc.cat/digital/collection/vistes/id/1086 i https://cartotecadigital.icgc.cat/digital/collection/catalunya/id/2018, marca de domini públic segons les fitxes importades. Cartografia de la Carta Històrica de Barcelona, MUHBA, Ajuntament de Barcelona https://www.barcelona.cat/museuhistoria/cartahistorica/ (adaptació cromàtica i retall, CC BY-NC-SA 4.0). OpenStreetMap i col·laboradors https://www.openstreetmap.org/copyright. Leaflet BSD-2-Clause, llicència a src/leaflet-LICENSE.txt. Les imatges externes mantenen les llicències individuals. No s'ha aplicat una llicència nova a tot el projecte. L'editor IIIF avançat anterior queda preservat al paquet 0.2; aquesta versió s'ha centrat en l'obertura i edició individual.
