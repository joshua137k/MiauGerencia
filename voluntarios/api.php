<?php
ini_set('display_errors', 0); 
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

include '../connection.php'; 

if (!isset($_SESSION['permissoes']['voluntarios']) || $_SESSION['permissoes']['voluntarios'] != 1) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Acesso negado']);
    exit;
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$action = $_GET['action'] ?? '';
$response = ['status' => 'error', 'message' => 'Erro desconhecido'];

try {
    switch ($action) {
        
        case 'list':
            $search = $_GET['search'] ?? '';
            $estado = $_GET['estado'] ?? '';
            $chave_filtro = $_GET['chave_acesso'] ?? '';
            $page   = intval($_GET['page'] ?? 1);
            $limit  = 10;
            $offset = ($page - 1) * $limit;

            $sort  = $_GET['sort'] ?? 'p.nome_completo';
            $order = (strtoupper($_GET['order'] ?? 'ASC') === 'DESC') ? 'DESC' : 'ASC';

            $allowedSort = [
                'nome_completo' => 'p.nome_completo',
                'telemovel'     => 'p.telemovel',
                'email'         => 'p.email',
                'estado'        => 'v.estado',
                'data_inicio'   => 'v.data_inicio',
                'chave_acesso'  => 'v.chave_acesso'
            ];
            $orderBy = $allowedSort[$_GET['sort'] ?? ''] ?? 'p.nome_completo';

            $where = ["p.e_voluntario = 1"];
            $params = [];
            $types = "";

            if (!empty($search)) {
                $where[] = "(p.nome_completo LIKE ? OR p.email LIKE ? OR p.telemovel LIKE ?)";
                $v = "%$search%";
                array_push($params, $v, $v, $v);
                $types .= "sss";
            }

            if (!empty($estado)) {
                $where[] = "v.estado = ?";
                $params[] = $estado;
                $types .= "s";
            }

            if ($chave_filtro !== '') {
                $where[] = "v.chave_acesso = ?";
                $params[] = intval($chave_filtro);
                $types .= "i";
            }

            $whereSql = "WHERE " . implode(" AND ", $where);

            $stmtCount = $mysqli->prepare("SELECT COUNT(*) as total FROM pessoas p JOIN voluntarios_detalhes v ON p.id = v.pessoa_id $whereSql");
            if (!empty($params)) $stmtCount->bind_param($types, ...$params);
            $stmtCount->execute();
            $totalItems = $stmtCount->get_result()->fetch_assoc()['total'];

            $sql = "SELECT p.id, p.nome_completo, p.email, p.telemovel, v.funcao, v.estado, v.data_inicio, v.chave_acesso 
                    FROM pessoas p 
                    JOIN voluntarios_detalhes v ON p.id = v.pessoa_id 
                    $whereSql 
                    ORDER BY $orderBy $order 
                    LIMIT ? OFFSET ?";
            
            $stmt = $mysqli->prepare($sql);
            $finalTypes = $types . "ii";
            $finalParams = array_merge($params, [$limit, $offset]);
            $stmt->bind_param($finalTypes, ...$finalParams);
            $stmt->execute();
            
            $response = [
                'items' => $stmt->get_result()->fetch_all(MYSQLI_ASSOC),
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page
            ];
            break;

        case 'get':
            $id = intval($_GET['id']);
            $sql = "SELECT p.*, v.funcao, v.estado, v.data_inicio, v.chave_acesso 
                    FROM pessoas p 
                    JOIN voluntarios_detalhes v ON p.id = v.pessoa_id 
                    WHERE p.id = ?";
            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $res = $stmt->get_result()->fetch_assoc();
            $response = $res ? $res : ['status' => 'error', 'message' => 'Não encontrado'];
            break;

        case 'save':
            $pessoa_id = intval($_POST['id'] ?? 0);
            $nome      = $_POST['nome_completo'];
            $email     = $_POST['email'];
            $tel       = $_POST['telemovel'];
            $funcao    = $_POST['funcao'];
            $estado    = $_POST['estado'];
            $data_ini  = $_POST['data_inicio'];
            $chave     = ($_POST['chave_acesso'] === '1' || $_POST['chave_acesso'] === 'Sim') ? 1 : 0;

            $is_update = ($pessoa_id > 0);
            $dadosAntigosPessoa = null;
            $dadosAntigosVol = null;

            if ($is_update) {
                $dadosAntigosPessoa = $mysqli->query("SELECT * FROM pessoas WHERE id = $pessoa_id")->fetch_assoc();
                $dadosAntigosVol = $mysqli->query("SELECT * FROM voluntarios_detalhes WHERE pessoa_id = $pessoa_id")->fetch_assoc();
            }

            $mysqli->begin_transaction();

            if ($is_update) {
                $stmt = $mysqli->prepare("UPDATE pessoas SET nome_completo=?, email=?, telemovel=?, e_voluntario=1 WHERE id=?");
                $stmt->bind_param("sssi", $nome, $email, $tel, $pessoa_id);
            } else {
                $stmt = $mysqli->prepare("INSERT INTO pessoas (nome_completo, email, telemovel, e_voluntario) VALUES (?, ?, ?, 1)");
                $stmt->bind_param("sss", $nome, $email, $tel);
            }
            $stmt->execute();
            if (!$is_update) $pessoa_id = $mysqli->insert_id;

            $stmtVol = $mysqli->prepare("INSERT INTO voluntarios_detalhes (pessoa_id, funcao, estado, data_inicio, chave_acesso) 
                                         VALUES (?, ?, ?, ?, ?) 
                                         ON DUPLICATE KEY UPDATE funcao=?, estado=?, data_inicio=?, chave_acesso=?");
            $stmtVol->bind_param("isssisssi", $pessoa_id, $funcao, $estado, $data_ini, $chave, $funcao, $estado, $data_ini, $chave);
            $stmtVol->execute();

            $mysqli->commit();

            if ($is_update) {
                $camposPessoa = ['nome_completo' => $nome, 'email' => $email, 'telemovel' => $tel];
                foreach ($camposPessoa as $campo => $novo) {
                    $antigo = $dadosAntigosPessoa[$campo] ?? null;
                    if ((string)$antigo !== (string)$novo) {
                        $antigo_log = empty($antigo) ? '(vazio)' : $antigo;
                        $novo_log = empty($novo) ? '(vazio)' : $novo;
                        registrarLog($mysqli, 'Voluntários', 'UPDATE', $pessoa_id, $nome, ucfirst(str_replace('_', ' ', $campo)), $antigo_log, $novo_log);
                    }
                }
                
                $camposVol = ['funcao' => $funcao, 'estado' => $estado, 'data_inicio' => $data_ini, 'chave_acesso' => $chave];
                foreach ($camposVol as $campo => $novo) {
                    $antigo = $dadosAntigosVol[$campo] ?? null;
                    if ($campo === 'chave_acesso') {
                        $novo = intval($novo);
                        $antigo = intval($antigo);
                    }
                    if ((string)$antigo !== (string)$novo) {
                        $antigo_log = (empty($antigo) && $antigo !== 0) ? '(vazio)' : $antigo;
                        $novo_log = (empty($novo) && $novo !== 0) ? '(vazio)' : $novo;
                        registrarLog($mysqli, 'Voluntários', 'UPDATE', $pessoa_id, $nome, ucfirst(str_replace('_', ' ', $campo)), (string)$antigo_log, (string)$novo_log);
                    }
                }
            } else {
                registrarLog($mysqli, 'Voluntários', 'INSERT', $pessoa_id, $nome, 'Novo Voluntário', null, "Função: $funcao");
            }

            $response = ['status' => 'success'];
            break;

        case 'delete':
            $id = intval($_GET['id']);

            $res = $mysqli->query("SELECT nome_completo FROM pessoas WHERE id = $id");
            $nome_pessoa = $res->fetch_assoc()['nome_completo'] ?? 'Desconhecido';

            $mysqli->begin_transaction();
            
            $mysqli->query("DELETE FROM voluntarios_detalhes WHERE pessoa_id = $id");
            $mysqli->query("UPDATE pessoas SET e_voluntario = 0 WHERE id = $id");
            
            $mysqli->commit();

            registrarLog($mysqli, 'Voluntários', 'DELETE', $id, $nome_pessoa, 'Vínculo de Voluntário', 'Ativo', 'Removido/Desativado');

            $response = ['status' => 'success'];
            break;
            
        case 'search_pessoas':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $stmt = $mysqli->prepare("SELECT id, nome_completo, email, telemovel FROM pessoas WHERE nome_completo LIKE ? LIMIT 5");
            $stmt->bind_param("s", $q);
            $stmt->execute();
            $response = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
            break;
    }
} catch (Exception $e) {
    if (isset($mysqli)) $mysqli->rollback();
    $response = ['status' => 'error', 'message' => $e->getMessage()];
}

echo json_encode($response);