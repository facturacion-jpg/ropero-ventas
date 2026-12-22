<?php

declare(strict_types=1);

const CUADERNOS = [
    'compras' => 'Compras',
    'corte' => 'Corte',
    'integracion' => 'Integración',
    'gerencia' => 'Gerencia',
    'diseno-gus' => 'Diseño Gustavo',
    'diseno-samara' => 'Diseño Samara',
    'diseno-yeny' => 'Diseño Yeny',
    'diseno-julitza' => 'Diseño Julitza',
    'diseno-alex' => 'Diseño Alex',
    'analista' => 'Analista',
    'administradora' => 'Estefania (Administradora)',
    'costos' => 'Costos',
];

const CUADERNOS_MAESTROS = ['analista', 'administradora', 'gerencia'];

const ESQUEMAS_FICHAS = [
    'administradora' => [
        'liberado' => ['', 'si', 'no'],
        'compraTela' => 'bool',
        'compraInsumos' => 'bool',
        'fechaEntregaFotos' => 'date',
        'entregaFotosOk' => 'bool',
        'observaciones' => 'textarea',
    ],
    'diseno-samara' => [
        'fechaLiberacion' => 'date',
        'envioFotos' => 'bool',
        'observaciones' => 'textarea',
    ],
    'diseno-gus' => [
        'aprobadoCliente' => ['', 'si', 'no'],
        'liberado' => 'bool',
        'hojasCompras' => ['', 'ok', 'en_proceso', 'pendiente'],
        'fechaLiberacionProcesos' => 'date',
        'observaciones' => 'textarea',
    ],
    'diseno-yeny' => [
        'fechasPrototipos' => 'text',
        'fechaFotos' => 'date',
        'seguimientoSolicitudes' => 'textarea',
        'apuntesTelas' => 'textarea',
        'apuntesInsumos' => 'textarea',
        'observaciones' => 'textarea',
    ],
    'diseno-julitza' => [
        'aprobadoRepetir' => ['', 'aprobado', 'repetir'],
        'fotosConfeccion' => 'bool',
        'fotosCorte' => 'bool',
        'aprobacionTela' => ['', 'si', 'no'],
        'aprobacionInsumos' => ['', 'si', 'no'],
        'aprobacionEstampados' => ['', 'si', 'no', 'no_aplica'],
        'hojasCompras' => ['', 'ok', 'en_proceso', 'pendiente'],
        'observaciones' => 'textarea',
    ],
    'integracion' => [
        'pedidos' => 'textarea',
        'observaciones' => 'textarea',
    ],
    'gerencia' => [
        'quienTieneRef' => 'text',
        'cuandoEntregaPlanta' => 'text',
        'liberacionDesarrolloOk' => 'bool',
        'liberacionDesarrolloNota' => 'text',
        'liberacionTelaOk' => 'bool',
        'liberacionTelaNota' => 'text',
        'fechaCorte' => 'date',
        'fechaProceso' => 'date',
        'integracionOk' => 'bool',
        'integracionNota' => 'text',
        'observaciones' => 'textarea',
        'entregadoPlantaOk' => 'bool',
        'entregadoPlantaNota' => 'text',
    ],
    'compras' => [
        'observaciones' => 'textarea',
    ],
    'corte' => [
        'observaciones' => 'textarea',
    ],
    'diseno-alex' => [
        'observaciones' => 'textarea',
    ],
    'analista' => [
        'observaciones' => 'textarea',
    ],
    'costos' => [
        'observaciones' => 'textarea',
    ],
];

function esFechaValida(string $valor): bool
{
    if ($valor === '') {
        return true;
    }
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $valor, $partes)) {
        return false;
    }
    return checkdate((int) $partes[2], (int) $partes[3], (int) $partes[1]);
}

