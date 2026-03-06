// examples/enterprise-agent.ts — Demo: Enterprise payroll agent
import { PaymentOrchestrator, OrchestratorConfig } from '@papillae/core';
import { getAgentById } from '@papillae/fixtures';
import { EnterpriseAgent, AgentContext, PayrollEntry } from '../src';

const config: OrchestratorConfig = {
    cantonLedgerUrl: 'http://localhost:6865',
    cantonAdminToken: 'test-token',
    complianceServiceUrl: 'http://localhost:8081',
    useMockCompliance: true,
    useMockRouting: true,
    useMockExecution: true,
    mockFailureRate: 0.0,
};

async function main() {
    console.log('🏢 Enterprise Payroll Agent Demo');
    console.log('================================\n');

    const orchestrator = new PaymentOrchestrator(config);
    const persona = getAgentById('agent_002')!;

    const context: AgentContext = {
        orchestrator,
        persona,
        sessionId: `session_enterprise_${Date.now()}`,
    };

    const agent = new EnterpriseAgent(context);

    const payroll: PayrollEntry[] = [
        { recipientRef: 'rec_php_001', recipientName: 'Maria Santos', amountUSD: 800, corridor: 'USD-PHP' },
        { recipientRef: 'rec_php_003', recipientName: 'Lita Villanueva', amountUSD: 1200, corridor: 'USD-PHP' },
        { recipientRef: 'rec_ngn_001', recipientName: 'Chioma Okonkwo', amountUSD: 600, corridor: 'USD-NGN' },
        { recipientRef: 'rec_ngn_002', recipientName: 'Chukwudi Eze', amountUSD: 900, corridor: 'USD-NGN' },
    ];

    console.log(`Processing ${payroll.length} contractor payments...\n`);
    const result = await agent.processBatchPayroll(payroll);

    console.log('\n📊 Payroll Summary:');
    console.log(`   Total: ${result.total}`);
    console.log(`   Settled: ${result.settled}`);
    console.log(`   Failed: ${result.failed}`);

    for (const r of result.results) {
        const icon = r.status === 'settled' ? '✅' : '❌';
        console.log(`   ${icon} ${r.recipientName}: ${r.status}${r.output ? ` (${r.output})` : ''}${r.error ? ` — ${r.error}` : ''}`);
    }
}

main().catch(console.error);
