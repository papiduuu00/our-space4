# Our Space költöztetése Oracle Cloud ingyenes szerverre 🤍

Ez az útmutató lépésről lépésre végigvisz a költözésen: a Hetzner-szerverről egy
**ingyenes Oracle Cloud (Always Free) szerverre**, a `kdspace.hu` domainnel,
**minden adat megtartásával** (bejelentkezések, naptár, listák, receptek, fotók…).

- **Költség:** 0 Ft/hó a szerverért. Csak a domain éves díja marad.
- **Nincs rejtett költség:** maradj az ingyenes fióknál, **ne** válts
  „Pay As You Go”-ra. Így az Oracle semmit sem tud kiszámlázni.
- **Időigény:** kb. 1–2 óra az első alkalommal.

Ami a szerveren fut:

| Rész | Feladata |
|------|----------|
| **Supabase** | Bejelentkezés + adatbázis + fotók (a saját szervereden) |
| **Our Space** | Maga a weboldal |
| **Caddy** | Ingyenes HTTPS-tanúsítvány, a domain bekötése |

A `deploy/` mappában minden kész hozzá:

| Fájl | Mire való |
|------|-----------|
| `setup-server.sh` | Új szerver előkészítése (tűzfal, swap, Docker, automatikus frissítések) |
| `backup.sh` | Teljes mentés egy fájlba (adatbázis + fotók + beállítások) |
| `restore.sh` | Mentés visszatöltése az új szerverre |
| `docker-compose.yml`, `Caddyfile` | Weboldal + HTTPS |
| `.env.example` | Minta a weboldal beállításaihoz |

---

## 1. lépés: Mentés a régi (Hetzner) szerveren

Először töltsd fel a projektet a régi szerverre is (vagy csak a `deploy/backup.sh`
fájlt), majd ott futtasd:

```bash
ssh -i ~/.ssh/ourspace root@HETZNER_IP
```

```bash
bash backup.sh
```

Ez létrehoz egy `~/backups/ourspace-DÁTUM.tgz` fájlt. Ebben benne van minden:
az összes adat, a két felhasználó, minden fotó és a Supabase `.env` beállításai.

Töltsd le a saját gépedre (a saját gépeden futtasd, a fájlnevet írd át):

```bash
scp -i ~/.ssh/ourspace root@HETZNER_IP:~/backups/ourspace-DÁTUM.tgz ~/Desktop/
```

> A Hetzner-szervert **még ne töröld**, csak ha az új már biztosan működik.

---

## 2. lépés: Az ingyenes Oracle-szerver létrehozása

1. Regisztrálj itt: **https://www.oracle.com/cloud/free/**
   - A **Home Region** később nem változtatható. Válaszd a
     **Germany Central (Frankfurt)** régiót.
   - A bankkártyát csak azonosításra kérik. Ingyenes fióknál nem terhelnek.
2. Ha még nincs SSH-kulcsod, készíts egyet a saját gépeden:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/ourspace -N ""
   ```
   ```bash
   cat ~/.ssh/ourspace.pub
   ```
3. Az Oracle Console-ban: **☰ → Compute → Instances → Create instance**
   - **Image:** Canonical **Ubuntu 24.04**
   - **Shape:** *Change shape* → **Ampere** → `VM.Standard.A1.Flex`,
     **2 OCPU** és **8 GB** memória. Ez bőven belefér az ingyenes keretbe (4 OCPU / 24 GB).
     > Miért 8 GB és nem több? Az Oracle visszaveheti azokat az ingyenes
     > gépeket, amelyek egy hétig szinte semmit nem csinálnak (CPU, hálózat
     > **és** memória is 20% alatt). Az oldal kb. 3 GB memóriát használ
     > folyamatosan. 8 GB mellett ez jóval 20% felett van, így a gép nem
     > számít tétlennek akkor sem, ha hetekig nem lépsz be.
   - Ha azt írja, hogy **„Out of capacity”**: próbálj másik *Availability
     Domaint*, vagy próbáld újra néhány óra múlva. Ez gyakori, és idővel
     sikerül.
   - **Add SSH keys → Paste public keys:** illeszd be az előző sort.
   - **Boot volume:** hagyd az alapértéken (vagy állítsd 100 GB-ra, az is ingyenes).
   - **Create**, majd másold ki a **Public IP address**-t.
4. **Portok megnyitása az Oracle felhőtűzfalán:** a gép oldalán
   **Virtual cloud network → Security Lists → Default Security List →
   Add Ingress Rules**, két szabály:
   - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port **80**
   - Source CIDR `0.0.0.0/0`, IP Protocol **TCP**, Destination Port **443**

---

## 3. lépés: A szerver előkészítése

Töltsd fel a projektet és a mentést a saját gépedről. A projekt legyen egy
**privát GitHub repóban**:

```bash
scp -i ~/.ssh/ourspace ~/Desktop/ourspace-DÁTUM.tgz ubuntu@ORACLE_IP:~/
```

```bash
ssh -i ~/.ssh/ourspace ubuntu@ORACLE_IP
```

A szerveren:

```bash
git clone https://github.com/FELHASZNALONEVED/our-space ~/our-space
```

```bash
bash ~/our-space/deploy/setup-server.sh
```

Ezután egyszer lépj ki (`exit`), majd lépj vissza ugyanazzal az `ssh` paranccsal.

---

## 4. lépés: A Supabase telepítése

Ugyanazt a Supabase-verziót telepítjük, amelyik a Hetzneren futott. A
verziószámot a mentés tartalmazza:

```bash
mkdir -p ~/restore && tar xzf ~/ourspace-*.tgz -C ~/restore --wildcards '*supabase-commit.txt' '*supabase.env'
```

```bash
git clone --depth 1 https://github.com/supabase/supabase ~/supabase
```

```bash
cd ~/supabase && git fetch --depth 1 origin "$(cat ~/restore/supabase-commit.txt)" && git checkout FETCH_HEAD
```

> Ha ez hibát ír (pl. `unknown`), nem gond: maradhat a legfrissebb verzió.

Másold át a régi beállításokat. Így minden kulcs és jelszó ugyanaz marad:

```bash
cp ~/restore/supabase.env ~/supabase/docker/.env
```

Ellenőrizd a `~/supabase/docker/.env` fájlban (`nano ~/supabase/docker/.env`),
hogy ezek a sorok a te domainedre mutatnak:

- `SITE_URL=https://kdspace.hu`
- `API_EXTERNAL_URL=https://api.kdspace.hu`
- `SUPABASE_PUBLIC_URL=https://api.kdspace.hu`

