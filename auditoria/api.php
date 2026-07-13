<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
include '../connection.php'; 

if (!isset($_SESSION['permissoes']['auditoria']) || $_SESSION['permissoes']['auditoria'] != 1) {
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
            $limit  = 15;
            $offset = ($page - 1) * $limit;
            
            $search = $_GET['search'] ?? '';
            $modulo = $_GET['modulo'] ?? '';
            $tipo_acao = $_GET['acao'] ?? ''; 

            $where = ["1=1"];
            if (!empty($search)) {
                $where[] = "(usuario_nome LIKE '%$search%' OR entidade_nome LIKE '%$search%' OR campo LIKE '%$search%')";
            }
            if (!empty($modulo)) {
                $where[] = "modulo = '$modulo'";
            }
            if (!empty($tipo_acao)) {
                $where[] = "acao = '$tipo_acao'";
            }

            $whereSql = implode(" AND ", $where);

            // CTE para agrupar as ações que ocorrem com um intervalo menor que 15 minutos (Sessões de Atividade)
            $cte = "
                WITH CTE_Lags AS (
                    SELECT id, data_hora, usuario_nome, modulo, acao,
                           LAG(data_hora) OVER (PARTITION BY usuario_nome ORDER BY data_hora) as prev_data_hora
                    FROM auditoria
                    WHERE $whereSql
                ),
                CTE_Groups AS (
                    SELECT *,
                           SUM(CASE WHEN prev_data_hora IS NULL OR TIMESTAMPDIFF(MINUTE, prev_data_hora, data_hora) > 15 THEN 1 ELSE 0 END) 
                           OVER (PARTITION BY usuario_nome ORDER BY data_hora) as session_id
                    FROM CTE_Lags
                )
            ";

            // Conta o número total de "Sessões" (Blocos)
            $countQuery = "$cte SELECT COUNT(DISTINCT CONCAT(usuario_nome, '_', session_id)) as total FROM CTE_Groups";
            $totalItems = $mysqli->query($countQuery)->fetch_assoc()['total'];

            // Agrupa os detalhes de cada Sessão para exibir na tabela principal
            $sql = "$cte 
                    SELECT 
                        MIN(id) as id,
                        MIN(data_hora) as data_inicio,
                        MAX(data_hora) as data_fim,
                        usuario_nome,
                        COUNT(*) as qtd_alteracoes,
                        GROUP_CONCAT(id ORDER BY data_hora ASC SEPARATOR ',') as ids_grupo,
                        GROUP_CONCAT(DISTINCT modulo SEPARATOR ', ') as modulos_afetados,
                        GROUP_CONCAT(DISTINCT acao SEPARATOR ', ') as acoes_feitas
                    FROM CTE_Groups 
                    GROUP BY usuario_nome, session_id 
                    ORDER BY data_fim DESC 
                    LIMIT $limit OFFSET $offset";
            
            $result = $mysqli->query($sql);
            $items = $result->fetch_all(MYSQLI_ASSOC);

            // Formata as horas. Ex: "14:54 às 15:01"
            foreach ($items as &$item) {
                $dInicio = strtotime($item['data_inicio']);
                $dFim = strtotime($item['data_fim']);
                
                $item['data_hora_display'] = date('d/m/Y H:i', $dFim);
                if (date('H:i', $dInicio) !== date('H:i', $dFim)) {
                    $item['data_hora_display'] = date('d/m/Y', $dFim) . '<br><small style="color:#888;">' . date('H:i', $dInicio) . ' às ' . date('H:i', $dFim) . '</small>';
                }
            }

            $response = [
                'items' => $items,
                'totalPages' => ceil($totalItems / $limit),
                'currentPage' => $page,
                'totalItems' => $totalItems
            ];
            break;

        case 'get_stats':
            $res = $mysqli->query("SELECT acao, COUNT(*) as qtd FROM auditoria GROUP BY acao");
            $response = $res->fetch_all(MYSQLI_ASSOC);
            break;

        // Traz as linhas detalhadas todas juntas para preencher a janela Modal
        case 'get_group':
            $ids = $_GET['ids'] ?? '';
            
            if (!preg_match('/^[0-9,]+$/', $ids)) {
                echo json_encode(['status' => 'error', 'message' => 'IDs inválidos']);
                exit;
            }

            // Ordena do mais antigo para o mais recente dentro do bloco
            $sql = "SELECT * FROM auditoria WHERE id IN ($ids) ORDER BY data_hora ASC, id ASC";
            $res = $mysqli->query($sql);
            $logs = $res->fetch_all(MYSQLI_ASSOC);
            
            if (count($logs) > 0) {
                $response = [
                    'status' => 'success',
                    'info_geral' => [
                        'usuario_nome' => $logs[0]['usuario_nome'],
                        'data_inicio' => date('d/m/Y H:i', strtotime($logs[0]['data_hora'])),
                        'data_fim' => date('d/m/Y H:i', strtotime(end($logs)['data_hora'])),
                    ],
                    'alteracoes' => $logs
                ];
            } else {
                $response = ['status' => 'error', 'message' => 'Logs não encontrados'];
            }
            break;
    } 

} catch (Exception $e) {
    $response = ['status' => 'error', 'message' => $e->getMessage()];
}

echo json_encode($response);
?>