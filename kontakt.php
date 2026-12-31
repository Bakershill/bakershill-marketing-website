<?php
declare(strict_types=1);
/* Kontaktformular marketing.bakershill.group
   Versand: 1. per SMTP mit eigenem IONOS-Postfach, wenn mail-config.php vorhanden ist (smtp.php, eingerichtet über mail-setup.php):
               formatierte Anfrage an uns plus Danke-Mail an den Absender,
            2. sonst als Ersatz PHP mail() über das IONOS-Systemkonto (lieferte am 30.12.2026 "535 Authentication credentials invalid").
   Der Absender muss zu einer Domain des IONOS-Vertrags gehören. */
$empfaenger = 'cb@bakershill.group';
$absender   = 'website@marketing.bakershill.group'; // Subdomain im Vertrag
$absender2  = 'cb@bakershill.group';                // Hauptdomain im Vertrag, Ersatz
$betreff    = 'Anfrage über marketing.bakershill.group';
$danke      = 'danke.html';
$log        = __DIR__ . '/kontakt.log'; // nur Zeit, Variante und Fehlertext, keine Personendaten; per .htaccess gesperrt

/* Angaben für die Danke-Mail an den Absender */
$firma    = 'Bakershill Marketing';
$person   = 'Christoph Bäckenberger';
$ort      = 'Graz';
$webAdr   = 'marketing.bakershill.group';
$antwortAdresse = 'cb@bakershill.group'; // Antworten auf die Danke-Mail landen hier
$betreffDanke   = 'Danke für Ihre Anfrage, wir melden uns rasch.';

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