function fichaDefecto(string $cuaderno): array
{
    $esquema = ESQUEMAS_FICHAS[$cuaderno] ?? ['observaciones' => 'textarea'];
    $ficha = [];
    foreach ($esquema as $campo => $regla) {
        $ficha[$campo] = $regla === 'bool' ? false : '';
    }
    return $ficha;
}

function normalizarFicha(string $cuaderno, mixed $valor): array
{
    $esquema = ESQUEMAS_FICHAS[$cuaderno] ?? ['observaciones' => 'textarea'];
    $ficha = fichaDefecto($cuaderno);
    if (!is_array($valor)) {
        return $ficha;
    }
    if (array_is_list($valor)) {
        $lineas = array_values(array_filter(
            array_map(static fn ($item) => is_string($item) ? trim($item) : '', $valor),
            static fn ($item) => $item !== ''
        ));
        if (array_key_exists('observaciones', $ficha)) {
            $ficha['observaciones'] = implode("\n", $lineas);
        }
        return $ficha;
    }
    foreach ($esquema as $campo => $regla) {
        if (!array_key_exists($campo, $valor)) {
            continue;
        }
        $dato = $valor[$campo];
        if ($regla === 'bool') {
            $ficha[$campo] = !empty($dato);
        } elseif (is_array($regla)) {
            if (is_string($dato) && in_array($dato, $regla, true)) {
                $ficha[$campo] = $dato;
            }
        } elseif ($regla === 'date') {
            $texto = is_string($dato) ? trim($dato) : '';
            $ficha[$campo] = esFechaValida($texto) ? $texto : '';
        } else {
            $ficha[$campo] = is_string($dato) ? trim($dato) : '';
        }
    }
    return $ficha;
}

function validarFicha(string $cuaderno, mixed $valor): ?array
{
    if (!is_array($valor) || array_is_list($valor)) {
        return null;
    }
    $esquema = ESQUEMAS_FICHAS[$cuaderno] ?? null;
    if ($esquema === null) {
        return null;
    }
    $ficha = [];
    foreach ($esquema as $campo => $regla) {
        $dato = $valor[$campo] ?? ($regla === 'bool' ? false : '');
        if ($regla === 'bool') {
            if (!is_bool($dato)) {
                return null;
            }
            $ficha[$campo] = $dato;
        } elseif (is_array($regla)) {
            if (!is_string($dato) || !in_array($dato, $regla, true)) {
                return null;
            }
            $ficha[$campo] = $dato;
        } elseif ($regla === 'date') {
            if (!is_string($dato)) {
                return null;
            }
            $texto = trim($dato);
            if (!esFechaValida($texto)) {
                return null;
            }
            $ficha[$campo] = $texto;
        } else {
            $limite = $regla === 'textarea' ? 10000 : 500;
            if (!is_string($dato) || strlen($dato) > $limite) {
                return null;
            }
            $ficha[$campo] = trim($dato);
        }
    }
    return $ficha;
}

function directorioDatos(): string
{
    $directorio = getenv('CUADERNOS_DATA_DIR');
    return $directorio !== false && $directorio !== ''
        ? $directorio
        : dirname(__DIR__, 4) . DIRECTORY_SEPARATOR . 'ropero_ventas_data';
}

function rutaDentroDe(string $ruta, string $directorio): bool
{
    $ruta = strtolower(rtrim(str_replace('\\', '/', $ruta), '/'));
    $directorio = strtolower(rtrim(str_replace('\\', '/', $directorio), '/'));
    return $ruta === $directorio || str_starts_with($ruta, $directorio . '/');
}

