<?php
// Принимает отзыв (JSON) и дописывает его в feedback/feedback.json.
// Нужен PHP на хостинге. Папка feedback должна быть доступна PHP на запись.
date_default_timezone_set('Asia/Yekaterinburg');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); echo '{"ok":false}'; exit; }

$raw = file_get_contents('php://input', false, null, 0, 20000);
$in  = json_decode($raw, true);

if (!is_array($in) || !empty($in['website'])) {          // website — ловушка для ботов
    http_response_code(400); echo '{"ok":false}'; exit;
}

$clean = function ($v, $max) {
    $v = trim(strip_tags((string)$v));
    return mb_substr($v, 0, $max, 'UTF-8');
};

$name = $clean($in['name'] ?? '', 100);
$text = $clean($in['text'] ?? '', 3000);

if ($name === '' || $text === '') { http_response_code(422); echo '{"ok":false}'; exit; }

$entry = [
    'date'    => date('Y-m-d H:i:s'),
    'name'    => $name,
    'text'    => $text,
    'device'  => $clean($in['device'] ?? '', 40),     // компьютер / телефон
    'page'    => $clean($in['page'] ?? '', 40),
    'version' => $clean($in['version'] ?? '', 100),
    'screen'  => $clean($in['screen'] ?? '', 20),
];

$file = __DIR__ . '/feedback.json';
$fp = fopen($file, 'c+');
if (!$fp || !flock($fp, LOCK_EX)) { http_response_code(500); echo '{"ok":false}'; exit; }

$list = json_decode(stream_get_contents($fp), true);
if (!is_array($list)) $list = [];
$list[] = $entry;

ftruncate($fp, 0);
rewind($fp);
fwrite($fp, json_encode($list, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
fflush($fp);
flock($fp, LOCK_UN);
fclose($fp);

echo '{"ok":true}';
