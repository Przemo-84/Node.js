# Node_Account_Server

Serwer kont użytkowników dla platformy złożonej z kilku usług backendowych. Express obsługuje rejestrację, potwierdzenie adresu e-mail, logowanie i sesje. PostgreSQL przechowuje zatwierdzone konta. Bieżące sesje i rejestracje oczekujące na potwierdzenie są trzymane w pamięci procesu. Dzięki temu inny backend może sprawdzić sesję przez `/checkUserLogin` bez dodatkowego zapytania do bazy.

## Uruchomienie na Linuksie

1. Przygotuj Node.js i npm. Projekt deklaruje Node.js 20.x, a skrypt startowy używa opcji `--env-file` dostępnej w tej linii od wersji 20.6.
2. Przygotuj PostgreSQL, konto do wysyłki poczty przez SMTP oraz plik `.env` w katalogu z `main.js`. Ustawienia opisano poniżej.
3. Zachowaj katalogi szablonów i tłumaczeń. Proces potrzebuje prawa zapisu do katalogu profili, plików stanu i logów. Uruchom jedną instancję aplikacji, ponieważ każda instancja ma własne tablice sesji.
4. Z katalogu projektu wykonaj poniższe polecenia.

   ```bash
   npm ci
   npm start
   ```

### Wdrożenie za Nginx

W produkcji publiczne żądania HTTPS przyjmuje Nginx. Serwer kont nasłuchuje przez HTTP wyłącznie na interfejsie lokalnym (`127.0.0.1`). Każdy moduł backendowy ma własny lokalny port, a Nginx przekazuje żądania do odpowiedniego modułu. Porty modułów pozostają dostępne tylko na serwerze.

Przykładowe ustawienia serwera kont w `.env`:

```dotenv
local_host=127.0.0.1
server_port=56565
server_url=https://konta.example.org
```

W bloku `server` Nginx obsługującym HTTPS dla domeny serwera kont dodaj regułę wskazującą ten sam lokalny adres i port:

```nginx
location / {
    proxy_pass http://127.0.0.1:56565;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

`server_url` wskazuje publiczny adres HTTPS obsługiwany przez Nginx. Serwer kont używa go do budowania linków aktywacyjnych, które użytkownicy otwierają w przeglądarce.

### Konfiguracja `.env`

Wartości w dołączonym pliku `.env` są przykładowe. Przy wdrożeniu wpisz własne adresy usług, dane dostępowe do PostgreSQL i SMTP oraz klucz do komunikacji między backendami.

| Zmienne | Przeznaczenie |
| --- | --- |
| `local_host`, `server_port` | Adres i port nasłuchu, np. `127.0.0.1` i `56565`. |
| `server_url`, `frontend_url`, `panel_url` | Publiczne adresy serwera kont, frontendu i panelu użytkownika. Podaj pełne adresy ze schematem, np. `https://konta.example.org`. |
| `host`, `port`, `database`, `postgres_username`, `password` | Połączenie z PostgreSQL. Zmienna `password` zawiera pełne hasło użytkownika bazy danych. |
| `email_host`, `email_user`, `email_pass`, `email_address`, `commit_mail` | Serwer SMTP, dane logowania, adres nadawcy i adres w treści wiadomości końcowej. Obie funkcje wysyłki używają portu `587` wpisanego w kodzie. |
| `users_table` | Nazwa istniejącej tabeli kont w PostgreSQL. Przykładowa wartość to `employers`. |
| `user_dir` | Katalog profili względem katalogu aplikacji. Przykład: `user_dir=employers`. Możesz wybrać inną nazwę, np. `profiles`. |
| `user_name` | Wartość pola `user` zwracana przy rozpoznaniu sesji. |
| `signin_users_file_name`, `signup_users_file_name` | Ścieżki plików stanu, np. `signinUsers.json` i `signupUsers.json`. |
| `apiServers_ip`, `apiServer_origin`, `apiServer_url`, `api_key` | Dozwolony adres IP drugiego backendu widziany przez Express, oczekiwana wartość nagłówka `Origin`, adres używany w nagłówku odpowiedzi CORS i wspólny sekret usług. |

