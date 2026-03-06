// src/personal-agent.ts — Personal remittance agent
import { BaseAgent, PaymentRequest, AgentContext } from './base-agent';

export class PersonalAgent extends BaseAgent {
    constructor(context: AgentContext) {
        super(context);
    }

    async parseIntent(intentText: string): Promise<PaymentRequest | null> {
        const lower = intentText.toLowerCase();

        // Simple pattern matching (in production, this calls an LLM)
        const amountMatch = lower.match(/\$?(\d+(?:\.\d{2})?)/);
        if (!amountMatch) return null;

        const amount = parseFloat(amountMatch[1]);
        const template = this.context.persona.defaultPaymentTemplate;

        if (!template) return null;

        return {
            intentText,
            amountUSD: amount,
            corridor: this.limits.allowedCorridors[0],
            recipientRef: template.recipientId || '',
            priority: (template.priority as any) || 'balanced',
        };
    }

    async handleMessage(message: string): Promise<string> {
        console.log(`[${this.agentName}] 📩 Received: "${message}"`);

        const request = await this.parseIntent(message);
        if (!request) {
            return `I couldn't understand that request. Try something like "Send $200 to Mom" or "Transfer $150 to my sister".`;
        }

        try {
            const limitCheck = this.checkLimits(request.amountUSD, request.corridor);
            if (!limitCheck.allowed) {
                return `❌ I can't process that payment: ${limitCheck.reason}`;
            }

            const result = await this.executePayment(request);

            if (result.status === 'settled') {
                return `✅ Sent $${request.amountUSD} to ${request.recipientRef}. They'll receive ${result.actualOutput} ${result.destCurrency}. TX: ${result.txHashes[result.txHashes.length - 1]?.slice(0, 12)}...`;
            } else {
                return `❌ Payment failed: ${result.failureReason}`;
            }
        } catch (err: any) {
            return `❌ Error: ${err.message}`;
        }
    }
}
