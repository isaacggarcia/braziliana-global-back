const { SyncSchedulerService } = require('./dist/services/sync-scheduler.service.js');

async function startSync() {
  console.log('🚀 Iniciando sincronização manual...\n');
  
  try {
    const syncService = new SyncSchedulerService();
    const result = await syncService.forceSync();
    
    if (result.success) {
      console.log('✅ Sincronização concluída com sucesso!');
      console.log('Mensagem:', result.message);
    } else {
      console.error('❌ Erro na sincronização:', result.message);
    }
  } catch (error) {
    console.error('❌ Erro fatal:', error.message);
    console.error(error.stack);
  }
  
  process.exit(0);
}

startSync();
