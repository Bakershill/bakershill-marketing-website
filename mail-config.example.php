<?php
/* Vorlage. Die echte Datei heißt mail-config.php, liegt nur auf dem Webspace (per .htaccess gesperrt, nicht im Repo)
   und wird von der einmaligen Einrichtungsseite mail-setup.php geschrieben. */
return [
    'host'   => 'smtp.ionos.de',
    'port'   => 465,                                   // 465 = SSL, 587 = STARTTLS
    'secure' => 'ssl',                                 // ssl | tls
    'user'   => 'website@marketing.bakershill.group',  // IONOS-Postfach
    'pass'   => '',                                    // Passwort des Postfachs
    'from'   => 'website@marketing.bakershill.group',  // Absender = Postfach
];
