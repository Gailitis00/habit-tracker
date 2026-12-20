# Ieradumu Varonis 6

**6.2:** vienkāršs dizains (IBM Plex Sans, taisni stūri, bez krāsu pārejām). Sākumā tēls ar četriem līmeņu apļiem: kopējais augšā, fiziskās, intelektuālās un emocionālās spējas apkārt, katram bultiņa pret vakardienu. Reģistrēšanā slīdnis ar lodziņu, minūtes vai stundas, līdz 4 h vienā reizē. Ieradumam administrators izvēlas veidu: laiks, daudzums vai tikai "izdarīts". Tēlu un vārdu izvēlas tikai sākumā, un vārds ir unikāls.

**Versija 6 ir jauna lietotne.** Veikals, monētas, rāmji, pūķis, sliktie ieradumi un vecie līmeņi ir izņemti.
Tagad ir:
- tēls (vīrietis vai sieviete) un 3 jomas: fiziskās, intelektuālās un emocionālās spējas, katrā prasmes ar savu līmeni un XP, kā arī kopējais līmenis;
- gatavi ieradumi, kuros pieraksta pavadīto laiku; katram ir XP par minūti un dienas laika limits;
- prasmju kritums: katra netrenēta diena atņem pusi no vienas aktīvas dienas pieauguma; līmenis var nokristies, bet ne zemāk par 5; zem 5. līmeņa krīt tikai XP līdz līmeņa sākumam;
- sākuma ekrāns ar tēlu, kopējo līmeni un nedēļas progresu (aug vai krīt);
- nedēļas uzdevumi un mēneša izaicinājumi, kas dod papildu XP;
- administratora iestatījumi: prasmes, ieradumi, laika limiti, uzdevumi un noteikumi (Profils → Administratora režīms);
- Google pieslēgšanās un sinhronizācija starp telefonu un datoru (Firebase, skat. [FIREBASE.md](FIREBASE.md));
- Līga: draugu, visu lietotāju un mentoru tabulas pēc šīs nedēļas izaugsmes, katrai jomai sava;
- mentoru programmas no 20. līmeņa: mentors saņem daļu no dalībnieku bonusa XP, un ar līmeni aug uzdevumu un dalībnieku skaits;
- administratora iestatījumus var mainīt tikai administratora Google konts.

Spēles noteikumi ir `js/core/engine.js`, sākotnējās prasmes, ieradumi un uzdevumi ir `js/core/config.js`.
Testi: `node tests/engine.test.mjs`. Sinhronizācija ir `js/services/cloud.js`, drošības noteikumi `firestore.rules`.

Vecās versijas dati netiek pārnesti, jo spēle ir pilnīgi cita. Vecais Google Sheets serveris ir izņemts, tā vietā ir Firebase.


Publicēšana: [PUBLISH.md](PUBLISH.md). Firebase: [FIREBASE.md](FIREBASE.md).
