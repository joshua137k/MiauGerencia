<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
include '../connection.php'; 


if (!isset($_SESSION['permissoes']['balancete']) || $_SESSION['permissoes']['balancete'] != 1) {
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
            $page   = intval($_GET['page'] ?? 1);
            $limit  = 10;
            $offset = ($page - 1) * $limit;
            $search = $_GET['search'] ?? '';
            $searchField = $_GET['searchField'] ?? 'all';
            $tipo   = $_GET['tipo'] ?? '';
            $categoria = $_GET['categoria'] ?? '';
            $mes = $_GET['mes'] ?? '';
            $ano = $_GET['ano'] ?? '';

            $sort   = $_GET['sort'] ?? 'data_movimento';
            $order  = $_GET['order'] ?? 'DESC';

            $where = [];
            if (!empty($search)) {
                if ($searchField === 'all') {
                    $where[] = "(descricao LIKE '%$search%' OR categoria LIKE '%$search%')";
                } else {
                    $where[] = "$searchField LIKE '%$search%'";
                }
            }
            if (!empty($tipo)) $where[] = "tipo = '$tipo'";
            if (!empty($categoria)) $where[] = "categoria = '$categoria'";
            
            if (!empty($ano)) {
                $where[] = "YEAR(data_movimento) = " . intval($ano);
            }

            if (!empty($mes)) {
                $where[] = "MONTH(data_movimento) = " . intval($mes);
                if (empty($ano)) {
                    $where[] = "YEAR(data_movimento) = YEAR(CURRENT_DATE())";
                }
            }

            $whereSql = !empty($where) ? "WHERE " . implode(" AND ", $where) : "";

            $totals = $mysqli->query("SELECT 
                SUM(CASE WHEN tipo = 'Receita' THEN valor ELSE 0 END) as receitas,
                SUM(CASE WHEN tipo = 'Despesa' THEN valor ELSE 0 END) as despesas
                FROM balancete $whereSql")->fetch_assoc();

            $receitas = floatval($totals['receitas'] ?? 0);
            $despesas = floatval($totals['despesas'] ?? 0);
            $saldo = $receitas - $despesas;

            $totalItems = $mysqli->query("SELECT COUNT(*) as total FROM balancete $whereSql")->fetch_assoc()['total'];
            
            $sql = "SELECT b.*, p.nome_completo as pessoa_nome, a.nome as animal_nome 
                    FROM balancete b
                    LEFT JOIN pessoas p ON b.pessoa_id = p.id
                    LEFT JOIN animais a ON b.animal_id = a.id
                    $whereSql 
                    ORDER BY $sort $order 
                    LIMIT $limit OFFSET $offset";
            
            $result = $mysqli->query($sql);
            
            $response = [
                'items' => $result->fetch_all(MYSQLI_ASSOC),
                'summary' => [
                    'receitas' => number_format($receitas, 2, ',', '.') . ' €',
                    'despesas' => number_format($despesas, 2, ',', '.') . ' €',
                    'saldo' => number_format($saldo, 2, ',', '.') . ' €',
                    'saldo_status' => ($saldo >= 0 ? 'positivo' : 'negativo')
                ],
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page
            ];
            break;

        case 'get':
            $id = intval($_GET['id'] ?? 0);
            $stmt = $mysqli->prepare("SELECT * FROM balancete WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $response = $stmt->get_result()->fetch_assoc();
            break;

        case 'save':
            $id = intval($_POST['id'] ?? 0);
            $pessoa_id = !empty($_POST['pessoa_id']) ? intval($_POST['pessoa_id']) : null;
            $animal_id = !empty($_POST['animal_id']) ? intval($_POST['animal_id']) : null;
            $valor_novo = floatval($_POST['valor'] ?? 0);
            $descricao = $_POST['descricao'] ?? 'Sem descrição';

            $dadosAntigos = null;
            if ($id > 0) {
                $res = $mysqli->query("SELECT * FROM balancete WHERE id = $id");
                $dadosAntigos = $res->fetch_assoc();
            }

            $dados = [
                $_POST['data_movimento'], 
                $_POST['descricao'], 
                $_POST['categoria'], 
                $_POST['tipo'], 
                $valor_novo,
                $pessoa_id,
                $animal_id
            ];

            if ($id > 0) {
                $sql = "UPDATE balancete SET data_movimento=?, descricao=?, categoria=?, tipo=?, valor=?, pessoa_id=?, animal_id=? WHERE id=?";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("ssssdiii", ...array_merge($dados, [$id]));
            } else {
                $sql = "INSERT INTO balancete (data_movimento, descricao, categoria, tipo, valor, pessoa_id, animal_id) VALUES (?, ?, ?, ?, ?, ?, ?)";
                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param("ssssdii", ...$dados);
            }

            if ($stmt->execute()) {
                $final_id = ($id > 0) ? $id : $mysqli->insert_id;

                if ($id > 0) {
                    $camposVerificar = [
                        'valor' => 'Valor (€)', 
                        'descricao' => 'Descrição', 
                        'categoria' => 'Categoria', 
                        'tipo' => 'Tipo de Movimento'
                    ];

                    foreach ($camposVerificar as $coluna => $label) {
                        $novo = $_POST[$coluna];
                        $antigo = $dadosAntigos[$coluna];

                        if ($antigo != $novo) {
                            registrarLog($mysqli, 'Financeiro', 'UPDATE', $final_id, $descricao, $label, $antigo, $novo);
                        }
                    }
                } else {
                    registrarLog($mysqli, 'Financeiro', 'INSERT', $final_id, $descricao, 'Lançamento', null, "Criado com valor $valor_novo €");
                }

                $response = ['status' => 'success'];
            }
            break;

        case 'search_entities':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $res = $mysqli->query("SELECT id, nome_completo as nome FROM pessoas WHERE nome_completo LIKE '$q' LIMIT 10");
            $response = $res->fetch_all(MYSQLI_ASSOC);
            break;
            
        case 'search_animals':
            $q = "%" . ($_GET['q'] ?? '') . "%";
            $res = $mysqli->query("SELECT id, nome FROM animais WHERE nome LIKE '$q' LIMIT 10");
            $response = $res->fetch_all(MYSQLI_ASSOC);
            break;


        case 'get_comparison_data':
            $ano = intval($_GET['ano'] ?? date('Y'));
            $anoAnterior = $ano - 1;

            function getTotals($mysqli, $ano) {
                $sql = "SELECT tipo, categoria, SUM(valor) as total 
                        FROM balancete WHERE YEAR(data_movimento) = $ano 
                        GROUP BY tipo, categoria";
                $res = $mysqli->query($sql);
                $data = ['Receita' => [], 'Despesa' => []];
                while($row = $res->fetch_assoc()) {
                    $data[$row['tipo']][$row['categoria']] = floatval($row['total']);
                }
                return $data;
            }

            $dadosAnoAtual = getTotals($mysqli, $ano);
            $dadosAnoAnterior = getTotals($mysqli, $anoAnterior);

            $response = [
                'atual' => $dadosAnoAtual,
                'anterior' => $dadosAnoAnterior,
                'ano_label' => $ano,
                'anterior_label' => $anoAnterior
            ];
            break;


        case 'get_analytics':
            $ano = intval($_GET['ano'] ?? date('Y'));
            
            $sqlMensal = "SELECT 
                            MONTH(data_movimento) as mes, 
                            SUM(CASE WHEN tipo = 'Receita' THEN valor ELSE 0 END) as receitas,
                            SUM(CASE WHEN tipo = 'Despesa' THEN valor ELSE 0 END) as despesas
                        FROM balancete WHERE YEAR(data_movimento) = $ano
                        GROUP BY MONTH(data_movimento)";

            $sqlCatReceitas = "SELECT categoria, SUM(valor) as total FROM balancete 
                            WHERE tipo = 'Receita' AND YEAR(data_movimento) = $ano GROUP BY categoria";
                            
            $sqlCatDespesas = "SELECT categoria, SUM(valor) as total FROM balancete 
                            WHERE tipo = 'Despesa' AND YEAR(data_movimento) = $ano GROUP BY categoria";

            $response = [
                'mensal' => $mysqli->query($sqlMensal)->fetch_all(MYSQLI_ASSOC),
                'cat_receitas' => $mysqli->query($sqlCatReceitas)->fetch_all(MYSQLI_ASSOC),
                'cat_despesas' => $mysqli->query($sqlCatDespesas)->fetch_all(MYSQLI_ASSOC)
            ];
            break;

        case 'delete':
            $id = intval($_GET['id'] ?? 0);
            
            $res = $mysqli->query("SELECT descricao, valor FROM balancete WHERE id = $id");
            $transacao = $res->fetch_assoc();

            if ($transacao) {
                $stmt = $mysqli->prepare("DELETE FROM balancete WHERE id = ?");
                $stmt->bind_param("i", $id);
                
                if ($stmt->execute()) {
                    $detalhe = "Valor: " . $transacao['valor'] . " €";
                    registrarLog($mysqli, 'Financeiro', 'DELETE', $id, $transacao['descricao'], 'Remoção', $detalhe, 'Apagado');
                    $response = ['status' => 'success'];
                }
            }
            break;
    }
} catch (Exception $e) { $response = ['status' => 'error', 'message' => $e->getMessage()]; }

echo json_encode($response);