> Ha a Hetzneren más címeket használtál (pl. `ourspace.kdspace.hu`), hagyd
> azokat. A lényeg, hogy ugyanazok legyenek, mint eddig.

Indítás:

```bash
cd ~/supabase/docker && docker compose pull && docker compose up -d
```

Várj 1–2 percet, amíg minden elindul (`docker compose ps`: mindenhol `healthy`
vagy `running` legyen).

---

## 5. lépés: Az adatok visszatöltése

```bash
bash ~/our-space/deploy/restore.sh ~/ourspace-*.tgz
```

A végén kiírja, hány felhasználót és fotót töltött vissza (2 felhasználó és a
fotóid száma).

---

## 6. lépés: A domain átirányítása

A domainszolgáltatód DNS-beállításaiban írd át (vagy hozd létre) az
**A rekordokat** az új Oracle IP-re:

| Típus | Név | Érték |
|-------|-----|-------|
| A | `@` (→ kdspace.hu) | ORACLE_IP |
| A | `api` (→ api.kdspace.hu) | ORACLE_IP |

Az átállás néhány perctől pár óráig tarthat. Ellenőrizni így tudod (a saját gépeden):

```bash
dig +short kdspace.hu
```

---

## 7. lépés: A weboldal indítása

```bash
cd ~/our-space/deploy && cp .env.example .env && nano .env
```

Töltsd ki:

- `SITE_DOMAIN=kdspace.hu`
- `API_DOMAIN=api.kdspace.hu`
- `NEXT_PUBLIC_SUPABASE_URL=https://api.kdspace.hu`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY=`: az `ANON_KEY` értéke a
  `~/supabase/docker/.env` fájlból:
  ```bash
  grep ^ANON_KEY ~/supabase/docker/.env
  ```

Indítás (az első build pár percig tart):

```bash
docker compose up -d --build
```

Nyisd meg: **https://kdspace.hu** 🎉 Jelentkezz be a régi jelszavaddal.
Minden adatnak és fotónak ott kell lennie.

Ha minden rendben van, a Hetzner-szervert törölheted.

---

## Napi használat

**Automatikus napi mentés** (hajnali 3-kor, az utolsó 14 marad meg):

```bash
(crontab -l 2>/dev/null; echo "0 3 * * * bash $HOME/our-space/deploy/backup.sh >> $HOME/backups/backup.log 2>&1") | crontab -
```

Időnként töltsd le a legfrissebb mentést a saját gépedre is (a saját gépeden futtasd):

```bash
scp -i ~/.ssh/ourspace "ubuntu@ORACLE_IP:~/backups/ourspace-*.tgz" ~/Desktop/ourspace-backups/
```

**A weboldal frissítése** új verzió után:

```bash
cd ~/our-space && git pull && cd deploy && docker compose up -d --build
```

**Mi fut éppen:**

```bash
docker compose -f ~/our-space/deploy/docker-compose.yml ps
```

**Újraindítás után** minden magától elindul (`restart: unless-stopped`).

---

## Ha valami nem működik

| Tünet | Megoldás |
|-------|----------|
| Az oldal nem tölt be | DNS még nem frissült (`dig +short kdspace.hu`), vagy hiányzik a 80/443-as Ingress Rule (2. lépés, 4. pont) |
| `network supabase_default not found` | Előbb a Supabase-t kell elindítani (4. lépés) |
| Bejelentkezés nem működik | Az `NEXT_PUBLIC_SUPABASE_ANON_KEY` nem egyezik a Supabase `ANON_KEY`-ével. Javítsd, majd `docker compose up -d --build` |
| Hiányoznak a képek | `cd ~/supabase/docker && docker compose restart storage` |
| Napló megtekintése | `docker compose logs -f --tail=100` (a `deploy` mappában) |

## Költség

- Szerver: **0 Ft** (Oracle Always Free, ingyenes fiók, Pay As You Go nélkül)
- Domain: a `kdspace.hu` éves díja
- Ennyi.