### Tabela kont w PostgreSQL

Przed pierwszą rejestracją przygotuj tabelę kont i podaj jej nazwę w `.env`, np. `users_table=employers`. W [postgres_DB.js](postgres_DB.js) każde zapytanie musi przekazać tę nazwę jako identyfikator Postgres.js za pomocą `${sql.sql(process.env.users_table)}`. Bezpośrednie `${process.env.users_table}` tworzy parametr `$1`, którego PostgreSQL nie przyjmuje w miejscu nazwy tabeli.

Podczas aktywacji konta serwer wykonuje `INSERT` bez listy kolumn. Kolejność ośmiu wartości w zapytaniu to identyfikator konta, imię, nazwisko, hash hasła, e-mail, wartość logiczna `false`, rola `'employer'` i sól. Kolumna `password` musi mieścić 128 znaków szesnastkowych, a `password_salt` 32 znaki. Jeśli Twoja tabela ma inną kolejność kolumn, podaj ich nazwy w zapytaniu w [postgres_DB.js](postgres_DB.js).

Przy aktualizacji wersji ze wspólną solą uzupełnij `password_salt` każdego takiego konta dokładnie tą solą, której użyto do obliczenia jego obecnego hasha. Przejście istniejącego konta na nową, losową sól wymaga ponownego obliczenia hasha z hasła użytkownika, np. przy zmianie hasła.

## Rejestracja, logowanie i sesja

1. Front wysyła `POST /signup_user` z obiektem JSON zawierającym `name`, `surname`, `email`, `password` i `accept_language` (np. `pl`). Serwer losuje 16 bajtów soli i oblicza hash hasła. W oczekującej rejestracji zapisuje hash jako `password` oraz sól jako `password_salt`, po czym zleca wysyłkę wiadomości z linkiem. Jeśli przed aktywacją ponownie podasz ten sam adres e-mail (również z inną wielkością liter), serwer odnowi dotychczasowe zgłoszenie. Zapisze nowy hash i sól, wyśle nowy link i od tej chwili zaakceptuje tylko ten link. Wartość `MAIL` w polu `response` oznacza zlecenie wysyłki, a `EXIST` oznacza, że konto o tym adresie już istnieje.
2. Po otwarciu linku serwer sprawdza identyfikator i wiek rejestracji. Tworzy katalog profilu i plik `config.json`, a dane z oczekującej rejestracji, w tym hash hasła i przypisaną do niego sól, przekazuje do zapisu konta w PostgreSQL. Po udanym zapisie zleca wysyłkę drugiego e-maila i przekierowuje na `frontend_url`.
3. Front wysyła `POST /login` jako `FormData`. Pole `User` zawiera adres e-mail, a `Password` hasło. Serwer odczytuje z rekordu konta `password_salt` i `password`. Używa zapisanej soli do obliczenia hasha podanego hasła i porównuje wynik z zapisanym hashem. Po poprawnym logowaniu odpowiedź zawiera `uid` dla serwera kont i `api_ext_key` przypisany tej sesji na potrzeby drugiego backendu.
4. Front otwiera adres sesji przez nawigację przeglądarki, np. `window.location.assign(serverUrl + "/session?uid=" + encodeURIComponent(uid))`. `GET /session` porównuje `uid` z polem `s_key` sesji w `logged_users`. Jeśli `uid` pasuje do wpisu, serwer ustawia cookie `L_Key` z flagą `HttpOnly` i przekierowuje przeglądarkę do `panel_url` (`302`). Brak parametru `uid`, pusta wartość lub nieznany identyfikator powodują przekierowanie do `frontend_url` (`302`), bez nagłówka `Set-Cookie`.

### Język wiadomości e-mail