/* ---------- Mailinhalte ---------- */
function h(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function mail_rahmen(string $vorschau, string $inhalt, string $fuss): string {
    return '<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>Bakershill Marketing</title></head>'
        . '<body style="margin:0;padding:0;background:#F3EEE4;">'
        . '<div style="display:none;max-height:0;overflow:hidden;opacity:0;">' . h($vorschau) . '</div>'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F3EEE4;"><tr><td align="center" style="padding:28px 12px;">'
        . '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">'
        . '<tr><td style="background:#0C2B2D;border-radius:18px 18px 0 0;padding:20px 32px;font:600 19px/1.2 Arial,Helvetica,sans-serif;color:#FCFBF8;letter-spacing:.2px;">Bakershill <span style="color:#E8B99A;font-weight:400;">Marketing</span></td></tr>'
        . '<tr><td style="background:#FFFFFF;padding:32px 32px 26px;font:16px/1.55 Arial,Helvetica,sans-serif;color:#1D212B;">' . $inhalt . '</td></tr>'
        . '<tr><td style="background:#FFFFFF;border-radius:0 0 18px 18px;border-top:1px solid #E4DED3;padding:16px 32px 22px;font:12.5px/1.5 Arial,Helvetica,sans-serif;color:#5B6066;">' . $fuss . '</td></tr>'
        . '</table></td></tr></table></body></html>';
}
function mail_wert(string $k, string $v): string {
    if ($k === 'E-Mail') return '<a href="mailto:' . h($v) . '" style="color:#1D5C58;">' . h($v) . '</a>';
    if ($k === 'Telefon') return '<a href="tel:' . h((string)preg_replace('/[^\d+]/', '', $v)) . '" style="color:#1D5C58;">' . h($v) . '</a>';
    if ($k === 'Bestehende Website') { $u = preg_match('~^https?://~i', $v) ? $v : 'https://' . $v; return '<a href="' . h($u) . '" style="color:#1D5C58;">' . h($v) . '</a>'; }
    return h($v);
}
function mail_tabelle(array $felder): string {
    $z = '';
    foreach ($felder as [$k, $v]) {
        $z .= '<tr><td style="padding:7px 16px 7px 0;font:13px/1.4 Arial,Helvetica,sans-serif;color:#5B6066;vertical-align:top;white-space:nowrap;">' . h($k) . '</td>'
            . '<td style="padding:7px 0;font:15px/1.4 Arial,Helvetica,sans-serif;color:#1D212B;vertical-align:top;">' . mail_wert($k, $v) . '</td></tr>';
    }
    return '<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:4px 0 0;">' . $z . '</table>';
}
function mail_box(string $text): string {
    return '<div style="background:#FCFBF8;border:1px solid #E4DED3;border-radius:12px;padding:14px 16px;font:15px/1.55 Arial,Helvetica,sans-serif;color:#1D212B;">' . nl2br(h($text)) . '</div>';
}
function mail_knopf(string $url, string $text, bool $voll = true): string {
    $st = $voll ? 'background:#0C2B2D;color:#FFFFFF;border:1.5px solid #0C2B2D;' : 'background:#FFFFFF;color:#0C2B2D;border:1.5px solid #0C2B2D;';
    return '<a href="' . h($url) . '" style="display:inline-block;' . $st . 'text-decoration:none;font:600 15px/1 Arial,Helvetica,sans-serif;padding:14px 22px;border-radius:999px;margin:0 8px 8px 0;">' . h($text) . '</a>';
}
function mail_h1(string $t): string { return '<h1 style="margin:0 0 8px;font:600 25px/1.25 Georgia,\'Times New Roman\',serif;color:#0C2B2D;">' . h($t) . '</h1>'; }
function mail_h2(string $t): string { return '<h2 style="margin:26px 0 8px;font:600 16px/1.3 Arial,Helvetica,sans-serif;color:#0C2B2D;">' . h($t) . '</h2>'; }
function mail_p(string $html, string $extra = ''): string { return '<p style="margin:0 0 14px;' . $extra . '">' . $html . '</p>'; }

$zeit   = date('d.m.Y, H:i');
$felder = array_values(array_filter([
    ['Name', $name], ['Betrieb', $betrieb], ['E-Mail', $email], ['Telefon', $telefon], ['Bestehende Website', $webseite],
    ['Interesse', $interesse], ['Wunschtermin', $termin], ['Gutschein', $gutschein],
], fn($f) => $f[1] !== ''));
$fussLinks = '<a href="https://' . $webAdr . '/" style="color:#1D5C58;">' . $webAdr . '</a>';

/* Anfrage an uns: Text */
$body = "Neue Anfrage über $webAdr" . ($seite !== '' ? " (Seite: $seite)" : '') . "\n\n";
foreach ($felder as [$k, $v]) $body .= str_pad($k . ':', 20) . $v . "\n";
$body .= "\nNachricht:\n" . ($nachricht !== '' ? $nachricht : '(keine Nachricht)') . "\n\nZeit: $zeit\n";
/* Anfrage an uns: HTML */
$meta = h($zeit) . ($seite !== '' ? ' &middot; Seite: ' . h($seite) : '') . ($interesse !== '' ? ' &middot; ' . h($interesse) : '');
$knoepfe = mail_knopf('mailto:' . $email . '?subject=' . rawurlencode('Re: Ihre Anfrage bei ' . $firma), 'Per E-Mail antworten')
         . ($telefon !== '' ? mail_knopf('tel:' . preg_replace('/[^\d+]/', '', $telefon), 'Anrufen', false) : '');
$htmlUns = mail_rahmen(
    'Neue Anfrage von ' . $name . ($betrieb !== '' ? ', ' . $betrieb : '') . '.',
    mail_h1('Neue Anfrage über die Website.')
    . mail_p('<span style="color:#5B6066;font-size:14px;">' . $meta . '</span>')
    . mail_tabelle($felder)
    . mail_h2('Nachricht.')
    . mail_box($nachricht !== '' ? $nachricht : '(keine Nachricht)')
    . '<div style="margin-top:24px;">' . $knoepfe . '</div>',
    'Gesendet über das Kontaktformular auf ' . $fussLinks . '. Eine Antwort auf diese Mail geht direkt an den Absender.'
);

/* Danke-Mail an den Absender: Text */
$anrede   = 'Guten Tag ' . $name . ',';
$rueckweg = $telefon !== '' ? 'per E-Mail oder telefonisch unter ' . $telefon : 'per E-Mail';
$schritte = [
    'Ich melde mich mit einem Terminvorschlag für das kostenlose Erstgespräch, online oder telefonisch.',
    'Im Gespräch klären wir in rund 20 Minuten, was Ihr Auftritt bringen soll und was es kostet.',
    'Sie bekommen einen Fixpreis vorab. Erst wenn Sie Ja sagen, geht es los.',
];
$textDanke = "$anrede\n\ndanke für Ihre Nachricht über $webAdr. Sie ist bei mir angekommen. Ich sehe mir Ihre Angaben"
    . ($webseite !== '' ? ' und Ihre bestehende Website' : '') . " an und melde mich rasch persönlich bei Ihnen, $rueckweg.\n"
    . ($gutschein !== '' ? "\nIhr Gutschein-Code $gutschein ist vorgemerkt: eine Stunde KI-Beratung, kostenlos und unverbindlich.\n" : '')
    . ($termin !== '' ? "\nIhren Wunschtermin habe ich notiert: $termin\n" : '')
    . "\nSo geht es weiter.\n";
foreach ($schritte as $i => $s) $textDanke .= ($i + 1) . ". $s\n";
$textDanke .= "\nIhre Angaben.\n";
foreach ($felder as [$k, $v]) $textDanke .= str_pad($k . ':', 20) . $v . "\n";
if ($nachricht !== '') $textDanke .= "\nIhre Nachricht:\n$nachricht\n";
$textDanke .= "\nHaben Sie noch etwas vergessen? Antworten Sie einfach auf diese Mail.\n\nBis bald,\n$person\n$firma, $ort\n$antwortAdresse\nhttps://$webAdr/\n\n"
    . "Sie bekommen diese Mail, weil über $webAdr eine Anfrage mit Ihrer Adresse gesendet wurde. Waren Sie das nicht, antworten Sie kurz, dann löschen wir die Angaben. "
    . "$firma ist eine Marke der Bakershill Group. Impressum: https://$webAdr/impressum.html";
/* Danke-Mail: HTML */
$liste = '';
foreach ($schritte as $s) $liste .= '<li style="margin:0 0 8px;">' . h($s) . '</li>';
$htmlDanke = mail_rahmen(
    'Ihre Anfrage ist angekommen, ' . $person . ' meldet sich rasch.',
    mail_h1('Danke für Ihre Anfrage.')
    . mail_p(h($anrede))
    . mail_p('danke für Ihre Nachricht über ' . $fussLinks . '. Sie ist bei mir angekommen. Ich sehe mir Ihre Angaben'
        . ($webseite !== '' ? ' und Ihre bestehende Website' : '') . ' an und melde mich rasch persönlich bei Ihnen, ' . h($rueckweg) . '.')
    . ($gutschein !== '' ? mail_p('<b>Ihr Gutschein-Code ' . h($gutschein) . ' ist vorgemerkt:</b> eine Stunde KI-Beratung, kostenlos und unverbindlich.',
        'background:#E6F0EE;border-radius:12px;padding:12px 16px;') : '')
    . ($termin !== '' ? mail_p('Ihren Wunschtermin habe ich notiert: <b>' . h($termin) . '</b>') : '')
    . mail_h2('So geht es weiter.')
    . '<ol style="margin:0 0 6px;padding-left:22px;">' . $liste . '</ol>'
    . mail_h2('Ihre Angaben.')
    . mail_tabelle($felder)
    . ($nachricht !== '' ? '<div style="height:12px;"></div>' . mail_box($nachricht) : '')
    . mail_p('Haben Sie noch etwas vergessen? Antworten Sie einfach auf diese Mail.', 'margin-top:18px;')
    . '<p style="margin:24px 0 0;">Bis bald,<br><b>' . h($person) . '</b><br><span style="color:#5B6066;">' . h($firma) . ', ' . h($ort) . '<br>'
    . '<a href="mailto:' . h($antwortAdresse) . '" style="color:#1D5C58;">' . h($antwortAdresse) . '</a> &middot; ' . $fussLinks . '</span></p>',
    'Sie bekommen diese Mail, weil über ' . h($webAdr) . ' eine Anfrage mit Ihrer Adresse gesendet wurde. Waren Sie das nicht, antworten Sie kurz, dann löschen wir die Angaben.<br>'
    . h($firma) . ' ist eine Marke der Bakershill Group. <a href="https://' . $webAdr . '/impressum.html" style="color:#1D5C58;">Impressum</a> &middot; '
    . '<a href="https://' . $webAdr . '/datenschutz.html" style="color:#1D5C58;">Datenschutz</a>'
);

$betreff .= ($seite !== '' ? ' (' . $seite . ')' : '') . ': ' . $name;
$subject = '=?UTF-8?B?' . base64_encode($betreff) . '?=';
$replyTo = $email !== '' ? "Reply-To: $email\r\n" : '';

$ok = false; $fehler = ''; $protokoll = [];

/* 1. SMTP mit eigenem Postfach (mail-config.php liegt nur auf dem Webspace) */
$cfgDatei = __DIR__ . '/mail-config.php';
$cfg = is_file($cfgDatei) ? (include $cfgDatei) : null;
if (is_array($cfg) && !empty($cfg['user']) && !empty($cfg['pass'])) {
    require_once __DIR__ . '/smtp.php';
    [$ok, $info] = smtp_senden($cfg, $empfaenger, $betreff, $body, $email, $firma . ' Website', $htmlUns);
    $protokoll[] = 'SMTP: ' . ($ok ? 'ok' : $info);
    @file_put_contents($log, date('c') . ' SMTP (' . $cfg['user'] . '): ' . ($ok ? 'ok' : 'FEHLER ' . $info) . "\n", FILE_APPEND | LOCK_EX);
    /* Danke-Mail an den Absender, nur wenn die Anfrage bei uns angekommen ist; ein Fehler hier ändert die Antwort nicht */
    if ($ok && $email !== '') {
        [$ok2, $info2] = smtp_senden($cfg, $email, $betreffDanke, $textDanke, $antwortAdresse, $person . ', ' . $firma, $htmlDanke, ['Auto-Submitted: auto-replied']);
        @file_put_contents($log, date('c') . ' Danke-Mail: ' . ($ok2 ? 'ok' : 'FEHLER ' . $info2) . "\n", FILE_APPEND | LOCK_EX);
    }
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

if ($ok) antwort(true, 'Danke, Ihre Anfrage ist angekommen. Eine Bestätigung ist unterwegs an ' . $email . '.');
antwort(false, 'Senden fehlgeschlagen. Bitte schreiben Sie an cb@bakershill.group oder nutzen Sie den Knopf darunter.',
        ['fallback' => true, 'detail' => mb_substr(implode(' | ', $protokoll), 0, 600)]);
