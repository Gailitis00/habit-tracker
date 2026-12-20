# Firebase iestatīšana (apmēram 10 minūtes)

Bez šī lietotne strādā, bet tikai vienā ierīcē un bez līgām. Ar Firebase būs Google pieslēgšanās,
sinhronizācija starp telefonu un datoru, draugu, visu lietotāju un mentoru tabulas un mentoru programmas.
Firebase bezmaksas plāns (Spark) ir pietiekams.

## 1. Izveido projektu
1. Atver https://console.firebase.google.com un piesakies ar savu Google kontu.
2. **Create a project** → nosaukums, piem., `ieradumu-varonis`. Google Analytics nevajag.

## 2. Ieslēdz Google pieslēgšanos
1. Kreisajā izvēlnē **Build → Authentication → Get started**.
2. Cilnē **Sign-in method** izvēlies **Google** → **Enable** → norādi savu e-pastu → **Save**.
3. Cilnē **Settings → Authorized domains** pievieno `gailitis00.github.io` (un domēnu, kur lietotne dzīvo, ja cits).

## 3. Izveido datubāzi
1. **Build → Firestore Database → Create database**. Atrašanās vieta: `eur3 (europe-west)`. Sāc **production mode**.
2. Cilnē **Rules** ielīmē faila `firestore.rules` saturu.
3. Administratora e-pasts tur jau ir ierakstīts → **Publish**.

## 4. Ieliec atslēgas lietotnē
1. **Project settings** (zobrats) → **Your apps** → ikona `</>` (Web) → nosaukums `varonis` → **Register app**.
2. Nokopē vērtības no parādītā `firebaseConfig` failā `js/firebase-config.js`:

```js
export const FIREBASE_CONFIG = {
  apiKey: 'AIza...',
  authDomain: 'ieradumu-varonis.firebaseapp.com',
  projectId: 'ieradumu-varonis',
  appId: '1:...:web:...',
};
export const ADMIN_EMAIL = 'zxc000555333@gmail.com'; // jau ierakstīts
```

Šīs vērtības nav slepenas. Tās drīkst būt publiskā repozitorijā, jo datus aizsargā `firestore.rules`.

## 5. Pārbaudi
Atver lietotni, Profils → **Pieslēgties ar Google**. Tad atver to pašu adresi telefonā un pieslēdzies ar to pašu kontu: progress būs tas pats.
Profilā administratoram parādās poga **Atvērt administratora iestatījumus**. Ko tur saglabā, saņem visi lietotāji.

## Kā dati glabājas
- `users/{uid}`: visa spēles informācija, redz tikai pats lietotājs.
- `profiles/{uid}`: vārds, līmenis, drauga kods un šīs nedēļas izaugsme līgām. Redz visi pieslēgušies.
- `config/global`: prasmes, ieradumi, laika limiti, uzdevumi un noteikumi. Maina tikai administrators.
- `programs/{id}`: mentoru programmas. Dalībnieki var tikai pievienoties, iziet un pievienot mentora daļu.

Līgās ir tikai šīs nedēļas izaugsme (no pirmdienas). Nedēļas sākumā visi sāk no nulles.
