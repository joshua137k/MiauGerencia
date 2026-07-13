<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
include '../connection.php'; 


if (!isset($_SESSION['permissoes']['padrinhos']) || $_SESSION['permissoes']['padrinhos'] != 1) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Acesso negado']);
    exit;
}


mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$action = $_GET['action'] ?? '';
$response = ['status' => 'error', 'message' => 'Ação inválida'];

try {
    switch ($action) {
        case 'list':
            $search = $_GET['search'] ?? '';
            $tipo_apoio = $_GET['tipo_apoio'] ?? '';
            $page = intval($_GET['page'] ?? 1);
            $limit = intval($_GET['limit'] ?? 10);
            $offset = ($page - 1) * $limit;

            $sort = $_GET['sort'] ?? 'id';
            $order = $_GET['order'] ?? 'DESC';

            $allowedSort = [
                'id'            => 'ap.id',
                'animal_nome'   => 'a.nome',
                'padrinho_nome' => 'p.nome_completo',
                'tipo_apoio'    => 'ap.tipo_apoio',
                'data_inicio'   => 'ap.data_inicio'
            ];

            $orderBy = $allowedSort[$sort] ?? 'ap.id';
            $orderDir = (strtoupper($order) === 'ASC') ? 'ASC' : 'DESC';

            $where = ["1=1"];
            $params = [];
            $types = "";

            if (!empty($search)) {
                $where[] = "(a.nome LIKE ? OR p.nome_completo LIKE ?)";
                $s = "%$search%";
                array_push($params, $s, $s);
                $types .= "ss";
            }

            if (!empty($tipo_apoio)) {
                $where[] = "ap.tipo_apoio = ?";
                $params[] = $tipo_apoio;
                $types .= "s";
            }

            $whereSql = implode(" AND ", $where);

            $stmtCount = $mysqli->prepare("SELECT COUNT(*) as total FROM apadrinhamentos ap JOIN pessoas p ON ap.pessoa_id = p.id JOIN animais a ON ap.animal_id = a.id WHERE $whereSql");
            if (!empty($params)) $stmtCount->bind_param($types, ...$params);
            $stmtCount->execute();
            $totalItems = $stmtCount->get_result()->fetch_assoc()['total'];
            $stmtCount->close(); 

            $sql = "SELECT ap.*, a.nome as animal_nome, p.nome_completo as padrinho_nome, p.telemovel, p.email,
                    (SELECT MAX(data_movimento) FROM balancete WHERE categoria = 'Apadrinhamento' AND pessoa_id = ap.pessoa_id AND animal_id = ap.animal_id) as ultimo_pagamento
                    FROM apadrinhamentos ap
                    JOIN pessoas p ON ap.pessoa_id = p.id
                    JOIN animais a ON ap.animal_id = a.id
                    WHERE $whereSql 
                    ORDER BY $orderBy $orderDir 
                    LIMIT ? OFFSET ?";
            
            $stmt = $mysqli->prepare($sql);
            $finalTypes = $types . "ii";
            $finalParams = array_merge($params, [$limit, $offset]);
            $stmt->bind_param($finalTypes, ...$finalParams);
            $stmt->execute();

            $result = $stmt->get_result();
            $items = $result->fetch_all(MYSQLI_ASSOC);
            $stmt->close(); 

            foreach ($items as &$item) {
                $last_pay = $item['ultimo_pagamento'] ?: $item['data_inicio'];
                if (strtotime($last_pay) < strtotime('-1 month')) {
                    $item['estado_pagamento'] = 'Em atraso';
                } else {
                    $item['estado_pagamento'] = 'Regularizado';
                }
            }
            
            $response = [
                'items' => $items,
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page
            ];
            break;


        case 'get':
            $id = intval($_GET['id']);
            $sql = "SELECT ap.*, p.nome_completo as padrinho_nome, a.nome as animal_nome 
                    FROM apadrinhamentos ap 
                    JOIN pessoas p ON ap.pessoa_id = p.id 
                    JOIN animais a ON ap.animal_id = a.id
                    WHERE ap.id = $id";
            $response = $mysqli->query($sql)->fetch_assoc();
            break;

        case 'list_animals': 
            $res = $mysqli->query("SELECT id, nome FROM animais ORDER BY nome ASC");
            $response = $res->fetch_all(MYSQLI_ASSOC);
            break;

        case 'pay_sponsorship':
            $id_apadrinhamento = intval($_POST['id']);
            $valor = floatval($_POST['valor']);
            $data = $_POST['data'];

            $mysqli->begin_transaction();

            $res = $mysqli->query("SELECT ap.pessoa_id, ap.animal_id, p.nome_completo, a.nome as animal_nome 
                                   FROM apadrinhamentos ap 
                                   JOIN pessoas p ON ap.pessoa_id = p.id 
                                   JOIN animais a ON ap.animal_id = a.id 
                                   WHERE ap.id = $id_apadrinhamento");
            $dados = $res->fetch_assoc();

            $desc = "Apoio de " . $dados['nome_completo'] . " ao animal " . $dados['animal_nome'];
            $stmt = $mysqli->prepare("INSERT INTO balancete (data_movimento, descricao, categoria, tipo, valor, pessoa_id, animal_id) VALUES (?, ?, 'Apadrinhamento', 'Receita', ?, ?, ?)");
            $stmt->bind_param("ssdii", $data, $desc, $valor, $dados['pessoa_id'], $dados['animal_id']);
            $stmt->execute();

            $mysqli->commit();
            registrarLog($mysqli, 'Padrinhos', 'UPDATE', $id_apadrinhamento, $dados['nome_completo'], 'Pagamento Mensal', null, "Enviado $valor € para Balancete");
            
            $response =['status' => 'success'];
            break;

        case 'save':
            $id = intval($_POST['id'] ?? 0);
            $pessoa_id = intval($_POST['pessoa_id'] ?? 0);
            $animal_id = intval($_POST['animal_id'] ?? 0);
            $tipo_apoio = $_POST['tipo_apoio'];
            $data_inicio = $_POST['data_inicio'];
            $valor = floatval($_POST['valor_mensal'] ?? 0);


            $checkSql = "SELECT id FROM apadrinhamentos WHERE pessoa_id = ? AND animal_id = ? AND id != ?";
            $stmtCheck = $mysqli->prepare($checkSql);
            $stmtCheck->bind_param("iii", $pessoa_id, $animal_id, $id);
            $stmtCheck->execute();
            if ($stmtCheck->get_result()->num_rows > 0) {
                echo json_encode(['status' => 'error', 'message' => 'Esta pessoa já possui um apadrinhamento ativo para este animal.']);
                exit;
            }

            $dadosAntigos = null;
            if ($id > 0) {
                $resAntigo = $mysqli->query("SELECT * FROM apadrinhamentos WHERE id = $id");
                $dadosAntigos = $resAntigo->fetch_assoc();
            }

            $mysqli->begin_transaction();

            $mysqli->query("UPDATE pessoas SET e_padrinho = 1 WHERE id = $pessoa_id");

            if ($id > 0) {
                $stmt = $mysqli->prepare("UPDATE apadrinhamentos SET animal_id=?, pessoa_id=?, tipo_apoio=?, data_inicio=?, valor_mensal=? WHERE id=?");
                $stmt->bind_param("iissdi", $animal_id, $pessoa_id, $tipo_apoio, $data_inicio, $valor, $id);
            } else {
                $stmt = $mysqli->prepare("INSERT INTO apadrinhamentos (animal_id, pessoa_id, tipo_apoio, data_inicio, valor_mensal) VALUES (?, ?, ?, ?, ?)");
                $stmt->bind_param("iissd", $animal_id, $pessoa_id, $tipo_apoio, $data_inicio, $valor);
            }
            $stmt->execute();

            $mysqli->commit();

            $p_res = $mysqli->query("SELECT nome_completo FROM pessoas WHERE id = $pessoa_id")->fetch_assoc();
            $a_res = $mysqli->query("SELECT nome FROM animais WHERE id = $animal_id")->fetch_assoc();
            $p_nome = $p_res['nome_completo'] ?? 'Desconhecido';
            $a_nome = $a_res['nome'] ?? 'Animal';

            $final_id = $id > 0 ? $id : $mysqli->insert_id;

            if ($id > 0) {
                $camposParaLog = [
                    'animal_id' => $animal_id, 'pessoa_id' => $pessoa_id, 'tipo_apoio' => $tipo_apoio, 
                    'data_inicio' => $data_inicio, 'valor_mensal' => $valor
                ];
                foreach ($camposParaLog as $campo => $novo) {
                    $antigo = $dadosAntigos[$campo] ?? null;
                    if ($campo == 'valor_mensal') {
                        $novo = floatval($novo);
                        $antigo = floatval($antigo);
                    }
                    
                    if ((string)$antigo !== (string)$novo) {
                        $antigo_log = (empty($antigo) && $antigo !== 0 && $antigo !== 0.0) ? '(vazio)' : $antigo;
                        $novo_log = (empty($novo) && $novo !== 0 && $novo !== 0.0) ? '(vazio)' : $novo;
                        registrarLog($mysqli, 'Padrinhos', 'UPDATE', $final_id, $p_nome, ucfirst(str_replace('_', ' ', $campo)), $antigo_log, $novo_log);
                    }
                }
            } else {
                registrarLog($mysqli, 'Padrinhos', 'INSERT', $final_id, $p_nome, 'Novo Apadrinhamento', null, "Animal: ".$a_nome);
            }

            $response = ['status' => 'success'];
            break;

        case 'search_people':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $res = $mysqli->query("SELECT id, nome_completo as nome FROM pessoas WHERE nome_completo LIKE '$q' LIMIT 10");
            echo json_encode($res->fetch_all(MYSQLI_ASSOC)); exit;

        case 'search_animals':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $res = $mysqli->query("SELECT id, nome FROM animais WHERE nome LIKE '$q' LIMIT 10");
            echo json_encode($res->fetch_all(MYSQLI_ASSOC)); exit;

        case 'delete':
            $id = intval($_GET['id']);
            $res = $mysqli->query("SELECT p.nome_completo, a.nome FROM apadrinhamentos ap JOIN pessoas p ON ap.pessoa_id = p.id JOIN animais a ON ap.animal_id = a.id WHERE ap.id = $id");
            $dados = $res->fetch_assoc();
            $mysqli->query("DELETE FROM apadrinhamentos WHERE id = $id");
            registrarLog($mysqli, 'Padrinhos', 'DELETE', $id, $dados['nome_completo'], 'Vínculo com '.$dados['nome'], 'Ativo', 'Removido');
            $response = ['status' => 'success'];
            break;

        case 'history_payments':
            $id = intval($_GET['id']);
            
            $res = $mysqli->query("SELECT pessoa_id, animal_id FROM apadrinhamentos WHERE id = $id");
            if ($row = $res->fetch_assoc()) {
                $pessoa_id = $row['pessoa_id'];
                $animal_id = $row['animal_id'];
                
                $sql = "SELECT data_movimento, valor, descricao 
                        FROM balancete 
                        WHERE categoria = 'Apadrinhamento' 
                          AND pessoa_id = $pessoa_id 
                          AND animal_id = $animal_id 
                        ORDER BY data_movimento DESC";
                        
                $histRes = $mysqli->query($sql);
                echo json_encode($histRes->fetch_all(MYSQLI_ASSOC));
            } else {
                echo json_encode([]);
            }
            exit;
    }
} catch (Exception $e) {
    if(isset($mysqli)) $mysqli->rollback();
    $response = ['status' => 'error', 'message' => $e->getMessage()];
}
echo json_encode($response);