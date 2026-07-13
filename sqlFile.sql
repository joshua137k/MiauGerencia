CREATE DATABASE IF NOT EXISTS `miau2` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci;
USE `miau2`;

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";




CREATE TABLE `animais` (
  `id` int(11) NOT NULL,
  `nome` varchar(100) NOT NULL,
  `especie` varchar(50) DEFAULT NULL,
  `raca` varchar(50) DEFAULT NULL,
  `genero` enum('Macho','Fêmea','Desconhecido') DEFAULT 'Desconhecido',
  `porte` varchar(50) DEFAULT NULL,
  `cor` varchar(100) DEFAULT NULL,
  `pelo` varchar(50) DEFAULT NULL,
  `data_nascimento` date DEFAULT NULL,
  `chip` varchar(50) DEFAULT NULL,
  `data_chip` date DEFAULT NULL,
  `data_entrada` date DEFAULT NULL,
  `modo_entrada` varchar(100) DEFAULT NULL,
  `estado` varchar(50) DEFAULT NULL,
  `localizacao` varchar(100) DEFAULT NULL,
  `esterilizado` tinyint(1) DEFAULT 0,
  `data_esterilizacao` date DEFAULT NULL,
  `local_esterilizacao` varchar(100) DEFAULT NULL,
  `desparasitado` tinyint(1) DEFAULT 0,
  `clinica_responsavel` varchar(100) DEFAULT NULL,
  `adotado` tinyint(1) NOT NULL DEFAULT 0,
  `id_adotante` int(11) DEFAULT NULL,
  `data_adocao` date DEFAULT NULL,
  `foto` varchar(255) DEFAULT NULL,
  `observacoes` text DEFAULT NULL,
  `tem_doenca` tinyint(1) DEFAULT 0,
  `doenca_nome` varchar(255) DEFAULT NULL,
  `data_obito` date DEFAULT NULL,
  `causa_morte` varchar(255) DEFAULT NULL,
  `obs_obito` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `apadrinhamentos` (
  `id` int(11) NOT NULL,
  `animal_id` int(11) NOT NULL,
  `pessoa_id` int(11) NOT NULL,
  `tipo_apoio` enum('Total','Apoio Saúde','Apoio Alimentar') NOT NULL,
  `data_inicio` date NOT NULL,
  `valor_mensal` decimal(10,2) DEFAULT 0.00
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `auditoria` (
  `id` int(11) NOT NULL,
  `data_hora` datetime DEFAULT current_timestamp(),
  `usuario_id` int(11) DEFAULT NULL,
  `usuario_nome` varchar(100) DEFAULT 'Sistema',
  `modulo` varchar(50) NOT NULL,
  `acao` enum('INSERT','UPDATE','DELETE') NOT NULL,
  `entidade_id` int(11) DEFAULT NULL,
  `entidade_nome` varchar(255) DEFAULT NULL,
  `campo` varchar(100) DEFAULT NULL,
  `valor_antigo` text DEFAULT NULL,
  `valor_novo` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;


CREATE TABLE `balancete` (
  `id` int(11) NOT NULL,
  `data_movimento` date NOT NULL,
  `descricao` varchar(255) NOT NULL,
  `categoria` varchar(100) DEFAULT NULL,
  `tipo` enum('Receita','Despesa') NOT NULL,
  `valor` decimal(10,2) NOT NULL,
  `pessoa_id` int(11) DEFAULT NULL,
  `animal_id` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;


CREATE TABLE `calendario` (
  `id` int(11) NOT NULL,
  `titulo` varchar(255) NOT NULL,
  `data_evento` date NOT NULL,
  `hora_evento` time NOT NULL,
  `campanha` varchar(100) DEFAULT NULL,
  `criado_em` timestamp NULL DEFAULT current_timestamp(),
  `observacoes` text DEFAULT NULL,
  `pessoa_id` int(11) DEFAULT NULL,
  `animal_id` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;


CREATE TABLE `doacoes` (
  `id` int(11) NOT NULL,
  `pessoa_id` int(11) DEFAULT NULL,
  `doador_nome_manual` varchar(255) DEFAULT NULL,
  `data_doacao` date NOT NULL,
  `tipo` varchar(50) NOT NULL,
  `descricao_valor` varchar(255) NOT NULL,
  `estado` varchar(50) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `processado_inventario` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `galeria` (
  `id` int(11) NOT NULL,
  `entidade_tipo` enum('animal','pessoa') NOT NULL,
  `entidade_id` int(11) NOT NULL,
  `arquivo_nome` varchar(255) NOT NULL,
  `arquivo_label` varchar(255) DEFAULT NULL,
  `tipo` enum('pdf','imagem') NOT NULL,
  `data_upload` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;


CREATE TABLE `inventario` (
  `id` int(11) NOT NULL,
  `item` varchar(255) NOT NULL,
  `categoria` varchar(255) DEFAULT NULL,
  `quantidade` decimal(10,2) DEFAULT 0.00,
  `unidade` varchar(50) DEFAULT NULL,
  `data_entrada` date DEFAULT curdate(),
  `preco_venda` decimal(10,2) DEFAULT NULL,
  `stock_minimo` decimal(10,2) DEFAULT 5.00,
  `data_atualizacao` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `inventario_config` (
  `categoria` varchar(50) NOT NULL,
  `minimo` decimal(10,2) DEFAULT 5.00
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `inventario_movimentos` (
  `id` int(11) NOT NULL,
  `inventario_id` int(11) NOT NULL,
  `usuario_id` int(11) NOT NULL,
  `usuario_nome` varchar(255) NOT NULL,
  `tipo_movimento` enum('Entrada','Saida') NOT NULL,
  `quantidade` decimal(10,2) NOT NULL,
  `motivo` varchar(255) DEFAULT NULL,
  `data_movimento` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;


CREATE TABLE `medicina` (
  `id` int(11) NOT NULL,
  `animal_id` int(11) NOT NULL,
  `procedimento` varchar(100) NOT NULL,
  `data_intervencao` date NOT NULL,
  `data_reforco` date DEFAULT NULL,
  `veterinario` varchar(255) DEFAULT NULL,
  `custo` decimal(10,2) DEFAULT 0.00,
  `data_criacao` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `opcoes_sistema` (
  `id` int(11) NOT NULL,
  `grupo` varchar(50) NOT NULL,
  `valor` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `pessoas` (
  `id` int(11) NOT NULL,
  `nome_completo` varchar(255) NOT NULL,
  `nif` varchar(20) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `telemovel` varchar(20) DEFAULT NULL,
  `morada` varchar(255) DEFAULT NULL,
  `foto` varchar(255) DEFAULT NULL,
  `data_registo` timestamp NULL DEFAULT current_timestamp(),
  `e_socio` tinyint(1) DEFAULT 0,
  `e_voluntario` tinyint(1) DEFAULT 0,
  `e_padrinho` tinyint(1) DEFAULT 0,
  `e_adotante` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `socios_detalhes` (
  `pessoa_id` int(11) NOT NULL,
  `data_admissao` date DEFAULT NULL,
  `estado_quotas` enum('Regularizadas','Em atraso') DEFAULT 'Regularizadas',
  `estado_socio` varchar(20) DEFAULT 'Ativo'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;



CREATE TABLE `utilizadores` (
  `id` int(11) NOT NULL,
  `pessoa_id` int(11) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `permissoes` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;


CREATE TABLE `voluntarios_detalhes` (
  `pessoa_id` int(11) NOT NULL,
  `funcao` varchar(100) DEFAULT NULL,
  `chave_acesso` tinyint(1) DEFAULT 0,
  `estado` enum('Sénior','Inativo','Novo') DEFAULT 'Novo',
  `data_inicio` date DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_uca1400_ai_ci;


ALTER TABLE `animais`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_animal_adotante` (`id_adotante`);

ALTER TABLE `apadrinhamentos`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_padrinho_animal` (`animal_id`),
  ADD KEY `fk_padrinho_pessoa` (`pessoa_id`);

ALTER TABLE `auditoria`
  ADD PRIMARY KEY (`id`);


ALTER TABLE `balancete`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_balancete_pessoa` (`pessoa_id`),
  ADD KEY `fk_balancete_animal` (`animal_id`);

ALTER TABLE `calendario`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_cal_pessoa` (`pessoa_id`),
  ADD KEY `fk_cal_animal` (`animal_id`);


ALTER TABLE `doacoes`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_doacao_pessoa` (`pessoa_id`);


ALTER TABLE `galeria`
  ADD PRIMARY KEY (`id`);


ALTER TABLE `inventario`
  ADD PRIMARY KEY (`id`);


ALTER TABLE `inventario_config`
  ADD PRIMARY KEY (`categoria`);


ALTER TABLE `inventario_movimentos`
  ADD PRIMARY KEY (`id`),
  ADD KEY `inventario_id` (`inventario_id`);


ALTER TABLE `medicina`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_medicina_animal` (`animal_id`);


ALTER TABLE `opcoes_sistema`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uk_grupo_valor` (`grupo`,`valor`);


ALTER TABLE `pessoas`
  ADD PRIMARY KEY (`id`);


ALTER TABLE `socios_detalhes`
  ADD PRIMARY KEY (`pessoa_id`);


ALTER TABLE `utilizadores`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `fk_user_pessoa` (`pessoa_id`);


ALTER TABLE `voluntarios_detalhes`
  ADD PRIMARY KEY (`pessoa_id`);


ALTER TABLE `animais`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `apadrinhamentos`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `auditoria`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `balancete`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `calendario`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `doacoes`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `galeria`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `inventario`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `inventario_movimentos`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `medicina`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `opcoes_sistema`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `pessoas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `utilizadores`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;


ALTER TABLE `animais`
  ADD CONSTRAINT `fk_animal_adotante` FOREIGN KEY (`id_adotante`) REFERENCES `pessoas` (`id`) ON DELETE SET NULL;


ALTER TABLE `apadrinhamentos`
  ADD CONSTRAINT `fk_padrinho_animal` FOREIGN KEY (`animal_id`) REFERENCES `animais` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_padrinho_pessoa` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas` (`id`) ON DELETE CASCADE;


ALTER TABLE `balancete`
  ADD CONSTRAINT `fk_balancete_animal` FOREIGN KEY (`animal_id`) REFERENCES `animais` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_balancete_pessoa` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas` (`id`) ON DELETE SET NULL;


ALTER TABLE `calendario`
  ADD CONSTRAINT `fk_cal_animal` FOREIGN KEY (`animal_id`) REFERENCES `animais` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_cal_pessoa` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas` (`id`) ON DELETE SET NULL;


ALTER TABLE `doacoes`
  ADD CONSTRAINT `fk_doacao_pessoa` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas` (`id`) ON DELETE SET NULL;


ALTER TABLE `inventario_movimentos`
  ADD CONSTRAINT `1` FOREIGN KEY (`inventario_id`) REFERENCES `inventario` (`id`) ON DELETE CASCADE;


ALTER TABLE `medicina`
  ADD CONSTRAINT `fk_medicina_animal` FOREIGN KEY (`animal_id`) REFERENCES `animais` (`id`) ON DELETE CASCADE;


ALTER TABLE `socios_detalhes`
  ADD CONSTRAINT `fk_socio_pessoa` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas` (`id`) ON DELETE CASCADE;


ALTER TABLE `utilizadores`
  ADD CONSTRAINT `fk_user_pessoa` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas` (`id`) ON DELETE CASCADE;


ALTER TABLE `voluntarios_detalhes`
  ADD CONSTRAINT `fk_voluntario_pessoa` FOREIGN KEY (`pessoa_id`) REFERENCES `pessoas` (`id`) ON DELETE CASCADE;
COMMIT;

INSERT INTO `pessoas` (`id`, `nome_completo`, `nif`, `email`, `telemovel`, `morada`, `foto`, `data_registo`, `e_socio`, `e_voluntario`, `e_padrinho`, `e_adotante`) VALUES
(17, 'admin', '', 'admin@admin.com', '', '', NULL, '2026-06-30 20:33:11', 0, 0, 0, 0);

INSERT INTO `utilizadores` (`id`, `pessoa_id`, `email`, `password`, `permissoes`) VALUES
(13, 17, 'admin@admin.com', '$2y$10$tfm6P/ii5C6nD0d3nzZWt.0DgWc1Jp5gSiL0hbbqYSxxZUWxGuEXS', '{\"animais\":\"1\",\"doacoes\":\"1\",\"calendario\":\"1\",\"inventario\":\"1\",\"socios\":\"1\",\"voluntarios\":\"1\",\"medicina\":\"1\",\"balancete\":\"1\",\"padrinhos\":\"1\",\"comunidade\":\"1\",\"auditoria\":\"1\",\"config\":\"1\"}');


INSERT INTO `opcoes_sistema` (`id`, `grupo`, `valor`) VALUES
(45, 'categoria_balancete', 'Alimentação'),
(50, 'categoria_balancete', 'Apadrinhamento'),
(47, 'categoria_balancete', 'Coima'),
(42, 'categoria_balancete', 'Doações'),
(41, 'categoria_balancete', 'Geral'),
(46, 'categoria_balancete', 'Material'),
(48, 'categoria_balancete', 'Prémios'),
(43, 'categoria_balancete', 'Quotas'),
(44, 'categoria_balancete', 'Saúde'),
(49, 'categoria_balancete', 'Vendas'),
(28, 'categoria_inventario', 'Alimentação'),
(4, 'categoria_inventario', 'Escritório'),
(30, 'categoria_inventario', 'Farmácia'),
(2, 'categoria_inventario', 'Higiene'),
(29, 'categoria_inventario', 'Limpeza'),
(1, 'categoria_inventario', 'Ração'),
(3, 'categoria_inventario', 'Saúde'),
(12, 'especie_animal', 'Canídeo'),
(13, 'especie_animal', 'Felino'),
(23, 'estado_voluntario', 'Inativo'),
(21, 'estado_voluntario', 'Novo'),
(22, 'estado_voluntario', 'Sénior'),
(26, 'funcao_voluntario', 'Administrativo'),
(25, 'funcao_voluntario', 'Eventos/Campanhas'),
(5, 'funcao_voluntario', 'Limpeza'),
(24, 'funcao_voluntario', 'Limpeza/Canis'),
(6, 'funcao_voluntario', 'Passeios'),
(16, 'porte_animal', 'Grande'),
(15, 'porte_animal', 'Médio'),
(14, 'porte_animal', 'Pequeno'),
(8, 'procedimento_medico', 'Check-up'),
(37, 'procedimento_medico', 'Cirurgia'),
(9, 'procedimento_medico', 'Desparasitação'),
(36, 'procedimento_medico', 'Desparasitação Externa'),
(35, 'procedimento_medico', 'Desparasitação Interna'),
(10, 'procedimento_medico', 'Esterilização'),
(7, 'procedimento_medico', 'Vacinação'),
(20, 'tipo_evento', 'Evento Externo'),
(19, 'tipo_evento', 'Reunião'),
(17, 'tipo_evento', 'Saúde'),
(18, 'tipo_evento', 'Visita/Adoção'),
(32, 'unidade_inventario', 'Kg'),
(33, 'unidade_inventario', 'Litros'),
(31, 'unidade_inventario', 'Unidades');

INSERT INTO `inventario_config` (`categoria`, `minimo`) VALUES
('Alimentação', 5.00),
('Escritório', 5.00),
('Farmácia', 5.00),
('Limpeza', 5.00);