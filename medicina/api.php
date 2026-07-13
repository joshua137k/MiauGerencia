<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
include '../connection.php'; 


if (!isset($_SESSION['permissoes']['medicina']) || $_SESSION['permissoes']['medicina'] != 1) {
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
            $filter = $_GET['filter'] ?? ''; 
            $page   = intval($_GET['page'] ?? 1);
            $limit  = intval($_GET['limit'] ?? 10);
            $offset = ($page - 1) * $limit;

            $sort  = $_GET['sort'] ?? 'data_intervencao';
            $order = $_GET['order'] ?? 'DESC';

            $allowedSort = [
                'animal_nome'      => 'a.nome',
                'procedimento'     => 'm.procedimento',
                'data_intervencao' => 'm.data_intervencao',
                'data_reforco'     => 'm.data_reforco',
                'veterinario'      => 'm.veterinario'
            ];
            $orderBy = $allowedSort[$sort] ?? 'm.data_intervencao';
            $orderDir = (strtoupper($order) === 'ASC') ? 'ASC' : 'DESC';

            $where = ["1=1"];
            $params = [];
            $types = "";

            if (!empty($search)) {
                $where[] = "(a.nome LIKE ? OR m.procedimento LIKE ? OR m.veterinario LIKE ?)";
                $s = "%$search%";
                array_push($params, $s, $s, $s);
                $types .= "sss";
            }
            if (!empty($filter)) {
                $where[] = "m.procedimento = ?";
                $params[] = $filter;
                $types .= "s";
            }

            $whereSql = implode(" AND ", $where);

            $stmtCount = $mysqli->prepare("SELECT COUNT(*) as total FROM medicina m LEFT JOIN animais a ON m.animal_id = a.id WHERE $whereSql");
            if (!empty($params)) $stmtCount->bind_param($types, ...$params);
            $stmtCount->execute();
            $totalItems = $stmtCount->get_result()->fetch_assoc()['total'];

            $sql = "SELECT m.*, a.nome as animal_nome 
                    FROM medicina m 
                    LEFT JOIN animais a ON m.animal_id = a.id 
                    WHERE $whereSql 
                    ORDER BY $orderBy $orderDir 
                    LIMIT ? OFFSET ?";
            
            $stmt = $mysqli->prepare($sql);
            $finalTypes = $types . "ii";
            $finalParams = array_merge($params, [$limit, $offset]);
            $stmt->bind_param($finalTypes, ...$finalParams);
            $stmt->execute();
            
            $response = [
                'items' => $stmt->get_result()->fetch_all(MYSQLI_ASSOC),
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page,
                'totalItems' => $totalItems
            ];
            break;

        case 'history_animal':
            $animal_id = intval($_GET['animal_id']);
            $sort = $_GET['sort'] ?? 'data_intervencao';
            $order = $_GET['order'] ?? 'DESC';

            $allowedSort =[
                'data_intervencao' => 'data_intervencao',
                'procedimento'     => 'procedimento',
                'veterinario'      => 'veterinario',
                'data_reforco'     => 'data_reforco'
            ];
            $orderBy = $allowedSort[$sort] ?? 'data_intervencao';
            $orderDir = (strtoupper($order) === 'ASC') ? 'ASC' : 'DESC';
            
            $sql = "SELECT procedimento, data_intervencao, data_reforco, veterinario 
                    FROM medicina 
                    WHERE animal_id = $animal_id 
                    ORDER BY $orderBy $orderDir";
                    
            $res = $mysqli->query($sql);
            echo json_encode($res->fetch_all(MYSQLI_ASSOC));
            exit;

        case 'save':
            $id = intval($_POST['id'] ?? 0);
            $animal_id = intval($_POST['animal_id']);
            $proc = $_POST['procedimento'];
            $data = $_POST['data_intervencao'];
            $reforco = !empty($_POST['data_reforco']) ? $_POST['data_reforco'] : null;
            $vet = $_POST['veterinario'];
            $custo = floatval($_POST['custo'] ?? 0);

            $dadosAntigos = null;
            if ($id > 0) {
                $resAntigo = $mysqli->query("SELECT * FROM medicina WHERE id = $id");
                $dadosAntigos = $resAntigo->fetch_assoc();
            }

            $mysqli->begin_transaction();

            if ($id > 0) {
                $sql = "UPDATE medicina SET animal_id=?, procedimento=?, data_intervencao=?, data_reforco=?, veterinario=?, custo=? WHERE id=?";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("issssdi", $animal_id, $proc, $data, $reforco, $vet, $custo, $id);
            } else {
                $sql = "INSERT INTO medicina (animal_id, procedimento, data_intervencao, data_reforco, veterinario, custo) VALUES (?, ?, ?, ?, ?, ?)";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("issssd", $animal_id, $proc, $data, $reforco, $vet, $custo);
            }
            $stmt->execute();

            if (stripos($proc, 'Esterilização') !== false || stripos($proc, 'Castração') !== false) {
                $stmtEst = $mysqli->prepare("UPDATE animais SET esterilizado = 1, data_esterilizacao = ?, local_esterilizacao = ? WHERE id = ?");
                $stmtEst->bind_param("ssi", $data, $vet, $animal_id);
                $stmtEst->execute();
            }

            if ($custo > 0 && $id == 0) { 
                $animal_res = $mysqli->query("SELECT nome FROM animais WHERE id = $animal_id")->fetch_assoc();
                $nome_animal = $animal_res['nome'] ?? 'Animal';
                $desc_balancete = "VET ($proc): $nome_animal";
                
                $mysqli->query("INSERT INTO balancete (data_movimento, descricao, categoria, tipo, valor, animal_id) 
                                VALUES ('$data', '$desc_balancete', 'Saúde', 'Despesa', $custo, $animal_id)");
            }

            $animal_res = $mysqli->query("SELECT nome FROM animais WHERE id = $animal_id")->fetch_assoc();
            $nome_animal_cal = $animal_res['nome'] ?? 'Animal';

            if ($id == 0) { 
                $titulo_int = "Ato Médico: " . $proc;
                $obs_int = "Veterinário: " . $vet . " | Gerado via Medicina.";
                $stmtCal1 = $mysqli->prepare("INSERT INTO calendario (titulo, data_evento, hora_evento, campanha, animal_id, observacoes) VALUES (?, ?, '09:00', 'Saúde', ?, ?)");
                $stmtCal1->bind_param("ssis", $titulo_int, $data, $animal_id, $obs_int);
                $stmtCal1->execute();

                if (!empty($reforco) && $reforco !== '0000-00-00') {
                    $titulo_ref = "Reforço: " . $proc;
                    $obs_ref = "Lembrete automático gerado pelo módulo de Medicina.";
                    $stmtCal2 = $mysqli->prepare("INSERT INTO calendario (titulo, data_evento, hora_evento, campanha, animal_id, observacoes) VALUES (?, ?, '09:00', 'Saúde', ?, ?)");
                    $stmtCal2->bind_param("ssis", $titulo_ref, $reforco, $animal_id, $obs_ref);
                    $stmtCal2->execute();
                }
            }

            $mysqli->commit();
            
            $final_id = $id > 0 ? $id : $mysqli->insert_id;
            
            if ($id > 0) {
                $camposParaLog = [
                    'animal_id' => $animal_id, 'procedimento' => $proc, 'data_intervencao' => $data, 
                    'data_reforco' => $reforco, 'veterinario' => $vet, 'custo' => $custo
                ];
                foreach ($camposParaLog as $campo => $novo) {
                    $antigo = $dadosAntigos[$campo] ?? null;
                    if ($campo == 'custo') {
                        $novo = floatval($novo);
                        $antigo = floatval($antigo);
                    }
                    if (strpos($campo, 'data') !== false && $antigo === '0000-00-00') $antigo = null;
                    
                    if ((string)$antigo !== (string)$novo) {
                        $antigo_log = (empty($antigo) && $antigo !== 0 && $antigo !== 0.0) ? '(vazio)' : $antigo;
                        $novo_log = (empty($novo) && $novo !== 0 && $novo !== 0.0) ? '(vazio)' : $novo;
                        registrarLog($mysqli, 'Medicina', 'UPDATE', $final_id, $nome_animal_cal, ucfirst(str_replace('_', ' ', $campo)), $antigo_log, $novo_log);
                    }
                }
            } else {
                registrarLog($mysqli, 'Medicina', 'INSERT', $final_id, $nome_animal_cal, 'Novo Registo Médico', null, $proc);
            }

            $response = ['status' => 'success'];
            break;

        case 'list_animals': 
            $res = $mysqli->query("SELECT id, nome FROM animais ORDER BY nome ASC");
            if ($res) {
                $items = $res->fetch_all(MYSQLI_ASSOC);
                echo json_encode($items);
            } else {
                echo json_encode([]); 
            }
            exit; 
        case 'search_animals':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $res = $mysqli->query("SELECT id, nome FROM animais WHERE nome LIKE '$q' LIMIT 10");
            echo json_encode($res->fetch_all(MYSQLI_ASSOC)); exit;

        case 'get':
            $id = intval($_GET['id']);
            $sql = "SELECT m.*, a.nome as animal_nome FROM medicina m LEFT JOIN animais a ON m.animal_id = a.id WHERE m.id = $id";
            $response = $mysqli->query($sql)->fetch_assoc();
            break;

        case 'delete':
            $id = intval($_GET['id']);
            $res = $mysqli->query("SELECT a.nome, m.procedimento FROM medicina m JOIN animais a ON m.animal_id = a.id WHERE m.id = $id");
            $dados = $res->fetch_assoc();

            if ($mysqli->query("DELETE FROM medicina WHERE id = $id")) {
                registrarLog($mysqli, 'Medicina', 'DELETE', $id, $dados['nome'], $dados['procedimento'], 'Histórico Médico', 'Removido');
                $response = ['status' => 'success'];
            }
            break;
    }
} catch (Exception $e) {
    if(isset($mysqli) && $mysqli->in_transaction) $mysqli->rollback();
    $response = ['status' => 'error', 'message' => $e->getMessage()];
}
echo json_encode($response);