// src/enterprise-agent.ts — Enterprise payroll disbursement agent
import { BaseAgent, PaymentRequest, AgentContext } from './base-agent';

export interface PayrollEntry {
    recipientRef: string;
    recipientName: string;
    amountUSD: number;
    corridor: string;
}

export class EnterpriseAgent extends BaseAgent {
    constructor(context: AgentContext) {
        super(context);
    }

    async parseIntent(intentText: string): Promise<PaymentRequest | null> {
        // Enterprise agents receive structured payroll data, not free-text
        return null;
    }

    async processBatchPayroll(entries: PayrollEntry[]): Promise<{
        total: number;
        settled: number;
        failed: number;
        results: Array<{ recipientName: string; status: string; output?: number; error?: string }>;
    }> {
        console.log(`[${this.agentName}] 📋 Processing payroll batch: ${entries.length} entries`);
        const results: Array<{ recipientName: string; status: string; output?: number; error?: string }> = [];
        let settled = 0;
        let failed = 0;

        for (const entry of entries) {
            console.log(`[${this.agentName}] 💳 Paying ${entry.recipientName}: $${entry.amountUSD} (${entry.corridor})`);

            try {
                const result = await this.executePayment({
                    intentText: `Payroll payment to ${entry.recipientName}: $${entry.amountUSD}`,
                    amountUSD: entry.amountUSD,
                    corridor: entry.corridor,
                    recipientRef: entry.recipientRef,
                    priority: 'cost',
                });

                if (result.status === 'settled') {
                    settled++;
                    results.push({
                        recipientName: entry.recipientName,
                        status: 'settled',
                        output: result.actualOutput,
                    });
                } else {
                    failed++;
                    results.push({
                        recipientName: entry.recipientName,
                        status: 'failed',
                        error: result.failureReason,
                    });
                }
            } catch (err: any) {
                failed++;
                results.push({
                    recipientName: entry.recipientName,
                    status: 'error',
                    error: err.message,
                });
            }
        }

        return { total: entries.length, settled, failed, results };
    }

    async handleMessage(message: string): Promise<string> {
        return `Enterprise agent ${this.agentName} processes structured payroll batches. Use processBatchPayroll() instead.`;
    }
}
