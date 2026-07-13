<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

include '../connection.php';

if (!isset($_SESSION['permissoes']['inventario']) || $_SESSION['permissoes']['inventario'] != 1) {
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

            $check_col = $mysqli->query("SHOW COLUMNS FROM doacoes LIKE 'processado_inventario'");
            if ($check_col->num_rows == 0) {
                $mysqli->query("ALTER TABLE doacoes ADD COLUMN processado_inventario TINYINT(1) DEFAULT 0");
            }

            $res_doacoes = $mysqli->query("SELECT id, descricao_valor, data_doacao FROM doacoes WHERE tipo = 'Bens' AND estado = 'Recebido' AND processado_inventario = 0");
            
            if ($res_doacoes && $res_doacoes->num_rows > 0) {
                while ($doacao = $res_doacoes->fetch_assoc()) {
                    $desc = trim($doacao['descricao_valor']);
                    $data_da_doacao = $doacao['data_doacao'];
                    if (empty($desc)) continue;

                    $quantidade = 1;
                    $unidade = 'Unidades';
                    $nome_item = $desc;

                    if (preg_match('/^(\d+(?:[.,]\d+)?)\s*(kg|l|litros)?\s*(.*)$/i', $desc, $matches)) {
                        $quantidade = floatval(str_replace(',', '.', $matches[1]));
                        if (!empty($matches[2])) {
                            $u = strtolower(trim($matches[2]));
                            if ($u === 'kg') $unidade = 'Kg';
                            elseif (in_array($u,['l', 'litros'])) $unidade = 'Litros';
                        }
                        $nome_item = trim($matches[3]);
                        $nome_item = preg_replace('/^(de\s+)/i', '', $nome_item);
                    }
                    
                    if (empty($nome_item)) $nome_item = "Artigo Não Especificado";
                    $nome_item = ucfirst(trim($nome_item));

                    $stmt_check = $mysqli->prepare("SELECT id, quantidade FROM inventario WHERE item = ? LIMIT 1");
                    $stmt_check->bind_param("s", $nome_item);
                    $stmt_check->execute();
                    $result_check = $stmt_check->get_result();

                    if ($result_check->num_rows > 0) {
                        $row_inv = $result_check->fetch_assoc();
                        $nova_qtd = floatval($row_inv['quantidade']) + $quantidade;
                        $mysqli->query("UPDATE inventario SET quantidade = $nova_qtd, data_entrada = '$data_da_doacao' WHERE id = " . $row_inv['id']);
                    } else {
                        $stmt_ins = $mysqli->prepare("INSERT INTO inventario (item, categoria, quantidade, unidade, data_entrada, stock_minimo) VALUES (?, NULL, ?, ?, ?, 5)");
                        $stmt_ins->bind_param("sdss", $nome_item, $quantidade, $unidade, $data_da_doacao);
                        $stmt_ins->execute();
                    }

                    $mysqli->query("UPDATE doacoes SET processado_inventario = 1 WHERE id = " . $doacao['id']);
                }
            }

            $search    = $_GET['search'] ?? '';
            $categoria = $_GET['categoria'] ?? '';
            $status    = $_GET['status'] ?? ''; 
            $page      = intval($_GET['page'] ?? 1);
            $limit     = intval($_GET['limit'] ?? 10);
            $offset    = ($page - 1) * $limit;

            $sort  = $_GET['sort'] ?? 'item';
            $order = $_GET['order'] ?? 'ASC';

            $allowedSort =['item', 'categoria', 'quantidade', 'data_entrada'];
            $orderBy = in_array($sort, $allowedSort) ? "i.$sort" : "i.item";
            $orderDir = (strtoupper($order) === 'DESC') ? 'DESC' : 'ASC';

            $where = ["1=1"];
            $params =[];
            $types = "";

            if (!empty($search)) {
                $where[] = "(i.item LIKE ? OR i.categoria LIKE ?)";
                $s = "%$search%";
                array_push($params, $s, $s);
                $types .= "ss";
            }
            if (!empty($categoria)) {
                $where[] = "i.categoria = ?";
                $params[] = $categoria;
                $types .= "s";
            }

            if (!empty($status)) {
                if ($status === 'critical') {
                    $where[] = "(i.quantidade <= i.stock_minimo OR i.quantidade <= 0)";
                } elseif ($status === 'low') {
                    $where[] = "(i.quantidade <= COALESCE(c.minimo, 5) AND i.quantidade > i.stock_minimo)";
                } elseif ($status === 'ok') {
                    $where[] = "(i.quantidade > COALESCE(c.minimo, 5))";
                }
            }

            $whereSql = implode(" AND ", $where);

            $sql = "SELECT i.*, 
                    COALESCE(c.minimo, 5) as min_categoria,
                    CASE 
                        WHEN i.quantidade <= 0 THEN 'Esgotado'
                        WHEN i.quantidade <= i.stock_minimo THEN 'Stock Crítico'
                        WHEN i.quantidade <= COALESCE(c.minimo, 5) THEN 'Stock Baixo'
                        ELSE 'Em Stock'
                    END as status_texto,
                    CASE 
                        WHEN i.quantidade <= 0 THEN 'critical'
                        WHEN i.quantidade <= i.stock_minimo THEN 'critical'
                        WHEN i.quantidade <= COALESCE(c.minimo, 5) THEN 'low'
                        ELSE 'ok'
                    END as status_classe
                    FROM inventario i
                    LEFT JOIN inventario_config c ON i.categoria = c.categoria
                    WHERE $whereSql 
                    ORDER BY $orderBy $orderDir 
                    LIMIT ? OFFSET ?";
            
            $stmt = $mysqli->prepare($sql);
            $finalTypes = $types . "ii";
            $finalParams = array_merge($params, [$limit, $offset]);
            $stmt->bind_param($finalTypes, ...$finalParams);
            $stmt->execute();
            $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

            $resTotal = $mysqli->query("SELECT COUNT(*) as total FROM inventario i LEFT JOIN inventario_config c ON i.categoria = c.categoria WHERE $whereSql");
            $totalItems = $resTotal->fetch_assoc()['total'];

            $response =[
                'items' => $items,
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page
            ];
            break;

        case 'save':
            $id = intval($_POST['id'] ?? 0);
            $item = $_POST['item'];
            $cat = $_POST['categoria'];
            $qtd = floatval($_POST['quantidade']);
            $uni = $_POST['unidade'];
            $min = floatval($_POST['stock_minimo'] ?? 0);
            $data_entrada = $_POST['data_entrada'] ?? date('Y-m-d');

            $dadosAntigos = null;
            if ($id > 0) {
                $resAntigo = $mysqli->query("SELECT * FROM inventario WHERE id = $id");
                $dadosAntigos = $resAntigo->fetch_assoc();
            }

            if ($id > 0) {
                $sql = "UPDATE inventario SET item=?, categoria=?, quantidade=?, unidade=?, stock_minimo=?, data_entrada=? WHERE id=?";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("ssdsdsi", $item, $cat, $qtd, $uni, $min, $data_entrada, $id);
            } else {
                $sql = "INSERT INTO inventario (item, categoria, quantidade, unidade, stock_minimo, data_entrada) VALUES (?, ?, ?, ?, ?, ?)";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("ssdsds", $item, $cat, $qtd, $uni, $min, $data_entrada);
            }

            if ($stmt->execute()) {
                $final_id = ($id > 0 ? $id : $mysqli->insert_id);
                
                if ($id > 0) {
                    $camposParaLog = [
                        'item' => $item, 'categoria' => $cat, 'quantidade' => $qtd, 
                        'unidade' => $uni, 'stock_minimo' => $min, 'data_entrada' => $data_entrada
                    ];
                    foreach ($camposParaLog as $campo => $novo) {
                        $antigo = $dadosAntigos[$campo] ?? null;
                        
                        if ($campo == 'quantidade' || $campo == 'stock_minimo') {
                            $novo = floatval($novo);
                            $antigo = floatval($antigo);
                        }
                        
                        if ((string)$antigo !== (string)$novo) {
                            $antigo_log = (empty($antigo) && $antigo !== 0 && $antigo !== 0.0) ? '(vazio)' : $antigo;
                            $novo_log = (empty($novo) && $novo !== 0 && $novo !== 0.0) ? '(vazio)' : $novo;
                            registrarLog($mysqli, 'Inventário', 'UPDATE', $final_id, $item, ucfirst(str_replace('_', ' ', $campo)), $antigo_log, $novo_log);
                        }
                    }
                } else {
                    registrarLog($mysqli, 'Inventário', 'INSERT', $final_id, $item, 'Novo Item', null, "Qtd: $qtd $uni");
                }
                $response = ['status' => 'success'];
            }
            break;

        case 'save_movement':
            $inv_id = intval($_POST['inventario_id']);
            $tipo = $_POST['tipo_movimento']; 
            $qtd_mov = floatval($_POST['quantidade']);
            $motivo = $_POST['motivo'] ?? '';
            
            $user_id = $_SESSION['usuario_id'] ?? 0;
            $user_nome = $_SESSION['usuario_nome'] ?? 'Sistema';

            $mysqli->begin_transaction();

            $res = $mysqli->query("SELECT quantidade, item FROM inventario WHERE id = $inv_id");
            $row = $res->fetch_assoc();
            $qtd_atual = floatval($row['quantidade']);
            $nome_item = $row['item'];

            $nova_qtd = ($tipo === 'Entrada') ? ($qtd_atual + $qtd_mov) : ($qtd_atual - $qtd_mov);
            if ($nova_qtd < 0) $nova_qtd = 0;

            $update_data_sql = ($tipo === 'Entrada') ? ", data_entrada = CURRENT_DATE" : "";

            $stmt1 = $mysqli->prepare("UPDATE inventario SET quantidade = ? $update_data_sql WHERE id = ?");
            $stmt1->bind_param("di", $nova_qtd, $inv_id);
            $stmt1->execute();

            $stmt2 = $mysqli->prepare("INSERT INTO inventario_movimentos (inventario_id, usuario_id, usuario_nome, tipo_movimento, quantidade, motivo) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt2->bind_param("iissss", $inv_id, $user_id, $user_nome, $tipo, $qtd_mov, $motivo);
            $stmt2->execute();

            registrarLog($mysqli, 'Inventário', 'UPDATE', $inv_id, $nome_item, 'Movimento de Stock', $qtd_atual, "$nova_qtd ($tipo: $qtd_mov)");

            $mysqli->commit();
            $response =['status' => 'success'];
            break;

        case 'list_movements':
            $inv_id = intval($_GET['id']);
            $sql = "SELECT * FROM inventario_movimentos WHERE inventario_id = $inv_id ORDER BY data_movimento DESC LIMIT 50";
            $res = $mysqli->query($sql);
            $response = $res->fetch_all(MYSQLI_ASSOC);
            break;

        case 'get_configs':
            $res = $mysqli->query("SELECT * FROM inventario_config");
            $response = $res->fetch_all(MYSQLI_ASSOC);
            break;

        case 'save_configs':
            if (isset($_POST['configs']) && is_array($_POST['configs'])) {
                foreach ($_POST['configs'] as $cat => $min) {
                    $stmt = $mysqli->prepare("INSERT INTO inventario_config (categoria, minimo) VALUES (?, ?) ON DUPLICATE KEY UPDATE minimo = ?");
                    $m = floatval($min);
                    $stmt->bind_param("sdd", $cat, $m, $m);
                    $stmt->execute();
                    registrarLog($mysqli, 'Inventário', 'UPDATE', 0, $cat, 'Stock Mínimo Categoria', 'Alterado', "Novo Mínimo: $m");
                }
                $response = ['status' => 'success'];
            }
            break;
            
        case 'get':
            $id = intval($_GET['id']);
            $response = $mysqli->query("SELECT * FROM inventario WHERE id = $id")->fetch_assoc();
            break;

        case 'delete':
            $id = intval($_GET['id']);
            $res = $mysqli->query("SELECT item FROM inventario WHERE id = $id");
            $nome = $res->fetch_assoc()['item'] ?? 'Item';
            
            $mysqli->query("DELETE FROM inventario WHERE id = $id");
            registrarLog($mysqli, 'Inventário', 'DELETE', $id, $nome, 'Item', 'Removido do sistema', 'Apagado');
            $response = ['status' => 'success'];
            break;
    }
} catch (Exception $e) { 
    if(isset($mysqli) && $mysqli->in_transaction) $mysqli->rollback();
    $response = ['status' => 'error', 'message' => $e->getMessage()]; 
}

echo json_encode($response);