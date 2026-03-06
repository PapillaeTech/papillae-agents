// src/base-agent.ts — Abstract base class for all Papillae AI agents
import { PaymentOrchestrator, OrchestratorConfig, RoutingPriority, PaymentIntent } from '@papillae/core';
import { AgentPersona, SpendingLimits } from '@papillae/fixtures';
import { v4 as uuid } from 'uuid';

export interface AgentContext {
    orchestrator: PaymentOrchestrator;
    persona: AgentPersona;
    sessionId: string;
}

export interface PaymentRequest {
    intentText: string;
    amountUSD: number;
    corridor: string;
    recipientRef: string;
    priority?: RoutingPriority;
}

export interface LimitCheckResult {
    allowed: boolean;
    reason?: string;
    requiresApproval: boolean;
}

export abstract class BaseAgent {
    protected context: AgentContext;
    protected dailySpent: number = 0;
    protected monthlySpent: number = 0;
    protected totalSpent: number = 0;

    constructor(context: AgentContext) {
        this.context = context;
    }

    get agentName(): string {
        return this.context.persona.name;
    }

    get agentType(): string {
        return this.context.persona.type;
    }

    get limits(): SpendingLimits {
        return this.context.persona.sessionConfig.limits;
    }

    // Check if payment is within agent's limits
    checkLimits(amount: number, corridor: string): LimitCheckResult {
        const { limits } = this;

        if (!this.context.persona.isActive) {
            return { allowed: false, reason: 'SESSION_INACTIVE', requiresApproval: false };
        }

        if (amount > limits.maxSingleTransfer) {
            return { allowed: false, reason: `EXCEEDS_SINGLE_LIMIT: $${amount} > $${limits.maxSingleTransfer}`, requiresApproval: false };
        }

        if (!limits.allowedCorridors.includes(corridor)) {
            return { allowed: false, reason: `CORRIDOR_NOT_PERMITTED: ${corridor}`, requiresApproval: false };
        }

        const destCurrency = corridor.split('-')[1];
        if (!limits.allowedCurrencies.includes(destCurrency)) {
            return { allowed: false, reason: `CURRENCY_NOT_PERMITTED: ${destCurrency}`, requiresApproval: false };
        }

        if (this.dailySpent + amount > limits.maxDailyVolume) {
            return { allowed: false, reason: `EXCEEDS_DAILY_LIMIT: would be $${this.dailySpent + amount} > $${limits.maxDailyVolume}`, requiresApproval: false };
        }

        if (this.monthlySpent + amount > limits.maxMonthlyVolume) {
            return { allowed: false, reason: `EXCEEDS_MONTHLY_LIMIT`, requiresApproval: false };
        }

        if (this.totalSpent + amount > limits.maxTotalVolume) {
            return { allowed: false, reason: `EXCEEDS_TOTAL_LIMIT`, requiresApproval: false };
        }

        // Check if approval is required
        if (limits.requiresApprovalAbove !== null && amount > limits.requiresApprovalAbove) {
            return { allowed: true, requiresApproval: true, reason: `REQUIRES_APPROVAL: $${amount} > $${limits.requiresApprovalAbove}` };
        }

        return { allowed: true, requiresApproval: false };
    }

    // Execute a payment through the orchestrator
    async executePayment(request: PaymentRequest): Promise<PaymentIntent> {
        const limitCheck = this.checkLimits(request.amountUSD, request.corridor);

        if (!limitCheck.allowed) {
            console.log(`[${this.agentName}] ❌ Limit check failed: ${limitCheck.reason}`);
            throw new Error(limitCheck.reason);
        }

        if (limitCheck.requiresApproval) {
            console.log(`[${this.agentName}] ⚠️ Requires approval: ${limitCheck.reason}`);
            // In production, this would create a PendingApproval on Canton
            // For now, we auto-approve in mock mode
            console.log(`[${this.agentName}] ✅ Auto-approved (mock mode)`);
        }

        const ownerAccount = this.context.persona.ownerAccountId;
        const senderAddress = '0x' + uuid().replace(/-/g, ''); // Mock address

        const payment = await this.context.orchestrator.submitPayment({
            intentText: request.intentText,
            amountUSD: request.amountUSD,
            destCurrency: request.corridor.split('-')[1],
            corridor: request.corridor,
            recipientRef: request.recipientRef,
            senderAddress,
            senderAccountId: ownerAccount || 'dao_treasury',
            priority: request.priority || 'balanced',
            idempotencyKey: `${this.context.sessionId}_${uuid().slice(0, 8)}`,
            agentSessionId: this.context.sessionId,
        });

        const result = await this.context.orchestrator.processPayment(payment.id);

        if (result.status === 'settled') {
            this.dailySpent += request.amountUSD;
            this.monthlySpent += request.amountUSD;
            this.totalSpent += request.amountUSD;
        }

        return result;
    }

    // Parse a natural language intent into a structured payment request
    abstract parseIntent(intentText: string): Promise<PaymentRequest | null>;

    // Handle a user message (main entry point for the agent)
    abstract handleMessage(message: string): Promise<string>;
}