Frontend wybiera język, wysyłając pole `accept_language` w treści JSON żądania `POST /signup_user`, np. `"accept_language": "de"`. Serwer używa tłumaczenia do przygotowania tematu i treści e-maila z linkiem aktywacyjnym. Sam link zawiera parametr `accept_language`, dzięki któremu po aktywacji serwer wybiera język drugiej wiadomości, potwierdzającej utworzenie konta.

Projekt zawiera tłumaczenia obu wiadomości w **siedmiu językach**: polskim (`pl`), angielskim (`en`), niemieckim (`de`), francuskim (`fr`), niderlandzkim (`nl`), czeskim (`cs` lub `cz`) i azerskim (`az`).

Oba kody języka czeskiego wskazują na `cz.json`. Link w czeskiej wiadomości aktywacyjnej przekazuje `accept_language=cs`, więc serwer wybiera czeski tekst również przy potwierdzaniu utworzenia konta. [Mapa języków](config.js)

**Dodanie własnego języka** (np. hiszpańskiego):

1. Skopiuj [textContents/veryfiMail/pl.json](textContents/veryfiMail/pl.json) do `textContents/veryfiMail/es.json`. Przetłumacz temat i treść wiadomości oraz ustaw pole `"accept_language": "es"`. Ta wartość trafi do linku aktywacyjnego.
2. Skopiuj [textContents/commitMail/pl.json](textContents/commitMail/pl.json) do `textContents/commitMail/es.json`. Zachowaj klucze i przetłumacz sekcje `commitMail` (potwierdzenie utworzenia konta) oraz `veryfiMailError` (komunikat dla nieprawidłowego lub wygasłego linku).
3. Dodaj `'es': 'es.json'` do mapy `textContnents` w [config.js](config.js) i wysyłaj `"accept_language": "es"` przy rejestracji. Obie wiadomości korzystają ze wspólnych szablonów HTML.

### Integracja z drugim backendem

Drugi backend wywołuje `GET /checkUserLogin`. Obecny interfejs czyta **body JSON także dla tej metody GET**, więc klient serwerowy i ewentualne proxy muszą przekazywać treść żądania. Pole `auc_k` zawiera otrzymany przy logowaniu `api_ext_key`, a pole `api_key` wspólny sekret z konfiguracji backendów. Serwer porównuje `req.ip` z `apiServers_ip` i sprawdza nagłówek `Origin`. Przy domyślnej konfiguracji Express żądanie przekazane przez lokalny Nginx ma w `req.ip` adres proxy, więc samo porównanie IP nie rozróżnia klientów za tym proxy. Wspólny sekret pozostaje po stronie usług.

Dla aktywnej sesji odpowiedź zawiera `access: "OK"`, `user_logged: "yes"` oraz `user_id`. Drugi backend sam decyduje, jak ustanowić własne cookie. W wersji podstawowej serwer kont przechowuje ten klucz w sesji. Po ustawieniu własnego cookie przekierowuje przeglądarkę bezpośrednio do panelu.

### Pozostałe endpointy

| Metoda i ścieżka | Działanie |
| --- | --- |
| `GET /` | Przekierowuje na `frontend_url`. |
| `GET /verifyAccount` | Obsługuje link rejestracyjny z parametrami `uid` i `accept_language`. |
| `GET /checkUserSessionCookies` | Szuka sesji na podstawie `L_Key`. Zwraca pole `user` albo status `403`. |
| `GET /getUserPanel` | Sprawdza sesję, odświeża czas aktywności i zwraca konfigurację profilu. |
| `GET /logout_user` | Usuwa bieżącą sesję, wygasza cookie i przekierowuje na frontend. |
| `POST /delete_user` | Usuwa konto, katalog profilu i powiązane sesje. |

## Konfiguracja panelu użytkownika

Podczas potwierdzania rejestracji serwer kopiuje szablon `<user_dir>/config.json`, uzupełnia go danymi profilu i zapisuje jako `<user_dir>/<user_id>/config.json`. Przy `user_dir=employers` punktem wyjścia jest [employers/config.json](employers/config.json). Katalog profili wybierasz niezależnie od nazwy tabeli w PostgreSQL. Jeśli ustawisz `user_dir=profiles`, utwórz katalog `profiles/` obok `main.js` i umieść w nim szablon jako `profiles/config.json`. Jeśli masz już konta, przenieś również ich katalogi `<user_id>/`, aby panel nadal mógł odczytać istniejące profile. `user_id` jest identyfikatorem konta i pozostaje ten sam przy kolejnych logowaniach.

