<?php
declare(strict_types=1);
/* Kleiner SMTP-Versand ohne Fremdbibliothek, für IONOS (smtp.ionos.de, Port 465 SSL oder 587 STARTTLS, AUTH LOGIN).
   Einstellungen kommen aus mail-config.php (siehe mail-config.example.php). Fehlertexte enthalten nie Zugangsdaten. */

function smtp_senden(array $cfg, string $an, string $betreff, string $text, string $antwortAn = '', string $anzeigename = 'Bakershill Marketing Website', string $html = '', array $extraKopf = []): array
{
    $host   = (string)($cfg['host'] ?? 'smtp.ionos.de');
    $port   = (int)($cfg['port'] ?? 465);
    $secure = (string)($cfg['secure'] ?? ($port === 465 ? 'ssl' : 'tls')); // ssl | tls | none (none nur für lokale Tests)
    $user   = (string)($cfg['user'] ?? '');
    $pass   = (string)($cfg['pass'] ?? '');
    $von    = (string)($cfg['from'] ?? $user);
    if ($user === '' || $pass === '') return [false, 'Keine Zugangsdaten hinterlegt.'];

    $ctx  = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'peer_name' => $host, 'SNI_enabled' => true]]);
    $ziel = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $fp   = @stream_socket_client($ziel, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) return [false, "Keine Verbindung zu $host:$port ($errstr)."];
    stream_set_timeout($fp, 20);

    $lesen = static function () use ($fp): string {
        $antwort = '';
        while (($zeile = fgets($fp, 1024)) !== false) {
            $antwort .= $zeile;
            if (strlen($zeile) < 4 || $zeile[3] === ' ') break;
        }
        return $antwort;
    };
    /* $name steht im Fehlertext, nie die gesendete Zeile (die kann das Passwort enthalten) */
    $senden = static function (string $zeile, array $erwartet, string $name) use ($fp, $lesen): string {
        fwrite($fp, $zeile . "\r\n");
        $r = $lesen();
        if (!in_array((int)substr($r, 0, 3), $erwartet, true)) {
            throw new RuntimeException($name . ': ' . (trim((string)preg_replace('/\s+/', ' ', $r)) ?: 'keine Antwort vom Server'));
        }
        return $r;
    };
    $ehloName = preg_replace('/[^A-Za-z0-9.-]/', '', (string)($_SERVER['SERVER_NAME'] ?? '')) ?: 'localhost';

    try {
        $gruss = $lesen();
        if ((int)substr($gruss, 0, 3) !== 220) throw new RuntimeException('Begrüßung: ' . (trim($gruss) ?: 'keine Antwort vom Server'));
        $senden('EHLO ' . $ehloName, [250], 'EHLO');
        if ($secure === 'tls') {
            $senden('STARTTLS', [220], 'STARTTLS');
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new RuntimeException('STARTTLS: Verschlüsselung fehlgeschlagen.');
            $senden('EHLO ' . $ehloName, [250], 'EHLO');
        }
        $senden('AUTH LOGIN', [334], 'AUTH');
        $senden(base64_encode($user), [334], 'Benutzername');
        $senden(base64_encode($pass), [235], 'Anmeldung'); // 535 = Benutzername oder Passwort falsch
        $senden('MAIL FROM:<' . $von . '>', [250], 'MAIL FROM');
        $senden('RCPT TO:<' . $an . '>', [250, 251], 'RCPT TO');
        $senden('DATA', [354], 'DATA');

        $domain = str_contains($von, '@') ? substr(strrchr($von, '@'), 1) : $host;
        $kopf = [
            'Date: ' . date(DATE_RFC2822),
            'From: ' . smtp_kodiert($anzeigename) . ' <' . $von . '>',
            'To: <' . $an . '>',
            'Subject: ' . smtp_kodiert($betreff),
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . $domain . '>',
            'MIME-Version: 1.0',
            'X-Mailer: marketing.bakershill.group Kontaktformular',
        ];
        if ($antwortAn !== '' && filter_var($antwortAn, FILTER_VALIDATE_EMAIL)) $kopf[] = 'Reply-To: <' . $antwortAn . '>';
        foreach ($extraKopf as $z) if (preg_match('/^[A-Za-z-]+: [^\r\n]+$/', $z)) $kopf[] = $z;
        /* Text immer, HTML optional als multipart/alternative; beides quoted-printable */
        $qp = static fn(string $s): string => quoted_printable_encode(str_replace(["\r\n", "\r"], "\n", $s));
        if ($html === '') {
            $kopf[] = 'Content-Type: text/plain; charset=UTF-8';
            $kopf[] = 'Content-Transfer-Encoding: quoted-printable';
            $rumpf = $qp($text);
        } else {
            $grenze = 'bk_' . bin2hex(random_bytes(10));
            $kopf[] = 'Content-Type: multipart/alternative; boundary="' . $grenze . '"';
            $rumpf = "--$grenze\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n" . $qp($text)
                   . "\r\n--$grenze\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: quoted-printable\r\n\r\n" . $qp($html)
                   . "\r\n--$grenze--";
        }
        $inhalt = implode("\r\n", $kopf) . "\r\n\r\n" . $rumpf;
        $inhalt = str_replace("\n", "\r\n", str_replace("\r\n", "\n", $inhalt));
        $inhalt = (string)preg_replace('/^\./m', '..', $inhalt); // Punkt-Verdopplung laut SMTP
        fwrite($fp, $inhalt . "\r\n.\r\n");
        $r = $lesen();
        if ((int)substr($r, 0, 3) !== 250) throw new RuntimeException('Übergabe: ' . (trim($r) ?: 'keine Antwort vom Server'));
        fwrite($fp, "QUIT\r\n");
        fclose($fp);
        return [true, trim($r)];
    } catch (RuntimeException $e) {
        @fwrite($fp, "QUIT\r\n");
        @fclose($fp);
        return [false, $e->getMessage()];
    }
}

function smtp_kodiert(string $s): string
{
    return preg_match('/[^\x20-\x7E]/', $s) ? '=?UTF-8?B?' . base64_encode($s) . '?=' : $s;
}
