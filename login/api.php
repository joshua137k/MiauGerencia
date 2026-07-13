<?php
header('Content-Type: application/json');
include '../connection.php'; 

$action = $_GET['action'] ?? '';
$email = $_POST['email'] ?? '';
$pass = $_POST['password'] ?? '';

if ($action === 'login') {
    $stmt = $mysqli->prepare("SELECT u.id, u.password, u.permissoes, p.nome_completo FROM utilizadores u 
                            JOIN pessoas p ON u.pessoa_id = p.id WHERE u.email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();

    if ($user && password_verify($pass, $user['password'])) {
        $_SESSION['usuario_id'] = $user['id'];
        $_SESSION['usuario_nome'] = $user['nome_completo'];
        $_SESSION['permissoes'] = json_decode($user['permissoes'], true) ?: [];
    
        echo json_encode(['status' => 'success']);
    } else {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'E-mail ou Password incorretos.']);
    }
}

if ($action === 'logout') {
    session_start();
    session_unset();
    session_destroy();
    echo json_encode(['status' => 'success']);
    exit;
}
