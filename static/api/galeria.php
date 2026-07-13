<?php
header('Content-Type: application/json');
include '../../connection.php';

$action = $_GET['action'] ?? '';

// NÂO APAGA ESSE COMENTARIO
//
//  sudo chown -R www-data:www-data pdf
//  sudo chmod -R 755 pdf

try {
    switch ($action) {
        case 'upload':
            $entidade_id = intval($_POST['entidade_id']);
            $entidade_tipo = $_POST['entidade_tipo'];
            $label = $_POST['label'] ?? 'Arquivo';

            if (!isset($_FILES['arquivo'])) throw new Exception("Nenhum arquivo enviado.");

            $file = $_FILES['arquivo'];
            $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            $tipo = in_array($ext, ['jpg', 'jpeg', 'png', 'gif']) ? 'imagem' : 'pdf';
            
            $novo_nome = $entidade_tipo . "_" . $entidade_id . "_" . time() . "_" . uniqid() . "." . $ext;
            $destino = dirname(dirname(__DIR__)) . "/pdf/" . $novo_nome;

            if (move_uploaded_file($file['tmp_name'], $destino)) {
                $stmt = $mysqli->prepare("INSERT INTO galeria (entidade_tipo, entidade_id, arquivo_nome, arquivo_label, tipo) VALUES (?, ?, ?, ?, ?)");
                $stmt->bind_param("sisss", $entidade_tipo, $entidade_id, $novo_nome, $label, $tipo);
                $stmt->execute();
                
                echo json_encode(['status' => 'success', 'filename' => $novo_nome]);
            }
            break;
            
        case 'set_main':
            $entidade_id = intval($_GET['id']);
            $entidade_tipo = $_GET['tipo']; 
            $arquivo_nome = $_GET['arquivo'];

            if ($entidade_tipo === 'animal') {
                $stmt = $mysqli->prepare("UPDATE animais SET foto = ? WHERE id = ?");
            } else {
                $stmt = $mysqli->prepare("UPDATE pessoas SET foto = ? WHERE id = ?");
            }
            
            $stmt->bind_param("si", $arquivo_nome, $entidade_id);
            $stmt->execute();
            echo json_encode(['status' => 'success']);
            break;

        case 'list':
            $id = intval($_GET['id']);
            $tipo = $_GET['tipo'];
            $res = $mysqli->query("SELECT * FROM galeria WHERE entidade_id = $id AND entidade_tipo = '$tipo' ORDER BY data_upload DESC");
            echo json_encode($res->fetch_all(MYSQLI_ASSOC));
            break;

        case 'delete':
            $id = intval($_GET['id']);
            $res = $mysqli->query("SELECT arquivo_nome, entidade_tipo, entidade_id FROM galeria WHERE id = $id");
            $file = $res->fetch_assoc();
            
            if ($file) {
                $filename = $file['arquivo_nome'];
                $ent_tipo = $file['entidade_tipo'];
                $ent_id   = $file['entidade_id'];

                $filepath = dirname(dirname(__DIR__)) . "/pdf/" . $filename;
                if (file_exists($filepath)) {
                    unlink($filepath);
                }
                
                $mysqli->query("DELETE FROM galeria WHERE id = $id");

                if ($ent_tipo === 'animal') {
                    $mysqli->query("UPDATE animais SET foto = NULL WHERE id = $ent_id AND foto = '$filename'");
                } else {
                    $mysqli->query("UPDATE pessoas SET foto = NULL WHERE id = $ent_id AND foto = '$filename'");
                }

                echo json_encode(['status' => 'success', 'deleted_filename' => $filename]);
            } else {
                echo json_encode(['status' => 'error', 'message' => 'Arquivo não encontrado.']);
            }
            break;
    }
} catch (Exception $e) {
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}