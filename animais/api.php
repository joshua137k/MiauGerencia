<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

include '../connection.php';

if (!isset($_SESSION['permissoes']['animais']) || $_SESSION['permissoes']['animais'] != 1) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Acesso negado']);
    exit;
}


mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$action = $_GET['action'] ?? '';
$response = ['status' => 'error', 'message' => 'Ação inválida'];

try {
    switch ($action) {
        case 'search_pessoas':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $sql = "SELECT id, nome_completo as nome FROM pessoas WHERE nome_completo LIKE ? LIMIT 10";
            
            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param("s", $q);
            $stmt->execute();
            
            $result = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
            echo json_encode($result);
            exit;
            
        case 'list':
            $search = $_GET['search'] ?? '';
            $searchField = $_GET['searchField'] ?? 'all'; 
            $especie = $_GET['especie'] ?? '';
            $genero  = $_GET['genero'] ?? ''; 
            $sort    = $_GET['sort'] ?? 'id';
            $order   = $_GET['order'] ?? 'DESC';
            $page    = intval($_GET['page'] ?? 1);
            $limit   = 10; 
            $offset  = ($page - 1) * $limit;

            $allowedSort = ['id', 'nome', 'genero', 'chip', 'data_entrada'];
            if (!in_array($sort, $allowedSort)) $sort = 'id';
            $order = (strtoupper($order) === 'DESC') ? 'DESC' : 'ASC';

            $where = [];
            $params = [];
            $types = "";

            if (!empty($search)) {
                if ($searchField === 'all') {
                    $where[] = "(nome LIKE ? OR chip LIKE ? OR raca LIKE ?)";
                    $searchVal = "%$search%";
                    $params = array_merge($params, [$searchVal, $searchVal, $searchVal]);
                    $types .= "sss";
                } else {
                    $where[] = "$searchField LIKE ?";
                    $params[] = "%$search%";
                    $types .= "s";
                }
            }
            if (!empty($especie)) {
                $where[] = "especie = ?";
                $params[] = $especie;
                $types .= "s";
            }
            if (!empty($genero)) {
                $where[] = "genero = ?";
                $params[] = $genero;
                $types .= "s";
            }

            $whereSql = !empty($where) ? "WHERE " . implode(" AND ", $where) : "";

            $countQuery = "SELECT COUNT(*) as total FROM animais $whereSql";
            $stmtCount = $mysqli->prepare($countQuery);
            if (!empty($params)) $stmtCount->bind_param($types, ...$params);
            $stmtCount->execute();
            $totalItems = $stmtCount->get_result()->fetch_assoc()['total'];
            $totalPages = ceil($totalItems / $limit);

            $sql = "SELECT * FROM animais $whereSql ORDER BY $sort $order LIMIT ? OFFSET ?";
            $stmt = $mysqli->prepare($sql);
            
            $typesFinal = $types . "ii";
            $paramsFinal = array_merge($params, [$limit, $offset]);
            $stmt->bind_param($typesFinal, ...$paramsFinal);
            
            $stmt->execute();
            $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

            $response = [
                'items' => $items,
                'totalPages' => $totalPages,
                'currentPage' => $page,
                'totalItems' => $totalItems
            ];
            break;

        case 'get':
            $id = intval($_GET['id'] ?? 0);
            $sql = "SELECT a.*, p.nome_completo as nome_adotante 
                    FROM animais a 
                    LEFT JOIN pessoas p ON a.id_adotante = p.id 
                    WHERE a.id = ?";
            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $response = $stmt->get_result()->fetch_assoc() ?: ['status' => 'error', 'message' => 'Não encontrado'];
            break;

        case 'save':
            $id = intval($_POST['id'] ?? 0);

            $adotado = intval($_POST['adotado'] ?? 0);
            if ($adotado === 1) {
                if (empty($_POST['data_adocao']) || empty($_POST['id_adotante'])) {
                    echo json_encode(['status' => 'error', 'message' => 'Campos obrigatórios em falta para adoção (Data e Adotante).']);
                    exit; 
                }
            }
            
            $dadosAntigos = null;
            if ($id > 0) {
                $resAntigo = $mysqli->query("SELECT * FROM animais WHERE id = $id");
                $dadosAntigos = $resAntigo->fetch_assoc();
            }
            
            $campos = [
                'nome', 'porte', 'data_nascimento', 'chip', 'data_chip', 
                'modo_entrada', 'raca', 'clinica_responsavel', 
                'localizacao', 'especie', 'esterilizado', 
                'genero', 'cor', 'data_entrada', 'data_esterilizacao', 
                'pelo', 'local_esterilizacao', 
                'adotado', 'id_adotante', 'data_adocao',
                'tem_doenca', 'doenca_nome', 
                'data_obito', 'causa_morte', 'obs_obito', 'estado', 'observacoes'
            ];
            
            $setQuery = [];
            $tipos = "";
            $valores = [];

            foreach ($campos as $campo) {
                $valor = $_POST[$campo] ?? null;
                
                if (strpos($campo, 'data') !== false || $campo == 'vacina' || $campo == 'id_adotante') {
                    $valor = (empty($valor)) ? null : $valor;
                }
                
                $setQuery[] = "`$campo` = ?"; 
                $valores[] = $valor;
                
                if (in_array($campo, ['esterilizado', 'adotado', 'id_adotante'])) {
                    $tipos .= "i";
                } else {
                    $tipos .= "s";
                }
            }

            if ($id > 0) {
                $sql = "UPDATE animais SET " . implode(', ', $setQuery) . " WHERE id = ?";
                $tipos .= "i";
                $valores[] = $id;
            } else {
                $sql = "INSERT INTO animais SET " . implode(', ', $setQuery);
            }

            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param($tipos, ...$valores);
            
            if ($stmt->execute()) {
                $final_id = ($id > 0 ? $id : $mysqli->insert_id);
                $nome = $_POST['nome'] ?? 'Animal';

                if ($id > 0) {
                    foreach ($campos as $campo) {
                        $novo = $_POST[$campo] ?? null;
                        if (strpos($campo, 'data') !== false || $campo == 'id_adotante') {
                            $novo = (empty($novo)) ? null : $novo;
                        }
                        
                        $antigo = $dadosAntigos[$campo] ?? null;
                        if (strpos($campo, 'data') !== false && $antigo === '0000-00-00') {
                            $antigo = null;
                        }

                        // Comparação segura
                        if ((string)$antigo !== (string)$novo) {
                            $antigo_log = (empty($antigo) && $antigo !== '0' && $antigo !== 0) ? '(vazio)' : $antigo;
                            $novo_log = (empty($novo) && $novo !== '0' && $novo !== 0) ? '(vazio)' : $novo;
                            
                            $label = ucfirst(str_replace('_', ' ', $campo));
                            registrarLog($mysqli, 'Animais', 'UPDATE', $final_id, $nome, $label, $antigo_log, $novo_log);
                        }
                    }
                } else {
                    registrarLog($mysqli, 'Animais', 'INSERT', $final_id, $nome, 'Nova Ficha de Animal', null, 'Registo Inicial');
                }
                
                $response = ['status' => 'success', 'id' => $final_id];
            }
            break;

        case 'delete':
            $id = intval($_GET['id'] ?? 0);
            $res = $mysqli->query("SELECT nome FROM animais WHERE id = $id");
            $animal = $res->fetch_assoc();
            $stmt = $mysqli->prepare("DELETE FROM animais WHERE id = ?");
            $stmt->bind_param("i", $id);
            if ($stmt->execute()) {
                registrarLog($mysqli, 'Animais', 'DELETE', $id, $animal['nome'], 'Ficha', 'Registro completo', 'Apagado');
                $response = ['status' => 'success'];
            }
            break;
    }
} catch (Exception $e) {
    $response = ['status' => 'error', 'message' => $e->getMessage()];
}

echo json_encode($response);