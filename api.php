<?php
header('Content-Type: application/json');
include 'connection.php'; 

$response = [];

try {

    $res = $mysqli->query("SELECT COUNT(*) as total FROM animais WHERE adotado = 0 AND (estado != 'Falecido' OR estado IS NULL)");
    $response['total_animais'] = $res->fetch_assoc()['total'];

    $res = $mysqli->query("SELECT COUNT(*) as total FROM animais 
                           WHERE adotado = 1 
                           AND MONTH(data_adocao) = MONTH(CURRENT_DATE()) 
                           AND YEAR(data_adocao) = YEAR(CURRENT_DATE())");
    $response['total_adocoes'] = $res->fetch_assoc()['total'];

    $res = $mysqli->query("SELECT COUNT(*) as total FROM medicina 
                           WHERE data_reforco <= CURRENT_DATE() 
                           AND data_reforco IS NOT NULL 
                           AND data_reforco != '0000-00-00'");
    $response['vacinas_pendentes'] = $res->fetch_assoc()['total'];


    $res = $mysqli->query("SELECT COUNT(*) as total 
                           FROM inventario i
                           LEFT JOIN inventario_config c ON i.categoria = c.categoria
                           WHERE i.quantidade <= i.stock_minimo 
                           OR i.quantidade <= COALESCE(c.minimo, 5)");
    $response['rutura_stock'] = $res->fetch_assoc()['total'];

    $res = $mysqli->query("SELECT 
        SUM(CASE WHEN tipo = 'Receita' THEN valor ELSE 0 END) - 
        SUM(CASE WHEN tipo = 'Despesa' THEN valor ELSE 0 END) as saldo FROM balancete");
    $row = $res->fetch_assoc();
    $saldo = $row['saldo'] ?? 0;
    $response['saldo'] = number_format($saldo, 2, ',', '.') . ' €';

    $res = $mysqli->query("SELECT b.descricao, b.valor, b.tipo, p.nome_completo as pessoa, a.nome as animal
                           FROM balancete b
                           LEFT JOIN pessoas p ON b.pessoa_id = p.id
                           LEFT JOIN animais a ON b.animal_id = a.id
                           ORDER BY b.data_movimento DESC, b.id DESC LIMIT 3");
    
    $transacoes = [];
    while($row = $res->fetch_assoc()) {
        if ($row['animal']) $row['descricao'] .= " (" . $row['animal'] . ")";
        $transacoes[] = $row;
    }
    $response['transacoes'] = $transacoes;

    $res = $mysqli->query("SELECT titulo, data_evento, hora_evento 
                           FROM calendario 
                           WHERE data_evento >= CURRENT_DATE() 
                           ORDER BY data_evento ASC LIMIT 5");
    $response['calendario_eventos'] = $res ? $res->fetch_all(MYSQLI_ASSOC) : [];

    


} catch (Exception $e) {
    $response['error'] = $e->getMessage();
}
$response['permissoes'] = $_SESSION['permissoes'] ?? [];
echo json_encode($response);