<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
include '../connection.php'; 

if (!isset($_SESSION['permissoes']['socios']) || $_SESSION['permissoes']['socios'] != 1) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Acesso negado']);
    exit;
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$check_col = $mysqli->query("SHOW COLUMNS FROM socios_detalhes LIKE 'estado_socio'");
if ($check_col->num_rows == 0) {
    $mysqli->query("ALTER TABLE socios_detalhes ADD COLUMN estado_socio VARCHAR(20) DEFAULT 'Ativo'");
}

$action = $_GET['action'] ?? '';

try {
    switch ($action) {
        
        case 'stats':
            $mysqli->query("UPDATE socios_detalhes sd
                            LEFT JOIN (
                                SELECT pessoa_id, MAX(data_movimento) as last_pay 
                                FROM balancete 
                                WHERE categoria = 'Quotas' 
                                GROUP BY pessoa_id
                            ) b ON sd.pessoa_id = b.pessoa_id
                            SET sd.estado_quotas = IF(
                                (b.last_pay IS NULL AND DATEDIFF(CURDATE(), sd.data_admissao) > 31) OR 
                                (b.last_pay IS NOT NULL AND DATEDIFF(CURDATE(), b.last_pay) > 31),
                                'Em atraso',
                                'Regularizadas'
                            )");

            $res = $mysqli->query("SELECT COUNT(*) as total FROM socios_detalhes WHERE estado_quotas = 'Em atraso'");
            $em_atraso = $res->fetch_assoc()['total'] ?? 0;
            echo json_encode(['em_atraso' => $em_atraso]);
            exit;

        case 'history_quotas':
            $id = intval($_GET['id']);
            $sql = "SELECT data_movimento, valor, descricao FROM balancete WHERE categoria = 'Quotas' AND pessoa_id = $id ORDER BY data_movimento DESC";
            $res = $mysqli->query($sql);
            echo json_encode($res->fetch_all(MYSQLI_ASSOC));
            exit;

        case 'list':
            $mysqli->query("UPDATE socios_detalhes sd
                            LEFT JOIN (
                                SELECT pessoa_id, MAX(data_movimento) as last_pay 
                                FROM balancete 
                                WHERE categoria = 'Quotas' 
                                GROUP BY pessoa_id
                            ) b ON sd.pessoa_id = b.pessoa_id
                            SET sd.estado_quotas = IF(
                                (b.last_pay IS NULL AND DATEDIFF(CURDATE(), sd.data_admissao) > 31) OR 
                                (b.last_pay IS NOT NULL AND DATEDIFF(CURDATE(), b.last_pay) > 31),
                                'Em atraso',
                                'Regularizadas'
                            )");

            $search = $_GET['search'] ?? '';
            $estado_quotas = $_GET['estado_quotas'] ?? '';
            $page   = intval($_GET['page'] ?? 1);
            $limit  = 10;
            $offset = ($page - 1) * $limit;

            $sort  = $_GET['sort'] ?? 'p.id';
            $order = (strtoupper($_GET['order'] ?? 'ASC') === 'DESC') ? 'DESC' : 'ASC';

            $where =["p.e_socio = 1"];
            $params =[];
            $types = "";

            if (!empty($search)) {
                $where[] = "(p.nome_completo LIKE ? OR p.id LIKE ? OR p.email LIKE ?)";
                $v = "%$search%";
                array_push($params, $v, $v, $v);
                $types .= "sss";
            }

            if (!empty($estado_quotas)) {
                $where[] = "s.estado_quotas = ?";
                $params[] = $estado_quotas;
                $types .= "s";
            }

            $whereSql = "WHERE " . implode(" AND ", $where);

            $stmtCount = $mysqli->prepare("SELECT COUNT(*) as total FROM pessoas p JOIN socios_detalhes s ON p.id = s.pessoa_id $whereSql");
            if (!empty($params)) $stmtCount->bind_param($types, ...$params);
            $stmtCount->execute();
            $totalItems = $stmtCount->get_result()->fetch_assoc()['total'];

            $sql = "SELECT p.id, p.nome_completo, p.email, p.telemovel, p.id as num_socio, s.data_admissao, s.estado_quotas, s.estado_socio 
                    FROM pessoas p 
                    JOIN socios_detalhes s ON p.id = s.pessoa_id 
                    $whereSql 
                    ORDER BY $sort $order 
                    LIMIT ? OFFSET ?";
            
            $stmt = $mysqli->prepare($sql);
            $finalTypes = $types . "ii";
            $finalParams = array_merge($params,[$limit, $offset]);
            $stmt->bind_param($finalTypes, ...$finalParams);
            $stmt->execute();
            
            echo json_encode([
                'items' => $stmt->get_result()->fetch_all(MYSQLI_ASSOC),
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page
            ]);
            break;

        case 'save':
            $pessoa_id = intval($_POST['id'] ?? 0);
            $nome      = $_POST['nome_completo'];
            $email     = $_POST['email'];
            $tel       = $_POST['telemovel'];
            $data_adm  = $_POST['data_admissao'];
            $quotas    = $_POST['estado_quotas'];
            $estado_socio = $_POST['estado_socio'] ?? 'Ativo';

            $is_update = ($pessoa_id > 0);
            $dadosAntigosPessoa = null;
            $dadosAntigosSocio = null;

            if ($is_update) {
                $dadosAntigosPessoa = $mysqli->query("SELECT * FROM pessoas WHERE id = $pessoa_id")->fetch_assoc();
                $dadosAntigosSocio = $mysqli->query("SELECT * FROM socios_detalhes WHERE pessoa_id = $pessoa_id")->fetch_assoc();
            }

            $mysqli->begin_transaction();

            if ($is_update) {
                $stmt = $mysqli->prepare("UPDATE pessoas SET nome_completo=?, email=?, telemovel=?, e_socio=1 WHERE id=?");
                $stmt->bind_param("sssi", $nome, $email, $tel, $pessoa_id);
            } else {
                $stmt = $mysqli->prepare("INSERT INTO pessoas (nome_completo, email, telemovel, e_socio) VALUES (?, ?, ?, 1)");
                $stmt->bind_param("sss", $nome, $email, $tel);
            }
            $stmt->execute();
            if (!$is_update) $pessoa_id = $mysqli->insert_id;

            $stmtSocio = $mysqli->prepare("INSERT INTO socios_detalhes (pessoa_id, data_admissao, estado_quotas, estado_socio) 
                                           VALUES (?, ?, ?, ?) 
                                           ON DUPLICATE KEY UPDATE data_admissao=?, estado_quotas=?, estado_socio=?");
            $stmtSocio->bind_param("issssss", $pessoa_id, $data_adm, $quotas, $estado_socio, $data_adm, $quotas, $estado_socio);
            $stmtSocio->execute();

            $mysqli->commit();
            
            if ($is_update) {
                $camposPessoa = ['nome_completo' => $nome, 'email' => $email, 'telemovel' => $tel];
                foreach ($camposPessoa as $campo => $novo) {
                    $antigo = $dadosAntigosPessoa[$campo] ?? null;
                    if ((string)$antigo !== (string)$novo) {
                        $antigo_log = empty($antigo) ? '(vazio)' : $antigo;
                        $novo_log = empty($novo) ? '(vazio)' : $novo;
                        registrarLog($mysqli, 'Sócios', 'UPDATE', $pessoa_id, $nome, ucfirst(str_replace('_', ' ', $campo)), $antigo_log, $novo_log);
                    }
                }
                $camposSocio = ['data_admissao' => $data_adm, 'estado_quotas' => $quotas, 'estado_socio' => $estado_socio];
                foreach ($camposSocio as $campo => $novo) {
                    $antigo = $dadosAntigosSocio[$campo] ?? null;
                    if ((string)$antigo !== (string)$novo) {
                        $antigo_log = empty($antigo) ? '(vazio)' : $antigo;
                        $novo_log = empty($novo) ? '(vazio)' : $novo;
                        registrarLog($mysqli, 'Sócios', 'UPDATE', $pessoa_id, $nome, ucfirst(str_replace('_', ' ', $campo)), $antigo_log, $novo_log);
                    }
                }
            } else {
                registrarLog($mysqli, 'Sócios', 'INSERT', $pessoa_id, $nome, 'Novo Sócio', null, "Estado: $estado_socio");
            }

            echo json_encode(['status' => 'success']);
            break;

        case 'pay_quota':
            $pessoa_id = intval($_POST['id']);
            $valor = floatval($_POST['valor']);
            $data = $_POST['data'];

            $mysqli->begin_transaction();
            $mysqli->query("UPDATE socios_detalhes SET estado_quotas = 'Regularizadas' WHERE pessoa_id = $pessoa_id");

            $resNome = $mysqli->query("SELECT nome_completo FROM pessoas WHERE id = $pessoa_id");
            $nome = $resNome->fetch_assoc()['nome_completo'];

            $desc = "Pagamento Quota: " . $nome;
            $stmt = $mysqli->prepare("INSERT INTO balancete (data_movimento, descricao, categoria, tipo, valor, pessoa_id) VALUES (?, ?, 'Quotas', 'Receita', ?, ?)");
            $stmt->bind_param("ssdi", $data, $desc, $valor, $pessoa_id);
            $stmt->execute();

            $mysqli->commit();
            registrarLog($mysqli, 'Sócios', 'UPDATE', $pessoa_id, $nome, 'Pagamento Quota', null, "Enviado $valor € para Balancete");
            echo json_encode(['status' => 'success']);
            break;

        case 'search_pessoas':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $stmt = $mysqli->prepare("SELECT id, nome_completo, email, telemovel FROM pessoas WHERE nome_completo LIKE ? LIMIT 5");
            $stmt->bind_param("s", $q);
            $stmt->execute();
            echo json_encode($stmt->get_result()->fetch_all(MYSQLI_ASSOC));
            exit;

        case 'get':
            $id = intval($_GET['id']);
            $sql = "SELECT p.*, s.data_admissao, s.estado_quotas, s.estado_socio FROM pessoas p JOIN socios_detalhes s ON p.id = s.pessoa_id WHERE p.id = $id";
            echo json_encode($mysqli->query($sql)->fetch_assoc());
            break;

        case 'delete':
            $id = intval($_GET['id']);
            $res = $mysqli->query("SELECT nome_completo FROM pessoas WHERE id = $id");
            $nome = $res->fetch_assoc()['nome_completo'];
            
            $mysqli->query("DELETE FROM socios_detalhes WHERE pessoa_id = $id");
            $mysqli->query("UPDATE pessoas SET e_socio = 0 WHERE id = $id");
            
            registrarLog($mysqli, 'Sócios', 'DELETE', $id, $nome, 'Vínculo de Sócio', 'Ativo', 'Removido');
            echo json_encode(['status' => 'success']);
            break;
    }
} catch (Exception $e) {
    if(isset($mysqli) && $mysqli->in_transaction) $mysqli->rollback();
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}