function baseDatos(bool $crear = false): PDO
{
    $directorio = directorioDatos();
    if ($crear && !is_dir($directorio) && !mkdir($directorio, 0700, true)) {
        throw new RuntimeException('No se pudo crear el directorio privado.');
    }
    $real = realpath($directorio);
    if ($real === false) {
        throw new RuntimeException('Los PIN de los cuadernos aún no están configurados.');
    }
    $raicesPublicas = [realpath(dirname(__DIR__, 2)), realpath($_SERVER['DOCUMENT_ROOT'] ?? '')];
    foreach ($raicesPublicas as $raiz) {
        if ($raiz !== false && rutaDentroDe($real, $raiz)) {
            throw new RuntimeException('Los datos de los cuadernos deben estar fuera del directorio público.');
        }
    }
    $archivo = $real . DIRECTORY_SEPARATOR . 'cuadernos.sqlite';
    if (!$crear && !is_file($archivo)) {
        throw new RuntimeException('Los PIN de los cuadernos aún no están configurados.');
    }
    if ($crear && file_exists($archivo)) {
        throw new RuntimeException('Los cuadernos ya están configurados; no se sobrescribirán los datos.');
    }
    $db = new PDO('sqlite:' . $archivo, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $db->exec('PRAGMA busy_timeout = 5000');
    return $db;
}

function leerPin(): string
{
    $linea = fgets(STDIN);
    if ($linea === false) {
        throw new RuntimeException('Configuración cancelada.');
    }
    return trim($linea);
}

function configurar(): void
{
    if (file_exists(directorioDatos() . DIRECTORY_SEPARATOR . 'cuadernos.sqlite')) {
        throw new RuntimeException('Los cuadernos ya están configurados; no se sobrescribirán los datos.');
    }
    $pines = [];
    foreach (CUADERNOS as $id => $nombre) {
        do {
            fwrite(STDOUT, "PIN de $nombre (4 a 12 dígitos): ");
            $pin = leerPin();
            if (!preg_match('/^\d{4,12}$/D', $pin)) {
                fwrite(STDOUT, "El PIN debe contener entre 4 y 12 dígitos.\n");
                continue;
            }
            if (in_array($pin, $pines, true)) {
                fwrite(STDOUT, "Cada cuaderno debe tener un PIN diferente.\n");
                continue;
            }
            fwrite(STDOUT, "Confirma el PIN de $nombre: ");
            $confirmacion = leerPin();
            if ($pin !== $confirmacion) {
                fwrite(STDOUT, "Los PIN no coinciden.\n");
                continue;
            }
            $pines[$id] = $pin;
            break;
        } while (true);
    }

    $db = baseDatos(true);
    $db->beginTransaction();
    $db->exec('CREATE TABLE pines (cuaderno TEXT PRIMARY KEY, hash TEXT NOT NULL)');
    $db->exec('CREATE TABLE notas (cuaderno TEXT NOT NULL, prenda TEXT NOT NULL, contenido TEXT NOT NULL, PRIMARY KEY (cuaderno, prenda))');
    $db->exec('CREATE TABLE intentos (origen TEXT NOT NULL, cuaderno TEXT NOT NULL, instante INTEGER NOT NULL)');
    $db->exec('CREATE INDEX intentos_instante ON intentos (instante)');
    $insertar = $db->prepare('INSERT INTO pines (cuaderno, hash) VALUES (?, ?)');
    foreach ($pines as $id => $pin) {
        $insertar->execute([$id, password_hash($pin, PASSWORD_DEFAULT)]);
    }
    $db->commit();
    fwrite(STDOUT, "Cuadernos configurados. Conserva una copia de seguridad del directorio privado.\n");
}

if (PHP_SAPI === 'cli') {
    if (($argv[1] ?? '') !== 'configurar') {
        fwrite(STDERR, "Uso: php public/api/cuadernos.php configurar\n");
        exit(1);
    }
    try {
        configurar();
    } catch (Throwable $error) {
        fwrite(STDERR, $error->getMessage() . "\n");
        exit(1);
    }
    exit;
}

function responder(int $estado, array $datos): never
{
    http_response_code($estado);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function estadoSesion(): array
{
    $autorizados = array_keys($_SESSION['cuadernos'] ?? []);
    return [
        'ok' => true,
        'autorizados' => $autorizados,
        'master' => !empty($_SESSION['administradora']),
    ];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    responder(405, ['error' => 'Método no permitido.']);
}
if (!preg_match('/^application\/json(?:\s*;|$)/i', $_SERVER['CONTENT_TYPE'] ?? '')) {
    responder(415, ['error' => 'La solicitud debe ser JSON.']);
}
if (($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') {
    responder(403, ['error' => 'Solicitud no permitida.']);
}
$origen = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origen !== '') {
    $esHttps = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    $origenEsperado = ($esHttps ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
    if (!hash_equals($origenEsperado, $origen)) {
        responder(403, ['error' => 'Solicitud no permitida.']);
    }
}
$entrada = file_get_contents('php://input', false, null, 0, 1048577);
if ($entrada === false || strlen($entrada) > 1048576) {
    responder(413, ['error' => 'La solicitud es demasiado grande.']);
}
$datos = json_decode($entrada, true);
if (!is_array($datos) || !isset($datos['action']) || !is_string($datos['action'])) {
    responder(400, ['error' => 'Solicitud inválida.']);
}

session_name('ROPEROCUADERNOS');
ini_set('session.use_strict_mode', '1');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();
if (isset($_SESSION['ultimo_acceso']) && time() - $_SESSION['ultimo_acceso'] > 900) {
    $_SESSION = [];
    session_regenerate_id(true);
}
$_SESSION['ultimo_acceso'] = time();

if ($datos['action'] === 'lock') {
    $_SESSION = [];
    session_regenerate_id(true);
    responder(200, ['ok' => true]);
}
if ($datos['action'] === 'session') {
    responder(200, estadoSesion());
}
if (!in_array($datos['action'], ['unlock', 'read', 'save'], true)) {
    responder(400, ['error' => 'Acción desconocida.']);
}
$cuaderno = $datos['cuaderno'] ?? null;
if (!is_string($cuaderno) || !array_key_exists($cuaderno, CUADERNOS)) {
    responder(400, ['error' => 'Cuaderno inválido.']);
}

try {
    $db = baseDatos();
    if ($datos['action'] === 'unlock') {
        $pin = $datos['pin'] ?? null;
        if (!is_string($pin) || !preg_match('/^\d{4,12}$/D', $pin)) {
            responder(400, ['error' => 'El PIN debe tener entre 4 y 12 dígitos.']);
        }
        $cliente = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
        $ahora = time();
        $db->exec('BEGIN IMMEDIATE');
        $borrar = $db->prepare('DELETE FROM intentos WHERE instante < ?');
        $borrar->execute([$ahora - 900]);
        $contar = $db->prepare('SELECT SUM(CASE WHEN origen = ? THEN 1 ELSE 0 END) AS origen, SUM(CASE WHEN cuaderno = ? THEN 1 ELSE 0 END) AS cuaderno FROM intentos');
        $contar->execute([$cliente, $cuaderno]);
        $intentos = $contar->fetch(PDO::FETCH_ASSOC);
        if ((int) $intentos['origen'] >= 5 || (int) $intentos['cuaderno'] >= 15) {
            $db->exec('COMMIT');
            responder(429, ['error' => 'Demasiados intentos. Inténtalo de nuevo en 15 minutos.']);
        }
        $objetivos = array_values(array_unique([$cuaderno, ...CUADERNOS_MAESTROS]));
        $placeholders = implode(', ', array_fill(0, count($objetivos), '?'));
        $consultar = $db->prepare("SELECT cuaderno, hash FROM pines WHERE cuaderno IN ($placeholders)");
        $consultar->execute($objetivos);
        $hashes = $consultar->fetchAll(PDO::FETCH_KEY_PAIR);
        // Agrega el PIN de Corte a instalaciones existentes sin tocar sus otros PIN ni datos.
        if ($cuaderno === 'corte' && !isset($hashes['corte'])) {
            $hashCorte = password_hash('6574', PASSWORD_DEFAULT);
            $agregarCorte = $db->prepare('INSERT OR IGNORE INTO pines (cuaderno, hash) VALUES (?, ?)');
            $agregarCorte->execute(['corte', $hashCorte]);
            $hashes['corte'] = $hashCorte;
        }
        // Lo mismo para el nuevo cuaderno de Costos (5247).
        if ($cuaderno === 'costos' && !isset($hashes['costos'])) {
            $hashCostos = password_hash('5247', PASSWORD_DEFAULT);
            $agregarCostos = $db->prepare('INSERT OR IGNORE INTO pines (cuaderno, hash) VALUES (?, ?)');
            $agregarCostos->execute(['costos', $hashCostos]);
            $hashes['costos'] = $hashCostos;
        }
        foreach ($objetivos as $objetivo) {
            if (!isset($hashes[$objetivo])) {
                throw new RuntimeException('Los PIN de los cuadernos aún no están configurados.');
            }
        }
        $esPropio = password_verify($pin, $hashes[$cuaderno]);
        $esMaestro = false;
        foreach (CUADERNOS_MAESTROS as $maestro) {
            if (password_verify($pin, $hashes[$maestro])) {
                $esMaestro = true;
                break;
            }
        }
        if (!$esPropio && !$esMaestro) {
            $registrar = $db->prepare('INSERT INTO intentos (origen, cuaderno, instante) VALUES (?, ?, ?)');
            $registrar->execute([$cliente, $cuaderno, $ahora]);
            $db->exec('COMMIT');
            responder(401, ['error' => 'PIN incorrecto.']);
        }
        $limpiar = $db->prepare('DELETE FROM intentos WHERE origen = ? AND cuaderno = ?');
        $limpiar->execute([$cliente, $cuaderno]);
        $db->exec('COMMIT');
        session_regenerate_id(true);
        if ($esMaestro) {
            $_SESSION['administradora'] = true;
            $_SESSION['cuadernos'] = array_fill_keys(array_keys(CUADERNOS), true);
        } else {
            $_SESSION['cuadernos'][$cuaderno] = true;
        }
        responder(200, estadoSesion());
    }

    if (empty($_SESSION['cuadernos'][$cuaderno])) {
        responder(403, ['error' => 'Ingresa el PIN para abrir este cuaderno.']);
    }
    $prenda = $datos['prenda'] ?? null;
    if (!is_string($prenda) || $prenda === '' || strlen($prenda) > 2048) {
        responder(400, ['error' => 'Prenda inválida.']);
    }
    if ($datos['action'] === 'read') {
        $consultar = $db->prepare('SELECT contenido FROM notas WHERE cuaderno = ? AND prenda = ?');
        $consultar->execute([$cuaderno, $prenda]);
        $contenido = $consultar->fetchColumn();
        $decodificado = $contenido === false ? [] : json_decode($contenido, true);
        $ficha = $contenido === false ? fichaDefecto($cuaderno) : normalizarFicha($cuaderno, $decodificado);
        responder(200, ['ok' => true, 'ficha' => $ficha]);
    }
    $ficha = validarFicha($cuaderno, $datos['ficha'] ?? null);
    if ($ficha === null) {
        responder(400, ['error' => 'La ficha del cuaderno no es válida.']);
    }
    $guardar = $db->prepare('INSERT INTO notas (cuaderno, prenda, contenido) VALUES (?, ?, ?) ON CONFLICT (cuaderno, prenda) DO UPDATE SET contenido = excluded.contenido');
    $guardar->execute([$cuaderno, $prenda, json_encode($ficha, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
    responder(200, ['ok' => true]);
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    $mensaje = $error instanceof RuntimeException && !($error instanceof PDOException)
        ? $error->getMessage()
        : 'No se pudo acceder a los cuadernos. Revisa el servicio en el servidor.';
    responder(503, ['error' => $mensaje]);
}
