-- Script para limpar locks no MySQL

-- Ver processos em execução
SHOW PROCESSLIST;

-- Matar processos travados (substitua <ID> pelo ID do processo)
-- KILL <ID>;

-- Ver locks ativos
SELECT * FROM information_schema.INNODB_LOCKS;

-- Ver transações ativas
SELECT * FROM information_schema.INNODB_TRX;

-- Matar transações longas (mais de 60 segundos)
-- SELECT CONCAT('KILL ', id, ';') FROM information_schema.processlist WHERE time > 60 AND command != 'Sleep';
