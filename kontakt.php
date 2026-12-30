<?php
declare(strict_types=1);
/* Kontaktformular marketing.bakershill.group
   Versand: 1. per SMTP mit eigenem IONOS-Postfach, wenn mail-config.php vorhanden ist (smtp.php, eingerichtet über mail-setup.php),
            2. sonst bzw. als Ersatz PHP mail() über das IONOS-Systemkonto (lieferte am 30.12.2026 "535 Authentication credentials invalid").
   Der Absender muss zu einer Domain des IONOS-Vertrags gehören. */
$empfaenger = 'cb@bakershill.group';
$absender   = 'website@marketing.bakershill.group'; // Subdomain im Vertrag
$absender2  = 'cb@bakershill.group';                // Hauptdomain im Vertrag, Ersatz
$betreff    = 'Anfrage über marketing.bakershill.group';
$danke      = 'danke.html';
$log        = __DIR__ . '/kontakt.log'; // nur Zeit, Variante und Fehlertext, keine Personendaten; per .htaccess gesperrt

header('X-Robots-Tag: noindex, nofollow');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit('Method not allowed'); }
$json = str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json');

function antwort(bool $ok, string $msg, array $extra = []): never {
    global $json, $danke;
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($ok ? 200 : 400);
        echo json_encode(['ok' => $ok, 'message' => $msg] + $extra, JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($ok) { header('Location: ' . $danke, true, 303); exit; }
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    exit($msg);
}
$feld = fn(string $k, int $max): string => mb_substr(trim(str_replace(["\r", "\n"], ' ', (string)($_POST[$k] ?? ''))), 0, $max);

/* Spam-Schutz: verstecktes Feld (Honeypot) und Zeitfalle */
if (($_POST['fax'] ?? '') !== '') antwort(true, 'Danke, wir melden uns rasch.');
if (isset($_POST['ts']) && ctype_digit((string)$_POST['ts']) && time() - (int)$_POST['ts'] < 3) antwort(false, 'Bitte noch einmal absenden.');

$name      = $feld('name', 120);
$betrieb   = $feld('betrieb', 120);
$email     = $feld('email', 200);
$telefon   = $feld('telefon', 60);
$webseite  = $feld('webseite', 200);
$interesse = $feld('interesse', 80);
$nachricht = mb_substr(trim((string)($_POST['nachricht'] ?? '')), 0, 4000);
$seite     = $feld('seite', 40);      // von welcher Unterseite die Anfrage kommt
$termin    = $feld('termin', 120);    // Wunschtermin (Kontaktseite), freiwillig
$gutschein = $feld('gutschein', 40);  // Gutschein-Code, freiwillig

/* Altes Formular (ein Feld "Telefon oder E-Mail"), falls eine Seite noch im Browser-Cache liegt */
$kontakt = $feld('kontakt', 200);
if ($email === '' && $kontakt !== '') {
    if (filter_var($kontakt, FILTER_VALIDATE_EMAIL)) $email = $kontakt; elseif ($telefon === '') $telefon = $kontakt;
}

if ($name === '') antwort(false, 'Bitte geben Sie Ihren Namen an.');
if ($email === '' && $telefon === '') antwort(false, 'Bitte geben Sie Ihre E-Mail-Adresse an.');
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) antwort(false, 'Bitte geben Sie eine gültige E-Mail-Adresse an.');
if ($telefon !== '' && strlen(preg_replace('/\D/', '', $telefon)) < 6) antwort(false, 'Bitte prüfen Sie die Telefonnummer.');
if (empty($_POST['dsgvo'])) antwort(false, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.');

$body = "Neue Anfrage über marketing.bakershill.group\n\n"
      . "Name: $name\nBetrieb: $betrieb\nE-Mail: $email\nTelefon: $telefon\nBestehende Website: $webseite\nInteresse: $interesse\n"
      . ($termin !== '' ? "Wunschtermin: $termin\n" : '') . ($gutschein !== '' ? "Gutschein: $gutschein\n" : '') . ($seite !== '' ? "Seite: $seite\n" : '') . "\n"
      . "Nachricht:\n$nachricht\n\nZeit: " . date('d.m.Y H:i') . "\n";
$betreff .= ($seite !== '' ? ' (' . $seite . ')' : '') . ': ' . $name;
$subject = '=?UTF-8?B?' . base64_encode($betreff) . '?=';
$replyTo = $email !== '' ? "Reply-To: $email\r\n" : '';

$ok = false; $fehler = ''; $protokoll = [];

/* 1. SMTP mit eigenem Postfach (mail-config.php liegt nur auf dem Webspace) */
$cfgDatei = __DIR__ . '/mail-config.php';
$cfg = is_file($cfgDatei) ? (include $cfgDatei) : null;
if (is_array($cfg) && !empty($cfg['user']) && !empty($cfg['pass'])) {
    require_once __DIR__ . '/smtp.php';
    [$ok, $info] = smtp_senden($cfg, $empfaenger, $betreff, $body, $email);
    $protokoll[] = 'SMTP: ' . ($ok ? 'ok' : $info);
    @file_put_contents($log, date('c') . ' SMTP (' . $cfg['user'] . '): ' . ($ok ? 'ok' : 'FEHLER ' . $info) . "\n", FILE_APPEND | LOCK_EX);
}

/* 2. Ersatz: PHP mail(), erst Subdomain-Absender mit Envelope (-f), dann Hauptdomain, dann ohne -f */
$varianten = $ok ? [] : [
    [$absender,  "-f$absender"],
    [$absender2, "-f$absender2"],
    [$absender,  null],
];
foreach ($varianten as $i => [$from, $param]) {
    $headers = "From: Bakershill Marketing Website <$from>\r\n" . $replyTo
             . "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
    error_clear_last();
    $ok = $param === null ? @mail($empfaenger, $subject, $body, $headers)
                          : @mail($empfaenger, $subject, $body, $headers, $param);
    $fehler = $ok ? '' : (string)(error_get_last()['message'] ?? 'mail() lieferte false');
    $protokoll[] = 'V' . ($i + 1) . ': ' . ($ok ? 'ok' : $fehler);
    @file_put_contents($log, date('c') . ' Variante ' . ($i + 1) . ' (' . $from . ($param === null ? '' : ', -f') . '): '
        . ($ok ? 'ok' : 'FEHLER ' . $fehler) . "\n", FILE_APPEND | LOCK_EX);
    if ($ok) break;
}

if ($ok) antwort(true, 'Danke, wir melden uns rasch.');
antwort(false, 'Senden fehlgeschlagen. Bitte schreiben Sie an cb@bakershill.group oder nutzen Sie den Knopf darunter.',
        ['fallback' => true, 'detail' => mb_substr(implode(' | ', $protokoll), 0, 600)]);
