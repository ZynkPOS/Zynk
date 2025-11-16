// Script para testar e configurar o banco Supabase via API
// Executa as operações SQL necessárias para configurar as tabelas

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function setupDatabase() {
  console.log('🔧 Configurando banco de dados Supabase...');
  
  try {
    // 1. Verificar se as tabelas existem
    const { data: tables, error: tablesError } = await supabase
      .from('information_schema.tables')
      .select('table_name')
      .eq('table_schema', 'public')
      .in('table_name', ['customers', 'licenses']);
    
    console.log('📋 Tabelas existentes:', tables?.map(t => t.table_name));

    // 2. Adicionar colunas se necessário (usando RPC)
    console.log('⚙️ Adicionando colunas necessárias...');
    
    const { error: alterError } = await supabase.rpc('exec_sql', {
      query: `
        -- Adicionar colunas se não existirem
        DO $$
        BEGIN
          -- Adicionar colunas na tabela licenses
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                        WHERE table_name='licenses' AND column_name='max_devices') THEN
            ALTER TABLE licenses ADD COLUMN max_devices int DEFAULT 1;
          END IF;
          
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                        WHERE table_name='licenses' AND column_name='price') THEN
            ALTER TABLE licenses ADD COLUMN price numeric(12,2) DEFAULT 0;
          END IF;
          
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                        WHERE table_name='licenses' AND column_name='discount') THEN
            ALTER TABLE licenses ADD COLUMN discount numeric(5,2) DEFAULT 0;
          END IF;
          
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                        WHERE table_name='licenses' AND column_name='features') THEN
            ALTER TABLE licenses ADD COLUMN features text[] DEFAULT '{}';
          END IF;
          
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                        WHERE table_name='licenses' AND column_name='notes') THEN
            ALTER TABLE licenses ADD COLUMN notes text;
          END IF;
          
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                        WHERE table_name='licenses' AND column_name='valid_from') THEN
            ALTER TABLE licenses ADD COLUMN valid_from timestamptz DEFAULT now();
          END IF;
          
          IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                        WHERE table_name='licenses' AND column_name='valid_until') THEN
            ALTER TABLE licenses ADD COLUMN valid_until timestamptz;
          END IF;
        END $$;
      `
    });

    if (alterError) {
      console.log('ℹ️ Nota: Alguns comandos DDL podem precisar ser executados manualmente no Supabase SQL Editor');
    }

    // 3. Inserir dados de teste
    console.log('📝 Inserindo dados de teste...');
    
    // Inserir customers de teste
    const { data: customers, error: custError } = await supabase
      .from('customers')
      .upsert([
        { 
          id: 'cust_001', 
          name: 'Empresa Exemplo', 
          email: 'contato@exemplo.com' 
        },
        { 
          id: 'cust_002', 
          name: 'Comércio Silva', 
          email: 'silva@comercio.com' 
        },
        { 
          id: 'cust_003', 
          name: 'Loja Santos', 
          email: 'santos@loja.com' 
        }
      ])
      .select();

    if (custError) {
      console.error('❌ Erro ao inserir customers:', custError);
    } else {
      console.log('✅ Customers inseridos:', customers?.length);
    }

    // 4. Verificar estrutura da tabela licenses
    console.log('🔍 Verificando estrutura da tabela licenses...');
    
    const { data: licenseColumns, error: colError } = await supabase
      .from('information_schema.columns')
      .select('column_name, data_type, is_nullable')
      .eq('table_name', 'licenses')
      .eq('table_schema', 'public');
      
    if (colError) {
      console.error('❌ Erro ao verificar colunas:', colError);
    } else {
      console.log('📊 Colunas da tabela licenses:');
      licenseColumns?.forEach(col => {
        console.log(`  - ${col.column_name}: ${col.data_type} (nullable: ${col.is_nullable})`);
      });
    }

    console.log('✅ Configuração do banco concluída!');
    
  } catch (error) {
    console.error('❌ Erro na configuração:', error);
  }
}

// Função para testar as APIs
async function testApis() {
  console.log('\n🧪 Testando APIs...');
  
  try {
    // Testar GET customers
    const customersResponse = await fetch('http://localhost:3000/api/customers');
    const customersData = await customersResponse.json();
    console.log('📥 GET /api/customers:', customersResponse.status, customersData);

    // Testar GET licenses
    const licensesResponse = await fetch('http://localhost:3000/api/licenses');
    const licensesData = await licensesResponse.json();
    console.log('📥 GET /api/licenses:', licensesResponse.status, licensesData);
    
  } catch (error) {
    console.error('❌ Erro ao testar APIs:', error);
  }
}

// Executar setup
setupDatabase().then(() => {
  console.log('\n⏳ Aguardando servidor estar pronto...');
  setTimeout(testApis, 3000);
});