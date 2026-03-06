// examples/personal-agent.ts — Demo: Personal remittance agent
import { PaymentOrchestrator, OrchestratorConfig } from '@papillae/core';
import { getAgentById } from '@papillae/fixtures';
import { PersonalAgent, AgentContext } from '../src';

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
    console.log('🤖 Personal Remittance Agent Demo');
    console.log('==================================\n');

    const orchestrator = new PaymentOrchestrator(config);
    const persona = getAgentById('agent_001')!;

    const context: AgentContext = {
        orchestrator,
        persona,
        sessionId: `session_${Date.now()}`,
    };

    const agent = new PersonalAgent(context);

    // Simulate user messages
    const messages = [
        'Send $200 to Mom in Manila',
        'Transfer $150 to my family',
        'Send $600 to Mom',  // Should fail — exceeds $500 limit
    ];

    for (const msg of messages) {
        console.log(`\n📩 User: "${msg}"`);
        const response = await agent.handleMessage(msg);
        console.log(`🤖 Agent: ${response}`);
    }
}

main().catch(console.error);
