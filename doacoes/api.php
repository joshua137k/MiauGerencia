<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

include '../connection.php'; 


if (!isset($_SESSION['permissoes']['doacoes']) || $_SESSION['permissoes']['doacoes'] != 1) {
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
            $searchField = $_GET['searchField'] ?? 'all';
            $tipo   = $_GET['tipo'] ?? '';     
            $estado = $_GET['estado'] ?? '';   
            
            $sort   = $_GET['sort'] ?? 'data_doacao'; 
            $order  = $_GET['order'] ?? 'DESC';       
            $page   = intval($_GET['page'] ?? 1);
            $limit  = 10;
            $offset = ($page - 1) * $limit;

            $allowedSort = ['id', 'data_doacao', 'doador', 'tipo', 'estado', 'descricao_valor'];
            if (!in_array($sort, $allowedSort)) $sort = 'data_doacao';
            $order = (strtoupper($order) === 'ASC') ? 'ASC' : 'DESC';

            $where = [];
            $params = [];
            $types = "";

            if (!empty($search)) {
                if ($searchField === 'all') {
                    $where[] = "(doador LIKE ? OR descricao_valor LIKE ?)";
                    $searchVal = "%$search%";
                    $params = array_merge($params, [$searchVal, $searchVal]);
                    $types .= "ss";
                } else {
 
                    $allowedFields = ['doador', 'descricao_valor'];
                    if (in_array($searchField, $allowedFields)) {
                        $where[] = "$searchField LIKE ?";
                        $params[] = "%$search%";
                        $types .= "s";
                    }
                }
            }

            if (!empty($tipo)) {
                $where[] = "tipo = ?";
                $params[] = $tipo;
                $types .= "s";
            }

            if (!empty($estado)) {
                $where[] = "estado = ?";
                $params[] = $estado;
                $types .= "s";
            }

            $whereSql = !empty($where) ? "WHERE " . implode(" AND ", $where) : "";


            $countQuery = "SELECT COUNT(*) as total FROM doacoes $whereSql";
            $stmtCount = $mysqli->prepare($countQuery);
            if (!empty($params)) $stmtCount->bind_param($types, ...$params);
            $stmtCount->execute();
            $totalItems = $stmtCount->get_result()->fetch_assoc()['total'];
            $totalPages = ceil($totalItems / $limit);

            $sql = "SELECT * FROM doacoes $whereSql ORDER BY $sort $order, id DESC LIMIT ? OFFSET ?";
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
            $stmt = $mysqli->prepare("SELECT * FROM doacoes WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $data = $stmt->get_result()->fetch_assoc();
            
            if ($data) {
                $response = $data;
            } else {
                $response = ['status' => 'error', 'message' => 'Doação não encontrada'];
            }
            break;


        case 'save':
            $id = intval($_POST['id'] ?? 0);
            $pessoa_id = !empty($_POST['pessoa_id']) ? intval($_POST['pessoa_id']) : null;
            $doador_manual = !empty($_POST['doador_nome_manual']) ? $_POST['doador_nome_manual'] : null;
            $data = $_POST['data_doacao'];
            $tipo = $_POST['tipo'];
            $desc_valor = $_POST['descricao_valor'];
            $estado = $_POST['estado'];

            $dadosAntigos = null;
            if ($id > 0) {
                $resAntigo = $mysqli->query("SELECT * FROM doacoes WHERE id = $id");
                $dadosAntigos = $resAntigo->fetch_assoc();
            }

            $mysqli->begin_transaction();

            if ($id > 0) {
                $sql = "UPDATE doacoes SET pessoa_id=?, doador_nome_manual=?, data_doacao=?, tipo=?, descricao_valor=?, estado=? WHERE id=?";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("isssssi", $pessoa_id, $doador_manual, $data, $tipo, $desc_valor, $estado, $id);
            } else {
                $sql = "INSERT INTO doacoes (pessoa_id, doador_nome_manual, data_doacao, tipo, descricao_valor, estado) VALUES (?, ?, ?, ?, ?, ?)";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("isssss", $pessoa_id, $doador_manual, $data, $tipo, $desc_valor, $estado);
            }
            $stmt->execute();
            $doacao_id = ($id > 0) ? $id : $mysqli->insert_id;

            if ($tipo === 'Monetária' && $estado === 'Recebido' && $id == 0) {
                $valor_limpo = floatval(str_replace(['€', ' '], '', $desc_valor));
                $descricao_balancete = "Doação: " . ($doador_manual ?? "Doador Registado");
                
                $mysqli->query("INSERT INTO balancete (data_movimento, descricao, categoria, tipo, valor, pessoa_id) 
                                VALUES ('$data', '$descricao_balancete', 'Doações', 'Receita', $valor_limpo, " . ($pessoa_id ?? "NULL") . ")");
            }

            $mysqli->commit();
            
            $doador_log = $doador_manual ?? 'Doador Registado';

            if ($id > 0) {
                $camposParaLog = [
                    'pessoa_id' => $pessoa_id, 'doador_nome_manual' => $doador_manual, 
                    'data_doacao' => $data, 'tipo' => $tipo, 
                    'descricao_valor' => $desc_valor, 'estado' => $estado
                ];
                foreach ($camposParaLog as $campo => $novo) {
                    $antigo = $dadosAntigos[$campo] ?? null;
                    if ((string)$antigo !== (string)$novo) {
                        $antigo_log = empty($antigo) ? '(vazio)' : $antigo;
                        $novo_log = empty($novo) ? '(vazio)' : $novo;
                        registrarLog($mysqli, 'Doações', 'UPDATE', $doacao_id, $doador_log, ucfirst(str_replace('_', ' ', $campo)), $antigo_log, $novo_log);
                    }
                }
            } else {
                registrarLog($mysqli, 'Doações', 'INSERT', $doacao_id, $doador_log, 'Nova Doação', null, "Descrição/Valor: " . $desc_valor);
            }
            
            $response = ['status' => 'success'];
            break;


        case 'delete':
            $id = intval($_GET['id'] ?? 0);
            $stmt = $mysqli->prepare("DELETE FROM doacoes WHERE id = ?");
            $stmt->bind_param("i", $id);
            $res = $mysqli->query("SELECT doador_nome_manual, descricao_valor FROM doacoes WHERE id = $id");
            $dados = $res->fetch_assoc();

            if ($stmt->execute()) {
                registrarLog($mysqli, 'Doações', 'DELETE', $id, $dados['doador_nome_manual'], 'Valor: '.$dados['descricao_valor'], 'Existente', 'Apagado');
                $response = ['status' => 'success'];
            }
            break;

        case 'dashboard_stats':
            $ano = intval($_GET['ano'] ?? date('Y'));


            $resTotais = $mysqli->query("SELECT 
                SUM(CASE WHEN tipo = 'Monetária' AND estado = 'Recebido' THEN CAST(REPLACE(descricao_valor, ',', '.') AS DECIMAL(10,2)) ELSE 0 END) as total_dinheiro,
                SUM(CASE WHEN tipo = 'Bens' AND estado = 'Recebido' THEN 1 ELSE 0 END) as total_bens,
                SUM(CASE WHEN estado = 'Pendente' THEN 1 ELSE 0 END) as pendentes
                FROM doacoes WHERE YEAR(data_doacao) = $ano");
            $totais = $resTotais->fetch_assoc();

            $sqlMensal = "SELECT 
                            MONTH(data_doacao) as mes,
                            SUM(CASE WHEN tipo = 'Monetária' THEN 1 ELSE 0 END) as qtd_monetaria,
                            SUM(CASE WHEN tipo = 'Bens' THEN 1 ELSE 0 END) as qtd_bens
                          FROM doacoes 
                          WHERE YEAR(data_doacao) = $ano 
                          GROUP BY MONTH(data_doacao)";
            $mensal = $mysqli->query($sqlMensal)->fetch_all(MYSQLI_ASSOC);

            $response = [
                'status' => 'success',
                'totais' => [
                    'dinheiro' => number_format($totais['total_dinheiro'] ?? 0, 2, ',', '.') . ' €',
                    'bens' => ($totais['total_bens'] ?? 0) . ' Doações',
                    'pendentes' => $totais['pendentes'] ?? 0
                ],
                'mensal' => $mensal
            ];
            break;
    }

} catch (Exception $e) {
    $response = ['status' => 'error', 'message' => 'Erro no servidor: ' . $e->getMessage()];
}

echo json_encode($response);
