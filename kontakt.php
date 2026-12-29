<?php
declare(strict_types=1);
/* Kontaktformular marketing.bakershill.group
   Einstellungen: Empfänger und Absender anpassen. Der Absender muss eine Adresse
   der bei IONOS gehosteten Domain sein, sonst landet die Mail im Spam oder wird abgelehnt. */
$empfaenger = 'cb@bakershill.group';
$absender   = 'website@marketing.bakershill.group';
$betreff    = 'Anfrage über marketing.bakershill.group';
$danke      = 'danke.html';

header('X-Robots-Tag: noindex, nofollow');
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { http_response_code(405); exit('Method not allowed'); }
$json = str_contains($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json');

function antwort(bool $ok, string $msg): never {
    global $json, $danke;
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($ok ? 200 : 400);
        echo json_encode(['ok' => $ok, 'message' => $msg], JSON_UNESCAPED_UNICODE);
        exit;
    }
    if ($ok) { header('Location: ' . $danke, true, 303); exit; }
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    exit($msg);
}
$feld = fn(string $k, int $max): string => mb_substr(trim(str_replace(["\r", "\n"], ' ', (string)($_POST[$k] ?? ''))), 0, $max);

/* Spam-Schutz: verstecktes Feld (Honeypot) und Zeitfalle */
if (($_POST['website'] ?? '') !== '') antwort(true, 'Danke, wir melden uns rasch.');
if (isset($_POST['ts']) && ctype_digit((string)$_POST['ts']) && time() - (int)$_POST['ts'] < 3) antwort(false, 'Bitte noch einmal absenden.');

$name      = $feld('name', 120);
$betrieb   = $feld('betrieb', 120);
$kontakt   = $feld('kontakt', 200);
$interesse = $feld('interesse', 80);
$nachricht = mb_substr(trim((string)($_POST['nachricht'] ?? '')), 0, 4000);

if ($name === '' || $kontakt === '') antwort(false, 'Bitte Name und Telefon oder E-Mail angeben.');
if (empty($_POST['dsgvo'])) antwort(false, 'Bitte stimmen Sie der Verarbeitung Ihrer Angaben zu.');

$replyTo = filter_var($kontakt, FILTER_VALIDATE_EMAIL) ? $kontakt : '';
$body = "Neue Anfrage über marketing.bakershill.group\n\n"
      . "Name: $name\nBetrieb: $betrieb\nKontakt: $kontakt\nInteresse: $interesse\n\n"
      . "Nachricht:\n$nachricht\n\nZeit: " . date('d.m.Y H:i') . "\n";
$headers = "From: Bakershill Marketing Website <$absender>\r\n"
         . ($replyTo !== '' ? "Reply-To: $replyTo\r\n" : '')
         . "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit";
$subject = '=?UTF-8?B?' . base64_encode($betreff . ': ' . $name) . '?=';

$ok = mail($empfaenger, $subject, $body, $headers);
antwort($ok, $ok ? 'Danke, wir melden uns rasch.' : 'Senden fehlgeschlagen. Bitte schreiben Sie an cb@bakershill.group.');
