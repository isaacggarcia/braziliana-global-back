#!/usr/bin/env node

/**
 * Script para executar sincronização automática de pedidos
 * Pode ser usado em cron jobs para sincronização periódica
 * 
 * Uso:
 * node scripts/sync-cron.js
 * 
 * Exemplo de cron job (a cada 30 minutos):
 */

import { syncService } from '../src/services/sync.service';
import { env } from '../src/config/env';

async function main() {
  console.log(`[${new Date().toISOString()}] Iniciando sincronização automática...`);
  
  try {
    await syncService.runAutomaticSync();
    console.log(`[${new Date().toISOString()}] Sincronização concluída com sucesso`);
    process.exit(0);
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Erro na sincronização:`, error);
    process.exit(1);
  }
}

// Verificar se o script está sendo executado diretamente
if (require.main === module) {
  main();
}

export { main };
