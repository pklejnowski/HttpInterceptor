# Hold My Request

Rozszerzenie Chrome do modyfikowania wychodzących requestów **przed wysłaniem** —
przydatne do testowania własnego endpointu API. Pozwala na podstawie wzorca URL
zmienić:

- **query string** (dodać / ustawić / usunąć parametry),
- **body** (scalić z JSON-em lub zastąpić w całości),
- **nagłówki** (ustawić / usunąć).

Potrafi też modyfikować **odpowiedź** (Response), zanim dotrze do aplikacji:
podmienić status HTTP, nagłówki i body (scalić z JSON-em lub zastąpić), a dla
`fetch` również edytować odpowiedź interaktywnie w oknie.

Dwa tryby pracy reguły:

- **statyczny** — z góry zdefiniowane zmiany stosują się automatycznie,
- **interaktywny** — przy każdym pasującym requeście wyskakuje na stronie okno,
  w którym ręcznie zmieniasz URL, nagłówki i body dla tego konkretnego
  wywołania. Idealne do szybkiego testowania wielu wariantów.

## Jak to działa (i ważne ograniczenie)

Rozszerzenie nadpisuje `window.fetch` i `XMLHttpRequest` na stronie i modyfikuje
requesty tworzone przez JavaScript aplikacji. To jedyny sposób w Manifest V3, by
zmieniać **body** requestu (sieciowe API rozszerzeń tego nie potrafią).

**Działa dla:** requestów wysyłanych przez `fetch`/`XHR` z kodu strony (czyli
typowy frontend / SPA odpytujący Twoje API).

**Nie obejmuje:** nawigacji przeglądarki, requestów z innych rozszerzeń, Web
Workerów bez własnego kontekstu strony oraz `sendBeacon`. Ciała binarne
(`FormData`, `Blob`) można tylko **zastąpić** — tryb „scal z JSON" dotyczy body
w formacie JSON.

## Instalacja (tryb deweloperski)

1. Otwórz `chrome://extensions`.
2. Włącz **Tryb dewelopera** (prawy górny róg).
3. Kliknij **Wczytaj rozpakowane** i wskaż folder z rozszerzeniem (ten z `manifest.json`).
4. Ikona rozszerzenia pojawi się na pasku — kliknij ją, by zarządzać regułami.

> Po edycji plików kliknij „Odśwież” na kafelku rozszerzenia, a następnie
> **przeładuj testowaną stronę** (content scripty wstrzykują się przy ładowaniu).

## Użycie

1. Kliknij ikonę, a potem **+ Dodaj regułę**. Edytor ma trzy sekcje.
2. **Kiedy reguła działa**:
   - **Adres URL**: fragment adresu Twojego endpointu, np. `api.example.com/users`.
     Przełącznik „Zawiera tekst” wystarcza w większości przypadków. Dla precyzji
     wybierz „Regex”. Błędne wyrażenie jest zgłaszane od razu pod polem.
   - **Metody**: kliknij te, które mają pasować. „Wszystkie” czyści wybór.
3. **Zmiany w requeście**:
   - **Edytuj ręcznie przed wysłaniem**: tryb interaktywny (opis niżej).
   - **Parametry query**, po jednej zmianie na linię:
     ```
     page=1
     debug=true
     -token        (usuwa parametr token)
     ```
   - **Nagłówki**:
     ```
     X-Debug: 1
     -Authorization   (usuwa nagłówek)
     ```
   - **Body**: „Scal z JSON” nadpisuje albo dodaje pola, „Zastąp całość”
     podmienia całe body. Pasek pod polem pokazuje, czy JSON jest poprawny, a
     przycisk „Formatuj” układa go czytelnie.
4. **Zmiany w odpowiedzi** (sekcja zwijana, licznik w nagłówku pokazuje, ile w niej
   ustawiono): status HTTP (z gotowymi skrótami 200, 400, 401, 404, 500),
   nagłówki i body odpowiedzi.
5. **Zapisz** (albo Ctrl+Enter). Błędy są pokazywane przy polach, a nie w okienku.
   Reguły działają natychmiast. Przeładuj stronę, jeśli była otwarta przed
   instalacją.

Lista języków w nagłówku popupu zmienia język panelu i okna edycji na stronie.
Dostępne są: angielski, polski, niemiecki, hiszpański, portugalski (Brazylia),
francuski, japoński i chiński uproszczony. Domyślny jest angielski, a wybór jest zapamiętywany. Nowy
język dodajesz w trzech miejscach: wpis w `LANGUAGES` i słownik w `STRINGS`
w `i18n.js` (oraz liczba mnoga w `changes()`), słownik w `TEXT` w `interceptor.js`
i katalog w `_locales` z nazwą i opisem do Chrome Web Store. Brakujące teksty
pokazują się po angielsku.

Globalny przełącznik u góry popupu włącza/wyłącza wszystkie reguły naraz; każda
reguła ma też własny przełącznik.

Popup rozszerzenia jest ograniczony przez Chrome do 600 px wysokości. Gdy
potrzebujesz więcej miejsca, kliknij **„⤢ Karta"** w nagłówku — ten sam
konfigurator otworzy się w pełnej karcie przeglądarki, bez limitu wysokości.

## Ikona stanu

