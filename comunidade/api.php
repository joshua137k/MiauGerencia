<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
include '../connection.php';


if (!isset($_SESSION['permissoes']['comunidade']) || $_SESSION['permissoes']['comunidade'] != 1) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Acesso negado']);
    exit;
}

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

$action = $_GET['action'] ?? '';
$response = ['status' => 'error', 'message' => 'Ação inválida'];

try {
    switch ($action) {
        case 'get_full_profile':
            $id = intval($_GET['id'] ?? 0);
            
            if ($id === 0 && isset($_SESSION['usuario_id'])) {
                $userId = intval($_SESSION['usuario_id']);
                $resUser = $mysqli->query("SELECT pessoa_id FROM utilizadores WHERE id = $userId");
                if ($rowUser = $resUser->fetch_assoc()) {
                    $id = intval($rowUser['pessoa_id']);
                }
            }

            if ($id === 0) {
                echo json_encode(['status' => 'error', 'message' => 'ID não especificado.']);
                exit;
            }
            
            $sql = "SELECT p.*, 
                           s.data_admissao, s.estado_quotas, 
                           v.funcao, v.chave_acesso, v.estado as v_estado, v.data_inicio
                    FROM pessoas p
                    LEFT JOIN socios_detalhes s ON p.id = s.pessoa_id
                    LEFT JOIN voluntarios_detalhes v ON p.id = v.pessoa_id
                    WHERE p.id = ?";
            
            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $data = $stmt->get_result()->fetch_assoc();

            if (!$data) {
                throw new Exception("Perfil não encontrado.");
            }

            $sqlAp = "SELECT ap.animal_id, a.nome as animal_nome, ap.tipo_apoio 
                      FROM apadrinhamentos ap
                      JOIN animais a ON ap.animal_id = a.id
                      WHERE ap.pessoa_id = ?";
            $stmtAp = $mysqli->prepare($sqlAp);
            $stmtAp->bind_param("i", $id);
            $stmtAp->execute();
            $data['apadrinhamentos'] = $stmtAp->get_result()->fetch_all(MYSQLI_ASSOC);

            $sqlAd = "SELECT id as animal_id, nome as animal_nome, data_adocao as data 
                      FROM animais 
                      WHERE id_adotante = ?";
            $stmtAd = $mysqli->prepare($sqlAd);
            $stmtAd->bind_param("i", $id);
            $stmtAd->execute();
            $data['adocoes'] = $stmtAd->get_result()->fetch_all(MYSQLI_ASSOC);

            $sqlDo = "SELECT d.id, d.data_doacao, d.tipo, d.descricao_valor, d.estado 
                      FROM doacoes d 
                      WHERE d.pessoa_id = ? 
                      ORDER BY d.data_doacao DESC";
            $stmtDo = $mysqli->prepare($sqlDo);
            $stmtDo->bind_param("i", $id);
            $stmtDo->execute();
            $data['doacoes'] = $stmtDo->get_result()->fetch_all(MYSQLI_ASSOC);

            $data['logs'] = [
                ["data_hora" => $data['data_registo'], "descricao" => "Ficha registada no sistema."]
            ];

            $data['user_is_admin'] = (isset($_SESSION['permissoes']['auditoria']) && $_SESSION['permissoes']['auditoria'] == 1) ? 1 : 0;

            $response = $data;
            break;

        case 'list':
            $search = $_GET['search'] ?? '';
            $page   = intval($_GET['page'] ?? 1);
            $limit  = 10;
            $offset = ($page - 1) * $limit;

            $where = "WHERE 1=1";
            if (!empty($search)) {
                $where .= " AND (nome_completo LIKE '%$search%' OR email LIKE '%$search%')";
            }

            $sql = "SELECT * FROM pessoas $where ORDER BY nome_completo ASC LIMIT $limit OFFSET $offset";
            $totalItems = $mysqli->query("SELECT COUNT(*) as total FROM pessoas $where")->fetch_assoc()['total'];
            $items = $mysqli->query($sql)->fetch_all(MYSQLI_ASSOC);

            $response = [
                'items' => $items,
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page
            ];
            break;

        case 'get':
            $id = intval($_GET['id'] ?? 0);
            $sql = "SELECT * FROM pessoas WHERE id = ?";
            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $response = $stmt->get_result()->fetch_assoc();
            break;

        case 'save_base': 
        case 'save':
            $id = intval($_POST['id'] ?? 0);
            $nome = $_POST['nome_completo'] ?? $_POST['nome'];
            $email = $_POST['email'] ?? '';
            $tel = $_POST['telemovel'] ?? '';
            $nif = $_POST['nif'] ?? '';
            $morada = $_POST['morada'] ?? '';

            $dadosAntigos = null;
            if ($id > 0) {
                $resAntigo = $mysqli->query("SELECT * FROM pessoas WHERE id = $id");
                $dadosAntigos = $resAntigo->fetch_assoc();
            }

            if ($id > 0) {
                $stmt = $mysqli->prepare("UPDATE pessoas SET nome_completo=?, email=?, telemovel=?, nif=?, morada=? WHERE id=?");
                $stmt->bind_param("sssssi", $nome, $email, $tel, $nif, $morada, $id);
            } else {
                $stmt = $mysqli->prepare("INSERT INTO pessoas (nome_completo, email, telemovel, nif, morada) VALUES (?, ?, ?, ?, ?)");
                $stmt->bind_param("sssss", $nome, $email, $tel, $nif, $morada);
            }
            
            if ($stmt->execute()) {
                $final_id = ($id > 0 ? $id : $mysqli->insert_id);
                
                if ($id > 0) {
                    $camposParaLog = [
                        'nome_completo' => $nome, 'email' => $email, 'telemovel' => $tel, 
                        'nif' => $nif, 'morada' => $morada
                    ];
                    foreach ($camposParaLog as $campo => $novo) {
                        $antigo = $dadosAntigos[$campo] ?? null;
                        if ((string)$antigo !== (string)$novo) {
                            $antigo_log = empty($antigo) ? '(vazio)' : $antigo;
                            $novo_log = empty($novo) ? '(vazio)' : $novo;
                            $label = ucfirst(str_replace('_', ' ', $campo));
                            registrarLog($mysqli, 'Comunidade', 'UPDATE', $final_id, $nome, $label, $antigo_log, $novo_log);
                        }
                    }
                } else {
                    registrarLog($mysqli, 'Comunidade', 'INSERT', $final_id, $nome, 'Nova Ficha Pessoal', null, 'Registo Inicial');
                }
                
                $response = ['status' => 'success', 'id' => $final_id];
            }
            break;

        case 'delete':
            $id = intval($_GET['id'] ?? 0);
            $res = $mysqli->query("SELECT nome_completo FROM pessoas WHERE id = $id");
            $nome = $res->fetch_assoc()['nome_completo'] ?? 'Pessoa';
            if ($mysqli->query("DELETE FROM pessoas WHERE id = $id")) {
                registrarLog($mysqli, 'Comunidade', 'DELETE', $id, $nome, 'Ficha', 'Registro Ativo', 'Apagado');
                $response = ['status' => 'success'];
            }
            break;
    }
} catch (Exception $e) {
    if(isset($mysqli) && $mysqli->connect_errno == 0 && $mysqli->in_transaction) $mysqli->rollback();
    $response = ['status' => 'error', 'message' => $e->getMessage()];
}

echo json_encode($response);