<?php

// Router for the local PHP development server. Production uses its web server.
$publicPath = dirname(__DIR__).'/public';
$uri = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/');
$file = realpath($publicPath.$uri);
if ($uri !== '/' && $file && str_starts_with($file, realpath($publicPath).DIRECTORY_SEPARATOR) && is_file($file)) {
    return false;
}
require $publicPath.'/index.php';
