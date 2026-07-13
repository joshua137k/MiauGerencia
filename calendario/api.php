<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

include '../connection.php';


if (!isset($_SESSION['permissoes']['calendario']) || $_SESSION['permissoes']['calendario'] != 1) {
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
            $sort     = $_GET['sort'] ?? 'data_evento';
            $order    = $_GET['order'] ?? 'ASC';
            $limit    = intval($_GET['limit'] ?? 999);


            $allowedSort = [
                'id'          => 'c.id',
                'titulo'      => 'c.titulo',
                'data_evento' => 'c.data_evento',
                'hora_evento' => 'c.hora_evento',
                'campanha'    => 'c.campanha'
            ];

            $orderBy = $allowedSort[$sort] ?? 'c.data_evento';
            $orderDir = (strtoupper($order) === 'DESC') ? 'DESC' : 'ASC';

            $sql = "SELECT c.*, p.nome_completo as pessoa_nome, a.nome as animal_nome 
                    FROM calendario c
                    LEFT JOIN pessoas p ON c.pessoa_id = p.id
                    LEFT JOIN animais a ON c.animal_id = a.id
                    ORDER BY $orderBy $orderDir, c.hora_evento ASC
                    LIMIT ?";

            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param("i", $limit);
            $stmt->execute();
            
            $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
            $response = ['items' => $items];
            break;

        case 'get':
            $id = intval($_GET['id'] ?? 0);
            $stmt = $mysqli->prepare("SELECT * FROM calendario WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $result = $stmt->get_result()->fetch_assoc();
            $response = $result ?: ['status' => 'error', 'message' => 'Não encontrado'];
            break;

        case 'save':
            $id = intval($_POST['id'] ?? 0);
            $pessoa_id = !empty($_POST['pessoa_id']) ? intval($_POST['pessoa_id']) : null;
            $animal_id = !empty($_POST['animal_id']) ? intval($_POST['animal_id']) : null;
            
            $dadosAntigos = null;
            if ($id > 0) {
                $resAntigo = $mysqli->query("SELECT * FROM calendario WHERE id = $id");
                $dadosAntigos = $resAntigo->fetch_assoc();
            }

            $campos = ['titulo', 'data_evento', 'hora_evento', 'campanha', 'observacoes', 'pessoa_id', 'animal_id'];

            $setQuery = [];
            $tipos = "";
            $valores = [];

            foreach ($campos as $campo) {
                $valor = $_POST[$campo] ?? null;
                if (empty($valor)) $valor = null;
                
                $setQuery[] = "`$campo` = ?";
                $valores[] = $valor;
                $tipos .= (in_array($campo, ['pessoa_id', 'animal_id'])) ? "i" : "s";
            }

            if ($id > 0) {
                $sql = "UPDATE calendario SET " . implode(', ', $setQuery) . " WHERE id = ?";
                $tipos .= "i";
                $valores[] = $id;
            } else {
                $sql = "INSERT INTO calendario SET " . implode(', ', $setQuery);
            }

            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param($tipos, ...$valores);
            
            if ($stmt->execute()) {
                $final_id = ($id > 0) ? $id : $mysqli->insert_id;

                $campanha = $_POST['campanha'] ?? '';
                $animal_id_cal = !empty($_POST['animal_id']) ? intval($_POST['animal_id']) : 0;
                $data_evento = $_POST['data_evento'] ?? '';
                $titulo_evento = $_POST['titulo'] ?? 'Consulta';

                if ($campanha === 'Saúde' && $animal_id_cal > 0 && $id == 0) {
                    $check = $mysqli->query("SELECT id FROM medicina WHERE animal_id = $animal_id_cal AND data_intervencao = '$data_evento' AND procedimento = '$titulo_evento'");
                    
                    if ($check->num_rows == 0) {
                        $stmtMed = $mysqli->prepare("INSERT INTO medicina (animal_id, procedimento, data_intervencao, veterinario) VALUES (?, ?, ?, 'A definir')");
                        $stmtMed->bind_param("iss", $animal_id_cal, $titulo_evento, $data_evento);
                        $stmtMed->execute();
                    }
                }

                if ($id > 0) {
                    foreach ($campos as $campo) {
                        $novo = $_POST[$campo] ?? null;
                        if (empty($novo)) $novo = null;
                        
                        $antigo = $dadosAntigos[$campo] ?? null;
                        if (empty($antigo)) $antigo = null;
                        
                        if ((string)$antigo !== (string)$novo) {
                            $antigo_log = empty($antigo) ? '(vazio)' : $antigo;
                            $novo_log = empty($novo) ? '(vazio)' : $novo;
                            $label = ucfirst(str_replace('_', ' ', $campo));
                            registrarLog($mysqli, 'Calendário', 'UPDATE', $final_id, $_POST['titulo'], $label, $antigo_log, $novo_log);
                        }
                    }
                } else {
                    registrarLog($mysqli, 'Calendário', 'INSERT', $final_id, $_POST['titulo'], 'Novo Evento', null, $_POST['data_evento']);
                }

                $response = ['status' => 'success'];
            }
            break;

        case 'search_entities':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $res = $mysqli->query("SELECT id, nome_completo as nome FROM pessoas WHERE nome_completo LIKE '$q' LIMIT 10");
            echo json_encode($res->fetch_all(MYSQLI_ASSOC)); exit;

        case 'search_animals':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $res = $mysqli->query("SELECT id, nome FROM animais WHERE nome LIKE '$q' LIMIT 10");
            echo json_encode($res->fetch_all(MYSQLI_ASSOC)); exit;

        case 'delete':
            $id = intval($_GET['id'] ?? 0);
            $res = $mysqli->query("SELECT titulo FROM calendario WHERE id = $id");
            $titulo = $res->fetch_assoc()['titulo'] ?? 'Evento';
            if ($mysqli->query("DELETE FROM calendario WHERE id = $id")) {
                registrarLog($mysqli, 'Calendário', 'DELETE', $id, $titulo, 'Agenda', 'Existente', 'Apagado');
                $response = ['status' => 'success'];
            }
            break;
    }
} catch (Exception $e) {
    $response = ['status' => 'error', 'message' => $e->getMessage()];
}

echo json_encode($response);