W sekcji `config` możesz dodać ustawienia panelu, np. preferowany widok albo preferencje powiadomień. Nowe profile otrzymują wartości z szablonu. Istniejące mają własne kopie. Po sprawdzeniu sesji `GET /getUserPanel` zwraca zawartość pliku danego użytkownika. Zapisywanie zmian wprowadzanych przez użytkownika w panelu wymaga własnej obsługi po stronie backendu.

## Stan w pamięci i zapis przy zamykaniu

Proces trzyma sesje w `logged_users`, a oczekujące rejestracje w `signup_users`. Nowa sesja zawiera identyfikator konta, login, klucze sesji i dane o aktywności. Przy logowaniu serwer sprawdza hasło. Przy tworzeniu sesji i odtwarzaniu jej z pliku pomija to pole. Po sygnale `SIGINT` lub `SIGTERM` proces zapisuje obie tablice do plików JSON. Przy starcie serwer odtwarza wpisy młodsze niż godzina. Dla oczekującej rejestracji wczytuje klucz aktywacyjny, czas zgłoszenia, hash hasła (`password`) i sól (`password_salt`). Po prawidłowym zamknięciu i restarcie użytkownik może dokończyć rejestrację ostatnim ważnym linkiem. Początkowa zawartość obu plików to odpowiednio `{"signin_users":[]}` i `{"signup_users":[]}`.

Link rejestracyjny ma godzinę ważności. Czyszczenie rejestracji uruchamia się co godzinę, a czyszczenie sesji jest zaplanowane co 23 minuty od startu. Zapis okresowy można dodać w [main.js](main.js), aby po awarii przywrócić stan z ostatniego takiego zapisu.

## Gdzie rozbudować moduł

| Plik lub katalog | Odpowiedzialność |
| --- | --- |
| [main.js](main.js) | Uruchomienie Express, rejestracja tras, pliki stanu i harmonogram czyszczenia. |
| [cryptoHash.js](cryptoHash.js) | Wylicza i weryfikuje hash hasła za pomocą PBKDF2-HMAC-SHA-256 (100 000 iteracji, wynik 64 bajty zapisany w formacie hex). |
| [login/login.js](login/login.js) | Rejestracja, logowanie, pierwszy e-mail i utworzenie kluczy sesji. |
| [routeFunctions.js](routeFunctions.js) | Aktywacja konta, drugi e-mail, cookie, profil, usuwanie konta i integracja z backendem. |
| [sql.js](sql.js) i [postgres_DB.js](postgres_DB.js) | Pula połączeń z PostgreSQL i zapytania dotyczące kont. |
| [config.js](config.js) i [errorMesseges/respError.js](errorMesseges/respError.js) | Reguły walidacji, wybór języka, log błędów i odpowiedzi HTTP. |
| [htmlMesseges/](htmlMesseges/) i [textContents/](textContents/) | Szablony HTML i treści wiadomości w poszczególnych językach. |

`errorLog.txt` zawiera błędy aplikacji. W `sql_connect_log.txt` aplikacja zapisuje wpisy startu i zamknięcia modułu bazy.

**Przed wdrożeniem z rzeczywistymi kontami.** W konfiguracji SMTP włącz weryfikację certyfikatu. Plik `.env`, zrzuty sesji i katalogi rzeczywistych profili przechowuj poza repozytorium. W `employers/` do publikacji wystarcza szablon `config.json`.

## Licencja

Projekt jest dostępny na licencji MIT. Możesz używać kodu, modyfikować go i rozpowszechniać, również komercyjnie. Do kopii lub istotnych części kodu dołącz informację o prawach autorskich i treść licencji. [Pełny tekst licencji](LICENSE)
