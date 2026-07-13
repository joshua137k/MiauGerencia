<?php
ini_set('display_errors', 0); 
error_reporting(E_ALL);

include '../connection.php';

header('Content-Type: application/json');

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}



if (!isset($_SESSION['permissoes']['config']) || $_SESSION['permissoes']['config'] != 1) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Acesso negado']);
    exit;
}


$action = $_GET['action'] ?? '';
$response = [];

try {
    if ($action === 'list_users') {
        $sql = "SELECT u.id, p.nome_completo as nome, p.foto, u.permissoes 
                FROM utilizadores u 
                JOIN pessoas p ON u.pessoa_id = p.id";
        
        $res = $mysqli->query($sql);
        
        if (!$res) {
            throw new Exception("Erro na base de dados: " . $mysqli->error);
        }

        $users = $res->fetch_all(MYSQLI_ASSOC);
        
        foreach ($users as &$u) {
            $u['permissoes'] = json_decode($u['permissoes'] ?? '', true) ?: new stdClass();
        }
        echo json_encode($users);
        exit;
    }

    if ($action === 'update_perms') {
        if (!isset($_POST['id'])) throw new Exception("ID do utilizador não fornecido.");

        $id = intval($_POST['id']);
        $perms_para_salvar = $_POST;
        unset($perms_para_salvar['id']);
        
        $json_string = json_encode($perms_para_salvar);

        $stmt = $mysqli->prepare("UPDATE utilizadores SET permissoes = ? WHERE id = ?");
        $stmt->bind_param("si", $json_string, $id);
        
        if($stmt->execute()) {
            $resNome = $mysqli->query("SELECT nome_completo FROM pessoas JOIN utilizadores ON pessoas.id = utilizadores.pessoa_id WHERE utilizadores.id = $id");
            $nomeAlvo = $resNome->fetch_assoc()['nome_completo'];
            
            registrarLog($mysqli, 'Configurações', 'UPDATE', $id, $nomeAlvo, 'Permissões de Acesso', 'Anterior', $json_string);
            echo json_encode(['status' => 'success']);
        } else {
            throw new Exception("Erro ao atualizar: " . $stmt->error);
        }
        exit;
    }

    if ($action === 'search_pessoas') {
        $q = "%" . ($_GET['q'] ?? '') . "%";
        $stmt = $mysqli->prepare("SELECT id, nome_completo as nome, email FROM pessoas WHERE nome_completo LIKE ? LIMIT 10");
        $stmt->bind_param("s", $q);
        $stmt->execute();
        echo json_encode($stmt->get_result()->fetch_all(MYSQLI_ASSOC));
        exit;
    }

    if ($action === 'add_gestor') {
        $pessoa_id = intval($_POST['pessoa_id'] ?? 0);
        $password = $_POST['password'] ?? '';
        
        if ($pessoa_id == 0 || empty($password)) {
            throw new Exception("Pessoa e password são obrigatórios.");
        }
        
        $res = $mysqli->query("SELECT email, nome_completo FROM pessoas WHERE id = $pessoa_id");
        $pessoa = $res->fetch_assoc();
        
        if (!$pessoa || empty($pessoa['email'])) {
            throw new Exception("A pessoa selecionada não tem um e-mail registado. Vá à ficha da pessoa e adicione um e-mail primeiro.");
        }
        
        $email = $pessoa['email'];
        $hash = password_hash($password, PASSWORD_DEFAULT);
        
        $check = $mysqli->query("SELECT id FROM utilizadores WHERE pessoa_id = $pessoa_id OR email = '$email'");
        if ($check->num_rows > 0) {
            throw new Exception("Esta pessoa ou e-mail já tem uma conta de utilizador.");
        }
        
        $stmt = $mysqli->prepare("INSERT INTO utilizadores (pessoa_id, email, password, permissoes) VALUES (?, ?, ?, '{}')");
        $stmt->bind_param("iss", $pessoa_id, $email, $hash);
        
        if ($stmt->execute()) {
            registrarLog($mysqli, 'Configurações', 'INSERT', $mysqli->insert_id, $pessoa['nome_completo'], 'Novo Gestor', null, 'Adicionado ao sistema');
            echo json_encode(['status' => 'success']);
        } else {
            throw new Exception("Erro ao criar gestor: " . $stmt->error);
        }
        exit;
    }

    if ($action === 'list_options') {
        $res = $mysqli->query("SELECT * FROM opcoes_sistema ORDER BY grupo, valor ASC");
        $opcoes = $res->fetch_all(MYSQLI_ASSOC);
        
        $resultado = [];
        foreach ($opcoes as $op) {
            $resultado[$op['grupo']][] = $op;
        }
        echo json_encode($resultado);
        exit;
    }

    if ($action === 'add_option') {
        $grupo = $_POST['grupo'] ?? '';
        $valor = trim($_POST['valor'] ?? '');

        if (empty($grupo) || empty($valor)) throw new Exception("Preencha o valor da opção.");

        $stmt = $mysqli->prepare("INSERT INTO opcoes_sistema (grupo, valor) VALUES (?, ?)");
        $stmt->bind_param("ss", $grupo, $valor);
        
        if ($stmt->execute()) {
            registrarLog($mysqli, 'Configurações', 'INSERT', $mysqli->insert_id, $grupo, 'Nova Opção de Menu', null, $valor);
            echo json_encode(['status' => 'success']);
        } else {
            if ($mysqli->errno === 1062) {
                throw new Exception("Essa opção já existe nesta lista.");
            }
            throw new Exception("Erro ao guardar: " . $stmt->error);
        }
        exit;
    }

    if ($action === 'delete_option') {
        $id = intval($_GET['id']);
        
        $res = $mysqli->query("SELECT grupo, valor FROM opcoes_sistema WHERE id = $id");
        $op = $res->fetch_assoc();

        if ($op) {
            $mysqli->query("DELETE FROM opcoes_sistema WHERE id = $id");
            registrarLog($mysqli, 'Configurações', 'DELETE', $id, $op['grupo'], 'Opção de Menu', $op['valor'], 'Removido');
            echo json_encode(['status' => 'success']);
        } else {
            throw new Exception("Opção não encontrada.");
        }
        exit;
    }

    if ($action === 'get_options') {
        $grupo = $_GET['grupo'] ?? '';
        $stmt = $mysqli->prepare("SELECT valor as label, valor as 'value' FROM opcoes_sistema WHERE grupo = ? ORDER BY valor ASC");
        $stmt->bind_param("s", $grupo);
        $stmt->execute();
        echo json_encode($stmt->get_result()->fetch_all(MYSQLI_ASSOC));
        exit;
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
    exit;
}