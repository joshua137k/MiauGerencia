<?php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

$host = 'mariadb';
$user = 'root';
$pass = 'pass';
$dbName = 'miau2';


$mysqli = new mysqli($host, $user, $pass, $dbName);
if ($mysqli->connect_error) {
    die("Falha na conexão: " . $mysqli->connect_error);
}

$mysqli->set_charset('utf8');

$urlAtual = $_SERVER['PHP_SELF'];

if (strpos($urlAtual, '/login/') === false && !isset($_SESSION['usuario_id'])) {
    http_response_code(401);
    header('Content-Type: application/json');
    echo json_encode([
        'status' => 'error', 
        'message' => 'Sessão expirada ou não autorizada.',
        'auth_required' => true
    ]);
    exit; 
}


function registrarLog($mysqli, $modulo, $acao, $entidade_id, $entidade_nome, $campo, $antigo, $novo) {
    $usuario_nome = $_SESSION['usuario_nome'] ?? "Sistema"; 
    $usuario_id = $_SESSION['usuario_id'] ?? 0;

    $stmt = $mysqli->prepare("INSERT INTO auditoria (usuario_id, usuario_nome, modulo, acao, entidade_id, entidade_nome, campo, valor_antigo, valor_novo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("isssissss", $usuario_id, $usuario_nome, $modulo, $acao, $entidade_id, $entidade_nome, $campo, $antigo, $novo);
    $stmt->execute();
}

?>