Ikona rozszerzenia na pasku świeci się na **zielono**, gdy Modifier jest
włączony globalnie **i** istnieje co najmniej jedna aktywna reguła — czyli gdy
coś realnie może zostać zmodyfikowane. W przeciwnym razie jest **szara**.
Kolor aktualizuje się od razu po zmianie przełączników w popupie (ikona jest
generowana w tle, nie wymaga plików graficznych).

## Tryb interaktywny (edycja przed wysłaniem)

Zaznacz w regule **„Tryb interaktywny"**. Od tej pory każdy pasujący request
zatrzyma się, a na stronie pojawi się okno z aktualnym URL-em, nagłówkami i body.
Możesz je dowolnie zmienić i wybrać:

- **Wyślij ▸** — wysyła request z Twoimi zmianami (skrót: Ctrl/Cmd+Enter),
- **Wyślij oryginał** — wysyła bez zmian (skrót: Esc),
- **Zablokuj** — przerywa request.

Checkbox **„Formatuj JSON”** nad polem Body pokazuje JSON w czytelnej formie
(wcięcia, jedno pole na linię). Wybór jest zapamiętywany dla strony. Przy wysyłce
body wraca do zwartej postaci: jeśli go nie zmieniałeś, idzie dokładnie oryginalny
tekst. Działa w oknie requestu i odpowiedzi.

Wartości ustawione przez reguły są **podświetlone na żółto**, a etykieta pola ma
znacznik „zmienione przez regułę”: parametry query, nagłówki, pola body scalone
z JSON-em (lub całe body, gdy reguła je zastępuje) oraz status odpowiedzi. Pod
polem widać też, co reguła usunęła. Podświetlenie podąża za tekstem przy edycji
i formatowaniu.

Pola statyczne (query/nagłówki/body) w tej samej regule działają jako wartości
domyślne pokazywane w oknie — możesz je nadpisać ręcznie za każdym razem. Gdy
w jednym momencie leci kilka requestów, okna pojawiają się po kolei.

> Uwaga: okno rysowane jest w kontekście strony (Shadow DOM), więc nie koliduje
> z jej stylami. Dla `XMLHttpRequest` wysłanie jest odraczane do chwili Twojej
> decyzji — to normalne i nie psuje aplikacji.

## Modyfikacja odpowiedzi (Response)

W edytorze reguły rozwiń sekcję **„Modyfikacja odpowiedzi (Response)"**. Możesz:

- **Status HTTP** — wymusić inny kod, np. `500`, żeby przetestować obsługę
  błędów w aplikacji (`response.ok` stanie się `false`).
- **Body odpowiedzi** — „Scal z JSON" dokłada/nadpisuje pola w odpowiedzi JSON,
  „Zastąp całość" podmienia treść 1:1.
- **Nagłówki odpowiedzi** — ustawić/usunąć (dla `fetch`).
- **Edytuj odpowiedź przed przekazaniem** — tryb interaktywny: po otrzymaniu
  odpowiedzi wyskakuje okno, w którym ręcznie zmienisz status, nagłówki i body,
  a dopiero potem aplikacja je zobaczy (**tylko `fetch`**).

### Zakres i ograniczenia

- **`fetch`** — pełna obsługa: status, nagłówki, body oraz tryb interaktywny.
- **`XMLHttpRequest`** — statycznie status i body (odpowiedź podmieniana przez
  „cieniowanie" właściwości `responseText` / `response` / `status`). Edycja
  interaktywna i nagłówki odpowiedzi dla XHR nie są obsługiwane.
- Odpowiedzi typu *opaque* (żądania cross-origin `no-cors`) są nieczytelne i nie
  da się ich modyfikować — przechodzą bez zmian.
- Po podmianie `fetch` buduje nowy obiekt `Response`, więc `response.url` może
  być pusty (ciało, status i nagłówki są zachowane). To zwykle nieistotne przy
  testach, ale warto wiedzieć.

## Weryfikacja

Otwórz `test.html` (plik w tym folderze) w karcie, na której działa
rozszerzenie, i użyj przycisków, by wysłać przykładowe `fetch`/`XHR`. W konsoli
(DevTools → Network / Console) zobaczysz zmodyfikowany URL i body.

## Publikacja w Chrome Web Store

1. `powershell -ExecutionPolicy Bypass -File scripts/build-zip.ps1` tworzy `dist/hold-my-request-<wersja>.zip`
   z samymi plikami rozszerzenia.
2. `node scripts/store-shots.mjs` odświeża zrzuty do sklepu (`store/screenshots/`, po angielsku i po polsku).
   Wczytuje rozszerzenie do Chromium z Playwright, więc wymaga Playwright z pobraną przeglądarką Chromium.
   Teksty na zrzutach i przykładowe reguły są w samym skrypcie.
3. Teksty do formularza sklepu (opis, single purpose, uzasadnienia uprawnień) są w `store/listing.md`.
4. Polityka prywatności: `PRIVACY.md`. Publiczna kopia, podlinkowana w sklepie, leży w repo
   [ChromeWebStorePrivacy](https://github.com/pklejnowski/ChromeWebStorePrivacy/blob/main/hold-my-request/privacy-policy.md).
   Po zmianie aktualizuj oba pliki.

Przed każdą kolejną wersją podbij `version` w `manifest.json`.

## Wsparcie

Jeśli rozszerzenie Ci się przydaje, możesz postawić mi kawę: https://ko-fi.com/pikej
